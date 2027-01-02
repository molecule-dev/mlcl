/**
 * `mlcl docs` and `mlcl examples`: how an agent in any harness reads a package's docs and finds a
 * working example slice, the way the Molecule harness's `read_molecule_doc` and `find_example`
 * tools do.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { format, stripVTControlCharacters } from 'node:util'

import { Config } from '@oclif/core'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { PACKUMENT_README_LIMIT, registryFetch } from '../../lib/__tests__/helpers/npm-registry.js'
import Docs from '../docs.js'
import Examples from '../examples.js'

const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')

let config: Config
beforeAll(async () => {
  config = await Config.load(MLCL_ROOT)
})

const cwd = process.cwd()
const dirs: string[] = []
afterEach(() => {
  process.chdir(cwd)
  vi.unstubAllGlobals()
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

/** Run a real command; return what it printed and how it ended. */
async function run(
  command: typeof Docs | typeof Examples,
  argv: string[],
): Promise<{ out: string; exit: number }> {
  let out = ''
  const log = vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
    out += `${format(...args)}\n`
  })
  let exit = 0
  try {
    await command.run(argv, config)
  } catch (error) {
    const code = (error as { oclif?: { exit?: number } }).oclif?.exit
    if (code === undefined) throw error
    exit = code
  } finally {
    log.mockRestore()
  }
  return { out: stripVTControlCharacters(out), exit }
}

/** A project with one installed package whose README is `readme`. */
function project(readme: string): string {
  const root = mkdtempSync(join(tmpdir(), 'mlcl-docs-'))
  dirs.push(root)
  const pkg = join(root, 'node_modules', '@molecule', 'api-demo')
  mkdirSync(join(pkg, 'dist'), { recursive: true })
  writeFileSync(join(pkg, 'README.md'), readme)
  writeFileSync(
    join(pkg, 'dist', 'index.d.ts'),
    'export declare function demoQuery(table: string): Promise<unknown[]>\n',
  )
  mkdirSync(join(root, 'api'), { recursive: true })
  return root
}

const README = `# @molecule/api-demo\n\nDemo overview.\n\n## API\n\n#### \`demoQuery(table)\`\n\nRuns the demo query.\n\n## Injection Notes\n\nWire it first.\n`

