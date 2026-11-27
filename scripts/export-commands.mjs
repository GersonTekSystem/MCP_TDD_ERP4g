import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import console from 'node:console';
import { fileURLToPath, pathToFileURL, URL } from 'node:url';

import { commandData, renderInstruction } from '../dist/src/mcp/command-catalog.js';

const digest = (value) => createHash('sha256').update(value).digest('hex');
const json = (value) => JSON.stringify(value, null, 2) + '\n';
const ascii = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const defaultOutput = fileURLToPath(new URL('../integrations/', import.meta.url));

function localInstruction(command) {
  return (
    `<!-- Gerado por commands:export. ID: ${command.id}. Edite o catálogo/renderizador. -->\n\n` +
    renderInstruction(command.toolName, 'o objeto JSON fornecido após o comando') +
    `\n\nInterprete o objeto JSON fornecido como argumentos da tool, conforme o schema abaixo. Sem argumentos, use {} somente se o schema permitir. Se faltar campo obrigatório, peça exclusivamente esse dado. Com argumentos válidos, execute a leitura sem pedir confirmação. Não use shell, webfetch ou checkout para substituir a resposta do MCP.\n\nSchema de entrada:\n\n\`\`\`json\n${JSON.stringify(command.inputSchema, null, 2)}\n\`\`\`\n\nExemplo: ${JSON.stringify(command.example)}\n`
  );
}

export function renderArtifacts() {
  const commands = commandData();
  const files = new Map();
  const artifacts = [];
  const add = (filePath, harness, command, type, content) => {
    files.set(filePath, content);
    artifacts.push({ path: filePath, harness, command, type, sha256: digest(content) });
  };
  const openCodeCommands = {};
  for (const command of commands) {
    const body = localInstruction(command);
    openCodeCommands[command.id] = {
      description: command.description,
      template: body + '\nArgumentos JSON do usuário: $ARGUMENTS\n',
    };
    for (const harness of ['claude-code', 'codex', 'antigravity', 'portable']) {
      const content =
        `---\nname: ${command.alias}\ndescription: ${JSON.stringify(command.description + ' Use com MCP TDD conectado para chamar ' + command.toolName + '.')}\n---\n\n` +
        body;
      add(
        `${harness}/skills/${command.alias}/SKILL.md`,
        harness,
        command.id,
        'agent-skill',
        content,
      );
    }
    add(`portable/prompts/${command.alias}.md`, 'portable', command.id, 'template', body);
    add(
      `codex/prompts/${command.alias}.md`,
      'codex',
      command.id,
      'custom-prompt',
      `---\ndescription: ${JSON.stringify(command.description)}\nargument-hint: JSON\n---\n\n` +
        body +
        `\nCompatibilidade opt-in depreciada: /prompts:${command.alias}. Prefira a skill $${command.alias}.\n\nArgumentos JSON do usuário: $ARGUMENTS\n`,
    );
  }
  add(
    'opencode/commands.json',
    'opencode',
    'tdd-erp:*',
    'commands-fragment',
    json({ commands: openCodeCommands }),
  );
  artifacts.sort((a, b) => ascii(a.path, b.path));
  const manifest = {
    formatVersion: 1,
    commandCatalogSha256: digest(JSON.stringify(commands)),
    commands,
    artifacts,
  };
  files.set('manifest.json', json(manifest));
  return new Map([...files].sort(([a], [b]) => ascii(a, b)));
}

async function existingFiles(root, prefix = '') {
  let entries;
  try {
    entries = await readdir(path.join(root, prefix), { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
  const files = [];
  for (const entry of entries) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isSymbolicLink()) throw new Error(`Link não permitido na saída: ${relative}`);
    if (entry.isDirectory()) files.push(...(await existingFiles(root, relative)));
    else files.push(relative);
  }
  return files;
}

export async function exportCommands({ output = defaultOutput, check = false } = {}) {
  const expected = renderArtifacts();
  const existing = await existingFiles(output);
  const differences = [];
  for (const [relative, content] of expected) {
    const target = path.join(output, relative);
    if (check) {
      try {
        if ((await readFile(target, 'utf8')) !== content) differences.push(relative);
      } catch (error) {
        if (error.code === 'ENOENT') differences.push(relative);
        else throw error;
      }
    } else {
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, content, 'utf8');
    }
  }
  for (const relative of existing) if (!expected.has(relative)) differences.push(relative);
  return {
    ok: differences.length === 0,
    differences: differences.sort(ascii),
    files: expected.size,
  };
}

function parseArguments(args) {
  const options = {};
  for (let index = 0; index < args.length; index++) {
    if (args[index] === '--check') options.check = true;
    else if (args[index] === '--output' && args[index + 1])
      options.output = path.resolve(args[++index]);
    else throw new Error(`Argumento inválido: ${args[index]}`);
  }
  return options;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const result = await exportCommands(parseArguments(process.argv.slice(2)));
    if (!result.ok) {
      console.error(result.differences.join('\n'));
      process.exitCode = 1;
    } else console.log(`Comandos: ${result.files} artefatos conferidos.`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
