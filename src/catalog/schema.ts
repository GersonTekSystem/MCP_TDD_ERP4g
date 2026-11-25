import * as z from 'zod/v4';

const hashSchema = z.string().regex(/^[a-f0-9]{64}$/);
const skillNameSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const absolutePathSchema = z.string().regex(/^\/(?!\/)[A-Za-z0-9._/-]+$/);
const segmentPattern = /^[A-Za-z0-9._-]+$/;

export const catalogFilePathSchema = z
  .string()
  .min(1)
  .max(240)
  .refine((path) => {
    const segments = path.split('/');
    return segments.every(
      (segment) =>
        segment.length > 0 && segment !== '.' && segment !== '..' && segmentPattern.test(segment),
    );
  });

const fileSchema = z.object({
  path: catalogFilePathSchema,
  url: absolutePathSchema,
  sha256: hashSchema,
  size: z.number().int().min(0).max(2_097_152),
});

const skillSchema = z.object({
  name: skillNameSchema,
  description: z.string().trim().min(1).max(2000),
  markdown: absolutePathSchema,
  download: absolutePathSchema,
  markdownSha256: hashSchema,
  zipSha256: hashSchema,
  files: z.array(fileSchema).min(1).max(100),
});

const catalogSchema = z
  .object({
    agents: z.object({
      markdown: z.literal('/AGENTS.md'),
      sha256: hashSchema,
    }),
    skills: z.array(skillSchema).max(1000),
  })
  .superRefine((catalog, context) => {
    const names = new Set<string>();
    for (const [skillIndex, skill] of catalog.skills.entries()) {
      if (names.has(skill.name)) {
        context.addIssue({
          code: 'custom',
          message: 'Nome de skill duplicado',
          path: ['skills', skillIndex, 'name'],
        });
      }
      names.add(skill.name);

      const expectedMarkdown = `/skills/${skill.name}/SKILL.md`;
      const expectedDownload = `/downloads/${skill.name}.zip`;
      if (skill.markdown !== expectedMarkdown || skill.download !== expectedDownload) {
        context.addIssue({
          code: 'custom',
          message: 'Caminho da skill divergente',
          path: ['skills', skillIndex],
        });
      }

      const paths = new Set<string>();
      for (const [fileIndex, file] of skill.files.entries()) {
        if (paths.has(file.path) || file.url !== `/skills/${skill.name}/${file.path}`) {
          context.addIssue({
            code: 'custom',
            message: 'Arquivo duplicado ou URL divergente',
            path: ['skills', skillIndex, 'files', fileIndex],
          });
        }
        paths.add(file.path);
      }

      const markdown = skill.files.find((file) => file.path === 'SKILL.md');
      if (
        markdown === undefined ||
        markdown.url !== skill.markdown ||
        markdown.sha256 !== skill.markdownSha256
      ) {
        context.addIssue({
          code: 'custom',
          message: 'SKILL.md divergente',
          path: ['skills', skillIndex, 'files'],
        });
      }
    }
  });

export type Catalog = z.infer<typeof catalogSchema>;
export type CatalogSkill = Catalog['skills'][number];
export type CatalogFile = CatalogSkill['files'][number];

export function resolveCatalogUrl(baseUrl: URL, path: string): URL {
  const resolved = new URL(path, baseUrl);
  if (resolved.origin !== baseUrl.origin) throw new Error('Catálogo de skills inválido');
  return resolved;
}

export function parseCatalog(bytes: Uint8Array, baseUrl: URL): Catalog {
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    const parsed: unknown = JSON.parse(text);
    const catalog = catalogSchema.parse(parsed);
    resolveCatalogUrl(baseUrl, catalog.agents.markdown);
    for (const skill of catalog.skills) {
      resolveCatalogUrl(baseUrl, skill.markdown);
      resolveCatalogUrl(baseUrl, skill.download);
      for (const file of skill.files) resolveCatalogUrl(baseUrl, file.url);
    }
    return catalog;
  } catch {
    throw new Error('Catálogo de skills inválido');
  }
}
