import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'

import { afterEach, describe, expect, it } from 'vitest'

import { stripCommentEmDashes } from '../../../mcp/src/package-contract.js'
import { renderPackageContractsBatchDetailed } from '../../../mcp/src/package-contract-renderer.js'
import {
  clearPackageContractCache,
  resolvePackageContract,
} from '../../../mcp/src/package-contract-resolver.js'
import { searchPackageDoc } from '../../../mcp/src/package-doc-search.js'

const example = [
  '## Account setup',
  '```js',
  'const config = {',
  '  requestEnvelope: "member",',
  '  loginEndpoint: "/sessions",',
  '  registerEndpoint: "/members",',
  '  currentUserEndpoint: "/member",',
  '  profileEndpoint: "/member",',
  '  profileUpdateMethod: "PUT",',
  '  mapAuthResponse: (data) => ({ user: data.member }),',
  '}',
  '```',
].join('\n')

/** The code an author receives, with the reference tool's source line numbers removed. */
function deliveredCode(doc: string): string {
  const plain = doc.replace(/^\d+: /gm, '')
  return /```js\n([\s\S]*?)\n```/.exec(plain)?.[1] ?? ''
}

describe('copyable documentation search examples', () => {
  it('delivers the request adapter with the response adapter as executable configuration', () => {
    const result = searchPackageDoc(example, ['mapAuthResponse'])
    const code = deliveredCode(result.doc)
    expect(code).toContain('requestEnvelope: "member"')
    const config = runInNewContext(`${code}; config`) as {
      requestEnvelope: string
      mapAuthResponse: (data: unknown) => unknown
    }
    expect({ [config.requestEnvelope]: { email: 'operator@example.invalid' } }).toEqual({
      member: { email: 'operator@example.invalid' },
    })
    expect(config.mapAuthResponse({ member: { handle: 'operator' } })).toEqual({
      user: { handle: 'operator' },
    })
  })

  it('keeps a layout example complete when searching for its nested outlet', () => {
    const readme =
      '## Shell\n```tsx\n<AppShellLayout\n  header={<EquipmentHeader />}\n  footer={<EquipmentFooter />}\n>\n  <Outlet />\n</AppShellLayout>\n```'
    const doc = searchPackageDoc(readme, ['Outlet']).doc
    expect(doc).toContain('header={<EquipmentHeader />}')
    expect(doc).toContain('</AppShellLayout>')
    expect(doc).toContain('2: ```tsx')
    expect(doc).toContain('9: ```')
  })

  it('reserves one complete example even when earlier prose hits exhaust ordinary context', () => {
    const doc = searchPackageDoc(
      ('mapAuthResponse ' + 'x'.repeat(280) + '\n').repeat(30) + example,
      ['mapAuthResponse'],
    ).doc
    expect(deliveredCode(doc)).toContain('requestEnvelope: "member"')
    expect(doc).toContain('README matches truncated')
    expect(doc.length).toBeLessThan(6000)
  })

  it('prints a matching fence once even when several lines contain the search term', () => {
    const doc = searchPackageDoc(
      '## Example\n```js\nconst needle = 1\nconst other = needle + 2\n```',
      ['needle'],
    ).doc
    expect(doc.match(/const needle = 1/g)).toHaveLength(1)
    expect(doc.match(/const other = needle/g)).toHaveLength(1)
  })

  it.each(['```', '~~~'])(
    'requires a closing %s fence at least as long as its opener',
    (marker) => {
      const readme = `## Real\n${marker + marker[0]}text\nneedle\n${marker}\n# Not a heading\nstill in example\n${marker + marker[0]}`
      const doc = searchPackageDoc(readme, ['needle', 'still in example']).doc
      expect(doc).toContain('# Not a heading')
      expect(doc).not.toContain('section "Not a heading"')
      expect(doc).toContain('still in example')
    },
  )

  it('retains ordinary prose context without pulling in unrelated fenced examples', () => {
    const doc = searchPackageDoc(
      '## Usage\nBefore\nplain needle\nAfter\n```js\nconst unrelated = true\n```',
      ['needle'],
    ).doc
    expect(doc).toContain('2: Before\n3: plain needle\n4: After')
    expect(doc).not.toContain('unrelated')
  })

  it('keeps huge or unclosed examples bounded and retains their literal hit', () => {
    for (const close of ['', '\n```']) {
      const doc = searchPackageDoc(
        '## Huge\n```js\n' +
          'const padding = 1\n'.repeat(300) +
          'const needle = 2\n' +
          'const padding = 1\n'.repeat(300) +
          close,
        ['needle'],
      ).doc
      expect(doc).toContain('const needle = 2')
      expect(doc.length).toBeLessThan(6000)
      expect(doc).not.toContain('2: ```js')
    }
  })

  it('does not lose a hit when line-number overhead makes a short example exceed its budget', () => {
    const doc = searchPackageDoc('## Long lines\n```js\n' + '\n'.repeat(700) + 'needle\n```', [
      'needle',
    ]).doc
    expect(doc).toContain('needle')
    expect(doc).not.toContain('No matches')
    expect(doc.length).toBeLessThan(6000)
  })
})

