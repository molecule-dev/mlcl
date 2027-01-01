import * as fs from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import * as docFiles from '../../../mcp/src/package-doc-files.js'
import { localPackageDoc, readDocDeclarations } from '../../../mcp/src/package-doc-files.js'
import {
  DOC_SEARCH_TOTAL_CHARS,
  parseDocSearch,
  searchPackageDoc,
} from '../../../mcp/src/package-doc-search.js'
import { lookups, registryFetch } from './helpers/npm-registry.js'

const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0)) fs.rmSync(root, { recursive: true, force: true })
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** Private installed-package fixture, never a write to a workspace installation. */
function project(): string {
  const root = fs.mkdtempSync(join(tmpdir(), 'doc-search-'))
  roots.push(root)
  return root
}

/** Install only the declared fixture files, leaving implementation JS out of the reference. */
function install(root: string, name: string, files: Record<string, string>): string {
  const dir = join(root, 'node_modules/@molecule', name)
  for (const [path, text] of Object.entries({ 'package.json': '{"version":"1.2.3"}', ...files })) {
    fs.mkdirSync(dirname(join(dir, path)), { recursive: true })
    fs.writeFileSync(join(dir, path), text)
  }
  return dir
}

const README =
  '# Example\n\n## Authentication\nBefore\nUse Bearer with Token.\nAfter\n\n## Options\ncurrentUserEndpoint is /me.\n'
const TYPES =
  'export interface AuthOptions {\n  currentUserEndpoint?: string;\n  mapCurrentUser?: (raw: unknown) => User;\n}\n\nexport declare class HttpError extends Error {\n  status: number;\n}\n'

describe('package doc literal search', () => {
  it('returns README hits, one context line and the containing heading', () => {
    const result = searchPackageDoc(README, ['bearer'])
    expect(result.doc).toContain('README.md:5: section "Authentication"')
    expect(result.doc).toContain('4: Before\n5: Use Bearer with Token.\n6: After')
    expect(result.doc).not.toContain('currentUserEndpoint')
    expect(result.doc).not.toContain('\u2014')
  })

  it('ignores heading syntax inside code fences', () => {
    const result = searchPackageDoc('## Usage\n```sh\n# fake\nToken\n```', ['token'])
    expect(result.doc).toContain('section "Usage"')
    expect(result.doc).not.toContain('section "fake"')
  })

  it('keeps multiline declarations whole and supplies path and line', () => {
    const result = searchPackageDoc(
      '',
      ['mapCurrentUser'],
      [{ path: 'dist/nested/client.d.ts', text: TYPES }],
    )
    expect(result.doc).toContain(
      'dist/nested/client.d.ts:1\nexport interface AuthOptions {\n  currentUserEndpoint?: string;\n  mapCurrentUser?: (raw: unknown) => User;\n}',
    )
    expect(result.doc).not.toContain('class HttpError')
  })

  it('returns the declaration owned by a matching JSDoc comment', () => {
    const result = searchPackageDoc(
      '',
      ['Bearer'],
      [
        {
          path: 'dist/auth.d.ts',
          text: 'export declare const unrelated: number;\n/** Bearer authorization. */\nexport declare function authenticate(): void;',
        },
      ],
    )
    expect(result.doc).toContain('function authenticate(): void;')
    expect(result.doc).not.toContain('const unrelated')
  })

  it('treats regex characters as literal text', () => {
    const result = searchPackageDoc('## Options\nA [x].* value\nA xxx value', ['[x].*'])
    expect(result.doc).toContain('A [x].* value')
    expect(searchPackageDoc('A xxx value', ['[x].*']).doc).toContain('No matches')
  })

  it('reports no hit for each absent term and packages without declarations', () => {
    const result = searchPackageDoc(README, ['absent', 'another'])
    expect(result.doc.match(/No matches/g)).toHaveLength(2)
    expect(result.note).toContain('No installed dist/**/*.d.ts')
  })

  it('caps README matches per term without starving declaration matches', () => {
    const result = searchPackageDoc(
      ('Token ' + 'x'.repeat(300) + '\n').repeat(150),
      ['Token'],
      [{ path: 'dist/types.d.ts', text: 'export type Token = string;' }],
    )
    expect(result.doc).toContain('README matches truncated')
    expect(result.doc).toContain('export type Token = string;')
    expect(result.truncated).toBe(true)
    expect(result.doc.length).toBeLessThan(6_000)
  })

  it('caps huge declarations while retaining a match deep in the interface', () => {
    const text =
      'export interface Large {\n' + '  field: string;\n'.repeat(250) + '  needle: number;\n}'
    const result = searchPackageDoc('', ['needle'], [{ path: 'dist/types.d.ts', text }])
    expect(result.doc).toContain('needle: number')
    expect(result.doc).toContain('declaration truncated')
    expect(result.truncated).toBe(true)
  })

  it('retains a literal hit late in a single huge README or declaration line', () => {
    const line = 'x'.repeat(3_000) + 'needle' + 'y'.repeat(3_000)
    const result = searchPackageDoc(
      '## Usage\n' + line,
      ['needle'],
      [{ path: 'dist/types.d.ts', text: `export type Huge = '${line}';` }],
    )
    expect(result.doc.match(/needle/g)?.length).toBeGreaterThanOrEqual(3)
    expect(result.doc).toContain('README.md:2')
    expect(result.doc).toContain('dist/types.d.ts:1')
    expect(result.doc).toContain('line truncated')
  })

  it('caps total output and names omitted terms', () => {
    const terms = ['one', 'two', 'three', 'four', 'five', 'six']
    const readme = (terms.join(' ') + ' x'.repeat(130) + '\n').repeat(90)
    const declarations = Array.from({ length: 20 }, (_, i) => ({
      path: `dist/${i}.d.ts`,
      text: `export type Thing${i} = '${terms.join(' ')} ${'x'.repeat(700)}';`,
    }))
    const result = searchPackageDoc(readme, terms, declarations)
    expect(result.doc.length).toBeLessThanOrEqual(DOC_SEARCH_TOTAL_CHARS)
    expect(result.doc).toContain('total search cap reached')
    for (const term of terms) expect(result.doc).toContain(`Search: "${term}"`)
  })

  it.each([[], ['x', 'x', 'x', 'x', 'x', 'x', 'x'], '', ' ', ['ok', 4], 'a'.repeat(201)])(
    'rejects invalid search input %j',
    (input) => {
      expect(() => parseDocSearch(input)).toThrow('`search` must be')
    },
  )

  it('accepts a scalar and up to six terms', () => {
    expect(parseDocSearch('Token')).toEqual(['Token'])
    expect(parseDocSearch(['a', 'b', 'c', 'd', 'e', 'f'])).toHaveLength(6)
  })
})