describe('mlcl docs', () => {
  it('reads the installed copy from a workspace below the project root, one section at a time', async () => {
    process.chdir(join(project(README), 'api'))
    const { out, exit } = await run(Docs, ['@molecule/api-demo', '--section', 'demoQuery'])
    expect(exit).toBe(0)
    expect(out).toContain('# @molecule/api-demo (installed copy)')
    expect(out).toContain('Runs the demo query.')
    expect(out).not.toContain('Wire it first.')
  })

  it('searches the type declarations of the installed copy', async () => {
    process.chdir(project(README))
    const { out } = await run(Docs, ['api-demo', '--search', 'demoQuery'])
    expect(out).toContain('dist/index.d.ts')
  })

  it('reads the published README from npm when the package is not installed', async () => {
    process.chdir(project(README))
    const published = { readme: '# @molecule/api-other\n\nFrom npm.\n', version: '1.2.3' }
    const fetch = vi.fn(registryFetch(published))
    vi.stubGlobal('fetch', fetch)
    vi.stubEnv('npm_config_registry', '')
    const { out, exit } = await run(Docs, ['api-other'])
    expect(exit).toBe(0)
    expect(fetch.mock.calls.map((call) => String(call[0]))).toEqual([
      'https://registry.npmjs.org/@molecule%2Fapi-other/latest',
      'https://registry.npmjs.org/@molecule/api-other/-/api-other-1.2.3.tgz',
    ])
    expect(out).toContain('# @molecule/api-other (npm, 1.2.3)')
    expect(out).toContain('From npm.')
    // Under npm or npx the registry npm is configured with answers (a company mirror, a local one).
    // A new directory: npm's answer is kept per directory for the life of the process.
    process.chdir(project(README))
    const local = vi.fn(registryFetch(published, 'http://127.0.0.1:4873/'))
    vi.stubGlobal('fetch', local)
    vi.stubEnv('npm_config_registry', 'http://127.0.0.1:4873')
    expect((await run(Docs, ['api-other'])).out).toContain('From npm.')
    expect(local.mock.calls[0]?.[0]).toBe('http://127.0.0.1:4873/@molecule%2Fapi-other/latest')
    vi.unstubAllEnvs()
  })

  // Scaffold eval, 2026-11-23: npm cuts a packument's `readme` at 65,536 characters, so
  // `mlcl docs @molecule/app-react --section useLogin` (README 123 kB, the section at 94 kB) failed
  // and Codex read the package's dist files instead.
  it('reads a long published README whole, from the tarball', async () => {
    process.chdir(project(README))
    const filler = `${'filler line\n'.repeat(Math.ceil(PACKUMENT_README_LIMIT / 12) + 100)}`
    const readme = `# @molecule/api-long\n\nLong.\n\n## API\n\n${filler}\n#### \`lateFunction()\`\n\nPast the cut.\n`
    expect(readme.length).toBeGreaterThan(PACKUMENT_README_LIMIT)
    vi.stubGlobal('fetch', vi.fn(registryFetch({ readme })))
    vi.stubEnv('npm_config_registry', '')
    const { out, exit } = await run(Docs, ['api-long', '--section', 'lateFunction'])
    expect(exit).toBe(0)
    expect(out).toContain('Past the cut.')
    vi.unstubAllEnvs()
  })

  it('reads an unquoted section name of several words as one section (OLD MUSTFAIL)', async () => {
    // `--section Quick Start` without quotes reached the command as a second package "Start", and
    // it exited 2 (harness eval `add`, 2026-11-25, Codex).
    process.chdir(project(README))
    const { out, exit } = await run(Docs, ['@molecule/api-demo', '--section', 'Injection', 'Notes'])
    expect(exit).toBe(0)
    expect(out).toContain('Wire it first.')
    expect(out).not.toContain('Runs the demo query.')
  })

  it('joins a lowercase word that names no package, and refuses a section with no package', async () => {
    // glm-5.4 review, 2026-11-25: `--section Editing translations` read a package "translations", and
    // `mlcl docs --section Quick Start` printed nothing and exited 0.
    process.chdir(project(README))
    const lower = await run(Docs, ['api-demo', '--section', 'Injection', 'notes'])
    expect(lower.exit).toBe(0)
    expect(lower.out).toContain('Wire it first.')
    const none = await run(Docs, ['--section', 'Quick', 'Start'])
    expect(none.exit).toBe(2)
  })

  it('counterexample: a package name after the section is still a package', async () => {
    process.chdir(project(README))
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 404 })),
    )
    const { out, exit } = await run(Docs, ['--section', 'demoQuery', 'api-demo', 'api-missing'])
    expect(exit).toBe(1)
    expect(out).toContain('Runs the demo query.')
    expect(out).toContain('npm has no README')
  })

  it('exits 1 for a missing section or package, and 2 for a name that is not a package name', async () => {
    process.chdir(project(README))
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 404 })),
    )
    expect((await run(Docs, ['api-demo', '--section', 'nothing'])).exit).toBe(1)
    const missing = await run(Docs, ['api-missing'])
    expect(missing.exit).toBe(1)
    expect(missing.out).toContain('npm has no README')
    expect((await run(Docs, ['../escape'])).exit).toBe(2)
  })

  it('supports --view contract, --symbols, --members, --subpath, inline subpaths, combined selectors, coalescing, and --json', async () => {
    const root = mkdtempSync(join(tmpdir(), 'mlcl-docs-contract-'))
    dirs.push(root)
    const pkgDir = join(root, 'node_modules', '@molecule', 'app-widget-demo')
    mkdirSync(join(pkgDir, 'dist'), { recursive: true })
    writeFileSync(
      join(pkgDir, 'package.json'),
      JSON.stringify({
        name: '@molecule/app-widget-demo',
        version: '2.4.0',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './express': { types: './dist/express.d.ts', import: './dist/express.js' },
        },
      }),
    )
    writeFileSync(
      join(pkgDir, 'README.md'),
      [
        '# @molecule/app-widget-demo',
        '',
        '## Quick Start',
        '',
        '```ts',
        "import { renderWidget } from '@molecule/app-widget-demo'",
        "renderWidget({ title: 'Hi' })",
        '```',
        '',
        '### Styling & CSS variables',
        '',
        'Tokens: `--demo-gap`, `--demo-surface` (breakpoint 768px). Root `[data-demo-root]`.',
      ].join('\n'),
    )
    writeFileSync(
      join(pkgDir, 'dist', 'index.d.ts'),
      [
        'export declare class AlphaWidgetError extends Error { code: string; }',
        'export interface WidgetOptions { title: string; subtitle?: string; onClose?: () => void; }',
        'export interface WidgetHandle { destroy: () => void; refresh: (force?: boolean) => void; }',
        'export declare function renderWidget(options: WidgetOptions): WidgetHandle;',
      ].join('\n'),
    )
    writeFileSync(
      join(pkgDir, 'dist', 'express.d.ts'),
      [
        'export interface DemoRouterOptions { rateLimit?: boolean; }',
        'export declare function createDemoRouter(options?: DemoRouterOptions): unknown;',
      ].join('\n'),
    )

    process.chdir(root)

    // 1. Bare `--view contract` prioritizes Quick Start imports over alphabetical error classes and surfaces runtime behavior.
    const bare = await run(Docs, ['@molecule/app-widget-demo', '--view', 'contract'])
    expect(bare.exit).toBe(0)
    expect(bare.out).toContain('## @molecule/app-widget-demo@2.4.0')
    expect(bare.out).toContain('function renderWidget(options: WidgetOptions): WidgetHandle;')
    expect(bare.out).toContain('interface WidgetOptions')
    expect(bare.out).toContain('--demo-gap')
    expect(bare.out).toContain('data-demo-root')
    expect(bare.out).not.toContain('\u2014')

    // 2. Implicit contract mode via `--symbols` + `--members` (comma-separated).
    const members = await run(Docs, [
      'app-widget-demo',
      '--symbols',
      'renderWidget',
      '--members',
      'destroy,refresh',
    ])
    expect(members.exit).toBe(0)
    expect(members.out).toContain('// Selected members on renderWidget:')
    expect(members.out).toContain('destroy: () => void')
    expect(members.out).toContain('refresh: (force?: boolean) => void')

    // 3. Inline subpath AND `--subpath` flag parity.
    const inlineSub = await run(Docs, ['@molecule/app-widget-demo/express', '--view', 'contract'])
    expect(inlineSub.exit).toBe(0)
    expect(inlineSub.out).toContain('## @molecule/app-widget-demo/express@2.4.0')
    expect(inlineSub.out).toContain('function createDemoRouter(options?: DemoRouterOptions)')

    const flagSub = await run(Docs, [
      'app-widget-demo',
      '--subpath',
      './express',
      '--symbols',
      'createDemoRouter',
    ])
    expect(flagSub.exit).toBe(0)
    expect(flagSub.out).toContain('## @molecule/app-widget-demo/express@2.4.0')
    expect(flagSub.out).toContain('interface DemoRouterOptions')

    // 4. Combined `--view contract` + `--section` + `--search` honors every selector.
    const combined = await run(Docs, [
      '@molecule/app-widget-demo',
      '--view',
      'contract',
      '--symbols',
      'renderWidget',
      '--section',
      'Styling & CSS variables',
      '--search',
      '--demo-surface',
    ])
    expect(combined.exit).toBe(0)
    expect(combined.out).toContain('function renderWidget(options: WidgetOptions)')
    expect(combined.out).toContain('### Styling & CSS variables')
    expect(combined.out).toContain('### Search: "--demo-surface"')

    // 5. Duplicate positional args coalesce cleanly and `--json` returns structured metadata.
    const coalescedJson = await run(Docs, [
      '@molecule/app-widget-demo',
      'app-widget-demo',
      '--view',
      'contract',
      '--json',
    ])
    expect(coalescedJson.exit).toBe(0)
    const parsed = JSON.parse(coalescedJson.out) as Array<{
      package: string
      importPath: string
      subpath: string
      view: string
      version: string
      found: boolean
      text: string
    }>
    expect(parsed).toHaveLength(1)
    expect(parsed[0]).toMatchObject({
      package: 'app-widget-demo',
      importPath: '@molecule/app-widget-demo',
      subpath: '.',
      view: 'contract',
      version: '2.4.0',
      found: true,
    })

    // 6. Missing subpath exits 1 with available subpaths; traversal subpath exits 2.
    const badSub = await run(Docs, [
      '@molecule/app-widget-demo',
      '--subpath',
      './nope',
      '--view',
      'contract',
    ])
    expect(badSub.exit).toBe(1)
    expect(badSub.out).toContain('not exported')
    expect(badSub.out).toContain('./express')

    const traversalSub = await run(Docs, [
      '@molecule/app-widget-demo',
      '--subpath',
      '../escape',
      '--view',
      'contract',
    ])
    expect(traversalSub.exit).toBe(2)

    // 7. All requested symbols missing exits 1 with closest suggestions.
    const missSym = await run(Docs, ['@molecule/app-widget-demo', '--symbols', 'renderWidgt'])
    expect(missSym.exit).toBe(1)
    expect(missSym.out).toContain('renderWidget')

    // 8. Wave 22: scalar multi-section + search is capped <= 8,000 chars by default,
    //    `--view full` / `--max-chars` expand cleanly, and missing headings surface closest matches.
    const longPkgDir = join(root, 'node_modules', '@molecule', 'app-long-demo')
    mkdirSync(longPkgDir, { recursive: true })
    const longBody = (tag: string): string =>
      Array.from(
        { length: 55 },
        (_, i) =>
          `${tag} line ${i}: topmost IntersectionObserver clearance token --tok-${i} and selector data-mn-item-${i}.`,
      ).join('\n')
    writeFileSync(
      join(longPkgDir, 'README.md'),
      [
        '# @molecule/app-long-demo',
        '',
        '### Runtime contract',
        '',
        longBody('Runtime'),
        '',
        '### Styling & CSS variables',
        '',
        longBody('Styling'),
        '',
        '### Browser Behavior (Mobile Panel)',
        '',
        'Handles hover, focus, tap-to-pin, and Escape dismissal.',
        longBody('Behavior'),
      ].join('\n'),
    )
    // Without --max-chars, named sections and search return complete content within transport limits.
    const cliFullSinglePass = await run(Docs, [
      '@molecule/app-long-demo',
      '--section',
      'Runtime contract',
      '--section',
      'Styling & CSS variables',
      '--section',
      'Browser Behavior (Mobile Panel)',
      '--search',
      'topmost',
    ])
    expect(cliFullSinglePass.exit).toBe(0)
    expect(cliFullSinglePass.out).toContain('### Runtime contract')
    expect(cliFullSinglePass.out).toContain('### Styling & CSS variables')
    expect(cliFullSinglePass.out).toContain('### Browser Behavior (Mobile Panel)')
    expect(cliFullSinglePass.out).toContain('### Search: "topmost"')

    // Explicit --max-chars strictly caps output and paginates across pages cleanly.
    const cliFullP1 = await run(Docs, [
      '@molecule/app-long-demo',
      '--view',
      'full',
      '--max-chars',
      '7800',
      '--section',
      'Runtime contract',
      '--section',
      'Styling & CSS variables',
      '--section',
      'Browser Behavior (Mobile Panel)',
      '--search',
      'topmost',
    ])
    expect(cliFullP1.exit).toBe(0)
    expect(cliFullP1.out.length).toBeLessThanOrEqual(8_000)
    expect(cliFullP1.out).toContain('page 1/')
    expect(cliFullP1.out).toContain('--page 2')
    const cliFullP2 = await run(Docs, [
      '@molecule/app-long-demo',
      '--view',
      'full',
      '--max-chars',
      '7800',
      '--page',
      '2',
      '--section',
      'Runtime contract',
      '--section',
      'Styling & CSS variables',
      '--section',
      'Browser Behavior (Mobile Panel)',
      '--search',
      'topmost',
    ])
    expect(cliFullP2.exit).toBe(0)
    expect(cliFullP2.out.length).toBeLessThanOrEqual(8_000)
    const cliFullP3 = await run(Docs, [
      '@molecule/app-long-demo',
      '--view',
      'full',
      '--max-chars',
      '7800',
      '--page',
      '3',
      '--section',
      'Runtime contract',
      '--section',
      'Styling & CSS variables',
      '--section',
      'Browser Behavior (Mobile Panel)',
      '--search',
      'topmost',
    ])
    expect(cliFullP3.exit).toBe(0)
    expect(cliFullP3.out.length).toBeLessThanOrEqual(8_000)
    const cliRecovered = `${cliFullP1.out}\n${cliFullP2.out}\n${cliFullP3.out}`
    expect(cliRecovered).toContain('### Runtime contract')
    expect(cliRecovered).toContain('### Styling & CSS variables')
    expect(cliRecovered).toContain('### Browser Behavior (Mobile Panel)')
    expect(cliRecovered).toContain('### Search: "topmost"')
    const cliMissing = await run(Docs, ['@molecule/app-long-demo', '--section', 'Interactions'])
    expect(cliMissing.out).toContain('Closest sections:')
    expect(cliMissing.out).toContain('Browser Behavior (Mobile Panel)')
  })

  it('M2 & M3 Round 2: paginates 200k+ char sections to page 20+ without premature 64k clipping and strictly obeys --max-chars 500 across fallback, doc, and batch paths', async () => {
    const root = project(README)
    process.chdir(root)
    const hugePkgDir = join(root, 'node_modules', '@molecule', 'app-huge-cli')
    mkdirSync(hugePkgDir, { recursive: true })
    writeFileSync(
      join(hugePkgDir, 'package.json'),
      JSON.stringify({ name: '@molecule/app-huge-cli', version: '1.0.0' }),
    )
    const hugeApi = [
      '# @molecule/app-huge-cli',
      '',
      'Short overview of the huge UI kit.',
      '',
      '## Quick Start',
      '',
      '```ts',
      "import { Widget_0 } from '@molecule/app-huge-cli'",
      '```',
      '',
      '## API',
      '',
      ...Array.from(
        { length: 2_600 },
        (_, i) =>
          `### Widget_${i}\n\nWidget_${i} renders interactive surface element ${i} with full keyboard navigation and ARIA semantics.`,
      ),
    ].join('\n')
    expect(hugeApi.length).toBeGreaterThan(220_000)
    writeFileSync(join(hugePkgDir, 'README.md'), hugeApi)

    // M2: explicit --max-chars 7800 paginates a 220 KB section to page 20+ without premature 64k clipping,
    // and omitted --max-chars paginates cleanly at the 100 KB transport ceiling.
    const p20 = await run(Docs, [
      '@molecule/app-huge-cli',
      '--section',
      'API',
      '--view',
      'full',
      '--max-chars',
      '7800',
      '--page',
      '20',
    ])
    expect(p20.exit).toBe(0)
    expect(p20.out.trimEnd().length).toBeLessThanOrEqual(7_900)
    expect(p20.out).toContain('page 20/')
    expect(p20.out).not.toContain('exceeds')
    expect(p20.out).toMatch(/### Widget_\d+/)

    const transportP1 = await run(Docs, [
      '@molecule/app-huge-cli',
      '--section',
      'API',
      '--view',
      'full',
      '--page',
      '1',
    ])
    expect(transportP1.exit).toBe(0)
    expect(transportP1.out.trimEnd().length).toBeLessThanOrEqual(100_000)
    expect(transportP1.out).toContain('page 1/')
    expect(transportP1.out).toContain('--page 2')

    // M3: `--max-chars 500` strictly bounds installed doc view, multi-package doc view, AND uninstalled npm fallback!
    const doc500 = await run(Docs, [
      '@molecule/app-huge-cli',
      '--view',
      'doc',
      '--max-chars',
      '500',
    ])
    expect(doc500.exit).toBe(0)
    expect(doc500.out.trimEnd().length).toBeLessThanOrEqual(500)

    const secondDir = join(root, 'node_modules', '@molecule', 'app-second-cli')
    mkdirSync(secondDir, { recursive: true })
    writeFileSync(
      join(secondDir, 'package.json'),
      JSON.stringify({ name: '@molecule/app-second-cli', version: '1.0.0' }),
    )
    writeFileSync(
      join(secondDir, 'README.md'),
      '# @molecule/app-second-cli\n\nSecond package overview with detailed usage notes and examples.\n',
    )
    const batchDoc500 = await run(Docs, [
      '@molecule/app-huge-cli',
      '@molecule/app-second-cli',
      '--view',
      'doc',
      '--max-chars',
      '500',
    ])
    expect(batchDoc500.exit).toBe(0)
    expect(batchDoc500.out.trimEnd().length).toBeLessThanOrEqual(500)

    // Uninstalled npm fallback under `--view contract --max-chars 500` MUST strictly obey 500 chars!
    const fakeNpmReadme = [
      '# @molecule/api-uninstalled-demo',
      '',
      'Prospective overview paragraph explaining installation and usage in rich detail. '.repeat(8),
      '',
      '## Quick Start',
      '',
      '```ts',
      "import { demo } from '@molecule/api-uninstalled-demo'",
      'demo()',
      '```',
    ].join('\n')
    vi.stubGlobal('fetch', vi.fn(registryFetch({ readme: fakeNpmReadme })))
    vi.stubEnv('npm_config_registry', '')
    try {
      const fallback500 = await run(Docs, [
        '@molecule/api-uninstalled-demo',
        '--view',
        'contract',
        '--max-chars',
        '500',
      ])
      expect(fallback500.exit).toBe(0)
      expect(fallback500.out.trimEnd().length).toBeLessThanOrEqual(500)
      expect(fallback500.out).toContain('Prospective published README')
    } finally {
      vi.unstubAllEnvs()
      vi.unstubAllGlobals()
    }
  })

  it('Round 3 Defects 3 & 4: CLI --json strictly obeys --max-chars 500 serialized length and CLI --view full recovers 100% of a 450KB+ section with zero post-clipping loss', async () => {
    const root = project(README)
    process.chdir(root)
    const hugePkgDir = join(root, 'node_modules', '@molecule', 'app-angular-scale')
    mkdirSync(hugePkgDir, { recursive: true })
    writeFileSync(
      join(hugePkgDir, 'package.json'),
      JSON.stringify({ name: '@molecule/app-angular-scale', version: '1.0.0' }),
    )
    const entryCount = 4_200
    const apiEntries = Array.from(
      { length: entryCount },
      (_, i) =>
        `### Component_${i}\n\nComponent_${i} renders accessible interactive surface ${i} with keyboard focus trapping and typed props.`,
    )
    const hugeReadme = ['# @molecule/app-angular-scale', '', '## API', '', ...apiEntries].join('\n')
    expect(hugeReadme.length).toBeGreaterThan(450_000)
    writeFileSync(join(hugePkgDir, 'README.md'), hugeReadme)

    // Defect 3: CLI `--json --max-chars 500` MUST produce valid JSON with serialized length <= 500!
    const jsonDoc500 = await run(Docs, [
      '@molecule/app-angular-scale',
      '--view',
      'doc',
      '--max-chars',
      '500',
      '--json',
    ])
    expect(jsonDoc500.exit).toBe(0)
    const jsonDocTrimmed = jsonDoc500.out.trimEnd()
    expect(jsonDocTrimmed.length).toBeLessThanOrEqual(500)
    expect(() => JSON.parse(jsonDocTrimmed)).not.toThrow()

    const contractPkgDir = join(root, 'node_modules', '@molecule', 'api-user-demo')
    mkdirSync(join(contractPkgDir, 'dist'), { recursive: true })
    writeFileSync(
      join(contractPkgDir, 'package.json'),
      JSON.stringify({
        name: '@molecule/api-user-demo',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
    )
    writeFileSync(
      join(contractPkgDir, 'dist', 'index.d.ts'),
      [
        'export type FailureReason = "invalid" | "taken";',
        'export interface AccountOk { ok: true; user: { id: string; email: string; name: string; role: string; bio: string; avatar: string; }; }',
        'export interface AccountErr { ok: false; reason: FailureReason; }',
        'export declare function createAccount(email: string): Promise<AccountOk | AccountErr>;',
      ].join('\n'),
    )
    const jsonContract500 = await run(Docs, [
      '@molecule/api-user-demo',
      '--view',
      'contract',
      '--symbols',
      'createAccount',
      '--members',
      'user,reason',
      '--max-chars',
      '500',
      '--json',
    ])
    expect(jsonContract500.exit).toBe(0)
    const jsonContractTrimmed = jsonContract500.out.trimEnd()
    expect(jsonContractTrimmed.length).toBeLessThanOrEqual(500)
    const parsedContract = JSON.parse(jsonContractTrimmed) as Array<{ text: string }>
    expect(parsedContract[0]?.text).toContain('user:')
    expect(parsedContract[0]?.text).toContain('reason: FailureReason')

    // Defect 4 (M2): Iterating CLI `--section API --view full --max-chars 7800 --page N` across
    // ALL pages of a 450 KB+ section MUST stay <= 7,800 chars/page AND recover 100% of every entry!
    const page1 = await run(Docs, [
      '@molecule/app-angular-scale',
      '--section',
      'API',
      '--view',
      'full',
      '--max-chars',
      '7800',
      '--page',
      '1',
    ])
    expect(page1.exit).toBe(0)
    expect(page1.out.trimEnd().length).toBeLessThanOrEqual(7_800)
    const totalMatch = page1.out.match(/page 1\/(\d+)/)
    expect(totalMatch).toBeTruthy()
    const totalPages = Number(totalMatch![1]!)
    expect(totalPages).toBeGreaterThanOrEqual(60)

    const recoveredPages: string[] = [page1.out]
    for (let page = 2; page <= totalPages; page++) {
      const res = await run(Docs, [
        '@molecule/app-angular-scale',
        '--section',
        'API',
        '--view',
        'full',
        '--max-chars',
        '7800',
        '--page',
        String(page),
      ])
      expect(res.exit).toBe(0)
      expect(res.out.trimEnd().length).toBeLessThanOrEqual(7_800)
      recoveredPages.push(res.out)
    }

    const combined = recoveredPages.join('\n')
    let missingCount = 0
    for (let i = 0; i < entryCount; i++) {
      if (!combined.includes(`### Component_${i}\n`)) missingCount++
    }
    expect(missingCount).toBe(0)
  }, 30_000)

  it('Round 4 M2: CLI --json pagination preserves --json in printed continuation commands and recovers 100% of normalized characters when followed', async () => {
    const root = project(README)
    process.chdir(root)
    const hugePkgDir = join(root, 'node_modules', '@molecule', 'app-json-paging')
    mkdirSync(hugePkgDir, { recursive: true })
    writeFileSync(
      join(hugePkgDir, 'package.json'),
      JSON.stringify({ name: '@molecule/app-json-paging', version: '1.0.0' }),
    )
    const entryCount = 420
    const apiEntries = Array.from(
      { length: entryCount },
      (_, i) =>
        `### Widget_${i}\n\nWidget_${i} renders interactive surface ${i} with typed options and deterministic serialization.`,
    )
    const apiSection = ['## API', '', ...apiEntries].join('\n')
    const hugeReadme = ['# @molecule/app-json-paging', '', apiSection].join('\n')
    writeFileSync(join(hugePkgDir, 'README.md'), hugeReadme)

    const parseContinuationArgs = (text: string): string[] | null => {
      const m = text.match(/\.\.\.\(page \d+\/\d+; continue with ([^)]+)\)\s*$/)
      if (!m) return null
      const cmd = m[1]!.replace(/^npx\s+mlcl\s+docs\s+/, '').replace(/^mlcl\s+docs\s+/, '')
      const tokens: string[] = []
      const re = /"([^"]*)"|'([^']*)'|(\S+)/g
      let tok: RegExpExecArray | null
      while ((tok = re.exec(cmd)) !== null) {
        tokens.push(tok[1] ?? tok[2] ?? tok[3]!)
      }
      return tokens
    }

    let args: string[] | null = [
      '@molecule/app-json-paging',
      '--section',
      'API',
      '--view',
      'full',
      '--max-chars',
      '7800',
      '--json',
    ]
    const bodies: string[] = []
    let pages = 0
    while (args && pages < 50) {
      pages++
      const res = await run(Docs, args)
      expect(res.exit).toBe(0)
      const trimmed = res.out.trimEnd()
      expect(trimmed.length).toBeLessThanOrEqual(7_800)
      const parsed = JSON.parse(trimmed) as Array<{ text: string }>
      const text = parsed[0]?.text ?? ''
      const nextArgs = parseContinuationArgs(text)
      if (nextArgs) {
        expect(nextArgs).toContain('--json')
        expect(nextArgs).toContain('--max-chars')
        expect(nextArgs).toContain('7800')
      }
      bodies.push(text.replace(/\n\n\.\.\.\(page \d+\/\d+;[^)]+\)\s*$/, ''))
      args = nextArgs
    }

    expect(pages).toBeGreaterThanOrEqual(5)
    expect(args).toBeNull()
    const normalize = (s: string): string => s.replace(/\s+/g, ' ').trim()
    expect(normalize(bodies.join('\n\n'))).toBe(normalize(apiSection))
  }, 20_000)

  it('Wave 25: CLI bare package defaults to contract view and rejects --page without --view full', async () => {
    const root = mkdtempSync(join(tmpdir(), 'mlcl-docs-wave25-'))
    dirs.push(root)
    const pkgDir = join(root, 'node_modules', '@molecule', 'api-wave25-demo')
    mkdirSync(join(pkgDir, 'dist'), { recursive: true })
    writeFileSync(
      join(pkgDir, 'package.json'),
      JSON.stringify({
        name: '@molecule/api-wave25-demo',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
    )
    writeFileSync(
      join(pkgDir, 'dist', 'index.d.ts'),
      'export interface JobOpts { queue: string }\nexport declare function enqueueJob(opts: JobOpts): Promise<string>;\n',
    )
    writeFileSync(
      join(pkgDir, 'README.md'),
      '# @molecule/api-wave25-demo\n\n## Quick Start\n\n```ts\nimport { enqueueJob } from "@molecule/api-wave25-demo"\nawait enqueueJob({ queue: "mail" })\n```\n\n## Retries\n\nDetails.\n',
    )
    process.chdir(root)

    const bare = await run(Docs, ['@molecule/api-wave25-demo'])
    expect(bare.exit).toBe(0)
    expect(bare.out).toContain('## @molecule/api-wave25-demo@1.0.0')
    expect(bare.out).toContain('function enqueueJob(opts: JobOpts): Promise<string>;')
    expect(bare.out).toContain('interface JobOpts')
    expect(bare.out).toContain('Topics:')

    const badPage = await run(Docs, ['@molecule/api-wave25-demo', '--page', '2'])
    expect(badPage.exit).toBe(2)
  })

  it('Wave 26 P1.1: CLI clamps oversized --max-chars 15000, resolves --section Styling -> Layout Geometry & Custom Properties, and renders mixed batches jointly', async () => {
    const root = mkdtempSync(join(tmpdir(), 'mlcl-docs-wave26-'))
    dirs.push(root)
    const marginDir = join(root, 'node_modules', '@molecule', 'app-margin-notes-html')
    mkdirSync(join(marginDir, 'dist'), { recursive: true })
    writeFileSync(
      join(marginDir, 'package.json'),
      JSON.stringify({
        name: '@molecule/app-margin-notes-html',
        version: '1.6.5',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
    )
    writeFileSync(
      join(marginDir, 'dist', 'index.d.ts'),
      'export interface RenderMarginNotesOptions { align?: "row" | "first-target"; }\nexport declare function renderMarginNotes(opts: RenderMarginNotesOptions): string;\n',
    )
    writeFileSync(
      join(marginDir, 'README.md'),
      [
        '# @molecule/app-margin-notes-html',
        '',
        '## Injection Notes',
        '',
        '### Layout Geometry & Custom Properties',
        '',
        '| property | default |',
        '| --- | --- |',
        '| `--mn-measure` | `36rem` |',
        '| `--mn-gutter` | `18rem` |',
      ].join('\n'),
    )
    const siteDir = join(root, 'node_modules', '@molecule', 'api-static-site')
    mkdirSync(join(siteDir, 'dist'), { recursive: true })
    writeFileSync(
      join(siteDir, 'package.json'),
      JSON.stringify({
        name: '@molecule/api-static-site',
        version: '1.0.2',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
    )
    writeFileSync(
      join(siteDir, 'dist', 'index.d.ts'),
      'export declare function buildSite(rootDir: string): Promise<void>;\n',
    )
    writeFileSync(join(siteDir, 'README.md'), '# @molecule/api-static-site\n\nStatic builder.\n')
    process.chdir(root)

    // 1. `--section Styling` resolves directly to `### Layout Geometry & Custom Properties`!
    const styling = await run(Docs, ['@molecule/app-margin-notes-html', '--section', 'Styling'])
    expect(styling.exit).toBe(0)
    expect(styling.out).toContain('### Layout Geometry & Custom Properties')
    expect(styling.out).toContain('--mn-measure')
    expect(styling.out).not.toContain('\u2014')

    // 2. Oversized `--max-chars 15000` clamps cleanly to <= 7,800 instead of failing!
    const clamped = await run(Docs, [
      '@molecule/app-margin-notes-html',
      '@molecule/api-static-site',
      '--max-chars',
      '15000',
    ])
    expect(clamped.exit).toBe(0)
    expect(clamped.out.length).toBeLessThanOrEqual(7_805)
    expect(clamped.out).toContain('function renderMarginNotes')
    expect(clamped.out).toContain('function buildSite')
    expect(clamped.out).not.toContain('\u2014')

    // 3. Non-positive `--max-chars 0` still exits 2!
    const zeroMax = await run(Docs, ['@molecule/api-static-site', '--max-chars', '0'])
    expect(zeroMax.exit).toBe(2)
  })

  it('Wave 27 P0.3: CLI --json --max-chars repacks whole semantic units under heavy JSON escaping without cutting fenced code blocks', async () => {
    const root = mkdtempSync(join(tmpdir(), 'mlcl-docs-wave27-'))
    dirs.push(root)
    const dir = join(root, 'node_modules', '@molecule', 'api-escaped-demo')
    mkdirSync(join(dir, 'dist'), { recursive: true })
    writeFileSync(
      join(dir, 'package.json'),
      JSON.stringify({
        name: '@molecule/api-escaped-demo',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
    )
    writeFileSync(
      join(dir, 'dist', 'index.d.ts'),
      'export declare function renderCard(title: string): string;\n',
    )
    writeFileSync(
      join(dir, 'README.md'),
      [
        '# @molecule/api-escaped-demo',
        '',
        '## Usage',
        '',
        'Summary line before code fence.',
        '',
        '```ts',
        ...Array.from(
          { length: 24 },
          (_, i) => `const quoted_${i} = "line \\"escape\\" value_${i}\\n";`,
        ),
        '```',
      ].join('\n'),
    )
    process.chdir(root)

    const res = await run(Docs, [
      '@molecule/api-escaped-demo',
      '--section',
      'Usage',
      '--json',
      '--max-chars',
      '600',
    ])
    expect(res.exit).toBe(0)
    const trimmed = res.out.trim()
    expect(trimmed.length).toBeLessThanOrEqual(600)
    const parsed = JSON.parse(trimmed) as Array<{ text: string }>
    expect(parsed).toHaveLength(1)
    expect((parsed[0]!.text.match(/^\s*```/gm)?.length ?? 0) % 2).toBe(0)
    expect(parsed[0]!.text).not.toContain('\u2014')
  })

  it('Wave 29 L1: CLI enforces single 7,800 ceiling, bare 6,000 batch default, explicit detailed 15,600 batch ceiling, and missing vs depth vs budget distinctions', async () => {
    const root = mkdtempSync(join(tmpdir(), 'mlcl-docs-wave29-l1-'))
    dirs.push(root)

    const pkgNames = Array.from({ length: 6 }, (_, idx) => `@molecule/api-cli-mod-${idx}`)
    for (let idx = 0; idx < pkgNames.length; idx++) {
      const short = `api-cli-mod-${idx}`
      const dir = join(root, 'node_modules', '@molecule', short)
      mkdirSync(join(dir, 'dist'), { recursive: true })
      writeFileSync(
        join(dir, 'package.json'),
        JSON.stringify({
          name: `@molecule/${short}`,
          version: `2.${idx}.0`,
          exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        }),
      )
      writeFileSync(
        join(dir, 'dist', 'index.d.ts'),
        [
          `export interface DeepLeaf_${idx} { token: string; weight: number; }`,
          `export interface MidNode_${idx} { leaf: DeepLeaf_${idx}; caption: string; }`,
          `export type ValueSource_${idx}<T> = T;`,
          `export type ValueInputs_${idx}<V> = { readonly [K in keyof V]: ValueSource_${idx}<V[K]>; };`,
          `export interface RunOpts_${idx} {`,
          ...Array.from({ length: 18 }, (_, f) => `  prop_${idx}_${f}: string;`),
          `  node: MidNode_${idx};`,
          '}',
          `export interface AuxOpts_${idx} {`,
          ...Array.from({ length: 18 }, (_, f) => `  aux_${idx}_${f}?: number;`),
          '}',
          `export declare function runWork<V>(opts: RunOpts_${idx}, inputs: ValueInputs_${idx}<V>): Promise<RunOpts_${idx}>;`,
          `export declare function runAux(opts: AuxOpts_${idx}): Promise<boolean>;`,
        ].join('\n'),
      )
      writeFileSync(
        join(dir, 'README.md'),
        [
          `# @molecule/${short}`,
          '',
          `Module ${idx} guide.`,
          '',
          '## Guide',
          '',
          ...Array.from(
            { length: 100 },
            (_, n) => `Line ${idx}_${n}: cli guide body entry ${n} with extra details.`,
          ),
        ].join('\n'),
      )
    }
    process.chdir(root)

    // 1. Single-entry CLI call strictly honors explicit `--max-chars 15600` (no artificial 7,800 down-clamp).
    const singleCapped = await run(Docs, [
      pkgNames[0]!,
      '--section',
      'Guide',
      '--max-chars',
      '15600',
    ])
    expect(singleCapped.exit).toBe(0)
    expect(singleCapped.out.trimEnd().length).toBeLessThanOrEqual(15_600)

    // 2. Bare multi-package CLI batch (6 installed packages, no selectors) stays concise (never padded).
    const bare6 = await run(Docs, pkgNames)
    expect(bare6.exit).toBe(0)
    expect(bare6.out.trimEnd().length).toBeLessThanOrEqual(16_000)

    // 3. Detailed 6-package CLI batch (`--symbols` + `--max-chars 15600`) strictly obeys the explicit
    //    15,600 ceiling while resolving full transitive Molecule closure (including DeepLeaf_0)
    //    without artificial depth-2 truncation and reporting Missing export clearly.
    const detailed6 = await run(Docs, [
      ...pkgNames,
      '--symbols',
      'runWork,runAux,absentCliSymbol',
      '--max-chars',
      '15600',
    ])
    expect(detailed6.exit).toBe(0)
    const detailed6Out = detailed6.out.trimEnd()
    expect(detailed6Out.length).toBeGreaterThan(4_000)
    expect(detailed6Out.length).toBeLessThanOrEqual(15_600)
    expect(detailed6Out).toContain('Missing export: "absentCliSymbol"')
    expect(detailed6Out).toContain('interface DeepLeaf_0')
    expect(detailed6Out).not.toContain('\u2014')
    expect((detailed6Out.match(/^\s*```/gm)?.length ?? 0) % 2).toBe(0)
    for (let idx = 0; idx < 6; idx++) {
      expect(detailed6Out).toContain(`interface RunOpts_${idx}`)
      expect(detailed6Out).toContain(`type ValueSource_${idx}<T> = T;`)
    }
  })

  it('Wave 37 Phase 5: never clamps bare --view doc down to 2,000 when --max-chars is omitted or explicit', async () => {
    const body = Array.from(
      { length: 28 },
      (_, i) => `Paragraph ${String(i).padStart(2, '0')}: detailed usage notes ${'a'.repeat(110)}.`,
    ).join('\n\n')
    const longReadme = `# @molecule/api-demo\n\nOverview.\n\n## Guide\n\n${body}\n\n## End Marker\n\nTAIL_SENTINEL_VALUE\n`
    expect(longReadme.length).toBeGreaterThan(3_500)
    expect(longReadme.length).toBeLessThan(4_800)
    process.chdir(project(longReadme))

    // Omitted --max-chars returns the full README up to transport ceiling (no 2,000-char clamp).
    const omitted = await run(Docs, ['@molecule/api-demo', '--view', 'doc'])
    expect(omitted.exit).toBe(0)
    expect(omitted.out).toContain('TAIL_SENTINEL_VALUE')

    // Explicit --max-chars 5000 is honored above 2,000 rather than clamped down to 2,000.
    const explicit = await run(Docs, ['@molecule/api-demo', '--view', 'doc', '--max-chars', '5000'])
    expect(explicit.exit).toBe(0)
    expect(explicit.out).toContain('TAIL_SENTINEL_VALUE')
    expect(explicit.out.length).toBeGreaterThan(3_500)
    expect(explicit.out.length).toBeLessThanOrEqual(5_200)
  })

  it('Wave 38: exposes --references transitive and preserves batch declaration ledger in CLI --view types batches', async () => {
    const root = mkdtempSync(join(tmpdir(), 'mlcl-docs-w38-'))
    dirs.push(root)
    const pkgDir = join(root, 'node_modules', '@molecule', 'api-cli-refs')
    mkdirSync(join(pkgDir, 'dist'), { recursive: true })
    writeFileSync(
      join(pkgDir, 'package.json'),
      JSON.stringify({
        name: '@molecule/api-cli-refs',
        version: '1.0.0',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './extra': { types: './dist/extra.d.ts', import: './dist/extra.js' },
        },
      }),
    )
    writeFileSync(
      join(pkgDir, 'dist', 'shared.d.ts'),
      [
        'export interface DeepOptionalConfig {',
        '  readonly retries: number;',
        '  readonly jitterMs?: number;',
        '  readonly tags?: readonly string[];',
        '  readonly headers?: Record<string, string>;',
        '}',
        'export interface SharedPayload {',
        '  readonly id: string;',
        '  readonly deep?: DeepOptionalConfig;',
        '}',
      ].join('\n'),
    )
    writeFileSync(
      join(pkgDir, 'dist', 'index.d.ts'),
      [
        "import type { SharedPayload } from './shared.js';",
        'export declare function readItem(input: SharedPayload): void;',
        'export declare function handleItem(input: SharedPayload): void;',
      ].join('\n'),
    )
    writeFileSync(
      join(pkgDir, 'dist', 'extra.d.ts'),
      [
        "import type { SharedPayload } from './shared.js';",
        'export declare function handleItem(input: SharedPayload): void;',
      ].join('\n'),
    )
    process.chdir(root)

    // Default mode keeps depth-1 semantic boundary (omits DeepOptionalConfig).
    const defContract = await run(Docs, ['@molecule/api-cli-refs', '--symbols', 'readItem'])
    expect(defContract.exit).toBe(0)
    expect(defContract.out).toContain('interface SharedPayload')
    expect(defContract.out).not.toContain('interface DeepOptionalConfig')

    // Explicit --references transitive expands DeepOptionalConfig in both contract and types views.
    const transContract = await run(Docs, [
      '@molecule/api-cli-refs',
      '--symbols',
      'readItem',
      '--references',
      'transitive',
    ])
    expect(transContract.exit).toBe(0)
    expect(transContract.out).toContain('interface DeepOptionalConfig')

    const transTypes = await run(Docs, [
      '@molecule/api-cli-refs',
      '--view',
      'types',
      '--symbols',
      'readItem',
      '--references',
      'transitive',
    ])
    expect(transTypes.exit).toBe(0)
    expect(transTypes.out).toContain('export interface DeepOptionalConfig')

    // Multi-package CLI --view types batch preserves shared BatchDeclarationLedger.
    const batchTypes = await run(Docs, [
      '@molecule/api-cli-refs',
      '@molecule/api-cli-refs/extra',
      '--view',
      'types',
      '--symbols',
      'handleItem',
    ])
    expect(batchTypes.exit).toBe(0)
    const [firstPart, secondPart] = batchTypes.out.split('\n\n===\n\n')
    expect(firstPart).toContain('export interface SharedPayload')
    expect(secondPart).toContain(
      'import type { SharedPayload } from "@molecule/api-cli-refs"; // shared above',
    )
    expect(secondPart).not.toContain('export interface SharedPayload')
  })

  it('Wave 38: CLI preserves app-ui-react Behavioral Guarantees for Card DOM attributes and PageHeader heading', async () => {
    const workspaceRoot = join(MLCL_ROOT, '..')
    const installedDist = join(
      workspaceRoot,
      'node_modules',
      '@molecule',
      'app-ui-react',
      'dist',
      'index.d.ts',
    )
    if (existsSync(installedDist)) {
      process.chdir(workspaceRoot)
    } else {
      const root = mkdtempSync(join(tmpdir(), 'mlcl-docs-ui-react-'))
      dirs.push(root)
      const pkgDir = join(root, 'node_modules', '@molecule', 'app-ui-react')
      mkdirSync(join(pkgDir, 'dist'), { recursive: true })
      const siblingPkgDir = join(
        workspaceRoot,
        'molecule',
        'packages',
        'app',
        'frameworks',
        'react-ui',
      )
      const siblingPkgJson = join(siblingPkgDir, 'package.json')
      const siblingReadme = join(siblingPkgDir, 'README.md')
      const pkgVersion = existsSync(siblingPkgJson)
        ? ((JSON.parse(readFileSync(siblingPkgJson, 'utf8')) as { version?: string }).version ??
          '4.20.4')
        : '4.20.4'
      const readme = existsSync(siblingReadme)
        ? readFileSync(siblingReadme, 'utf8')
        : [
            '# @molecule/app-ui-react',
            '',
            'React UI components for molecule.dev.',
            '',
            '### Behavioral Guarantees',
            '',
            '- **DOM attributes (`Card`, `Button`, `Input`):** `Card`, `Button` and `Input` forward `automationId` as `data-mol-id`, `testId` as `data-testid`, and `id` as the DOM id (`Input` places these on the native input).',
            '- **`PageHeader` heading:** `PageHeader` `title` renders an `h1`; custom children without a title suppress the default heading (avoid adding a duplicate `<h1>`).',
          ].join('\n')
      writeFileSync(
        join(pkgDir, 'package.json'),
        JSON.stringify({
          name: '@molecule/app-ui-react',
          version: pkgVersion,
          exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        }),
      )
      writeFileSync(join(pkgDir, 'README.md'), readme)
      writeFileSync(
        join(pkgDir, 'dist', 'index.d.ts'),
        [
          'export interface BaseProps { id?: string; automationId?: string; testId?: string; className?: string; }',
          'export interface CardProps extends BaseProps { children?: unknown; }',
          'export interface PageHeaderProps extends BaseProps { title?: string; description?: string; children?: unknown; }',
          'export declare function Card(props: CardProps): unknown;',
          'export declare function PageHeader(props: PageHeaderProps): unknown;',
        ].join('\n'),
      )
      process.chdir(root)
    }

    const cardOut = await run(Docs, ['@molecule/app-ui-react', '--symbols', 'Card'])
    expect(cardOut.exit).toBe(0)
    expect(cardOut.out).toContain('automationId as data-mol-id')
    expect(cardOut.out).toContain('testId as data-testid')
    expect(cardOut.out).not.toContain('\u2014')

    const headerOut = await run(Docs, ['@molecule/app-ui-react', '--symbols', 'PageHeader'])
    expect(headerOut.exit).toBe(0)
    expect(headerOut.out).toContain('PageHeader title renders an h1')
    expect(headerOut.out).not.toContain('\u2014')
  })
})

describe('mlcl examples (zero-examples compatibility)', () => {
  it('prints a clean migration pointer with no query and returns [] with --json', async () => {
    const human = await run(Examples, [])
    expect(human.exit).toBe(0)
    expect(human.out).toContain(
      'Example slices have moved into package documentation. Use npx mlcl search and npx mlcl docs to find the current implementation.',
    )
    expect(human.out).not.toContain('\u2014')

    const json = await run(Examples, ['--json'])
    expect(json.exit).toBe(0)
    expect(JSON.parse(json.out)).toEqual([])
  })

  it('returns { query, matches: [] } for a query with --json and prints migration pointer in text mode', async () => {
    const json = await run(Examples, ['let', 'people', 'log', 'in', 'with', 'Google', '--json'])
    expect(json.exit).toBe(0)
    expect(JSON.parse(json.out)).toEqual({
      query: 'let people log in with Google',
      matches: [],
    })

    const text = await run(Examples, ['3d', 'printer', 'farm', 'telemetry'])
    expect(text.exit).toBe(0)
    expect(text.out).toContain(
      'Example slices have moved into package documentation. Use npx mlcl search and npx mlcl docs to find the current implementation.',
    )
  })

  it('exits 2 for explicit retired slugs, --file, and --all without manufacturing files', async () => {
    expect((await run(Examples, ['auth/oauth-google-login'])).exit).toBe(2)
    expect(
      (await run(Examples, ['auth/oauth-google-login', '--file', 'api/bonds/oauth-google.ts']))
        .exit,
    ).toBe(2)
    expect((await run(Examples, ['auth/oauth-google-login', '--all'])).exit).toBe(2)
    expect((await run(Examples, ['--all'])).exit).toBe(2)
    expect(
      (await run(Examples, ['auth/oauth-google-login', '--file', '../../INDEX.md'])).exit,
    ).toBe(2)
  })
})
