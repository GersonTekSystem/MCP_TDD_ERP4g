import assert from 'node:assert/strict';
import console from 'node:console';
import process from 'node:process';
import { pathToFileURL, URL } from 'node:url';

import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';

const expectedTools = [
  'get_knowledge_context',
  'get_knowledge_document',
  'get_project_context',
  'get_skill',
  'get_skill_file',
  'list_skills',
  'search_knowledge',
];

export function validateToolSet(tools) {
  assert.ok(Array.isArray(tools), 'tools/list não retornou uma lista');
  assert.deepEqual(
    tools.map((tool) => tool?.name).sort(),
    expectedTools,
    'tools/list deve expor exatamente as sete Tools',
  );
}

export function validatePromptSet(prompts) {
  assert.ok(Array.isArray(prompts), 'prompts/list não retornou uma lista');
  assert.deepEqual(
    prompts.map((prompt) => prompt?.name).sort(),
    expectedTools,
    'prompts/list deve expor exatamente os sete prompts',
  );
}

export function validateEnvelope(tool, response) {
  assert.equal(response?.isError ?? false, false, `${tool} retornou isError`);
  const envelope = response?.structuredContent;
  assert.equal(typeof envelope, 'object', `${tool} não retornou structuredContent`);
  assert.equal(envelope?.ok, true, `${tool} não retornou um envelope de sucesso`);
  const knowledge = [
    'search_knowledge',
    'get_knowledge_document',
    'get_knowledge_context',
  ].includes(tool);
  const version = knowledge ? 'contentVersion' : 'catalogVersion';
  const fetchedAt = knowledge ? 'knowledgeFetchedAt' : 'catalogFetchedAt';
  assert.match(envelope[version], /^[a-f0-9]{64}$/, `${tool} retornou versão inválida`);
  assert.ok(!Number.isNaN(Date.parse(envelope[fetchedAt])), `${tool} retornou data inválida`);
  assert.equal(
    knowledge ? 'catalogVersion' in envelope : 'contentVersion' in envelope,
    false,
    `${tool} misturou famílias de versão`,
  );
  if (knowledge) assert.equal(envelope.integrity, 'corpus-sha256');
  assert.doesNotThrow(() => new URL(envelope.sourceUrl), `${tool} retornou sourceUrl inválida`);

  const text = response.content?.find((block) => block.type === 'text')?.text;
  assert.equal(typeof text, 'string', `${tool} não retornou conteúdo textual`);
  assert.deepEqual(JSON.parse(text), envelope, `${tool} retornou representações divergentes`);
  return envelope;
}

export function validateVersions(skills, knowledge) {
  assert.equal(
    new Set(skills.map((item) => item.catalogVersion)).size,
    1,
    'as Tools não observaram o mesmo snapshot do catálogo',
  );
  assert.equal(
    new Set(knowledge.map((item) => item.contentVersion)).size,
    1,
    'as Tools não observaram o mesmo snapshot knowledge',
  );
}

async function call(client, name, args) {
  return validateEnvelope(name, await client.callTool({ name, arguments: args }));
}