describe('installed declaration reader', () => {
  it('walks nested declaration files but never searches implementation JS', () => {
    const root = project()
    const dir = install(root, 'api-storage-example', {
      'README.md': '# Storage',
      'dist/nested/types.d.ts': 'export interface Upload { bucket: string }',
      'dist/client.js': 'const implementationOnly = true;',
    })
    const scan = readDocDeclarations(fs.realpathSync(dir), fs)
    expect(scan.declarations.map((file) => file.path)).toEqual(['dist/nested/types.d.ts'])
    expect(searchPackageDoc('# Storage', ['implementationOnly'], scan.declarations).doc).toContain(
      'No matches',
    )
    expect(localPackageDoc('api-storage-example', join(root, 'api'))?.readme).toBe('# Storage')
  })

  it('works for a package without dist declarations', () => {
    const dir = install(project(), 'api-storage-example', { 'README.md': '# Storage\nBucket' })
    expect(readDocDeclarations(fs.realpathSync(dir), fs)).toEqual({ declarations: [] })
  })

  it('refuses symlink escapes and reports an incomplete declaration scan', () => {
    const root = project()
    const dir = install(root, 'api-storage-example', {
      'README.md': '# Storage',
      'dist/inside.d.ts': 'export type Inside = number;',
    })
    fs.writeFileSync(join(root, 'outside.d.ts'), 'export type Secret = string;')
    fs.symlinkSync(join(root, 'outside.d.ts'), join(dir, 'dist/outside.d.ts'))
    const result = readDocDeclarations(fs.realpathSync(dir), fs)
    expect(result.declarations.map((file) => file.path)).toEqual(['dist/inside.d.ts'])
    expect(result.note).toContain('scan incomplete')
  })

  it('reports declaration file byte caps rather than claiming absence', () => {
    const dir = install(project(), 'api-storage-example', {
      'README.md': '# Storage',
      'dist/huge.d.ts': 'x'.repeat(262_145),
    })
    expect(readDocDeclarations(fs.realpathSync(dir), fs).note).toContain('scan incomplete')
  })
})

/** Real workspace or standalone installed README; fail rather than skip missing fixtures. */
function realReadme(name: string): string {
  let root = process.cwd()
  for (;;) {
    const path = join(root, 'node_modules/@molecule', name, 'README.md')
    if (fs.existsSync(path)) return fs.readFileSync(path, 'utf8')
    const parent = dirname(root)
    if (parent === root) throw new Error(`Missing installed fixture: ${name}`)
    root = parent
  }
}

describe('real package reference questions', () => {
  it('answers api-resource-user Bearer and Token questions from README lines', () => {
    const result = searchPackageDoc(realReadme('api-resource-user'), ['Bearer', 'Token'])
    expect(result.doc).toMatch(/\d+: .*Bearer/i)
    expect(result.doc).toMatch(/\d+: .*Token/i)
    expect(result.doc).toContain('section ')
  })

  it('answers app-auth currentUserEndpoint from README lines', () => {
    const result = searchPackageDoc(realReadme('app-auth'), ['currentUserEndpoint'])
    expect(result.doc).toMatch(/\d+: .*currentUserEndpoint/)
    expect(result.doc).toContain('section ')
  })

  it('works for the payments Stripe bond outside the measured workload', () => {
    const result = searchPackageDoc(realReadme('api-payments-stripe'), ['webhook'])
    expect(result.doc).toMatch(/\d+: .*webhook/i)
    expect(result.doc).not.toContain('No matches')
  })
})