describe('Wave 29e P0 #1: exact-subpath Quick Start resolution, version/export compatibility, and per-entry continuations', () => {
  const dirs: string[] = []
  const savedOverlayDir = process.env.MOL_DEV_OVERLAY_DIR
  const savedOverlayDocsDir = process.env.MOL_DEV_OVERLAY_DOCS_DIR

  function makeWs(prefix: string): string {
    const dir = mkdtempSync(join(tmpdir(), `mcp-doc-ex-${prefix}-`))
    dirs.push(dir)
    return dir
  }

  function installPkg(ws: string, pkgName: string, files: Record<string, string>): void {
    const pkgDir = join(ws, 'node_modules', ...pkgName.split('/'))
    for (const [rel, content] of Object.entries(files)) {
      const abs = join(pkgDir, rel)
      mkdirSync(join(abs, '..'), { recursive: true })
      writeFileSync(abs, content, 'utf8')
    }
  }

  afterEach(() => {
    clearPackageContractCache()
    if (savedOverlayDir === undefined) delete process.env.MOL_DEV_OVERLAY_DIR
    else process.env.MOL_DEV_OVERLAY_DIR = savedOverlayDir
    if (savedOverlayDocsDir === undefined) delete process.env.MOL_DEV_OVERLAY_DOCS_DIR
    else process.env.MOL_DEV_OVERLAY_DOCS_DIR = savedOverlayDocsDir
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
  })

  it('rejects root-only registry Quick Start for ./annotated subpath and preserves complete >1,400-char subpath example', () => {
    const ws = makeWs('subpath-priority')
    const longSubpathExample = [
      "import { createAnnotatedSiteHooks, prepareAnnotatedDocument } from '@molecule/api-static-site/annotated'",
      '// Build annotated documents \u2014 keeps summaries and margin notes synchronized',
      'const hooks = createAnnotatedSiteHooks({',
      "  siteTitle: 'Field Archive',",
      "  contentRoot: './content/articles',",
      "  cachePath: '.cache/summaries.json',",
      '  failurePolicy: "strict",',
      '  maxSummaryAttempts: 3,',
      '  maxSummaryWords: 25,',
      '  maxSummaryChars: 180,',
      '  includeProvenance: true,',
      '  includeTranscriptMetadata: true,',
      ...Array.from(
        { length: 22 },
        (_, i) => `  annotatedSectionPolicyField${i}: 'configured-policy-value-${i}',`,
      ),
      '  transformDocument: async (doc) => prepareAnnotatedDocument({ slug: doc.slug, markdown: doc.body }),',
      '})',
      'export default hooks',
    ].join('\n')
    expect(longSubpathExample.length).toBeGreaterThan(1_450)
    expect(longSubpathExample.length).toBeLessThan(2_600)

    installPkg(ws, '@molecule/api-static-site', {
      'package.json': JSON.stringify({
        name: '@molecule/api-static-site',
        version: '2.1.0',
        type: 'module',
        types: './dist/index.d.ts',
        exports: {
          '.': { types: './dist/index.d.ts', default: './dist/index.js' },
          './annotated': { types: './dist/annotated.d.ts', default: './dist/annotated.js' },
        },
      }),
      'dist/index.d.ts':
        'export declare function defineSiteHooks(cfg: Record<string, unknown>): unknown;\n',
      'dist/annotated.d.ts': [
        '/**',
        ' * Annotated hooks factory.',
        ' * @example',
        ' * ```ts',
        ...longSubpathExample.split('\n').map((l) => ` * ${l}`),
        ' * ```',
        ' */',
        'export declare function createAnnotatedSiteHooks(opts: Record<string, unknown>): Record<string, unknown>;',
        'export declare function prepareAnnotatedDocument(input: { slug: string; markdown: string }): Promise<unknown>;',
      ].join('\n'),
      'README.md': [
        '# @molecule/api-static-site',
        '',
        '## Quick Start',
        '',
        '```ts',
        "import { defineSiteHooks } from '@molecule/api-static-site'",
        'export default defineSiteHooks({})',
        '```',
      ].join('\n'),
    })

    const contract = resolvePackageContract(
      {
        name: '@molecule/api-static-site',
        subpath: './annotated',
        example: {
          code: "import { defineSiteHooks } from '@molecule/api-static-site'\nexport default defineSiteHooks({})",
          importPath: '@molecule/api-static-site',
          version: '2.1.0',
          source: 'registry',
        },
      },
      { fromDir: ws },
    )

    expect(contract.importPath).toBe('@molecule/api-static-site/annotated')
    expect(contract.example?.importPath).toBe('@molecule/api-static-site/annotated')
    expect(contract.example?.source).toBe('installed')
    expect(contract.example?.code).toContain("from '@molecule/api-static-site/annotated'")
    expect(contract.example?.code).toContain('annotatedSectionPolicyField21')
    expect(contract.example?.code).not.toContain('defineSiteHooks')
    expect(contract.example?.code).not.toContain('\u2014')
  })

  it('rejects mismatched registry example versions and stale symbols absent from installed exports', () => {
    const ws = makeWs('version-and-exports')
    installPkg(ws, '@molecule/api-sample-tool', {
      'package.json': JSON.stringify({
        name: '@molecule/api-sample-tool',
        version: '2.0.0',
        type: 'module',
        types: './dist/index.d.ts',
        exports: { '.': { types: './dist/index.d.ts', default: './dist/index.js' } },
      }),
      'dist/index.d.ts': 'export declare function createCurrentClient(): { ok: boolean };\n',
      'README.md': '# @molecule/api-sample-tool\n\nNo code blocks here.\n',
    })

    // Mismatched version (0.9.0 vs installed 2.0.0) must be rejected.
    const mismatchedVersion = resolvePackageContract(
      {
        name: '@molecule/api-sample-tool',
        example: {
          code: "import { createCurrentClient } from '@molecule/api-sample-tool'\nconst c = createCurrentClient()",
          importPath: '@molecule/api-sample-tool',
          version: '0.9.0',
          source: 'registry',
        },
      },
      { fromDir: ws },
    )
    expect(mismatchedVersion.example).toBeUndefined()

    // Matching version but importing a removed/stale symbol must also be rejected.
    const staleSymbol = resolvePackageContract(
      {
        name: '@molecule/api-sample-tool',
        example: {
          code: "import { removedOldFactory } from '@molecule/api-sample-tool'\nconst c = removedOldFactory()",
          importPath: '@molecule/api-sample-tool',
          version: '2.0.0',
          source: 'registry',
        },
      },
      { fromDir: ws },
    )
    expect(staleSymbol.example).toBeUndefined()

    // Matching version + valid exported symbol is accepted.
    const valid = resolvePackageContract(
      {
        name: '@molecule/api-sample-tool',
        example: {
          code: "import { createCurrentClient } from '@molecule/api-sample-tool'\nconst c = createCurrentClient()",
          importPath: '@molecule/api-sample-tool',
          version: '2.0.0',
          source: 'registry',
        },
      },
      { fromDir: ws },
    )
    expect(valid.example?.code).toContain('createCurrentClient')
  })

  it('prefers local-overlay subpath docs over root registry Quick Start when package is not installed locally', () => {
    const ws = makeWs('overlay-subpath')
    const overlayRoot = makeWs('overlay-tree')
    const overlayPkg = join(overlayRoot, 'api-static-site')
    mkdirSync(join(overlayPkg, 'dist'), { recursive: true })
    writeFileSync(
      join(overlayPkg, 'package.json'),
      JSON.stringify({
        name: '@molecule/api-static-site',
        version: '3.0.0',
        type: 'module',
        types: './dist/index.d.ts',
        exports: {
          '.': { types: './dist/index.d.ts', default: './dist/index.js' },
          './annotated': { types: './dist/annotated.d.ts', default: './dist/annotated.js' },
        },
      }),
    )
    writeFileSync(
      join(overlayPkg, 'dist', 'index.d.ts'),
      'export declare function defineSiteHooks(): void;\n',
    )
    writeFileSync(
      join(overlayPkg, 'dist', 'annotated.d.ts'),
      [
        '/**',
        ' * @example',
        ' * ```ts',
        " * import { prepareAnnotatedDocument } from '@molecule/api-static-site/annotated'",
        ' * await prepareAnnotatedDocument({ slug: "intro", markdown: "# Intro" })',
        ' * ```',
        ' */',
        'export declare function prepareAnnotatedDocument(input: { slug: string; markdown: string }): Promise<void>;',
      ].join('\n'),
    )
    process.env.MOL_DEV_OVERLAY_DIR = overlayRoot

    const contract = resolvePackageContract(
      {
        name: '@molecule/api-static-site',
        subpath: './annotated',
        example: {
          code: "import { defineSiteHooks } from '@molecule/api-static-site'\ndefineSiteHooks()",
          importPath: '@molecule/api-static-site',
          version: '3.0.0',
          source: 'registry',
        },
      },
      { fromDir: ws },
    )
    expect(contract.source).toBe('local-overlay')
    expect(contract.importPath).toBe('@molecule/api-static-site/annotated')
    expect(contract.example?.importPath).toBe('@molecule/api-static-site/annotated')
    expect(contract.example?.source).toBe('local-overlay')
    expect(contract.example?.code).toContain("from '@molecule/api-static-site/annotated'")
    expect(contract.example?.code).not.toContain('defineSiteHooks')

    // Even when neither installed nor in overlay, a root-only registry example MUST still be rejected for ./annotated.
    delete process.env.MOL_DEV_OVERLAY_DIR
    clearPackageContractCache()
    const missingSubpath = resolvePackageContract(
      {
        name: '@molecule/api-static-site',
        subpath: './annotated',
        example: {
          code: "import { defineSiteHooks } from '@molecule/api-static-site'\ndefineSiteHooks()",
          importPath: '@molecule/api-static-site',
          version: '3.0.0',
          source: 'registry',
        },
      },
      { fromDir: ws },
    )
    expect(missingSubpath.example).toBeUndefined()
  })

  it('emits per-entry continuations targeting each exact (packageName, subpath) and never points ./annotated at an unrelated sibling', () => {
    const ws = makeWs('per-entry-cont')
    installPkg(ws, '@molecule/api-static-site', {
      'package.json': JSON.stringify({
        name: '@molecule/api-static-site',
        version: '2.1.0',
        type: 'module',
        types: './dist/index.d.ts',
        exports: {
          '.': { types: './dist/index.d.ts', default: './dist/index.js' },
          './annotated': { types: './dist/annotated.d.ts', default: './dist/annotated.js' },
        },
      }),
      'dist/index.d.ts': 'export declare function defineSiteHooks(): void;\n',
      'dist/annotated.d.ts': [
        'interface DeepLeaf { leafToken: string; leafPolicy: string; }',
        'interface DeepMid { leaf: DeepLeaf; midPolicy: string; }',
        'interface DeepTop { mid: DeepMid; topPolicy: string; }',
        'export interface AnnotatedCfg {',
        '  top: DeepTop;',
        ...Array.from(
          { length: 28 },
          (_, i) => `  annotatedOptionSetting${i}?: string | number | boolean;`,
        ),
        '}',
        'export declare function prepareAnnotatedDocument(cfg: AnnotatedCfg): Promise<void>;',
      ].join('\n'),
    })
    installPkg(ws, '@molecule/app-markdown-marked', {
      'package.json': JSON.stringify({
        name: '@molecule/app-markdown-marked',
        version: '1.2.0',
        type: 'module',
        types: './dist/index.d.ts',
        exports: { '.': { types: './dist/index.d.ts', default: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface MarkedOpts {',
        ...Array.from({ length: 20 }, (_, i) => `  flag${i}?: boolean;`),
        '}',
        'export declare function renderMarkdown(src: string, opts?: MarkedOpts): string;',
      ].join('\n'),
    })

    const contracts = [
      resolvePackageContract(
        { name: '@molecule/api-static-site', subpath: './annotated' },
        { fromDir: ws },
      ),
      resolvePackageContract({ name: '@molecule/app-markdown-marked' }, { fromDir: ws }),
    ]
    const detail = renderPackageContractsBatchDetailed(contracts, { maxChars: 1_100 })
    const annotated = detail.entries.find(
      (e) => e.importPath === '@molecule/api-static-site/annotated',
    )
    const marked = detail.entries.find((e) => e.importPath === '@molecule/app-markdown-marked')
    expect(annotated?.continuation).toBeDefined()
    expect(annotated?.continuation).toContain('@molecule/api-static-site/annotated')
    expect(annotated?.continuation).not.toContain('@molecule/app-markdown-marked')
    expect(marked?.continuation).toBeDefined()
    expect(marked?.continuation).toContain('@molecule/app-markdown-marked')
    const trailing = detail.trailingLines.join('\n')
    const contMatch = /Continue with read_package_doc\((\{[\s\S]*\})\)/.exec(trailing)
    expect(contMatch).not.toBeNull()
    const contArgs = JSON.parse(
      contMatch![1]!.replace(/([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)(\s*:)/g, '$1"$2"$3'),
    ) as { packages?: Array<{ name: string; subpath?: string; symbols?: string[] }> }
    const annotatedNext = contArgs.packages?.find(
      (p) => p.name === '@molecule/api-static-site' && p.subpath === './annotated',
    )
    const markedNext = contArgs.packages?.find((p) => p.name === '@molecule/app-markdown-marked')
    expect(annotatedNext).toBeDefined()
    expect(annotatedNext?.symbols?.length).toBeGreaterThan(0)
    expect(markedNext).toBeDefined()
    // Verify the structured subpath continuation round-trips cleanly.
    const roundTripped = resolvePackageContract(
      {
        name: annotatedNext!.name,
        subpath: annotatedNext!.subpath,
        symbols: annotatedNext!.symbols,
      },
      { fromDir: ws },
    )
    expect(roundTripped.importPath).toBe('@molecule/api-static-site/annotated')
    expect(roundTripped.diagnostics.filter((d) => d.code === 'missing_symbol')).toEqual([])
  })

  it('strips em-dashes in code comments while preserving literal string values', () => {
    const code = [
      '// First comment \u2014 should be cleaned',
      '/* Block comment \u2014 also cleaned */',
      'const label = "Keep \u2014 literal double-quoted"',
      "const single = 'Keep \u2014 literal single-quoted'",
      'const tpl = `Keep \u2014 literal template`',
    ].join('\n')
    const cleaned = stripCommentEmDashes(code)
    expect(cleaned).not.toContain('First comment \u2014')
    expect(cleaned).not.toContain('Block comment \u2014')
    expect(cleaned).toContain('"Keep \u2014 literal double-quoted"')
    expect(cleaned).toContain("'Keep \u2014 literal single-quoted'")
    expect(cleaned).toContain('`Keep \u2014 literal template`')
  })
})
