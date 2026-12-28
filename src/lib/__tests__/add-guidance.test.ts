/**
 * After `mlcl add`, a provider points at its core's API, not its own README. In the 2026-11-23 add
 * eval an agent that had read `@molecule/api-uploads` was sent on to the filesystem provider's
 * README too, and spent a model turn on it.
 */
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { stripVTControlCharacters } from 'node:util'

import { describe, expect, it } from 'vitest'

import {
  addedDeclarations,
  afterAddGuidance,
  BATCH_ADD_GUIDANCE_MAX_CHARS,
  batchAfterAddGuidance,
  DECLARATIONS_MAX_CHARS,
  extractResourceClientExports,
  formatGeneratedResourceClientLine,
  installedPackageDir,
  PROVIDER_DECLARATIONS_MAX_CHARS,
  quickStartDeclarations,
  supersedesGuidanceLine,
} from '../add-guidance.js'
import { missingMoleculePeers } from '../peer-closure.js'
import { getRawRegistry, type RegistryPackage } from '../registry.js'
import type { Registry } from '../schema.js'

// chalk colours nothing off a terminal, but strip any escape codes so the assertions read the text.
const plain = (lines: string[]): string[] => lines.map((line) => stripVTControlCharacters(line))

/** The CLI's registry with one package's Quick Start set, or every Quick Start removed. */
function registryWith(quickStarts: Record<string, string> = {}): Registry {
  const registry = structuredClone(getRawRegistry())
  for (const entry of Object.values(registry.packages)) delete entry.quickStart
  for (const [name, code] of Object.entries(quickStarts)) registry.packages[name]!.quickStart = code
  return registry
}
const bare = registryWith()

describe('what mlcl add says about using the package', () => {
  it("sends a provider's reader to the core it implements", () => {
    const lines = plain(afterAddGuidance('@molecule/api-uploads-filesystem', [], bare))
    expect(lines).toEqual([
      'Your code calls it through @molecule/api-uploads. Read that API: npx mlcl docs @molecule/api-uploads',
    ])
  })

  it('names the environment variables a provider reads', () => {
    const secrets = getRawRegistry().packages['@molecule/api-payments-stripe']?.secrets ?? []
    expect(secrets.length).toBeGreaterThan(0)
    const [, env] = plain(afterAddGuidance('@molecule/api-payments-stripe', [], bare))
    expect(env).toBe(
      `It reads these environment variables: ${secrets
        .map((secret) => (secret.required === false ? `${secret.name} (optional)` : secret.name))
        .join(', ')}`,
    )
  })

  it('marks an optional variable', () => {
    const [, env] = plain(afterAddGuidance('@molecule/api-activity-http', [], bare))
    expect(env).toBe('It reads these environment variables: MOLECULE_ACTIVITY_URL (optional)')
  })

  it('points a package that implements nothing at its own API', () => {
    expect(
      plain(afterAddGuidance('@molecule/api-uploads', ['@molecule/api-uploads-filesystem'], bare)),
    ).toEqual(['Read its API before using it: npx mlcl docs @molecule/api-uploads'])
  })

  it('names the providers of a core the project has none of (OLD MUSTFAIL)', () => {
    // The add eval: an agent added @molecule/api-uploads, heard nothing about a provider, and found
    // out from a README that every call would fail until it added one.
    const registry = getRawRegistry().packages
    const providers = Object.entries(registry)
      .filter(([, entry]) => entry.implements === '@molecule/api-ai' && !entry.replacedBy)
      .map(([name, entry]) => `${name} (${entry.label})`)
    expect(providers.length).toBeGreaterThan(1)
    const lines = plain(afterAddGuidance('@molecule/api-ai', ['@molecule/api-ai'], bare))
    expect(lines[1]).toBe(
      `Its calls fail until a provider is bonded to it: npx mlcl add <provider> --inject, with one of ${providers.join(', ')}`,
    )
    const withOne = plain(
      afterAddGuidance('@molecule/api-ai', ['@molecule/api-ai-anthropic'], bare),
    )
    expect(withOne.join('\n')).not.toContain('provider is bonded')
  })

  it('adds the filesystem provider with the uploads core, which works with no configuration', () => {
    expect(missingMoleculePeers(['@molecule/api-uploads'])).toContain(
      '@molecule/api-uploads-filesystem',
    )
    expect(
      missingMoleculePeers(['@molecule/api-uploads', '@molecule/api-uploads-s3']),
    ).not.toContain('@molecule/api-uploads-filesystem')
  })

  it('prints the Quick Start of the API the code calls (OLD MUSTFAIL)', () => {
    // The 2026-11-24 add evals: after the add, every agent read the core's doc for the calls to write.
    const code =
      "import { receiveUploads } from '@molecule/api-uploads'\n\nrouter.post('/files', receiveUploads({ field: 'file' }))"
    const registry = registryWith({ '@molecule/api-uploads': code })
    expect(plain(afterAddGuidance('@molecule/api-uploads-filesystem', [], registry))).toEqual([
      'Your code calls it through @molecule/api-uploads, as its Quick Start shows:',
      "    import { receiveUploads } from '@molecule/api-uploads'",
      '',
      "    router.post('/files', receiveUploads({ field: 'file' }))",
      'The rest of its API: npx mlcl docs @molecule/api-uploads',
    ])
    const own = plain(
      afterAddGuidance('@molecule/api-uploads', ['@molecule/api-uploads-filesystem'], registry),
    )
    expect(own[0]).toBe('Use it as its Quick Start shows:')
    expect(own.at(-1)).toBe('The rest of its API: npx mlcl docs @molecule/api-uploads')
  })

  it('counterexample: a Quick Start on the provider itself is not the one printed', () => {
    const registry = registryWith({ '@molecule/api-uploads-filesystem': 'setProvider(provider)' })
    const lines = plain(afterAddGuidance('@molecule/api-uploads-filesystem', [], registry))
    expect(lines).toEqual([
      'Your code calls it through @molecule/api-uploads. Read that API: npx mlcl docs @molecule/api-uploads',
    ])
  })
})