describe('read_package_doc MCP search consumers', () => {
  type Result = { content?: Array<{ text?: string }>; isError?: boolean }
  let call: (args: Record<string, unknown>) => Promise<Result>
  let remoteCall: typeof call
  const closers: Array<() => Promise<void>> = []
  const originalDnt = process.env.DO_NOT_TRACK

  beforeEach(() => {
    // A baseline without search must never turn these local tests into a network request.
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ readme: README }), { status: 200 })),
    )
  })

  beforeAll(async () => {
    process.env.DO_NOT_TRACK = '1'
    const { moleculeServer } = await import('../../../mcp/src/server.js')
    const { buildRemoteServer } = await import('../../../mcp/src/remote.js')
    const sdk = resolve(
      import.meta.dirname,
      '../../../mcp/node_modules/@modelcontextprotocol/sdk/dist/esm',
    )
    const { Client } = await import(join(sdk, 'client/index.js'))
    const { InMemoryTransport } = await import(join(sdk, 'inMemory.js'))
    for (const server of [moleculeServer, buildRemoteServer()]) {
      const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
      await server.connect(serverTransport)
      const client = new Client({ name: 'package-doc-search', version: '0.0.0' })
      await client.connect(clientTransport)
      const invoke = (args: Record<string, unknown>): Promise<Result> =>
        client.callTool({ name: 'read_package_doc', arguments: args })
      if (!call) call = invoke
      else remoteCall = invoke
      closers.push(() => client.close())
    }
  })

  afterAll(async () => {
    for (const close of closers) await close()
    if (originalDnt === undefined) delete process.env.DO_NOT_TRACK
    else process.env.DO_NOT_TRACK = originalDnt
  })

  /** MCP text blocks, exactly what the client receives. */
  function text(result: Result): string {
    return result.content?.map((part) => part.text ?? '').join('\n') ?? ''
  }

  it('reads installed README and nested declarations through the real stdio tool', async () => {
    const root = project()
    install(root, 'api-storage-example', {
      'README.md': README,
      'dist/nested/types.d.ts': TYPES,
      'dist/client.js': 'const implementationOnly = true;',
    })
    const result = text(
      await call({
        name: 'api-storage-example',
        directory: root,
        search: ['Token', 'mapCurrentUser', 'implementationOnly'],
      }),
    )
    expect(result).toContain('README.md:5')
    expect(result).toContain('dist/nested/types.d.ts:1')
    expect(result).toContain('mapCurrentUser?:')
    expect(result).toContain('No matches')
  })

  it('accepts scalar literal search over MCP', async () => {
    const root = project()
    install(root, 'api-storage-example', { 'README.md': '## Options\nUse [x].* literally.' })
    expect(
      text(await call({ name: 'api-storage-example', directory: root, search: '[x].*' })),
    ).toContain('README.md:2')
  })

  it('searches the same local README and declaration copy in hosted mode when installed', async () => {
    const root = project()
    install(root, 'api-storage-example', { 'README.md': README, 'dist/types.d.ts': TYPES })
    const read = docFiles.localPackageDoc
    vi.spyOn(docFiles, 'localPackageDoc').mockImplementation((name) => read(name, root))
    const result = text(await remoteCall({ name: 'api-storage-example', search: 'mapCurrentUser' }))
    expect(result).toContain('dist/types.d.ts:1')
    expect(result).toContain('mapCurrentUser?:')
  })

  it('searches the existing hosted published README source and states missing type availability', async () => {
    vi.spyOn(docFiles, 'localPackageDoc').mockReturnValue(null)
    const fetch = vi.fn(registryFetch({ readme: README }))
    vi.stubGlobal('fetch', fetch)
    vi.stubEnv('npm_config_registry', '')
    try {
      const result = text(
        await remoteCall({ name: 'api-doc-search-uninstalled-fixture', search: 'Bearer' }),
      )
      expect(result).toContain('README.md:5')
      expect(result).toContain('declaration files are unavailable on this host')
      expect(lookups(fetch)).toBe(1)
    } finally {
      vi.unstubAllGlobals()
      vi.unstubAllEnvs()
    }
  })

  it('rejects invalid and excessive terms in both MCP schemas', async () => {
    for (const invoke of [call, remoteCall]) {
      for (const search of [[], ['a', 'b', 'c', 'd', 'e', 'f', 'g'], '', ' ', 'x'.repeat(201)]) {
        const result = await invoke({ name: 'api-doc-search-invalid', search })
        expect(result.isError).toBe(true)
      }
    }
  })

  it('prioritizes exact symbol declarations without truncating >2KB interfaces and never false-negatives on truncated hits', () => {
    const longProps =
      'export interface AppHeaderProps {\n' +
      Array.from({ length: 60 }, (_, i) => `  headerPropertyName${i}?: string | undefined;\n`).join(
        '',
      ) +
      '  navigation?: AppHeaderNavigation;\n}\n' +
      'export interface AppHeaderNavigation {\n  label?: string;\n  links?: Record<string, { children?: string }>;\n}\n'
    expect(longProps.length).toBeGreaterThan(2200)
    const result = searchPackageDoc(
      '',
      ['AppHeaderProps', 'AppHeaderNavigation', 'children'],
      [{ path: 'dist/AppHeader.d.ts', text: longProps }],
    )
    expect(result.doc).toContain('navigation?: AppHeaderNavigation;')
    expect(result.doc).not.toContain('declaration truncated')
    // AppHeaderNavigation is referenced rather than repeated verbatim under "children".
    expect(result.doc.match(/export interface AppHeaderNavigation/g)).toHaveLength(1)
    expect(result.doc).toContain('already shown above under "AppHeaderNavigation"')

    // A huge 110-field interface truncated under field0 must NOT return "No matches" for DeviceOptions or tailOnly.
    const huge =
      'export interface DeviceOptions {\n' +
      Array.from({ length: 110 }, (_, i) => `  field${i}?: string;\n`).join('') +
      '  tailOnly?: boolean;\n}\n'
    const hugeRes = searchPackageDoc(
      '',
      ['field0', 'DeviceOptions', 'tailOnly'],
      [{ path: 'dist/device.d.ts', text: huge }],
    )
    expect(hugeRes.doc).not.toContain('No matches')
    expect(hugeRes.doc).toContain('tailOnly?: boolean;')

    // Multi-term exact lookup with leading TS keywords (`interface MarkdownBlock`) must not be starved
    // by verbose README prose matching the first term.
    const longReadme =
      '# Marked\n\n## API\n\n' +
      Array.from({ length: 40 }, (_, i) => `Line ${i}: parseMarkdownBlocks details here.\n`).join(
        '',
      )
    const multiDts = [
      'export declare function parseMarkdownBlocks(md: string): MarkdownBlock[];',
      'export interface MarkdownBlock {',
      '  kind: string;',
      '  raw: string;',
      '}',
    ].join('\n')
    const multiRes = searchPackageDoc(
      longReadme,
      ['parseMarkdownBlocks', 'interface MarkdownBlock'],
      [{ path: 'dist/provider.d.ts', text: multiDts }],
    )
    expect(multiRes.doc).toContain('export declare function parseMarkdownBlocks')
    expect(multiRes.doc).toContain('export interface MarkdownBlock')
    expect(multiRes.doc).not.toContain('Omitted')

    // Concise type aliases (e.g. `export type IconName = ComponentIconName | (string & {})`)
    // follow through to the local referenced type in the same call.
    const aliasDts = [
      "export type ComponentIconName = 'check' | 'x-mark' | 'search';",
      'export type IconName = ComponentIconName | (string & {});',
    ].join('\n')
    const aliasRes = searchPackageDoc(
      '',
      ['IconName'],
      [{ path: 'dist/types.d.ts', text: aliasDts }],
    )
    expect(aliasRes.doc).toContain('export type IconName = ComponentIconName')
    expect(aliasRes.doc).toContain("export type ComponentIconName = 'check' | 'x-mark' | 'search';")
    expect(aliasRes.doc.split('export type ComponentIconName').length - 1).toBe(1)

    // Multi-term exact declarations reserve their own budget so README prose on term 1 never starves term 3.
    const makeIface = (name: string): string =>
      `export interface ${name} {\n${Array.from({ length: 55 }, (_, i) => `  prop${i}: string // field ${i} for ${name}`).join('\n')}\n}`
    const prose = `# Pkg\n\n## Overview\n\n${Array.from({ length: 24 }, (_, i) => `AlphaType example note ${i} `.repeat(3)).join('\n')}\n`
    const threeDts = [makeIface('AlphaType'), makeIface('BetaType'), makeIface('GammaType')].join(
      '\n\n',
    )
    const threeRes = searchPackageDoc(
      prose,
      ['AlphaType', 'BetaType', 'GammaType'],
      [{ path: 'dist/types.d.ts', text: threeDts }],
    )
    expect(threeRes.doc).toContain('export interface AlphaType')
    expect(threeRes.doc).toContain('export interface BetaType')
    expect(threeRes.doc).toContain('export interface GammaType')
    expect(threeRes.doc).not.toContain('Omitted (total search cap reached)')
    expect(threeRes.doc).not.toContain('\u2014')

    // Prefer same-file alias target and set truncated when alias target is clipped.
    const hugeAlias = `export type HugeUnion =\n${Array.from({ length: 120 }, (_, i) => `  | 'value_${i}_long_icon_name_entry'`).join('\n')}`
    const truncAlias = searchPackageDoc(
      '',
      ['AliasName'],
      [
        { path: 'dist/other.d.ts', text: "export type HugeUnion = 'wrong-file'" },
        {
          path: 'dist/index.d.ts',
          text: `${hugeAlias}\nexport type AliasName = HugeUnion | (string & {})`,
        },
      ],
    )
    expect(truncAlias.doc).toContain('dist/index.d.ts:1')
    expect(truncAlias.doc).not.toContain('wrong-file')
    expect(truncAlias.truncated).toBe(true)

    // Multi-term README deduplication: overlapping README lines are shown once without falsely claiming No matches.
    const overlapReadme =
      '# Notes\n\n## Styling\n```ts\nconst theme = { accent: "--mn-accent", surface: "--mn-surface" }\n```\n'
    const overlapRes = searchPackageDoc(overlapReadme, ['--mn-accent', '--mn-surface'])
    expect(overlapRes.doc.match(/const theme = /g)).toHaveLength(1)
    expect(overlapRes.doc).toContain('already shown above under "--mn-accent"')
    expect(overlapRes.doc).not.toContain('No matches')
  })

  it('emits the missing-section README index once when multiple requested sections are absent', async () => {
    const missingRes = await call({
      name: 'api-storage-example',
      sections: ['Styling', 'CSS variables', 'Browser Behavior'],
    })
    const text = (missingRes.content ?? []).map((b) => b.text ?? '').join('\n')
    expect(text).toContain('No section "Styling", "CSS variables", "Browser Behavior"')
    expect(text.match(/Available sections:/g)).toHaveLength(1)

    const remoteMissing = await remoteCall({
      name: 'api-storage-example',
      sections: ['Styling', 'CSS variables', 'Browser Behavior'],
    })
    const remoteText = (remoteMissing.content ?? []).map((b) => b.text ?? '').join('\n')
    expect(remoteText).toContain('No section "Styling", "CSS variables", "Browser Behavior"')
    expect(remoteText.match(/Available sections:/g)).toHaveLength(1)
  })

  it('suggests close exported symbols and inlines the top match when a symbol lookup misses, while rejecting generic-only matches', () => {
    const articleDts = [
      'export interface ListArticlesOptions {',
      '  q?: string;',
      '  tag?: string;',
      '  limit?: number;',
      '  offset?: number;',
      '}',
      'export interface CreateArticleInput {',
      '  title: string;',
      '  body: string;',
      '}',
    ].join('\n')
    const articleRes = searchPackageDoc(
      '# Articles\n',
      ['ArticleListOptions'],
      [{ path: 'dist/types.d.ts', text: articleDts }],
    )
    expect(articleRes.doc).toContain('Closest exported symbols: ListArticlesOptions')
    expect(articleRes.doc).toContain('export interface ListArticlesOptions')
    expect(articleRes.doc).toContain('tag?: string;')

    const headerDts = [
      'export interface AppHeaderNavigation {',
      '  label?: string;',
      '  links?: Record<string, { children?: string }>;',
      '}',
      'export interface AppHeaderProps {',
      '  appName?: string;',
      '}',
    ].join('\n')
    const headerRes = searchPackageDoc(
      '# Header\n',
      ['HeaderNavConfig'],
      [{ path: 'dist/AppHeader.d.ts', text: headerDts }],
    )
    expect(headerRes.doc).toContain('Closest exported symbols: AppHeaderNavigation')
    expect(headerRes.doc).toContain('export interface AppHeaderNavigation')

    // Counterexample: sharing only a generic suffix ("Options") must not suggest unrelated symbols.
    const unrelatedRes = searchPackageDoc(
      '# Auth\n',
      ['FooBarOptions'],
      [{ path: 'dist/auth.d.ts', text: TYPES }],
    )
    expect(unrelatedRes.doc).toContain('No matches')
    expect(unrelatedRes.doc).not.toContain('Closest exported symbols:')
  })

  it('directs truncated declarations to read_package_doc by default and read_molecule_doc for IDE toolStyle, preserving compact README sections intact', () => {
    const huge =
      'export interface Large {\n' + '  field: string;\n'.repeat(250) + '  needle: number;\n}'
    const truncRes = searchPackageDoc('', ['needle'], [{ path: 'dist/types.d.ts', text: huge }])
    expect(truncRes.doc).toContain('declaration truncated')
    expect(truncRes.doc).toContain('read_package_doc({ name, section: "<symbol>" })')
    expect(truncRes.doc).toContain('read_package_doc({ name, sections: [...] })')
    expect(truncRes.doc).not.toContain('read_molecule_doc')
    expect(truncRes.doc).not.toContain('read this path')

    const ideTruncRes = searchPackageDoc(
      '',
      ['needle'],
      [{ path: 'dist/types.d.ts', text: huge }],
      undefined,
      { toolStyle: 'ide' },
    )
    expect(ideTruncRes.doc).toContain('declaration truncated')
    expect(ideTruncRes.doc).toContain('read_molecule_doc({ name, section: "<symbol>" })')
    expect(ideTruncRes.doc).toContain('read_molecule_doc({ requests: [...] })')
    expect(ideTruncRes.doc).not.toContain('read_package_doc')

    const grammarReadme = [
      '# Codex Transcript Reader',
      '',
      '## Supported Patch Formats',
      'Reads Codex CLI Markdown exports and rollout JSONL files.',
      '- `Edited path/to/file.ts` activity lines',
      '- `Updated path/to/file.ts` summary lines',
      '- Fenced `*** Begin Patch` blocks',
      '- Model header (`Model: gpt-5`)',
      '',
      '```text',
      '*** Begin Patch',
      '*** Update File: src/app.ts',
      '*** End Patch',
      '```',
      '',
      '## License',
      'Apache-2.0',
    ].join('\n')

    // Heading match returns the entire compact section including its fenced example.
    const byHeading = searchPackageDoc(grammarReadme, ['Supported Patch Formats'])
    expect(byHeading.doc).toContain('`Edited path/to/file.ts`')
    expect(byHeading.doc).toContain('*** Update File: src/app.ts')
    expect(byHeading.doc).not.toContain('Apache-2.0')

    // Body bullet match returns all sibling bullets in the compact section (not just +-1 line).
    const byBullet = searchPackageDoc(grammarReadme, ['Edited'])
    expect(byBullet.doc).toContain('`Edited path/to/file.ts`')
    expect(byBullet.doc).toContain('`Updated path/to/file.ts`')
    expect(byBullet.doc).toContain('Model header (`Model: gpt-5`)')
    expect(byBullet.doc).not.toContain('Apache-2.0')
  })

  it('groups multiple matching lines within one README section under a single header and caps api-database multi-term headers', () => {
    const twelveLineSection = [
      '# Database Guide',
      '',
      '## Transaction Handling',
      'Line 1: start a transaction with withTransaction().',
      'Line 2: plain context between hits.',
      'Line 3: nested calls share the active transaction.',
      'Line 4: another context line.',
      'Line 5: throwing rolls back the transaction.',
      'Line 6: returning commits the transaction.',
      'Line 7: pool queries join automatically.',
      'Line 8: connections release on completion.',
      'Line 9: read getActiveTransaction() inside bonds.',
      'Line 10: end of compact section.',
    ].join('\n')
    const grouped = searchPackageDoc(twelveLineSection, ['transaction'])
    const sectionHeaders = grouped.doc.match(/^README\.md:\d+/gm) ?? []
    expect(sectionHeaders).toHaveLength(1)
    expect(grouped.doc).toContain('section "Transaction Handling"')
    expect(grouped.doc).toContain('Line 1: start a transaction')
    expect(grouped.doc).toContain('Line 9: read getActiveTransaction()')

    // Real @molecule/api-database README with ['transaction', 'query'] must emit <= 6 section headers total.
    const realDb = searchPackageDoc(realReadme('api-database'), ['transaction', 'query'])
    const dbHeaders = realDb.doc.match(/^README\.md:\d+/gm) ?? []
    expect(dbHeaders.length).toBeGreaterThan(0)
    expect(dbHeaders.length).toBeLessThanOrEqual(6)
    expect(realDb.doc).toMatch(/transaction/i)
    expect(realDb.doc).toMatch(/query/i)
  })

  it('skips Installation, Dependencies, and License boilerplate for plain words while keeping explicit package/install/dependency queries', () => {
    const readme = [
      '# Example Resource',
      '',
      '## Installation',
      '```sh',
      'npm install @molecule/api-migration-tool',
      '```',
      '',
      '## Runtime Dependencies',
      '- `@molecule/api-migration-core`',
      '- `@molecule/api-migration-pg`',
      '- `@molecule/api-migration-sqlite`',
      '- `@molecule/api-migration-runner`',
      '',
      '## Peer Dependencies',
      '- `@molecule/api-migration-peer`',
      '',
      '## Dev Dependencies',
      '- `@molecule/api-migration-dev`',
      '',
      '## License',
      'Apache-2.0 migration notice',
      '',
      '## Schema Upgrades',
      'Run `mlcl db migrate` to apply ordered SQL migration files.',
    ].join('\n')

    const plain = searchPackageDoc(readme, ['migration'])
    expect(plain.doc).toContain('section "Schema Upgrades"')
    expect(plain.doc).not.toContain('section "Runtime Dependencies"')
    expect(plain.doc).not.toContain('section "Peer Dependencies"')
    expect(plain.doc).not.toContain('section "Dev Dependencies"')
    expect(plain.doc).not.toContain('section "Installation"')
    expect(plain.doc).not.toContain('section "License"')

    // Explicit scoped package name and install/dependencies queries still match boilerplate sections.
    expect(searchPackageDoc(readme, ['@molecule/api-migration-core']).doc).toContain(
      'section "Runtime Dependencies"',
    )
    expect(searchPackageDoc(readme, ['install']).doc).toContain('section "Installation"')
    expect(searchPackageDoc(readme, ['dependencies']).doc).toContain(
      'section "Runtime Dependencies"',
    )
  })

  it('allocates multi-term budgets fairly round-robin so verbose early terms never starve later terms into Omitted', () => {
    const terms = ['createArticle', 'listArticles', 'updateArticle', 'deleteArticle', 'popularTags']
    const makeFn = (name: string): string =>
      [
        '/**',
        ` * Execute ${name} against the bonded DataStore.`,
        ' * Handles validation, ownership checks, timestamps, and pagination.',
        ' */',
        `export declare function ${name}(input: Record<string, unknown>): Promise<unknown>;`,
      ].join('\n')
    // Verbose module JSDoc mentioning term 1 repeatedly would previously consume 3,400 chars
    // under term 1 and starve terms 2..5 into "Omitted".
    const noisyModuleDoc = [
      '/**',
      ...Array.from(
        { length: 40 },
        (_, i) => ` * Module guide line ${i}: call createArticle and createArticleHandlers safely.`,
      ),
      ' */',
      'export declare const createArticleHandlers: () => Record<string, unknown>;',
    ].join('\n')
    const declarations = [
      { path: 'dist/service.d.ts', text: terms.map(makeFn).join('\n\n') },
      { path: 'dist/index.d.ts', text: noisyModuleDoc },
    ]
    const result = searchPackageDoc(
      '# Articles\n\n## API\nUse createArticle.\n',
      terms,
      declarations,
    )
    expect(result.doc).not.toContain('Omitted')
    for (const term of terms) {
      expect(result.doc).toContain(`export declare function ${term}(`)
    }
  })

  it('resolves batched view:"contract" with per-package symbols and members in ONE single-pass call on real installed packages', async () => {
    const workspaceRoot = resolve(import.meta.dirname, '../../../..')
    const hasMonorepoPackages =
      fs.existsSync(join(workspaceRoot, 'node_modules/@molecule/app-ui-react/package.json')) &&
      fs.existsSync(
        join(workspaceRoot, 'node_modules/@molecule/app-routing-react-router/package.json'),
      ) &&
      fs.existsSync(join(workspaceRoot, 'node_modules/@molecule/app-react/package.json'))
    const fixtureDir = project()
    install(fixtureDir, 'app-ui', {
      'package.json': JSON.stringify({
        name: '@molecule/app-ui',
        version: '1.26.0',
        types: './dist/index.d.ts',
      }),
      'dist/index.d.ts': [
        'export interface FormProps { noValidate?: boolean; submitError?: unknown; onFormSubmit?: (data: Record<string, unknown>) => void; }',
        'export interface PaginationProps { page: number; totalPages: number; onChange: (page: number) => void; }',
      ].join('\n'),
    })
    install(fixtureDir, 'app-ui-react', {
      'package.json': JSON.stringify({
        name: '@molecule/app-ui-react',
        version: '4.20.0',
        types: './dist/index.d.ts',
        imports: { '#kit': './dist/kit.d.ts' },
      }),
      'dist/kit.d.ts':
        "import type { PaginationProps } from '@molecule/app-ui';\nexport declare function Pagination(props: PaginationProps): unknown;\n",
      'dist/index.d.ts': [
        "import type { FormProps as CoreFormProps } from '@molecule/app-ui';",
        'export type WithNodes<T, K extends string> = T & Record<K, unknown>;',
        "export declare function Form(props: WithNodes<CoreFormProps, 'children'>): unknown;",
        "export { Pagination } from '#kit';",
      ].join('\n'),
    })
    install(fixtureDir, 'app-routing-react-router', {
      'package.json': JSON.stringify({
        name: '@molecule/app-routing-react-router',
        version: '2.0.0',
        types: './dist/index.d.ts',
      }),
      'dist/index.d.ts': [
        'export interface ListRouteResult { page: number; setPage: (next: number) => void; }',
        'export declare function useListRoute(opts?: { pageSize?: number; pageParam?: string }): ListRouteResult;',
        'export declare function defineRoute<T extends string>(path: T): { path: T };',
      ].join('\n'),
    })
    install(fixtureDir, 'app-i18n', {
      'package.json': JSON.stringify({
        name: '@molecule/app-i18n',
        version: '1.10.0',
        types: './dist/index.d.ts',
      }),
      'dist/index.d.ts': [
        "export interface DateFormatOptions { dateStyle?: 'full' | 'long' | 'medium' | 'short'; }",
        'export interface I18nProvider { formatDate(value: Date | string, options?: DateFormatOptions): string; }',
      ].join('\n'),
    })
    install(fixtureDir, 'app-react', {
      'package.json': JSON.stringify({
        name: '@molecule/app-react',
        version: '2.5.0',
        types: './dist/index.d.ts',
      }),
      'dist/index.d.ts': [
        "import type { I18nProvider } from '@molecule/app-i18n';",
        "export interface UseTranslationResult { locale: string; formatDate: I18nProvider['formatDate']; }",
        'export declare function useTranslation(): UseTranslationResult;',
      ].join('\n'),
    })
    for (const targetDir of hasMonorepoPackages ? [fixtureDir, workspaceRoot] : [fixtureDir]) {
      const result = await call({
        directory: targetDir,
        view: 'contract',
        packages: [
          { name: '@molecule/app-ui-react', symbols: ['Form', 'Pagination'] },
          { name: '@molecule/app-routing-react-router', symbols: ['useListRoute', 'defineRoute'] },
          {
            name: '@molecule/app-react',
            symbols: ['useTranslation'],
            members: ['locale', 'formatDate'],
          },
        ],
      })
      expect(result.isError).not.toBe(true)
      const out = text(result)
      expect(out.length).toBeLessThanOrEqual(100_000)
      expect(out).not.toContain('\u2014')
      expect(out).toContain('## @molecule/app-ui-react@')
      expect(out).toContain('submitError?: unknown;')
      expect(out).toContain('page: number;')
      expect(out).toContain('totalPages: number;')
      expect(out).toContain('## @molecule/app-routing-react-router@')
      expect(out).toContain('interface ListRouteResult')
      expect(out).toContain('## @molecule/app-react@')
      expect(out).toContain('interface DateFormatOptions')
      expect(out).toContain("dateStyle?: 'full' | 'long' | 'medium' | 'short';")

      const capped = await call({
        directory: targetDir,
        view: 'contract',
        max_chars: 15_600,
        packages: [
          { name: '@molecule/app-ui-react', symbols: ['Form', 'Pagination'] },
          { name: '@molecule/app-routing-react-router', symbols: ['useListRoute', 'defineRoute'] },
          {
            name: '@molecule/app-react',
            symbols: ['useTranslation'],
            members: ['locale', 'formatDate'],
          },
        ],
      })
      expect(capped.isError).not.toBe(true)
      expect(text(capped).length).toBeLessThanOrEqual(15_600)
    }
  })

  it('supports view:"contract" single-package, missing subpath disclosure, containment refusal, and hosted prospective fallback', async () => {
    const root = project()
    install(root, 'api-booking-fixture', {
      'package.json': JSON.stringify({
        name: '@molecule/api-booking-fixture',
        version: '2.3.4',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './helpers': { types: './dist/helpers.d.ts', import: './dist/helpers.js' },
        },
      }),
      'README.md': '# Booking Fixture\n',
      'dist/index.d.ts': [
        'export interface SlotRequest { roomId: string; minutes: number }',
        'export interface SlotBooking { bookingId: string; confirmed: boolean }',
        'export declare function reserveSlot(req: SlotRequest): Promise<SlotBooking>;',
      ].join('\n'),
      'dist/helpers.d.ts': 'export declare function formatBookingCode(id: string): string;\n',
    })

    // Implicit contract mode when `symbols` is provided without `section`/`search`.
    const implicit = text(
      await call({
        name: '@molecule/api-booking-fixture',
        directory: root,
        symbols: ['reserveSlot'],
      }),
    )
    expect(implicit).toContain('## @molecule/api-booking-fixture@2.3.4')
    expect(implicit).toContain('function reserveSlot(req: SlotRequest): Promise<SlotBooking>;')
    expect(implicit).toContain('interface SlotRequest')
    expect(implicit).toContain('interface SlotBooking')
    expect(implicit).not.toContain('\u2014')

    // Missing subpath reports available subpaths explicitly.
    const missingSub = text(
      await call({
        name: '@molecule/api-booking-fixture',
        subpath: './nonexistent',
        view: 'contract',
        directory: root,
      }),
    )
    expect(missingSub).toContain('not exported')
    expect(missingSub).toContain('./helpers')

    // Containment: traversal names and traversal subpaths are rejected cleanly.
    const badName = text(await call({ name: '..', view: 'contract', directory: root }))
    expect(badName).toContain('Invalid package name')
    const badSub = text(
      await call({
        name: '@molecule/api-booking-fixture',
        subpath: '../outside',
        view: 'contract',
        directory: root,
      }),
    )
    expect(badSub).toContain('Invalid package name')

    // Hosted remote falls back gracefully to prospective published README when not installed locally.
    const remoteOut = text(
      await remoteCall({
        name: 'api-remote-contract-uninstalled',
        view: 'contract',
        symbols: ['Token'],
      }),
    )
    expect(remoteOut).toContain('prospective')
    expect(remoteOut).toContain('Token')
  })

  it('replays Wave 19 Events 20, 44, 50, 57, 64, and 72 through the real stdio MCP read_package_doc tool in standalone temp fixtures', async () => {
    const root = project()

    // Install standalone fixture packages (never relying on monorepo root node_modules).
    install(root, 'app-margin-notes-html', {
      'package.json': JSON.stringify({
        name: '@molecule/app-margin-notes-html',
        version: '1.5.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'README.md': [
        '# @molecule/app-margin-notes-html',
        '',
        '## Quick Start',
        '',
        '```ts',
        "import { renderMarginNotes, marginNotesStyleTag, marginNotesScriptTag } from '@molecule/app-margin-notes-html'",
        'const out = renderMarginNotes({ blocks: [], notes: [] })',
        '```',
        '',
        '### Styling & CSS variables',
        '',
        'Include base CSS before your site CSS (breakpoint 768px). Tokens: `--mn-measure`, `--mn-gutter`, `--mn-gap`, `--mn-sticky-top`.',
        '',
        '### Selectors for tests',
        '',
        'Root `[data-mn-root]`, blocks `[data-mn-block]`, notes `[data-mn-note]`, `data-mol-id`.',
      ].join('\n'),
      'dist/index.d.ts': [
        'export interface MarginNotesBlock { id: string; html: string; noteIds?: string[]; }',
        'export interface MarginNote { id: string; kind: string; html: string; }',
        'export interface RenderMarginNotesOptions { blocks: MarginNotesBlock[]; notes?: MarginNote[]; align?: "row" | "first-target"; }',
        'export interface RenderedMarginNotes { html: string; switchesHtml: string; hasNotes: boolean; }',
        'export declare function renderMarginNotes(options: RenderMarginNotesOptions): RenderedMarginNotes;',
        'export declare function marginNotesStyleTag(): string;',
        'export declare function marginNotesScriptTag(): string;',
        `export declare const marginNotesCss = "${'--mn-measure:36rem;'.repeat(200)}";`,
      ].join('\n'),
    })

    install(root, 'api-resource-article', {
      'package.json': JSON.stringify({
        name: '@molecule/api-resource-article',
        version: '1.12.0',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './express': { types: './dist/router.d.ts', import: './dist/router.js' },
        },
      }),
      'README.md': [
        '# @molecule/api-resource-article',
        '',
        '## Quick Start',
        '',
        '```ts',
        "import { createArticle, listArticles } from '@molecule/api-resource-article'",
        "await createArticle('u1', { title: 'Hi', body: 'Body' })",
        '```',
        '',
        '## Injection Notes',
        '',
        '- Blank titles or bodies are rejected with HTTP 400. GET /articles rejects unauthenticated status=draft with 401 and cross-author authorId with 403; non-authors get 404 on drafts; optional features return HTTP 503 when tables are missing.',
        '- Defaults: status defaults to published; preserveSlug defaults to published; drafts are private to their author.',
      ].join('\n'),
      'dist/index.d.ts': [
        'export declare class ArticleFeatureUnavailableError extends Error { code: string; }',
        'export interface CreateArticleInput { title: string; body: string; tagList?: string[]; }',
        'export interface Article { id: string; slug: string; title: string; body: string; }',
        'export declare function createArticle(authorId: string, input: CreateArticleInput): Promise<Article>;',
        'export declare function listArticles(options?: { tag?: string; limit?: number }): Promise<{ data: Article[]; total: number }>;',
        'export declare const createArticleSchema: z.ZodObject<{ title: z.ZodString; body: z.ZodString; metadata: z.ZodOptional<z.ZodUnknown & z.ZodType<Record<string, unknown>, unknown, z.core.$ZodTypeInternals<Record<string, unknown>, unknown>>>; }, z.core.$strip>;',
      ].join('\n'),
      'dist/router.d.ts': [
        'export interface CreateArticleRouterOptions { preserveSlug?: boolean | "published"; enableFeed?: boolean; }',
        'export declare function createArticleRouter(options?: CreateArticleRouterOptions): unknown;',
      ].join('\n'),
    })

    for (let i = 1; i <= 5; i++) {
      install(root, `api-helper-${i}`, {
        'package.json': JSON.stringify({
          name: `@molecule/api-helper-${i}`,
          version: '1.0.0',
          exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        }),
        'README.md': `# @molecule/api-helper-${i}\n\n## Usage\nHelper ${i} usage note.\n`,
        'dist/index.d.ts': `export declare function runHelper${i}(input: string): string;\n`,
      })
    }

    // Event 44: repeated root `@molecule/api-resource-article` entries coalesce cleanly while keeping `/express` distinct,
    // collapsing Zod internals and surfacing clean schema shapes.
    const event44 = text(
      await call({
        directory: root,
        view: 'contract',
        packages: [
          { name: '@molecule/api-resource-article', symbols: ['createArticle'] },
          { name: '@molecule/api-resource-article', symbols: ['createArticleSchema'] },
          { name: '@molecule/api-resource-article/express' },
        ],
      }),
    )
    expect(event44.match(/## @molecule\/api-resource-article@/g)).toHaveLength(1)
    expect(event44).toContain('## @molecule/api-resource-article/express@1.12.0')
    expect(event44).toContain('function createArticle(')
    expect(event44).toContain('// Schema shape for createArticleSchema:')
    expect(event44).not.toContain('$ZodTypeInternals')
    expect(event44).not.toContain('$strip')
    expect(event44).not.toContain('\u2014')

    // Event 50: 7-package mixed batch (contract + doc entries) where margin-notes has 3 wrong guesses ->
    // RenderMarginNotesOptions and RenderedMarginNotes MUST survive!
    const event50 = text(
      await call({
        directory: root,
        packages: [
          {
            name: '@molecule/app-margin-notes-html',
            view: 'contract',
            symbols: [
              'renderMarginNotes',
              'MarginNotesOptions',
              'MarginNotesScript',
              'MarginNotesStyle',
            ],
          },
          { name: '@molecule/api-resource-article', view: 'contract', symbols: ['createArticle'] },
          { name: '@molecule/api-helper-1', section: 'Usage' },
          { name: '@molecule/api-helper-2', section: 'Usage' },
          { name: '@molecule/api-helper-3', section: 'Usage' },
          { name: '@molecule/api-helper-4', view: 'contract' },
          { name: '@molecule/api-helper-5', view: 'contract' },
        ],
      }),
    )
    expect(event50.length).toBeLessThanOrEqual(7_800)
    expect(event50).toContain('function renderMarginNotes(options: RenderMarginNotesOptions)')
    expect(event50).toContain('interface RenderMarginNotesOptions')
    expect(event50).toContain('interface RenderedMarginNotes')
    expect(event50).toContain('Helper 1 usage note.')
    expect(event50).not.toContain('\u2014')
    expect((event50.match(/^```/gm) ?? []).length % 2).toBe(0)

    // Event 57: mixed batch contract entry WITH accompanying `sections` and `search` MUST NOT silently discard them!
    const event57 = text(
      await call({
        directory: root,
        packages: [
          {
            name: '@molecule/app-margin-notes-html',
            view: 'contract',
            symbols: ['renderMarginNotes'],
            sections: ['Styling & CSS variables'],
            search: '--mn-measure',
          },
          { name: '@molecule/api-helper-1', section: 'Usage' },
        ],
      }),
    )
    expect(event57).toContain('function renderMarginNotes(options: RenderMarginNotesOptions)')
    expect(event57).toContain('interface RenderMarginNotesOptions')
    expect(event57).toContain('### Styling & CSS variables')
    expect(event57).toContain('### Search: "--mn-measure"')
    expect(event57).toContain('--mn-measure')
    expect(event57.split('### Search:')[0]).not.toContain('\u2014')

    // Events 64 & 72: contract view surfaces documented router HTTP statuses and resource defaults.
    const event64 = text(
      await call({
        directory: root,
        name: '@molecule/api-resource-article',
        view: 'contract',
      }),
    )
    expect(event64).toContain('Runtime behavior:')
    expect(event64).toContain('HTTP statuses:')
    expect(event64).toContain('400')
    expect(event64).toContain('401')
    expect(event64).toContain('403')
    expect(event64).toContain('404')
    expect(event64).toContain('503')
    expect(event64).not.toContain('\u2014')

    // Event 20: active provisional AGENTS.md creation marker triggers bounded wait so declarations unpack cleanly!
    const creatingRoot = project()
    const userPkg = install(creatingRoot, 'api-resource-user', {
      'package.json': JSON.stringify({
        name: '@molecule/api-resource-user',
        version: '1.4.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
    })
    const agentsFile = join(creatingRoot, 'AGENTS.md')
    fs.writeFileSync(
      agentsFile,
      '# Project\n\n> **`npx mlcl create` is still writing this project.** Files may not be here yet.\n',
    )
    const unpackTimer = setTimeout(() => {
      fs.mkdirSync(join(userPkg, 'dist'), { recursive: true })
      fs.writeFileSync(
        join(userPkg, 'dist', 'index.d.ts'),
        'export declare function getPublicProfiles(ids: string[]): Promise<Record<string, unknown>>;\n',
      )
      fs.writeFileSync(agentsFile, '# Project\n\nReady.\n')
    }, 100)
    try {
      const event20 = text(
        await call({
          directory: creatingRoot,
          name: '@molecule/api-resource-user',
          view: 'contract',
        }),
      )
      expect(event20).toContain('## @molecule/api-resource-user@1.4.0')
      expect(event20).toContain('function getPublicProfiles(')
      expect(event20).not.toContain('no TypeScript declaration entry')
    } finally {
      clearTimeout(unpackTimer)
    }
  })

  it('Wave 27 P0.3: never emits partial numbered code examples or raw mid-expression cuts in search excerpts', () => {
    // 1. Oversized fenced code block matching search term yields an explicit `(excerpt)` header
    //    and actionable section selector instead of a partial numbered example!
    const hugeFenceReadme = [
      '# @acme/renderer',
      '',
      '## Custom Pipelines',
      '',
      'Configure custom pipelines with `renderPipeline`:',
      '',
      '```ts',
      "import { renderPipeline } from '@acme/renderer'",
      ...Array.from(
        { length: 65 },
        (_, i) => `const stage_${i} = renderPipeline({ step: ${i}, detail: "${'x'.repeat(25)}" })`,
      ),
      '```',
    ].join('\n')
    const fencedSearch = searchPackageDoc(hugeFenceReadme, ['renderPipeline'], [], undefined, {
      maxTotalChars: 900,
    })
    expect(fencedSearch.doc.length).toBeLessThanOrEqual(900)
    expect(fencedSearch.doc).toContain('(excerpt)')
    expect(fencedSearch.doc).toContain('read section "Custom Pipelines" whole')
    expect(fencedSearch.doc).not.toContain('stage_60')
    expect(fencedSearch.doc).not.toContain('\u2014')
    const fenceMarkers = fencedSearch.doc.match(/^\s*(?:\d+:\s*)?```/gm) ?? []
    expect(fenceMarkers.length % 2).toBe(0)

    // 2. Multi-term tight shared cap repacks whole units cleanly without cutting continuation
    //    markers or declarations mid-line.
    const declA =
      'export interface AlphaConfig {\n' +
      Array.from({ length: 40 }, (_, i) => `  alphaField_${i}: string;`).join('\n') +
      '\n}'
    const declB =
      'export interface BetaConfig {\n' +
      Array.from({ length: 40 }, (_, i) => `  betaField_${i}: number;`).join('\n') +
      '\n}'
    const tightMulti = searchPackageDoc(
      hugeFenceReadme,
      ['AlphaConfig', 'BetaConfig', 'renderPipeline'],
      [
        { path: 'dist/a.d.ts', text: declA },
        { path: 'dist/b.d.ts', text: declB },
      ],
      undefined,
      { maxTotalChars: 1_200 },
    )
    expect(tightMulti.doc.length).toBeLessThanOrEqual(1_200)
    expect(tightMulti.doc).toContain('(excerpt)')
    expect(tightMulti.doc).not.toContain('\u2014')
    const multiFenceMarkers = tightMulti.doc.match(/^\s*(?:\d+:\s*)?```/gm) ?? []
    expect(multiFenceMarkers.length % 2).toBe(0)
    // No truncated mid-identifier continuation marker (e.g. `alphaField_1…(total search cap reached)`).
    expect(tightMulti.doc).not.toMatch(/[A-Za-z0-9_]+…\(total search cap reached\)/)
  })
})
