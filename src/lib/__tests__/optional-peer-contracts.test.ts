// @vitest-environment node
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { renderPackageContract } from '../package-contract-renderer.js'
import {
  clearPackageContractCache,
  resolvePackageContract,
  resolvePackageTypesView,
} from '../package-contract-resolver.js'

const tempDirs: string[] = []
const MLCL_ROOT = path.resolve(import.meta.dirname, '..', '..', '..')
const WORKSPACE_ROOT = path.resolve(MLCL_ROOT, '..')

function makeWorkspace(prefix = 'mlcl-w39-comp-'): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

function installFixturePkg(ws: string, pkgName: string, files: Record<string, string>): string {
  const pkgDir = path.join(ws, 'node_modules', ...pkgName.split('/'))
  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(pkgDir, rel)
    fs.mkdirSync(path.dirname(abs), { recursive: true })
    fs.writeFileSync(abs, content, 'utf8')
  }
  return pkgDir
}

afterEach(() => {
  clearPackageContractCache()
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

describe('W39-02: entry-specific companion discovery and optional-peer contracts', () => {
  it('validates molecule.contracts[subpath].companions, checks workspace install state, isolates root vs subpaths, and invalidates digest when installed', () => {
    const ws = makeWorkspace()

    installFixturePkg(ws, '@acme/media-pipeline', {
      'package.json': JSON.stringify({
        name: '@acme/media-pipeline',
        version: '2.0.0',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './pipeline': { types: './dist/pipeline.d.ts', import: './dist/pipeline.js' },
          './extras': { types: './dist/extras.d.ts', import: './dist/extras.js' },
        },
        peerDependencies: {
          '@acme/image-sharp': '^1.0.0',
          '@acme/video-ffmpeg': '^1.0.0',
          '@acme/audio-wave': '^1.0.0',
          '@acme/unused-peer-a': '^1.0.0',
          '@acme/unused-peer-b': '^1.0.0',
        },
        peerDependenciesMeta: {
          '@acme/image-sharp': { optional: true },
          '@acme/video-ffmpeg': { optional: true },
          '@acme/audio-wave': { optional: true },
          '@acme/unused-peer-a': { optional: true },
          '@acme/unused-peer-b': { optional: true },
        },
        molecule: {
          contracts: {
            './pipeline': {
              symbols: ['createMediaPipeline', 'runMediaStage'],
              companions: [
                {
                  package: '@acme/image-sharp',
                  when: 'Image resizing and thumbnail generation',
                },
                {
                  package: '@acme/video-ffmpeg',
                  when: 'Video transcoding and frame extraction',
                },
                {
                  package: '@acme/not-in-manifest',
                  when: 'Unlisted bogus package that must be rejected by validator',
                },
              ],
            },
            './extras': {
              companions: [
                {
                  package: '@acme/audio-wave',
                  when: 'Waveform peak rendering for audio clips',
                },
              ],
            },
          },
        },
      }),
      'dist/index.d.ts': [
        'export interface CoreMediaItem { id: string; url: string; }',
        'export declare function normalizeMediaUrl(url: string): string;',
      ].join('\n'),
      'dist/pipeline.d.ts': [
        'export interface PipelineOptions { concurrency?: number; }',
        'export declare function createMediaPipeline(options?: PipelineOptions): { run: () => Promise<void> };',
        'export declare function runMediaStage(id: string): Promise<void>;',
        'export declare function createFixtureMediaDriver(): { run: () => Promise<void> };',
      ].join('\n'),
      'dist/extras.d.ts': [
        'export declare function renderAudioWaveform(src: string): Promise<string>;',
      ].join('\n'),
    })

    // Install ONLY @acme/image-sharp initially; leave @acme/video-ffmpeg and @acme/audio-wave uninstalled.
    installFixturePkg(ws, '@acme/image-sharp', {
      'package.json': JSON.stringify({ name: '@acme/image-sharp', version: '1.2.3' }),
    })

    // 1. Root `.` stays strictly distinct: zero ./pipeline or ./extras companions leak onto root.
    const rootContract = resolvePackageContract({ name: '@acme/media-pipeline' }, { fromDir: ws })
    expect(rootContract.companions ?? []).toEqual([])
    const rootRendered = renderPackageContract(rootContract, { toolStyle: 'mcp' })
    expect(rootRendered).not.toContain('Companions')
    expect(rootRendered).not.toContain('@acme/image-sharp')
    expect(rootRendered).not.toContain('@acme/video-ffmpeg')

    // 2. `./pipeline` surfaces ONLY the 2 validated companions, rejects `@acme/not-in-manifest`,
    //    excludes unrelated optional peers, and offers `add_package` ONLY for missing `@acme/video-ffmpeg`.
    const pipeContract = resolvePackageContract(
      { name: '@acme/media-pipeline', subpath: './pipeline' },
      { fromDir: ws },
    )
    expect(pipeContract.companions?.map((c) => c.packageName)).toEqual([
      '@acme/image-sharp',
      '@acme/video-ffmpeg',
    ])
    expect(pipeContract.companions?.[0]?.installed).toBe(true)
    expect(pipeContract.companions?.[0]?.installedVersion).toBe('1.2.3')
    expect(pipeContract.companions?.[0]?.installSuggested).toBeUndefined()
    expect(pipeContract.companions?.[1]?.installed).toBe(false)
    expect(pipeContract.companions?.[1]?.installSuggested).toBe(true)
    // Curated subpath symbols exclude testing fixture `createFixtureMediaDriver` on bare reads.
    expect(pipeContract.symbols.map((s) => s.name)).toEqual([
      'createMediaPipeline',
      'runMediaStage',
    ])

    const pipeRendered = renderPackageContract(pipeContract, { toolStyle: 'mcp' })
    expect(pipeRendered).toContain('`@acme/image-sharp` [installed@1.2.3]')
    expect(pipeRendered).toContain('`@acme/video-ffmpeg` [not installed]')
    expect(pipeRendered).toContain('add_package({ name: "@acme/video-ffmpeg" })')
    expect(pipeRendered).not.toContain('@acme/not-in-manifest')
    expect(pipeRendered).not.toContain('@acme/unused-peer-a')
    expect(pipeRendered).not.toContain('@acme/audio-wave')
    expect(pipeRendered).not.toContain('\u2014')

    const pipeCliRendered = renderPackageContract(pipeContract, { toolStyle: 'cli' })
    expect(pipeCliRendered).toContain('mlcl add @acme/video-ffmpeg')

    // Also surfaced on `view: "types"`.
    const pipeTypes = resolvePackageTypesView(
      { name: '@acme/media-pipeline', subpath: './pipeline', toolStyle: 'mcp' },
      { fromDir: ws },
    )
    expect(pipeTypes.doc).toContain('@acme/image-sharp')
    expect(pipeTypes.doc).toContain('@acme/video-ffmpeg')
    expect(pipeTypes.doc).toContain('add_package({ name: "@acme/video-ffmpeg" })')

    // 3. `./extras` stays strictly distinct from `./pipeline`.
    const extrasContract = resolvePackageContract(
      { name: '@acme/media-pipeline', subpath: './extras' },
      { fromDir: ws },
    )
    expect(extrasContract.companions?.map((c) => c.packageName)).toEqual(['@acme/audio-wave'])

    // 4. Installing `@acme/video-ffmpeg` updates status, removes `add_package`, and changes contentDigest.
    const digestBefore = pipeContract.contentDigest
    installFixturePkg(ws, '@acme/video-ffmpeg', {
      'package.json': JSON.stringify({ name: '@acme/video-ffmpeg', version: '1.4.0' }),
    })
    const pipeAfterInstall = resolvePackageContract(
      { name: '@acme/media-pipeline', subpath: './pipeline' },
      { fromDir: ws },
    )
    expect(pipeAfterInstall.contentDigest).not.toBe(digestBefore)
    expect(pipeAfterInstall.companions?.every((c) => c.installed)).toBe(true)
    const renderedAfter = renderPackageContract(pipeAfterInstall, { toolStyle: 'mcp' })
    expect(renderedAfter).toContain('`@acme/video-ffmpeg` [installed@1.4.0]')
    expect(renderedAfter).not.toContain('add_package(')
  })

  it('discovers optional peers from .d.ts adapter JSDoc, @companion tags, and static imports without dumping unrelated optional peers', () => {
    const ws = makeWorkspace()

    const unrelatedPeers: Record<string, string> = {}
    const unrelatedPeerMeta: Record<string, { optional: boolean }> = {}
    for (let i = 1; i <= 18; i++) {
      unrelatedPeers[`@acme/unrelated-peer-${i}`] = '^1.0.0'
      unrelatedPeerMeta[`@acme/unrelated-peer-${i}`] = { optional: true }
    }

    installFixturePkg(ws, '@acme/orchestrator', {
      'package.json': JSON.stringify({
        name: '@acme/orchestrator',
        version: '1.0.0',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './workflow': { types: './dist/workflow.d.ts', import: './dist/workflow.js' },
          './icons': { types: './dist/icons.d.ts', import: './dist/icons.js' },
        },
        peerDependencies: {
          '@acme/required-core': '^1.0.0',
          '@acme/markdown-adapter': '^1.0.0',
          '@acme/search-indexer': '^1.0.0',
          '@acme/icon-pack': '^1.0.0',
          ...unrelatedPeers,
        },
        peerDependenciesMeta: {
          '@acme/markdown-adapter': { optional: true },
          '@acme/search-indexer': { optional: true },
          '@acme/icon-pack': { optional: true },
          ...unrelatedPeerMeta,
        },
      }),
      'dist/index.d.ts': [
        'export interface CoreConfig { baseUrl: string; }',
        'export declare function initCore(cfg: CoreConfig): void;',
      ].join('\n'),
      'dist/workflow.d.ts': [
        '/**',
        ' * Publishing workflow entry.',
        ' * @companion @acme/search-indexer Full-text search index generation after build',
        ' * @companion @acme/fake-nonexistent Must be ignored because not in manifest',
        ' */',
        'export interface WorkflowAdapters {',
        '  /** Optional markdown renderer; lazily loads `@acme/markdown-adapter` when omitted. */',
        '  markdown?: (input: string) => string;',
        '  /** Uses `@acme/required-core` required peer contract (not an optional companion). */',
        '  core?: unknown;',
        '}',
        'export interface WorkflowOptions { adapters?: WorkflowAdapters; }',
        'export declare function runWorkflow(options?: WorkflowOptions): Promise<void>;',
        'export declare function createFixtureWorkflow(): Promise<void>;',
      ].join('\n'),
      'dist/icons.d.ts': [
        '/** Icon wrapper components backed by @acme/icon-pack. */',
        "import type { IconName } from '@acme/icon-pack';",
        'export declare function renderIcon(name: IconName): string;',
      ].join('\n'),
    })

    // Root `.` discovers zero optional peers (never dumps the 21 optional peers).
    const rootContract = resolvePackageContract({ name: '@acme/orchestrator' }, { fromDir: ws })
    expect(rootContract.companions ?? []).toEqual([])

    // `./workflow` discovers ONLY `@acme/search-indexer` (from @companion) and `@acme/markdown-adapter`
    // (from adapter property JSDoc before comment stripping). Rejects fake package, unrelated 18 peers,
    // and required peer `@acme/required-core`.
    const wfContract = resolvePackageContract(
      { name: '@acme/orchestrator', subpath: './workflow' },
      { fromDir: ws },
    )
    const wfNames = (wfContract.companions ?? []).map((c) => c.packageName)
    expect(wfNames).toEqual(['@acme/search-indexer', '@acme/markdown-adapter'])
    expect(wfNames).not.toContain('@acme/required-core')
    expect(wfNames).not.toContain('@acme/fake-nonexistent')
    expect(wfNames).not.toContain('@acme/unrelated-peer-1')

    // Targeted standalone testing fixture hides irrelevant orchestrator companion recommendations.
    const fixtureContract = resolvePackageContract(
      { name: '@acme/orchestrator', subpath: './workflow', symbols: ['createFixtureWorkflow'] },
      { fromDir: ws },
    )
    expect(fixtureContract.companions ?? []).toEqual([])

    // `./icons` discovers statically imported optional peer `@acme/icon-pack`.
    const iconsContract = resolvePackageContract(
      { name: '@acme/orchestrator', subpath: './icons' },
      { fromDir: ws },
    )
    expect(iconsContract.companions?.map((c) => c.packageName)).toEqual(['@acme/icon-pack'])
  })

  it('resolves accurate entry-specific companions on real installed Molecule packages without dumping unrelated peers', () => {
    const hasStaticSite = fs.existsSync(
      path.join(WORKSPACE_ROOT, 'node_modules', '@molecule', 'api-static-site', 'package.json'),
    )
    if (hasStaticSite) {
      const annotated = resolvePackageContract(
        { name: '@molecule/api-static-site', subpath: './annotated' },
        { fromDir: WORKSPACE_ROOT },
      )
      const compNames = (annotated.companions ?? []).map((c) => c.packageName)
      expect(compNames).toEqual([
        '@molecule/api-ai-summarization-llm',
        '@molecule/app-margin-notes-html',
        '@molecule/api-agent-transcript-autodetect',
        '@molecule/app-markdown-marked',
        '@molecule/api-text-provenance',
      ])
      expect(compNames).not.toContain('@molecule/api-text-provenance-overlap')
      expect(compNames).not.toContain('@molecule/api-sitemap-xml')

      // Root `.` of `@molecule/api-static-site` remains strictly distinct from `./annotated`.
      const rootStatic = resolvePackageContract(
        { name: '@molecule/api-static-site' },
        { fromDir: WORKSPACE_ROOT },
      )
      expect(rootStatic.companions ?? []).toEqual([])

      // Primary orchestrator `createAnnotatedSiteHooks` retains all 5 companions.
      const hooksContract = resolvePackageContract(
        {
          name: '@molecule/api-static-site',
          subpath: './annotated',
          symbols: ['createAnnotatedSiteHooks'],
        },
        { fromDir: WORKSPACE_ROOT },
      )
      expect((hooksContract.companions ?? []).map((c) => c.packageName)).toEqual([
        '@molecule/api-ai-summarization-llm',
        '@molecule/app-margin-notes-html',
        '@molecule/api-agent-transcript-autodetect',
        '@molecule/app-markdown-marked',
        '@molecule/api-text-provenance',
      ])

      // Leaf helpers `groupBlocksIntoSections`, `createMemorySummaryCache`, and
      // `createFixtureSummarizer` exclude unrelated companions AND strip pure companion-list prose
      // guarantees in both `contract` and `types` views.
      for (const leafSym of [
        'groupBlocksIntoSections',
        'createMemorySummaryCache',
        'createFixtureSummarizer',
      ]) {
        const leafContract = resolvePackageContract(
          {
            name: '@molecule/api-static-site',
            subpath: './annotated',
            symbols: [leafSym],
          },
          { fromDir: WORKSPACE_ROOT },
        )
        expect(leafContract.companions ?? [], `${leafSym} structured companions`).toEqual([])
        const leafRendered = renderPackageContract(leafContract, { toolStyle: 'mcp' })
        expect(leafRendered, `${leafSym} no Companions header`).not.toContain('Companions:')
        expect(leafRendered, `${leafSym} no Optional peers prose`).not.toContain(
          'Optional peers for ./annotated',
        )
        expect(leafRendered, `${leafSym} no unrelated margin-notes companion`).not.toContain(
          '@molecule/app-margin-notes-html',
        )
        expect(leafRendered, `${leafSym} no unrelated transcript companion`).not.toContain(
          '@molecule/api-agent-transcript-autodetect',
        )

        const leafTypes = resolvePackageTypesView(
          {
            name: '@molecule/api-static-site',
            subpath: './annotated',
            symbols: [leafSym],
            toolStyle: 'mcp',
          },
          { fromDir: WORKSPACE_ROOT },
        )
        expect(leafTypes.doc, `${leafSym} types no Companions`).not.toContain('Companions:')
        expect(leafTypes.doc, `${leafSym} types no Optional peers prose`).not.toContain(
          'Optional peers for ./annotated',
        )
        expect(leafTypes.doc, `${leafSym} types no unrelated margin-notes`).not.toContain(
          '@molecule/app-margin-notes-html',
        )
      }
    }

    // Large bond bundle with 20+ optional peers MUST NOT dump unrelated optional peers onto root `.`.
    const hasDefaultBonds = fs.existsSync(
      path.join(
        WORKSPACE_ROOT,
        'node_modules',
        '@molecule',
        'app-bonds-default-react',
        'package.json',
      ),
    )
    if (hasDefaultBonds) {
      const bonds = resolvePackageContract(
        { name: '@molecule/app-bonds-default-react' },
        { fromDir: WORKSPACE_ROOT },
      )
      expect(bonds.companions ?? []).toEqual([])
    }

    // Subpath static-import companion discovery on `@molecule/app-react-ui-kit-components/icons`.
    const hasUiKit = fs.existsSync(
      path.join(
        WORKSPACE_ROOT,
        'node_modules',
        '@molecule',
        'app-react-ui-kit-components',
        'package.json',
      ),
    )
    if (hasUiKit) {
      const icons = resolvePackageContract(
        { name: '@molecule/app-react-ui-kit-components', subpath: './icons' },
        { fromDir: WORKSPACE_ROOT },
      )
      expect(icons.companions?.map((c) => c.packageName)).toContain('@molecule/app-icons')
    }

    // Required peer `@molecule/api-ai` on `@molecule/api-ai-summarization-llm` is NOT surfaced as an optional companion.
    const hasLlm = fs.existsSync(
      path.join(
        WORKSPACE_ROOT,
        'node_modules',
        '@molecule',
        'api-ai-summarization-llm',
        'package.json',
      ),
    )
    if (hasLlm) {
      const llm = resolvePackageContract(
        { name: '@molecule/api-ai-summarization-llm' },
        { fromDir: WORKSPACE_ROOT },
      )
      expect(llm.companions ?? []).toEqual([])
    }
  })

  it('distinguishes explicit orchestrationSymbols and forSymbols from pure leaf helpers and strips companion-list prose when excluded', () => {
    const ws = makeWorkspace('mlcl-w39-orch-')

    installFixturePkg(ws, '@acme/publishing', {
      'package.json': JSON.stringify({
        name: '@acme/publishing',
        version: '1.0.0',
        exports: {
          './pipeline': { types: './dist/pipeline.d.ts', import: './dist/pipeline.js' },
        },
        peerDependencies: {
          '@acme/pdf-engine': '^1.0.0',
          '@acme/search-engine': '^1.0.0',
        },
        peerDependenciesMeta: {
          '@acme/pdf-engine': { optional: true },
          '@acme/search-engine': { optional: true },
        },
        molecule: {
          contracts: {
            './pipeline': {
              symbols: ['runPublishPipeline', 'exportPdfDocument', 'splitHeadingBlocks'],
              orchestrationSymbols: ['runPublishPipeline'],
              companions: [
                {
                  package: '@acme/search-engine',
                  when: 'Full-text search indexing',
                },
                {
                  package: '@acme/pdf-engine',
                  when: 'PDF rendering',
                  forSymbols: ['exportPdfDocument'],
                },
              ],
              guarantees: [
                'Optional peers for ./pipeline: @acme/search-engine (indexing), @acme/pdf-engine (PDF).',
                'Deterministic heading order: splitHeadingBlocks preserves input block sequence.',
              ],
            },
          },
        },
      }),
      'dist/pipeline.d.ts': [
        'export interface Block { id: string; text: string }',
        'export declare function runPublishPipeline(blocks: readonly Block[]): Promise<void>;',
        'export declare function exportPdfDocument(blocks: readonly Block[]): Promise<Uint8Array>;',
        'export declare function splitHeadingBlocks(blocks: readonly Block[]): Block[][];',
      ].join('\n'),
    })

    // Primary orchestrator receives unscoped companion without duplicating prose list.
    const orch = resolvePackageContract(
      { name: '@acme/publishing', subpath: './pipeline', symbols: ['runPublishPipeline'] },
      { fromDir: ws },
    )
    expect(orch.companions?.map((c) => c.packageName)).toEqual(['@acme/search-engine'])

    // `forSymbols` scopes `@acme/pdf-engine` specifically to `exportPdfDocument`.
    const pdf = resolvePackageContract(
      { name: '@acme/publishing', subpath: './pipeline', symbols: ['exportPdfDocument'] },
      { fromDir: ws },
    )
    expect(pdf.companions?.map((c) => c.packageName)).toEqual(['@acme/pdf-engine'])

    // Pure leaf helper gets zero companions AND strips companion-list prose while keeping real guarantees.
    const leaf = resolvePackageContract(
      { name: '@acme/publishing', subpath: './pipeline', symbols: ['splitHeadingBlocks'] },
      { fromDir: ws },
    )
    expect(leaf.companions ?? []).toEqual([])
    const leafRendered = renderPackageContract(leaf, { toolStyle: 'mcp' })
    expect(leafRendered).not.toContain('@acme/search-engine')
    expect(leafRendered).not.toContain('@acme/pdf-engine')
    expect(leafRendered).not.toContain('Optional peers for ./pipeline')
    expect(leafRendered).toContain('Deterministic heading order')
  })
})