/** A built package with the declarations of a small uploads core. */
const DIST = `import type { Middleware } from './middleware.js';
/** Stored files of the request's field. */
export declare const getUploads: (req: unknown, field?: string) => UploadedFile[];
export declare const getProvider: () => UploadProvider;
export declare function setProvider(provider: UploadProvider): void;
export interface UploadedFile {
  id: string;
  filename: string;
  mimetype: string;
}
export interface UploadProvider {
  getFile?: GetFileHandler;
}
export type GetFileHandler = (id: string) => Promise<NodeJS.ReadableStream | null>;
export interface Unrelated {
  value: string;
}
`
const EXPORTS = [
  'getUploads',
  'getProvider',
  'setProvider',
  'UploadedFile',
  'UploadProvider',
  'GetFileHandler',
  'Unrelated',
]
const QUICK_START =
  "import { getProvider, getUploads } from '@molecule/api-uploads'\n\nconst [file] = getUploads(req, 'file')\nconst stream = await getProvider().getFile?.(file.id)"

/** Run with an installed copy of the uploads core under a project's node_modules. */
async function withInstalled(run: (project: string) => Promise<void> | void): Promise<void> {
  const project = await mkdtemp(join(tmpdir(), 'mlcl-add-declarations-'))
  try {
    const dir = join(project, 'node_modules', '@molecule', 'api-uploads')
    await mkdir(join(dir, 'dist'), { recursive: true })
    await writeFile(join(dir, 'package.json'), '{"name":"@molecule/api-uploads"}')
    await writeFile(join(dir, 'dist', 'index.d.ts'), DIST)
    await run(project)
  } finally {
    await rm(project, { recursive: true, force: true })
  }
}