export async function runSmoke({ url, mode = 'live' }) {
  assert.ok(['fixture', 'live'].includes(mode), 'mode deve ser fixture ou live');
  const endpoint = new URL(url);
  assert.ok(['http:', 'https:'].includes(endpoint.protocol), 'url deve usar HTTP ou HTTPS');

  const client = new Client({ name: 'mcp-tdd-erp4g-smoke', version: '1.0.0' });
  let connected = false;
  try {
    await client.connect(new StreamableHTTPClientTransport(endpoint));
    connected = true;

    const listedTools = await client.listTools();
    validateToolSet(listedTools.tools);
    validatePromptSet((await client.listPrompts()).prompts);

    const listed = await call(client, 'list_skills', {});
    assert.ok(Array.isArray(listed.data?.skills), 'list_skills retornou dados inválidos');
    assert.ok(listed.data.skills.length > 0, 'o catálogo não contém skills para o smoke');
    const selected = listed.data.skills[0];
    assert.equal(typeof selected?.name, 'string', 'list_skills retornou nome inválido');

    const skill = await call(client, 'get_skill', { name: selected.name });
    assert.equal(typeof skill.data?.content, 'string', 'get_skill retornou conteúdo inválido');
    assert.ok(Array.isArray(skill.data?.files), 'get_skill retornou manifesto inválido');
    const selectedFile =
      skill.data.files.find((file) => file.path === 'SKILL.md') ?? skill.data.files[0];
    assert.equal(typeof selectedFile?.path, 'string', 'get_skill não retornou arquivo utilizável');

    const file = await call(client, 'get_skill_file', {
      name: selected.name,
      path: selectedFile.path,
    });
    assert.equal(file.data?.verified, true, 'get_skill_file não confirmou integridade');

    const projectContext = await call(client, 'get_project_context', {});
    assert.equal(
      typeof projectContext.data?.content,
      'string',
      'get_project_context retornou conteúdo inválido',
    );

    const searched = await call(client, 'search_knowledge', { query: 'IRunner', limit: 1 });
    assert.ok(
      Array.isArray(searched.data?.results) && searched.data.results.length > 0,
      'search_knowledge não encontrou IRunner',
    );
    const path = searched.data.results[0].path;
    assert.equal(typeof path, 'string');
    const expectedContentVersion = searched.contentVersion;
    const documentArgs = { path, expectedContentVersion };
    const contextArgs = { paths: [path], expectedContentVersion };
    const document = await call(client, 'get_knowledge_document', documentArgs);
    assert.equal(document.data?.path, path);
    assert.equal(typeof document.data?.content, 'string');
    const context = await call(client, 'get_knowledge_context', contextArgs);
    assert.deepEqual(
      context.data?.documents?.map((item) => item.path),
      [path],
    );
    assert.equal(typeof context.data.documents[0].content, 'string');
    validateVersions([listed, skill, file, projectContext], [searched, document, context]);

    const promptArguments = {
      list_skills: {},
      get_skill: { name: selected.name },
      get_skill_file: { name: selected.name, path: selectedFile.path },
      get_project_context: {},
      search_knowledge: { query: 'IRunner', limit: '1', expectedContentVersion },
      get_knowledge_document: documentArgs,
      get_knowledge_context: { ...contextArgs, paths: JSON.stringify(contextArgs.paths) },
    };
    for (const name of expectedTools) {
      const prompt = await client.getPrompt({ name, arguments: promptArguments[name] });
      assert.equal(prompt.messages.length, 1, `${name} deve preparar uma mensagem`);
      assert.equal(prompt.messages[0].role, 'user');
      assert.equal(prompt.messages[0].content.type, 'text');
      assert.ok(
        prompt.messages[0].content.text.includes(`tool exata ${name} com os argumentos JSON:`),
        `${name} não identifica a tool exata`,
      );
    }

    return {
      ok: true,
      mode,
      endpoint: endpoint.href,
      tools: expectedTools,
      prompts: expectedTools,
      skill: selected.name,
      file: selectedFile.path,
      sourceUrl: listed.sourceUrl,
      catalogVersion: listed.catalogVersion,
      contentVersion: searched.contentVersion,
      knowledgeSourceUrl: searched.sourceUrl,
      document: path,
    };
  } finally {
    if (connected) await client.close();
  }
}

function parseArguments(args) {
  if (args[0] !== undefined && !args[0].startsWith('--')) {
    assert.ok(args.length <= 2, 'use: <url> [fixture|live]');
    return { url: args[0], mode: args[1] ?? 'live' };
  }
  const options = { mode: 'live' };
  for (let index = 0; index < args.length; index += 2) {
    const flag = args[index];
    const value = args[index + 1];
    assert.ok(value !== undefined, `valor ausente para ${flag}`);
    if (flag === '--url') options.url = value;
    else if (flag === '--mode') options.mode = value;
    else assert.fail(`argumento desconhecido: ${flag}`);
  }
  assert.equal(typeof options.url, 'string', 'informe --url');
  return options;
}

const invokedPath = process.argv[1] === undefined ? undefined : pathToFileURL(process.argv[1]).href;
if (invokedPath === import.meta.url) {
  try {
    const summary = await runSmoke(parseArguments(process.argv.slice(2)));
    console.log(JSON.stringify(summary));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