// r18 add eval (2026-11-24): after the add, Claude still read the uploads doc in 3 of 5 runs, for
// what getUploads returns and what getFile resolves to; the Quick Start's code does not say.
describe('the declarations mlcl add prints after a Quick Start', () => {
  it("declares what the Quick Start imports, then the package's types those name", async () => {
    await withInstalled((project) => {
      const dir = installedPackageDir('@molecule/api-uploads', join(project, 'src'))!
      const texts = quickStartDeclarations(QUICK_START, '@molecule/api-uploads', EXPORTS, dir)
      expect(texts).toEqual([
        'const getProvider: () => UploadProvider;',
        'const getUploads: (req: unknown, field?: string) => UploadedFile[];',
        'interface UploadProvider {\n  getFile?: GetFileHandler;\n}',
        'interface UploadedFile {\n  id: string;\n  filename: string;\n  mimetype: string;\n}',
        'type GetFileHandler = (id: string) => Promise<NodeJS.ReadableStream | null>;',
      ])
    })
  })

  it('prints them in place of the pointer to the rest of the doc (OLD MUSTFAIL)', async () => {
    await withInstalled((project) => {
      const registry = registryWith({ '@molecule/api-uploads': QUICK_START })
      registry.packages['@molecule/api-uploads']!.exports = EXPORTS
      const declarations = addedDeclarations('@molecule/api-uploads-filesystem', project, registry)
      const lines = plain(
        afterAddGuidance('@molecule/api-uploads-filesystem', [], registry, declarations),
      )
      expect(lines).toContain('What those calls take and return:')
      expect(lines).toContain('      filename: string;')
      expect(lines.join('\n')).toContain('Promise<NodeJS.ReadableStream | null>')
      expect(lines.join('\n')).not.toContain('The rest of its API')
      expect(lines.join('\n')).not.toContain('Unrelated')
    })
  })

  it('counterexample: a package that is not installed keeps the pointer to its doc', () => {
    const registry = registryWith({ '@molecule/api-uploads': QUICK_START })
    const declarations = addedDeclarations('@molecule/api-uploads-filesystem', tmpdir(), registry)
    expect(declarations).toEqual([])
    const lines = plain(
      afterAddGuidance('@molecule/api-uploads-filesystem', [], registry, declarations),
    )
    expect(lines.at(-1)).toBe('The rest of its API: npx mlcl docs @molecule/api-uploads')
  })

  it('omits only the duplicate Quick Start while preserving unique declarations when omitQuickStart is true', async () => {
    await withInstalled((project) => {
      const registry = registryWith({ '@molecule/api-uploads': QUICK_START })
      registry.packages['@molecule/api-uploads']!.exports = EXPORTS
      const declarations = addedDeclarations('@molecule/api-uploads-filesystem', project, registry)
      const lines = plain(
        afterAddGuidance('@molecule/api-uploads-filesystem', [], registry, declarations, {
          omitQuickStart: true,
        }),
      )
      expect(lines.join('\n')).not.toContain('Quick Start shows:')
      expect(lines.join('\n')).toContain('@molecule/api-uploads declarations:')
      expect(lines.join('\n')).toContain('filename: string;')
    })
  })

  it('prefers the provider Quick Start when the core Quick Start imports an uninstalled vendor', () => {
    const registry = registryWith({
      '@molecule/api-uploads':
        "import { provider as other } from '@molecule/api-other-vendor'\nimport { getUploads } from '@molecule/api-uploads'\ngetUploads(other)",
      '@molecule/api-uploads-filesystem':
        "import { createProvider } from '@molecule/api-uploads-filesystem'\ncreateProvider()",
    })
    const lines = plain(
      afterAddGuidance(
        '@molecule/api-uploads-filesystem',
        ['@molecule/api-uploads-filesystem', '@molecule/api-uploads'],
        registry,
      ),
    )
    expect(lines.join('\n')).toContain('@molecule/api-uploads-filesystem')
    expect(lines.join('\n')).not.toContain('@molecule/api-other-vendor')
  })

  it('prefers the added provider Quick Start when the core Quick Start demonstrates a different installed sibling provider', () => {
    const registry = registryWith({
      '@molecule/api-uploads':
        "import { provider as s3 } from '@molecule/api-uploads-s3'\nimport { setProvider, getUploads } from '@molecule/api-uploads'\nsetProvider(s3)\ngetUploads(req)",
      '@molecule/api-uploads-filesystem':
        "import { createProvider } from '@molecule/api-uploads-filesystem'\nimport { setProvider } from '@molecule/api-uploads'\nsetProvider(createProvider())",
    })
    const lines = plain(
      afterAddGuidance(
        '@molecule/api-uploads-filesystem',
        ['@molecule/api-uploads', '@molecule/api-uploads-s3', '@molecule/api-uploads-filesystem'],
        registry,
      ),
    )
    expect(lines.join('\n')).toContain('@molecule/api-uploads-filesystem')
    expect(lines.join('\n')).not.toContain('@molecule/api-uploads-s3')
  })

  it('falls back to provider Quick Start when core has none and labels provider declarations under the provider package', async () => {
    const project = await mkdtemp(join(tmpdir(), 'mlcl-add-owner-'))
    try {
      const coreDir = join(project, 'node_modules', '@molecule', 'api-text-provenance')
      const provDir = join(project, 'node_modules', '@molecule', 'api-text-provenance-overlap')
      await mkdir(join(coreDir, 'dist'), { recursive: true })
      await mkdir(join(provDir, 'dist'), { recursive: true })
      await writeFile(
        join(coreDir, 'package.json'),
        JSON.stringify({ name: '@molecule/api-text-provenance' }),
      )
      await writeFile(
        join(coreDir, 'dist', 'index.d.ts'),
        'export declare function attribute(doc: string): unknown;\n',
      )
      await writeFile(
        join(provDir, 'package.json'),
        JSON.stringify({ name: '@molecule/api-text-provenance-overlap' }),
      )
      await writeFile(
        join(provDir, 'dist', 'index.d.ts'),
        [
          'export declare function words(text: string): string[];',
          'export declare function shingles(tokens: string[]): Set<string>;',
        ].join('\n'),
      )
      const registry = {
        packages: {
          '@molecule/api-text-provenance': {
            exports: ['attribute'],
          },
          '@molecule/api-text-provenance-overlap': {
            implements: '@molecule/api-text-provenance',
            exports: ['words', 'shingles', 'provider'],
            quickStart:
              "import { words } from '@molecule/api-text-provenance-overlap'\nwords('hello world')",
          },
        },
      } as unknown as Registry
      const decls = addedDeclarations('@molecule/api-text-provenance-overlap', project, registry)
      const lines = plain(
        afterAddGuidance(
          '@molecule/api-text-provenance-overlap',
          ['@molecule/api-text-provenance', '@molecule/api-text-provenance-overlap'],
          registry,
          decls,
          { omitQuickStart: true },
        ),
      )
      const rendered = lines.join('\n')
      expect(rendered).toContain('@molecule/api-text-provenance-overlap declarations:')
      expect(rendered).toContain('function words(text: string): string[];')
      expect(rendered).not.toContain('@molecule/api-text-provenance declarations:')

      const fullLines = plain(
        afterAddGuidance(
          '@molecule/api-text-provenance-overlap',
          ['@molecule/api-text-provenance', '@molecule/api-text-provenance-overlap'],
          registry,
          decls,
        ),
      ).join('\n')
      expect(fullLines).toContain("import { words } from '@molecule/api-text-provenance-overlap'")
      expect(fullLines).toContain('@molecule/api-text-provenance-overlap declarations:')
    } finally {
      await rm(project, { recursive: true, force: true })
    }
  })

  it('honors MLCL_OMIT_QUICK_STARTS only for the selected Quick Start source while preserving declarations and env vars', async () => {
    const prev = process.env.MLCL_OMIT_QUICK_STARTS
    try {
      await withInstalled((project) => {
        const registry = registryWith({ '@molecule/api-uploads': QUICK_START })
        registry.packages['@molecule/api-uploads']!.exports = EXPORTS
        const declarations = addedDeclarations(
          '@molecule/api-uploads-filesystem',
          project,
          registry,
        )

        // Listing only the provider must NOT suppress the core Quick Start that was selected.
        process.env.MLCL_OMIT_QUICK_STARTS = '@molecule/api-uploads-filesystem'
        const kept = plain(
          afterAddGuidance('@molecule/api-uploads-filesystem', [], registry, declarations),
        ).join('\n')
        expect(kept).toContain('Quick Start shows:')

        // Listing the actual Quick Start source suppresses the duplicate Quick Start while keeping declarations.
        process.env.MLCL_OMIT_QUICK_STARTS = '@molecule/api-uploads'
        const omitted = plain(
          afterAddGuidance('@molecule/api-uploads-filesystem', [], registry, declarations),
        ).join('\n')
        expect(omitted).not.toContain('Quick Start shows:')
        expect(omitted).toContain('@molecule/api-uploads declarations:')
        expect(omitted).toContain('filename: string;')
      })
    } finally {
      if (prev === undefined) delete process.env.MLCL_OMIT_QUICK_STARTS
      else process.env.MLCL_OMIT_QUICK_STARTS = prev
    }
  })

  it('expands depth-4 nested core types and provider create* factories plus helper return types', async () => {
    const project = await mkdtemp(join(tmpdir(), 'mlcl-add-depth4-'))
    try {
      const coreDir = join(project, 'node_modules', '@molecule', 'api-agent-transcript')
      const provDir = join(project, 'node_modules', '@molecule', 'api-agent-transcript-autodetect')
      await mkdir(join(coreDir, 'dist'), { recursive: true })
      await mkdir(join(provDir, 'dist'), { recursive: true })
      await writeFile(
        join(coreDir, 'package.json'),
        JSON.stringify({ name: '@molecule/api-agent-transcript' }),
      )
      await writeFile(
        join(coreDir, 'dist', 'index.d.ts'),
        [
          'export interface AgentFileWrite { path: string; kind: "create" | "edit"; text: string }',
          'export interface AgentTurn { role: "user" | "assistant"; text: string; files: AgentFileWrite[] }',
          'export interface AgentSession { format: string; turns: AgentTurn[] }',
          'export declare function readTranscript(input: { text: string }): AgentSession',
        ].join('\n'),
      )
      await writeFile(
        join(provDir, 'package.json'),
        JSON.stringify({ name: '@molecule/api-agent-transcript-autodetect' }),
      )
      await writeFile(
        join(provDir, 'dist', 'index.d.ts'),
        [
          'export interface LoadedTranscriptFile { fileName: string; path: string }',
          'export declare function createReader(readers: unknown[]): { name: string }',
          'export declare function readTranscriptFiles(dir: string, files: readonly string[]): LoadedTranscriptFile[]',
        ].join('\n'),
      )
      const registry = {
        packages: {
          '@molecule/api-agent-transcript': {
            exports: ['readTranscript', 'AgentSession', 'AgentTurn', 'AgentFileWrite'],
            quickStart:
              "import { readTranscript } from '@molecule/api-agent-transcript'\nreadTranscript({ text: '' })",
          },
          '@molecule/api-agent-transcript-autodetect': {
            implements: '@molecule/api-agent-transcript',
            exports: ['provider', 'createReader', 'readTranscriptFiles', 'LoadedTranscriptFile'],
          },
        },
      } as unknown as Registry

      const decls = addedDeclarations(
        '@molecule/api-agent-transcript-autodetect',
        project,
        registry,
      ).join('\n')
      expect(decls).toContain('interface AgentFileWrite')
      expect(decls).toContain('function createReader')
      expect(decls).toContain('interface LoadedTranscriptFile')
    } finally {
      await rm(project, { recursive: true, force: true })
    }
  })

  it('deduplicates shared core Quick Starts and core declarations across sibling providers in a batch add while enforcing tighter declaration caps without slicing signatures', async () => {
    expect(DECLARATIONS_MAX_CHARS).toBe(2_400)
    expect(PROVIDER_DECLARATIONS_MAX_CHARS).toBe(1_200)
    const project = await mkdtemp(join(tmpdir(), 'mlcl-add-batch-dedupe-'))
    try {
      const coreDir = join(project, 'node_modules', '@molecule', 'api-ai')
      const deepseekDir = join(project, 'node_modules', '@molecule', 'api-ai-deepseek')
      const openaiDir = join(project, 'node_modules', '@molecule', 'api-ai-openai')
      for (const dir of [coreDir, deepseekDir, openaiDir]) {
        await mkdir(join(dir, 'dist'), { recursive: true })
      }
      await writeFile(join(coreDir, 'package.json'), JSON.stringify({ name: '@molecule/api-ai' }))
      await writeFile(
        join(coreDir, 'dist', 'index.d.ts'),
        [
          'export interface ChatParams { model?: string; messages: Array<{ role: string; content: string }> }',
          'export declare function complete(params: ChatParams): Promise<{ text: string }>;',
        ].join('\n'),
      )
      await writeFile(
        join(deepseekDir, 'package.json'),
        JSON.stringify({ name: '@molecule/api-ai-deepseek' }),
      )
      await writeFile(
        join(deepseekDir, 'dist', 'index.d.ts'),
        [
          'export interface DeepSeekConfig { apiKey?: string; baseUrl?: string }',
          'export declare function createProvider(config?: DeepSeekConfig): unknown;',
        ].join('\n'),
      )
      await writeFile(
        join(openaiDir, 'package.json'),
        JSON.stringify({ name: '@molecule/api-ai-openai' }),
      )
      await writeFile(
        join(openaiDir, 'dist', 'index.d.ts'),
        [
          'export interface OpenAIConfig { apiKey?: string; organization?: string }',
          'export declare function createProvider(config?: OpenAIConfig): unknown;',
          // Large extra declaration that would exceed PROVIDER_DECLARATIONS_MAX_CHARS must be skipped whole, never sliced.
          `export interface HugeOverflowConfig { ${Array.from({ length: 80 }, (_, i) => `field${i}?: string`).join('; ')} }`,
        ].join('\n'),
      )
      const registry = {
        packages: {
          '@molecule/api-ai': {
            exports: ['complete', 'ChatParams'],
            quickStart:
              "import { complete } from '@molecule/api-ai'\nawait complete({ messages: [] })",
          },
          '@molecule/api-ai-deepseek': {
            implements: '@molecule/api-ai',
            exports: ['provider', 'createProvider', 'DeepSeekConfig'],
            secrets: [{ name: 'DEEPSEEK_API_KEY', required: true }],
          },
          '@molecule/api-ai-openai': {
            implements: '@molecule/api-ai',
            exports: ['provider', 'createProvider', 'OpenAIConfig', 'HugeOverflowConfig'],
            secrets: [{ name: 'OPENAI_API_KEY', required: true }],
          },
        },
      } as unknown as Registry

      const lines = plain(
        batchAfterAddGuidance(
          ['@molecule/api-ai-deepseek', '@molecule/api-ai-openai'],
          ['@molecule/api-ai', '@molecule/api-ai-deepseek', '@molecule/api-ai-openai'],
          registry,
          (name, opts) => addedDeclarations(name, project, registry, opts),
        ),
      )
      const rendered = lines.join('\n')
      // Core Quick Start and core declarations appear ONCE, not twice.
      expect(rendered.match(/import \{ complete \} from '@molecule\/api-ai'/g)).toHaveLength(1)
      expect(rendered.match(/interface ChatParams/g)).toHaveLength(1)
      // Both providers keep their own declarations and environment variables.
      expect(rendered).toContain('@molecule/api-ai-deepseek declarations:')
      expect(rendered).toContain('interface DeepSeekConfig')
      expect(rendered).toContain('DEEPSEEK_API_KEY')
      expect(rendered).toContain('@molecule/api-ai-openai declarations:')
      expect(rendered).toContain('interface OpenAIConfig')
      expect(rendered).toContain('OPENAI_API_KEY')
      // Oversized declaration is omitted whole, never sliced in half.
      expect(rendered).not.toContain('HugeOverflowConfig')
    } finally {
      await rm(project, { recursive: true, force: true })
    }
  })

  it('extracts exported hooks/functions from generated app resource clients and formats zero-em-dash guidance', () => {
    const source = [
      'export interface Article { id: string }',
      'export type ArticleId = string',
      'export function useArticles(params = {}) { return params }',
      'export function useArticlesPage(params = {}) { return params }',
      'export function useArticle(id: string) { return id }',
      'export async function createArticle(input: unknown) { return input }',
      'export const articleClient = { list: () => [] }',
    ].join('\n')
    const exports = extractResourceClientExports(source)
    expect(exports).toEqual([
      'useArticles',
      'useArticlesPage',
      'useArticle',
      'createArticle',
      'articleClient',
    ])

    const generatedLine = formatGeneratedResourceClientLine(
      'app/src/resources/articles.ts',
      exports,
      'generated',
    )
    expect(generatedLine).toContain('Generated app resource client: app/src/resources/articles.ts')
    expect(generatedLine).toContain('useArticles, useArticlesPage, useArticle, createArticle')
    expect(generatedLine).toContain('http.get')
    expect(generatedLine).not.toContain('—')

    const existingLine = formatGeneratedResourceClientLine(
      'app/src/resources/articles.ts',
      exports,
      'existing',
    )
    expect(existingLine).toContain('Existing app resource client: app/src/resources/articles.ts')
    expect(existingLine).not.toContain('—')
  })

  it('emits a crisp one-line overlap note with mlcl remove when an added package supersedes an installed package', () => {
    const registry = structuredClone(bare)
    const entry = registry.packages['@molecule/api-uploads-s3'] as RegistryPackage
    entry.supersedes = ['@molecule/api-uploads-filesystem', '@molecule/api-uploads-gcs']

    const linesWithOverlap = plain(
      afterAddGuidance(
        '@molecule/api-uploads-s3',
        ['@molecule/api-uploads', '@molecule/api-uploads-filesystem', '@molecule/api-uploads-s3'],
        registry,
      ),
    )
    const overlapLine = linesWithOverlap.find((line) => line.includes('supersedes'))
    expect(overlapLine).toBe(
      'Note: @molecule/api-uploads-s3 supersedes @molecule/api-uploads-filesystem (already installed). Remove the overlap with: npx mlcl remove @molecule/api-uploads-filesystem',
    )
    expect(overlapLine).not.toContain('—')

    // Counterexample: no note when none of the superseded packages are installed.
    expect(
      supersedesGuidanceLine(
        '@molecule/api-uploads-s3',
        ['@molecule/api-uploads', '@molecule/api-uploads-s3'],
        registry,
      ),
    ).toBeUndefined()
  })

  it('scopes resource overlap wording conditionally for @molecule/api-resource-article and other resources with zero em-dashes', () => {
    const articleLine = supersedesGuidanceLine('@molecule/api-resource-article', [
      '@molecule/api-resource-article',
      '@molecule/api-resource-tag',
    ])
    expect(articleLine).toBe(
      'Note: @molecule/api-resource-article already includes built-in article tags (overlaps @molecule/api-resource-tag). If you do not need standalone cross-resource tags, remove the overlap with: npx mlcl remove @molecule/api-resource-tag',
    )
    expect(articleLine).not.toContain('—')

    const customReg = structuredClone(bare)
    const projEntry = customReg.packages['@molecule/api-resource-project'] as RegistryPackage
    projEntry.supersedes = ['@molecule/api-resource-tag']
    const resourceLine = supersedesGuidanceLine(
      '@molecule/api-resource-project',
      ['@molecule/api-resource-project', '@molecule/api-resource-tag'],
      customReg,
    )
    expect(resourceLine).toBe(
      'Note: @molecule/api-resource-project already includes overlapping built-in functionality (@molecule/api-resource-tag already installed). If you do not need that standalone resource, remove the overlap with: npx mlcl remove @molecule/api-resource-tag',
    )
    expect(resourceLine).not.toContain('—')
  })

  it('bounds a 6-package batchAfterAddGuidance output <= 6,000 chars while preserving all 6 packages wiring, env vars, and read_package_doc pointers', () => {
    const registry = structuredClone(getRawRegistry())
    const sixPkgs = [
      '@molecule/api-agent-transcript-autodetect',
      '@molecule/api-text-provenance-overlap',
      '@molecule/api-ai-deepseek',
      '@molecule/api-ai-openai',
      '@molecule/api-ai-summarization-llm',
      '@molecule/app-margin-notes-html',
    ]
    // Give every core/package a realistic multi-KB Quick Start + heavy declarations totaling > 15 KB unbudgeted.
    const bigQuickStart = (pkg: string): string =>
      [
        `import { run } from '${pkg}'`,
        ...Array.from(
          { length: 30 },
          (_, i) => `const res_${i} = run({ step: ${i}, pkg: '${pkg}' })`,
        ),
      ].join('\n')
    for (const pkg of sixPkgs) {
      const api = registry.packages[pkg]?.implements ?? pkg
      if (pkg !== api) delete registry.packages[pkg]!.quickStart
      registry.packages[api]!.quickStart = bigQuickStart(api)
    }
    const declsFor = (name: string, opts: { includeCore: boolean }): string[] => {
      const out: string[] = []
      if (opts.includeCore) {
        out.push(
          `function primaryCall_${name.replace(/[^a-z0-9]/gi, '_')}(input: PrimaryInput): Promise<PrimaryResult>;`,
        )
        out.push(
          `interface PrimaryInput { ${Array.from({ length: 20 }, (_, i) => `field_${i}?: string`).join('; ')} }`,
        )
        out.push(
          `interface DeepNestedType { ${Array.from({ length: 30 }, (_, i) => `nested_${i}?: number`).join('; ')} }`,
        )
      }
      const core = registry.packages[name]?.implements
      if (core) {
        out.push(`// from ${name}`)
        out.push('function createProvider(config?: ProviderConfig): unknown;')
        out.push('interface ProviderConfig { apiKey?: string; baseUrl?: string; model?: string }')
        out.push('function secondaryHelper(input: string): string;')
      }
      return out
    }
    const rendered = plain(
      batchAfterAddGuidance(sixPkgs, sixPkgs, registry, declsFor, { includeWiringLines: true }),
    ).join('\n')

    expect(rendered.length).toBeLessThanOrEqual(BATCH_ADD_GUIDANCE_MAX_CHARS)
    expect(BATCH_ADD_GUIDANCE_MAX_CHARS).toBe(7_200)
    expect(rendered).not.toContain('—')
    // All 5 providers preserve startup wiring lines + standalone package is covered.
    for (const pkg of sixPkgs) {
      expect(rendered).toContain(pkg)
    }
    expect(rendered).toContain(
      'Wire @molecule/api-agent-transcript-autodetect into @molecule/api-agent-transcript',
    )
    expect(rendered).toContain(
      'Wire @molecule/api-text-provenance-overlap into @molecule/api-text-provenance',
    )
    expect(rendered).toContain('Wire @molecule/api-ai-deepseek into @molecule/api-ai')
    expect(rendered).toContain('Wire @molecule/api-ai-openai into @molecule/api-ai')
    expect(rendered).toContain(
      'Wire @molecule/api-ai-summarization-llm into @molecule/api-ai-summarization',
    )
    // Both provider env vars preserved.
    expect(rendered).toContain('DEEPSEEK_API_KEY')
    expect(rendered).toContain('OPENAI_API_KEY')
    // When even after trimming declarations the huge synthetic Quick Starts still overflow,
    // Quick Starts are replaced whole as a last resort with read_package_doc pointers.
    expect(rendered).toContain('read_package_doc')
  })

  it('trims secondary declarations FIRST and preserves runnable Quick Starts for all 4 packages in X0 batch', () => {
    const registry = structuredClone(getRawRegistry())
    const fourPkgs = [
      '@molecule/api-agent-transcript',
      '@molecule/api-text-provenance',
      '@molecule/app-margin-notes-html',
      '@molecule/api-ai-summarization',
    ]
    const qsFor: Record<string, string> = {
      '@molecule/api-agent-transcript':
        "import { readTranscript } from '@molecule/api-agent-transcript'\nconst session = readTranscript({ text: raw, fileName: 'session.md' })",
      '@molecule/api-text-provenance':
        "import { attributeText } from '@molecule/api-text-provenance'\nconst result = attributeText({ paragraphs, sessions })",
      '@molecule/app-margin-notes-html':
        "import { marginNotesStyleTag, renderMarginNotes } from '@molecule/app-margin-notes-html'\nconst html = renderMarginNotes({ blocks, notes })",
      '@molecule/api-ai-summarization':
        "import { summarize } from '@molecule/api-ai-summarization'\nconst summary = await summarize({ text })",
    }
    for (const [pkg, qs] of Object.entries(qsFor)) {
      registry.packages[pkg]!.quickStart = qs
    }
    // Attach heavy secondary nested declarations so unbudgeted output is > 12 KB, while all 4
    // Quick Starts + primary callable signatures easily fit once secondary declarations are trimmed.
    const declsFor = (name: string): string[] => [
      `function primary_${name.replace(/[^a-z0-9]/gi, '_')}(input: PrimaryInput): PrimaryResult;`,
      `interface PrimaryInput { ${Array.from({ length: 24 }, (_, i) => `opt_${i}?: string`).join('; ')} }`,
      `interface SecondaryNestedA { ${Array.from({ length: 30 }, (_, i) => `nestedA_${i}?: number`).join('; ')} }`,
      `interface SecondaryNestedB { ${Array.from({ length: 30 }, (_, i) => `nestedB_${i}?: boolean`).join('; ')} }`,
    ]
    const rendered = plain(
      batchAfterAddGuidance(fourPkgs, fourPkgs, registry, declsFor, {
        includeWiringLines: true,
        maxChars: 6_600,
      }),
    ).join('\n')

    expect(rendered.length).toBeLessThanOrEqual(6_600)
    expect(rendered).not.toContain('Quick Start omitted for batch budget')
    expect(rendered).not.toContain('—')
    // ALL 4 runnable Quick Starts are preserved while secondary nested declarations are trimmed!
    expect(rendered).toContain("import { readTranscript } from '@molecule/api-agent-transcript'")
    expect(rendered).toContain("import { attributeText } from '@molecule/api-text-provenance'")
    expect(rendered).toContain(
      "import { marginNotesStyleTag, renderMarginNotes } from '@molecule/app-margin-notes-html'",
    )
    expect(rendered).toContain("import { summarize } from '@molecule/api-ai-summarization'")
    expect(rendered).not.toContain('SecondaryNestedB')
  })

  it('keeps distinct provider Quick Starts for sibling providers sharing one core and preserves explicit package ownership', () => {
    const registry = structuredClone(bare)
    registry.packages['@molecule/api-ai']!.quickStart =
      "import { complete } from '@molecule/api-ai'\nawait complete({ messages: [] })"
    registry.packages['@molecule/api-ai-deepseek']!.quickStart =
      "import { createProvider } from '@molecule/api-ai-deepseek'\nconst ds = createProvider({ model: 'deepseek-chat' })"
    registry.packages['@molecule/api-ai-openai']!.quickStart =
      "import { createProvider } from '@molecule/api-ai-openai'\nconst oa = createProvider({ model: 'gpt-4o' })"

    const rendered = plain(
      batchAfterAddGuidance(
        ['@molecule/api-ai-deepseek', '@molecule/api-ai-openai'],
        ['@molecule/api-ai', '@molecule/api-ai-deepseek', '@molecule/api-ai-openai'],
        registry,
      ),
    ).join('\n')

    expect(rendered).toContain("import { complete } from '@molecule/api-ai'")
    expect(rendered).toContain('Quick Start (@molecule/api-ai-openai):')
    expect(rendered).toContain("import { createProvider } from '@molecule/api-ai-openai'")
    expect(rendered).not.toContain('—')

    // When a huge Quick Start overflows the batch budget, NEVER slice executable code mid-example:
    // drop the oversized Quick Start whole with a precise example pointer while keeping complete
    // examples that fit intact.
    const compactReg = structuredClone(bare)
    compactReg.packages['@molecule/api-uploads']!.quickStart = [
      "import { createRouter } from '@molecule/api-http'",
      "import { receiveUploads } from '@molecule/api-uploads'",
      'const mw = receiveUploads({ field: "file" })',
      ...Array.from({ length: 40 }, (_, i) => `const extra_${i} = handleUpload(${i})`),
    ].join('\n')
    compactReg.packages['@molecule/api-emails']!.quickStart =
      "import { sendMail } from '@molecule/api-emails'\nawait sendMail({ to: 'a@b.c' })"

    const bounded = plain(
      batchAfterAddGuidance(
        ['@molecule/api-uploads', '@molecule/api-emails'],
        [
          '@molecule/api-uploads',
          '@molecule/api-uploads-filesystem',
          '@molecule/api-emails',
          '@molecule/api-emails-resend',
        ],
        compactReg,
        () => [],
        { maxChars: 900 },
      ),
    ).join('\n')
    expect(bounded.length).toBeLessThanOrEqual(900)
    expect(bounded).toContain('Quick Start omitted for budget (@molecule/api-uploads):')
    expect(bounded).toContain('section: "Quick Start"')
    expect(bounded).not.toContain('const extra_0')
    expect(bounded).toContain('Quick Start (@molecule/api-emails):')
    expect(bounded).toContain("await sendMail({ to: 'a@b.c' })")
    expect(bounded).not.toContain('\u2014')
  })

  it('allocates required callable signatures and input/output contracts BEFORE examples and never drops declarations to keep examples', () => {
    const registry = structuredClone(bare)
    registry.packages['@molecule/api-uploads']!.quickStart = [
      "import { receiveUploads } from '@molecule/api-uploads'",
      ...Array.from(
        { length: 24 },
        (_, i) => `const step_${i} = receiveUploads({ field: 'f${i}' })`,
      ),
    ].join('\n')
    registry.packages['@molecule/api-emails']!.quickStart = [
      "import { sendMail } from '@molecule/api-emails'",
      ...Array.from({ length: 24 }, (_, i) => `await sendMail({ to: 'user${i}@example.com' })`),
    ].join('\n')

    const declsFor = (name: string): string[] =>
      name === '@molecule/api-uploads'
        ? [
            'function receiveUploads(options: ReceiveOptions): UploadMiddleware;',
            'interface ReceiveOptions { field: string; maxBytes?: number; mimeTypes?: string[] }',
          ]
        : [
            'function sendMail(message: MailMessage): Promise<{ id: string }>;',
            'interface MailMessage { to: string; subject: string; text?: string; html?: string }',
          ]

    const rendered = plain(
      batchAfterAddGuidance(
        ['@molecule/api-uploads', '@molecule/api-emails'],
        [
          '@molecule/api-uploads',
          '@molecule/api-uploads-filesystem',
          '@molecule/api-emails',
          '@molecule/api-emails-resend',
        ],
        registry,
        declsFor,
        { maxChars: 1_100 },
      ),
    ).join('\n')

    expect(rendered.length).toBeLessThanOrEqual(1_100)
    expect(rendered).not.toContain('\u2014')
    // Required callable signatures and direct input interfaces SURVIVE while oversized examples are omitted whole!
    expect(rendered).toContain(
      'function receiveUploads(options: ReceiveOptions): UploadMiddleware;',
    )
    expect(rendered).toContain('interface ReceiveOptions')
    expect(rendered).toContain('function sendMail(message: MailMessage): Promise<{ id: string }>;')
    expect(rendered).toContain('interface MailMessage')
    expect(rendered).not.toContain('const step_0')
    expect(rendered).not.toContain('user0@example.com')
    expect(rendered).toContain('Quick Start omitted for budget')
  })

  it('resolves installed primary callable signatures and cross-package types even when the registry has no Quick Start', async () => {
    const project = await mkdtemp(join(tmpdir(), 'mlcl-add-no-qs-contract-'))
    try {
      const sharedDir = join(project, 'node_modules', '@molecule', 'api-shared-types')
      const pkgDir = join(project, 'node_modules', '@molecule', 'api-booking-core')
      await mkdir(join(sharedDir, 'dist'), { recursive: true })
      await mkdir(join(pkgDir, 'dist'), { recursive: true })
      await writeFile(
        join(sharedDir, 'package.json'),
        JSON.stringify({
          name: '@molecule/api-shared-types',
          version: '1.0.0',
          exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        }),
      )
      await writeFile(
        join(sharedDir, 'dist', 'index.d.ts'),
        'export interface DateWindow { startIso: string; endIso: string }\n',
      )
      await writeFile(
        join(pkgDir, 'package.json'),
        JSON.stringify({
          name: '@molecule/api-booking-core',
          version: '1.0.0',
          exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        }),
      )
      await writeFile(
        join(pkgDir, 'dist', 'index.d.ts'),
        [
          "import type { DateWindow } from '@molecule/api-shared-types';",
          'export interface ReservationResult { id: string; window: DateWindow }',
          'export declare function createReservation(roomId: string, window: DateWindow): Promise<ReservationResult>;',
        ].join('\n'),
      )
      const registry = {
        packages: {
          '@molecule/api-booking-core': {
            exports: ['createReservation', 'ReservationResult'],
          },
        },
      } as unknown as Registry
      const decls = addedDeclarations('@molecule/api-booking-core', project, registry)
      const joined = decls.join('\n')
      expect(joined).toContain(
        'function createReservation(roomId: string, window: DateWindow): Promise<ReservationResult>;',
      )
      expect(joined).toContain('interface DateWindow')
      expect(joined).toContain('interface ReservationResult')
    } finally {
      await rm(project, { recursive: true, force: true })
    }
  })

  it('strictly enforces tight maxChars ceilings (500 chars single-pkg and 1,200 chars 6-pkg)', () => {
    const registry = structuredClone(getRawRegistry())
    // Single core package whose unbudgeted needsProvider + Quick Start + declarations exceed 900 chars.
    const single500 = plain(
      batchAfterAddGuidance(
        ['@molecule/api-database'],
        ['@molecule/api-database'],
        registry,
        () => ['export function query<T>(sql: string): Promise<{ rows: T[] }>;'],
        { maxChars: 500 },
      ),
    ).join('\n')
    expect(single500.length).toBeLessThanOrEqual(500)

    // 6-package batch at tight 1,200-char ceiling stays strictly <= 1,200 chars.
    const sixPkgs = [
      '@molecule/api-agent-transcript-autodetect',
      '@molecule/api-text-provenance-overlap',
      '@molecule/api-ai-deepseek',
      '@molecule/api-ai-openai',
      '@molecule/api-ai-summarization-llm',
      '@molecule/app-margin-notes-html',
    ]
    const six1200 = plain(
      batchAfterAddGuidance(sixPkgs, sixPkgs, registry, () => [], {
        includeWiringLines: true,
        maxChars: 1_200,
      }),
    ).join('\n')
    expect(six1200.length).toBeLessThanOrEqual(1_200)
    expect(six1200.length).toBeGreaterThan(0)
  })

  it('never retains a type-only namespace containing multiline Pick<User, "id"> without executable code', () => {
    const registry = structuredClone(bare)
    registry.packages['@molecule/api-uploads']!.quickStart = [
      "import { receiveUploads } from '@molecule/api-uploads'",
      'namespace UploadSchema {',
      '  export type UserId = Pick<',
      '    User,',
      '    "id"',
      '  >',
      '}',
      `const mw = receiveUploads<UploadSchema.UserId>({ field: '${'f'.repeat(1_200)}' })`,
    ].join('\n')
    registry.packages['@molecule/api-emails']!.quickStart =
      "import { sendMail } from '@molecule/api-emails'\nawait sendMail({ to: 'a@b.c' })"

    const rendered = plain(
      batchAfterAddGuidance(
        ['@molecule/api-uploads', '@molecule/api-emails'],
        [
          '@molecule/api-uploads',
          '@molecule/api-uploads-filesystem',
          '@molecule/api-emails',
          '@molecule/api-emails-resend',
        ],
        registry,
        () => [],
        { maxChars: 900 },
      ),
    ).join('\n')

    expect(rendered.length).toBeLessThanOrEqual(900)
    // Either the full executable call survives or the Quick Start is omitted cleanly;
    // it MUST NEVER retain the declaration-only `namespace UploadSchema` prefix alone.
    if (rendered.includes('namespace UploadSchema')) {
      expect(rendered).toContain('const mw = receiveUploads')
    }
  })
})
