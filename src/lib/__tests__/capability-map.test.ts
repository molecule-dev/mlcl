import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
  buildCapabilityMap,
  CAPABILITY_MAP_MAX_BYTES,
  CAPABILITY_MAP_PATH,
  findUnbondedCores,
  MAX_CAPABILITY_SOURCE_HEADER_CHARS,
  readProjectCapabilityMap,
  readProjectSourceContracts,
  refreshAgentsCapabilityMap,
  renderCapabilityBondHeader,
  renderCapabilityMap,
  renderProjectCapabilityMap,
  renderProjectSourceContracts,
  stampCapabilityBondHeaders,
  stampCapabilitySourceHeaders,
} from '../capability-map.js'
import { synthesizeAppProjectFiles } from '../injector.js'
import { getRawRegistry, loadRegistry } from '../registry.js'
import { createApiProject, createAppProject, ensureAgentsMd } from '../scaffold.js'

const registry = getRawRegistry()
let dir: string

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'mlcl-capability-map-'))
})

afterEach(async () => {
  await rm(dir, { recursive: true, force: true })
})

describe('declared capability map', () => {
  it('names only declared guided packages in a compact scannable index and supports full detail on demand', () => {
    const entries = buildCapabilityMap(registry, [
      { name: '@molecule/app-react', workspace: 'app' },
      { name: '@molecule/app-auth', workspace: 'app' },
      { name: '@molecule/app-http', workspace: 'app' },
    ])

    expect(entries.map((entry) => entry.name)).toEqual(['@molecule/app-auth', '@molecule/app-http'])
    const text = renderCapabilityMap(entries)
    expect(text).toContain('## Declared capability map')
    expect(text).toContain('`@molecule/app-auth`')
    expect(text).toContain('`@molecule/app-http`')
    expect(text).toContain("read_package_doc({ name: '@molecule/app-auth', symbols:")
    expect(text).toContain("read_package_doc({ name: '@molecule/app-http', symbols:")
    expect(text).toContain('Binding: `@molecule/app-react`')
    expect(text).not.toContain('Wired bond:')
    expect(text).not.toContain('\u2014')
    expect(text).toContain('not using @molecule/<name> because')

    // Full prose remains available when explicitly requested via detail: 'full'.
    const fullText = renderCapabilityMap(entries, { detail: 'full' })
    for (const config of [
      "authScheme: 'Bearer'",
      "authScheme: 'Token'",
      'tokenKey',
      'mapAuthResponse',
      'currentUserEndpoint',
      'profileUpdateMethod',
      "storage: 'memory'",
      'withCredentials: true',
    ]) {
      expect(fullText).toContain(config)
    }
  })

  it('returns no auth or HTTP entry for a project that does not declare them', () => {
    expect(
      buildCapabilityMap(registry, [
        { name: '@molecule/app-react', workspace: 'app' },
        { name: '@molecule/api-database', workspace: 'api' },
      ]),
    ).toEqual([])
    expect(renderCapabilityMap([])).toBe('')
  })

  it('reads root and workspace manifests rather than a hand-kept project list', async () => {
    await writeFile(join(dir, 'package.json'), JSON.stringify({ dependencies: { react: '1.0.0' } }))
    await mkdir(join(dir, 'app'), { recursive: true })
    await writeFile(
      join(dir, 'app', 'package.json'),
      JSON.stringify({
        dependencies: { '@molecule/app-auth': '1.0.0', '@molecule/app-http': '1.0.0' },
      }),
    )

    const entries = await readProjectCapabilityMap(dir, registry)
    expect(entries.map((entry) => [entry.name, entry.workspaces])).toEqual([
      ['@molecule/app-auth', ['app']],
      ['@molecule/app-http', ['app']],
    ])
  })

  it('keeps generated auth and HTTP bond headers compact with local config and contract pointers', () => {
    const files = synthesizeAppProjectFiles(
      [],
      ['@molecule/app-auth', '@molecule/app-http'],
      '/tmp/test-app',
      loadRegistry(),
    )
    const auth = files.find((file) => file.targetPath.endsWith('bonds/auth-default.ts'))!.content!
    const http = files.find((file) => file.targetPath.endsWith('bonds/http-default.ts'))!.content!
    for (const [bond, content, pkg] of [
      ['auth-default.ts', auth, '@molecule/app-auth'],
      ['http-default.ts', http, '@molecule/app-http'],
    ] as const) {
      expect(content, bond).toContain(`Declared capability: ${pkg}`)
      expect(content, bond).toContain('Local config:')
      expect(content, bond).toContain(CAPABILITY_MAP_PATH)
      expect(content, bond).toContain(`read_package_doc({ name: '${pkg}' })`)
      expect(content, bond).not.toContain('Configuration by API shape:')
      expect(content, bond).not.toContain('\u2014')
    }
    expect(auth).toContain('authConfig')
    expect(auth).toContain('Key types/exports:')
    expect(auth).toContain('createJWTAuthClient')
    expect(Buffer.byteLength(auth, 'utf8')).toBeLessThan(1_500)
    expect(Buffer.byteLength(http, 'utf8')).toBeLessThan(2_200)
  })

  it('stamps a copied flagship bond once and preserves Bearer and cookie configuration', async () => {
    const bondPath = join(dir, 'app', 'src', 'bonds', 'auth-default.ts')
    const configPath = join(dir, 'app', 'src', 'config.ts')
    await mkdir(join(dir, 'app', 'src', 'bonds'), { recursive: true })
    await writeFile(
      join(dir, 'app', 'package.json'),
      JSON.stringify({ dependencies: { '@molecule/app-auth': '1.0.0' } }),
    )
    await writeFile(
      bondPath,
      "import { createJWTAuthClient, setClient } from '@molecule/app-auth'\n" +
        "import { authConfig } from '../config.js'\n" +
        'setClient(createJWTAuthClient(authConfig))\n',
    )
    const config =
      "export const authConfig = { authScheme: 'Bearer', storage: 'memory' as const }\n"
    await writeFile(configPath, config)

    await stampCapabilityBondHeaders(dir, registry)
    const first = await readFile(bondPath, 'utf8')
    await stampCapabilityBondHeaders(dir, registry)

    expect(await readFile(bondPath, 'utf8')).toBe(first)
    expect(first).toContain('Declared capability: @molecule/app-auth')
    expect(first).toContain('Local config: authConfig (../config.js).')
    expect(first).toContain(`read_package_doc({ name: '@molecule/app-auth' })`)
    expect(await readFile(configPath, 'utf8')).toBe(config)
  })
})

describe('refreshAgentsCapabilityMap', () => {
  const declare = (dependencies: Record<string, string>): Promise<void> =>
    writeFile(join(dir, 'app', 'package.json'), JSON.stringify({ dependencies }))

  it('moves an inline map to its reference and keeps surrounding user sections', async () => {
    await writeFile(
      join(dir, 'package.json'),
      JSON.stringify({ private: true, workspaces: ['app'] }),
    )
    await mkdir(join(dir, 'app'))
    await declare({ '@molecule/app-auth': '1.0.0' })
    const map = renderCapabilityMap(await readProjectCapabilityMap(dir))
    const agents = join(dir, 'AGENTS.md')
    await writeFile(
      agents,
      `# Project\n\nIntro.\n\n${map}\n\n## API resource clients\n\nKeep me.\n`,
    )

    await declare({ '@molecule/app-auth': '1.0.0', '@molecule/app-http': '1.0.0' })
    expect(await refreshAgentsCapabilityMap(dir)).toBe(true)
    const text = await readFile(agents, 'utf8')
    expect(text).toContain(`(${CAPABILITY_MAP_PATH})`)
    expect(text).not.toContain('`@molecule/app-auth`')
    expect(text).not.toContain('Configuration by API shape:')
    expect(await readFile(join(dir, CAPABILITY_MAP_PATH), 'utf8')).toContain('`@molecule/app-http`')
    expect(text.startsWith('# Project\n\nIntro.\n\n## Declared capability map\n')).toBe(true)
    expect(text.endsWith('\n\n## API resource clients\n\nKeep me.\n')).toBe(true)
    expect(text.match(/^## Declared capability map$/gm)).toHaveLength(1)
    expect(await refreshAgentsCapabilityMap(dir)).toBe(false)
  })

  it('removes the old generated resource commands while retaining the next heading', async () => {
    const agents = join(dir, 'AGENTS.md')
    await writeFile(
      agents,
      [
        '# Project',
        '## Declared capability map\n\nOld package detail.',
        '## API resource clients\n\nGenerate a client for the API collection your page uses. Import the client from the path the command reports.\n\n- `npx mlcl resources --package @molecule/api-resource-article`',
        '## User notes\n\nKeep these notes.\n',
      ]
        .join('\n\n')
        .replaceAll('\n', '\r\n'),
    )
    await mkdir(join(dir, 'app'))
    await declare({ '@molecule/app-http': '1.0.0' })
    expect(await refreshAgentsCapabilityMap(dir)).toBe(true)
    const text = await readFile(agents, 'utf8')
    expect(text).toContain(`(${CAPABILITY_MAP_PATH})`)
    expect(text).not.toContain('Old package detail.')
    expect(text).not.toContain('## API resource clients')
    expect(text).toContain('## User notes\r\n\r\nKeep these notes.')
  })

  it('links the first declared capability in a scaffold that started without a map', async () => {
    await ensureAgentsMd(dir)
    const agents = join(dir, 'AGENTS.md')
    expect(await readFile(agents, 'utf8')).not.toContain(CAPABILITY_MAP_PATH)
    await mkdir(join(dir, 'app'))
    await declare({ '@molecule/app-http': '1.0.0' })
    expect(await refreshAgentsCapabilityMap(dir)).toBe(true)
    expect(await readFile(agents, 'utf8')).toContain(`(${CAPABILITY_MAP_PATH})`)
    expect(await readFile(join(dir, CAPABILITY_MAP_PATH), 'utf8')).toContain('`@molecule/app-http`')
  })

  it('writes the same on-demand reference beside AGENTS.md when the skills path is unavailable', async () => {
    const skills = join(dir, '.agents')
    await writeFile(skills, 'Existing project file\n')
    await mkdir(join(dir, 'app'))
    await declare({ '@molecule/app-http': '1.0.0' })
    await ensureAgentsMd(dir)
    const read = (path: string): Promise<string> => readFile(join(dir, path), 'utf8')
    expect(await read('AGENTS.md')).toContain('(MOLECULE-CAPABILITIES.md)')
    expect(await read('MOLECULE-CAPABILITIES.md')).toContain('`@molecule/app-http`')
    await declare({ '@molecule/app-http': '1.0.0', '@molecule/app-auth': '1.0.0' })
    expect(await refreshAgentsCapabilityMap(dir)).toBe(true)
    expect(await read('MOLECULE-CAPABILITIES.md')).toContain('`@molecule/app-auth`')
    expect(await read('.agents')).toBe('Existing project file\n')
  })

  it('leaves an AGENTS.md without a map, or no AGENTS.md, as it is', async () => {
    await mkdir(join(dir, 'app'))
    await declare({ '@molecule/app-auth': '1.0.0' })
    expect(await refreshAgentsCapabilityMap(dir)).toBe(false)
    await writeFile(join(dir, 'AGENTS.md'), '# Mine\n\nMy rules.\n')
    expect(await refreshAgentsCapabilityMap(dir)).toBe(false)
    expect(await readFile(join(dir, 'AGENTS.md'), 'utf8')).toBe('# Mine\n\nMy rules.\n')
  })
})

describe('installed packages summary and unbonded core detection', () => {
  it('flags core packages installed without a provider bond and skips bonded or self-defaulting cores', () => {
    const missing = findUnbondedCores(
      [
        '@molecule/app-keyboard-shortcuts',
        '@molecule/app-virtual-scroll',
        '@molecule/app-http',
        '@molecule/app-auth',
        '@molecule/app-routing',
        '@molecule/app-state',
        '@molecule/api-i18n',
        '@molecule/api-logger',
      ],
      registry,
    )
    expect(missing).toEqual([
      {
        core: '@molecule/app-keyboard-shortcuts',
        providers: ['@molecule/app-keyboard-shortcuts-hotkeys'],
      },
      {
        core: '@molecule/app-virtual-scroll',
        providers: ['@molecule/app-virtual-scroll-tanstack'],
      },
    ])

    // Adding the matching provider clears that core from unbondedCores.
    expect(
      findUnbondedCores(
        ['@molecule/app-keyboard-shortcuts', '@molecule/app-keyboard-shortcuts-hotkeys'],
        registry,
      ),
    ).toEqual([])

    // Secondary providers (realtime-bus) and unregistered newly published providers satisfy their core.
    expect(
      findUnbondedCores(
        ['@molecule/api-realtime', '@molecule/api-realtime-bus-postgresql'],
        registry,
      ),
    ).toEqual([])
    expect(
      findUnbondedCores(
        ['@molecule/api-realtime', '@molecule/api-realtime-bus-future-unregistered'],
        registry,
      ),
    ).toEqual([])

    // Default bond bundles wire cores internally and produce no false positives.
    expect(
      findUnbondedCores(
        ['@molecule/app-bonds-default-react', '@molecule/app-keyboard-shortcuts'],
        registry,
      ),
    ).toEqual([])
  })

  it('lists installed non-locale feature/provider packages and annotates unbonded cores in declared-capabilities.md', async () => {
    await mkdir(join(dir, 'app'), { recursive: true })
    await writeFile(
      join(dir, 'app', 'package.json'),
      JSON.stringify({
        dependencies: {
          '@molecule/app-auth': '1.0.0',
          '@molecule/app-react': '5.0.0',
          '@molecule/app-bond': '1.0.0',
          '@molecule/app-locales-common': '1.0.0',
          '@molecule/app-relative-time-react': '1.0.0',
          '@molecule/app-keyboard-shortcuts': '1.0.0',
        },
      }),
    )

    const rendered = await renderProjectCapabilityMap(dir, registry)
    expect(rendered).toContain('## Declared capability map')
    expect(rendered).toContain('## Installed packages')
    const installedSection = rendered.slice(rendered.indexOf('## Installed packages'))
    expect(installedSection).toContain('`@molecule/app-relative-time-react` (`app`)')
    expect(installedSection).toContain('`@molecule/app-keyboard-shortcuts` (`app`)')
    expect(installedSection).toContain('Needs provider:')
    expect(installedSection).toContain('@molecule/app-keyboard-shortcuts-hotkeys --inject')
    expect(installedSection).not.toContain('`@molecule/app-locales-common`')
    expect(installedSection).not.toContain('`@molecule/app-bond`')
    expect(installedSection).not.toContain('`@molecule/app-react`')
  })

  it('refreshes compact source headers alongside declared-capabilities.md on add/remove/swap with zero em-dashes', async () => {
    await writeFile(
      join(dir, 'package.json'),
      JSON.stringify({ private: true, workspaces: ['app'] }),
    )
    await mkdir(join(dir, 'app', 'src'), { recursive: true })
    await writeFile(
      join(dir, 'app', 'package.json'),
      JSON.stringify({
        dependencies: {
          '@molecule/app-query-react': '1.0.0',
          '@molecule/app-routing-react-router': '1.0.0',
        },
      }),
    )
    const appBody = 'export function App() { return null }\n'
    await writeFile(join(dir, 'app', 'src', 'App.tsx'), appBody)
    await ensureAgentsMd(dir)

    const initialApp = await readFile(join(dir, 'app', 'src', 'App.tsx'), 'utf8')
    const initialHeader = initialApp.slice(0, initialApp.length - appBody.length)
    expect(initialHeader.length).toBeLessThanOrEqual(MAX_CAPABILITY_SOURCE_HEADER_CHARS)
    expect(initialHeader).not.toContain('\u2014')
    expect(initialHeader).toContain('@molecule/app-query-react')
    expect(initialHeader).toContain('@molecule/app-routing-react-router')
    expect(initialHeader).toContain(CAPABILITY_MAP_PATH)

    const mapBefore = await readFile(join(dir, CAPABILITY_MAP_PATH), 'utf8')
    expect(mapBefore).not.toContain('\u2014')
    const entries = await readProjectCapabilityMap(dir, registry)
    for (const entry of entries) {
      expect(renderCapabilityBondHeader(entry)).not.toContain('\u2014')
    }

    // Remove routing and add tag-input, then refresh via refreshAgentsCapabilityMap (used by add/remove/swap).
    await writeFile(
      join(dir, 'app', 'package.json'),
      JSON.stringify({
        dependencies: {
          '@molecule/app-query-react': '1.0.0',
          '@molecule/app-tag-input-react': '1.0.0',
        },
      }),
    )
    expect(await refreshAgentsCapabilityMap(dir)).toBe(true)

    const afterApp = await readFile(join(dir, 'app', 'src', 'App.tsx'), 'utf8')
    expect(afterApp).toContain('@molecule/app-tag-input-react')
    expect(afterApp).not.toContain('@molecule/app-routing-react-router')
    expect(afterApp.endsWith(appBody)).toBe(true)
    const mapAfter = await readFile(join(dir, CAPABILITY_MAP_PATH), 'utf8')
    expect(mapAfter).toContain('@molecule/app-tag-input-react')
    expect(mapAfter).not.toContain('@molecule/app-routing-react-router')

    // Removing all guided packages strips the compact header cleanly.
    await writeFile(join(dir, 'app', 'package.json'), JSON.stringify({ dependencies: {} }))
    await stampCapabilitySourceHeaders(dir, registry)
    expect(await readFile(join(dir, 'app', 'src', 'App.tsx'), 'utf8')).toBe(appBody)
  })

  it('keeps AGENTS.md compact (<= 3,500 B) and preserves user edits across provider add/remove', async () => {
    await writeFile(
      join(dir, 'package.json'),
      JSON.stringify({ private: true, workspaces: ['app'] }),
    )
    await mkdir(join(dir, 'app'), { recursive: true })
    await writeFile(
      join(dir, 'app', 'package.json'),
      JSON.stringify({ dependencies: { '@molecule/app-auth': '1.0.0' } }),
    )
    await ensureAgentsMd(dir)
    const initial = await readFile(join(dir, 'AGENTS.md'), 'utf8')
    expect(Buffer.byteLength(initial, 'utf8')).toBeLessThanOrEqual(3_500)
    expect(initial).toContain(`(${CAPABILITY_MAP_PATH})`)
    expect(initial).not.toContain('\u2014')

    // User edits AGENTS.md; adding and then removing providers updates the reference without clobbering user text.
    const withNote = `${initial}\n## Team conventions\n\nAlways tag migrations.\n`
    await writeFile(join(dir, 'AGENTS.md'), withNote)
    await writeFile(
      join(dir, 'app', 'package.json'),
      JSON.stringify({
        dependencies: { '@molecule/app-auth': '1.0.0', '@molecule/app-http': '1.0.0' },
      }),
    )
    expect(await refreshAgentsCapabilityMap(dir)).toBe(true)
    expect(await readFile(join(dir, CAPABILITY_MAP_PATH), 'utf8')).toContain('`@molecule/app-http`')
    expect(await readFile(join(dir, 'AGENTS.md'), 'utf8')).toContain('Always tag migrations.')

    await writeFile(join(dir, 'app', 'package.json'), JSON.stringify({ dependencies: {} }))
    expect(await refreshAgentsCapabilityMap(dir)).toBe(true)
    const afterClear = await readFile(join(dir, 'AGENTS.md'), 'utf8')
    expect(afterClear).toContain('Always tag migrations.')
    expect(afterClear).not.toContain('## Declared capability map')
  })

  it('bounds declared-capabilities.md strictly <= 8 KB (with >= 65% reduction vs verbose prose) and zero em-dashes on a full-stack app', async () => {
    const blogTemplate = join(import.meta.dirname, '../../../templates/apps/blog')
    const compactMap = await renderProjectCapabilityMap(blogTemplate, registry)
    const entries = await readProjectCapabilityMap(blogTemplate, registry)
    const verboseGuided = renderCapabilityMap(entries, { detail: 'full' })

    const compactBytes = Buffer.byteLength(compactMap, 'utf8')
    const verboseGuidedBytes = Buffer.byteLength(verboseGuided, 'utf8')
    expect(compactBytes).toBeLessThanOrEqual(8_000)
    expect(compactBytes).toBeLessThan(verboseGuidedBytes * 0.5)
    expect(compactMap).not.toContain('\u2014')
    expect(compactMap).toContain('Wired bond: `app/src/bonds/auth-default.ts`')
    expect(compactMap).toContain("read_package_doc({ name: '@molecule/app-auth', symbols:")

    // Every advertised lookup symbol must exist in the package's registry exports or declarations.
    for (const entry of entries) {
      const regEntry = registry.packages[entry.name]
      const validSymbols = new Set([
        ...(regEntry?.exports ?? []),
        ...Object.keys(regEntry?.declarations ?? {}),
      ])
      for (const sym of entry.lookupSymbols ?? []) {
        expect(validSymbols.has(sym), `${entry.name} lookup symbol ${sym}`).toBe(true)
      }
    }
  })

  it('Wave 27 P1.1: derives source-backed project contracts across create, add, remove, and swap and omits unverified facts on customized/incomplete projects', async () => {
    // 1. Create: realistic full-stack layout with DTO ownership, mounted routes + defaults,
    //    caller-visible errors, auth callbacks, starter API/UI test helpers, and resource module calls.
    await writeFile(
      join(dir, 'package.json'),
      JSON.stringify({ private: true, workspaces: ['api', 'app'] }),
    )
    await mkdir(join(dir, 'api', 'src', 'handlers'), { recursive: true })
    await mkdir(join(dir, 'api', 'src', 'types'), { recursive: true })
    await mkdir(join(dir, 'api', 'src', 'test-utils'), { recursive: true })
    await mkdir(join(dir, 'app', 'src', 'types'), { recursive: true })
    await mkdir(join(dir, 'app', 'src', 'bonds'), { recursive: true })
    await mkdir(join(dir, 'app', 'src', 'pages'), { recursive: true })
    await mkdir(join(dir, 'app', 'src', 'locales', 'en'), { recursive: true })
    await mkdir(join(dir, 'app', 'src', 'resources'), { recursive: true })
    await mkdir(join(dir, 'app', 'src', 'test-utils'), { recursive: true })

    await writeFile(
      join(dir, 'api', 'package.json'),
      JSON.stringify({
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
          '@molecule/api-resource-article': '1.0.0',
        },
      }),
    )
    await writeFile(
      join(dir, 'app', 'package.json'),
      JSON.stringify({
        dependencies: {
          '@molecule/app-auth': '1.0.0',
          '@molecule/app-http': '1.0.0',
          '@molecule/app-query-react': '1.0.0',
        },
      }),
    )
    await writeFile(
      join(dir, 'api', 'src', 'types', 'contracts.ts'),
      [
        'export interface AuthUser { id: string }',
        'export interface ApiErrorResponse { error: string; errorKey?: string }',
      ].join('\n') + '\n',
    )
    await writeFile(
      join(dir, 'app', 'src', 'types', 'api.d.ts'),
      "export type * from '../../../api/src/types/contracts.js'\n",
    )
    await writeFile(
      join(dir, 'api', 'src', 'server.ts'),
      [
        'export async function create() {',
        "  app.use('/api', (_req, res) => { res.status(404).json({ error: 'Not found.' }) })",
        '  if (errStatus === 400 || errStatus === 401 || errStatus === 413) {',
        "    res.status(errStatus).json({ error: 'Bad Request' })",
        '  }',
        "  res.status(500).json({ error: 'Internal Server Error' })",
        '}',
      ].join('\n') + '\n',
    )
    await writeFile(
      join(dir, 'api', 'src', 'handlers', 'index.ts'),
      "import articlesRouter from './articles.js'\nrouter.use('/', articlesRouter)\n",
    )
    await writeFile(
      join(dir, 'api', 'src', 'handlers', 'articles.ts'),
      [
        "import { createArticleRouter } from '@molecule/api-resource-article/express'",
        'export default createArticleRouter({ enableFeed: false })',
      ].join('\n') + '\n',
    )
    await writeFile(
      join(dir, 'api', 'src', 'test-utils', 'testServer.ts'),
      [
        'export interface TestApiHandle {',
        '  createClient(options?: { cookies?: boolean }): unknown',
        '  signupUser(input: { email: string; password: string }, client?: unknown): Promise<unknown>',
        '  assertLogoutRevokes(tokenOrOptions?: string): Promise<unknown>',
        '  restart(): Promise<unknown>',
        '  resetRateLimits(): Promise<void>',
        '  cleanup(): Promise<void>',
        '}',
        'export async function startTestApi(): Promise<TestApiHandle> { return {} as TestApiHandle }',
      ].join('\n') + '\n',
    )
    await writeFile(
      join(dir, 'app', 'src', 'bonds', 'http-default.ts'),
      [
        "import { createFetchClient, setAuthGate, setAuthTokenSource, setClient } from '@molecule/app-http'",
        "import { getQueryClient } from '@molecule/app-query'",
        "import { authClient } from './auth-default.js'",
        'export const httpClient = createFetchClient({ baseURL: "/api", withCredentials: true })',
        'setAuthTokenSource(() => authClient.getAccessToken())',
        'httpClient.onAuthError(() => { void authClient.validateSession?.() })',
        'authClient.addEventListener((e) => { if (e.type === "logout") getQueryClient().clear() })',
        'export function setupHttp() { setClient(httpClient); setAuthGate(() => authClient.whenRestored?.() ?? Promise.resolve()) }',
      ].join('\n') + '\n',
    )
    await writeFile(
      join(dir, 'app', 'src', 'config.ts'),
      "export const authConfig = { storage: 'memory' as const, autoRefresh: false, currentUserEndpoint: '/users/me' }\n",
    )
    await writeFile(join(dir, 'app', 'src', 'App.tsx'), 'export function App() { return null }\n')
    await writeFile(
      join(dir, 'app', 'src', 'pages', 'Home.tsx'),
      'export function Home() { return null }\n',
    )
    await writeFile(
      join(dir, 'app', 'src', 'locales', 'en', 'ui.ts'),
      'export default {} as const\n',
    )
    await writeFile(
      join(dir, 'app', 'src', 'resources', 'articles.ts'),
      'export function useArticles() { return null }\nexport async function createArticle() { return null }\n',
    )
    await writeFile(
      join(dir, 'app', 'src', 'test-utils', 'renderApp.tsx'),
      'export async function renderRoute() {}\nexport async function renderApp() {}\nexport async function waitForCondition() {}\n',
    )

    await ensureAgentsMd(dir)
    const createdMap = await readFile(join(dir, CAPABILITY_MAP_PATH), 'utf8')
    expect(createdMap).toContain('## Project contracts')
    expect(createdMap).not.toContain('\u2014')
    expect(createdMap).toContain('`api/src/types/contracts.ts` -> `app/src/types/api.d.ts`')
    expect(createdMap).toContain('`api/src/handlers/articles.ts`')
    expect(createdMap).toContain('`createArticleRouter`')
    expect(createdMap).toContain('opts(enableFeed:false)')
    expect(createdMap).toContain('`{ error, errorKey? }`')
    expect(createdMap).toContain('statuses `400/401/404/413/500`')
    expect(createdMap).toContain('onAuthError(validateSession)')
    expect(createdMap).toContain('setAuthGate(whenRestored)')
    expect(createdMap).toContain('authEvents->queryCache.clear')
    expect(createdMap).toContain("storage:'memory'")
    expect(createdMap).toContain('`startTestApi()`')
    expect(createdMap).toContain('`signupUser(input, client?)`')
    expect(createdMap).toContain('`createClient(options?)`')
    expect(createdMap).toContain('`assertLogoutRevokes(tokenOrOptions?)`')
    expect(createdMap).toContain('`renderRoute`')
    expect(createdMap).toContain('`useArticles`')

    // 2. Add: adding a second resource handler updates declared-capabilities.md via refreshAgentsCapabilityMap.
    await writeFile(
      join(dir, 'api', 'src', 'handlers', 'notes.ts'),
      "router.get('/notes', listNotes)\nrouter.post('/notes', createNote)\n",
    )
    expect(await refreshAgentsCapabilityMap(dir)).toBe(true)
    const afterAdd = await readFile(join(dir, CAPABILITY_MAP_PATH), 'utf8')
    expect(afterAdd).toContain('`api/src/handlers/notes.ts`')
    expect(afterAdd).toContain('GET /api/notes')

    // 3. Swap: swapping auth config storage/endpoint reflects the new source values immediately.
    await writeFile(
      join(dir, 'app', 'src', 'config.ts'),
      "export const authConfig = { authScheme: 'Token', storage: 'localStorage' as const, autoRefresh: true }\n",
    )
    expect(await refreshAgentsCapabilityMap(dir)).toBe(true)
    const afterSwap = await readFile(join(dir, CAPABILITY_MAP_PATH), 'utf8')
    expect(afterSwap).toContain("authScheme:'Token'")
    expect(afterSwap).toContain('autoRefresh:true')
    expect(afterSwap).not.toContain("storage:'memory'")

    // 4. Remove: removing a handler and resource module clears them cleanly on refresh.
    await rm(join(dir, 'api', 'src', 'handlers', 'notes.ts'))
    await rm(join(dir, 'app', 'src', 'resources', 'articles.ts'))
    expect(await refreshAgentsCapabilityMap(dir)).toBe(true)
    const afterRemove = await readFile(join(dir, CAPABILITY_MAP_PATH), 'utf8')
    expect(afterRemove).not.toContain('api/src/handlers/notes.ts')
    expect(afterRemove).not.toContain('useArticles')

    // 5. Customized / incomplete project omission: never fabricate missing DTO re-exports,
    //    error shapes, auth callbacks, or removed testServer helpers.
    const customDir = await mkdtemp(join(tmpdir(), 'mlcl-cap-custom-'))
    try {
      await mkdir(join(customDir, 'api', 'src', 'test-utils'), { recursive: true })
      await mkdir(join(customDir, 'app', 'src', 'types'), { recursive: true })
      await writeFile(
        join(customDir, 'api', 'package.json'),
        JSON.stringify({ dependencies: { '@molecule/api-database-sqlite': '1.0.0' } }),
      )
      await writeFile(
        join(customDir, 'api', 'src', 'server.ts'),
        'export async function create() { return null }\n',
      )
      // Customized api.d.ts does NOT re-export contracts.ts.
      await writeFile(
        join(customDir, 'app', 'src', 'types', 'api.d.ts'),
        'export interface LocalOnly { ok: boolean }\n',
      )
      // Customized testServer.ts defines ONLY createClient + cleanup (no signupUser, no assertLogoutRevokes).
      await writeFile(
        join(customDir, 'api', 'src', 'test-utils', 'testServer.ts'),
        [
          'export async function startTestApi() {',
          '  const opts = { signupUser: false, assertLogoutRevokes: false }',
          '  void opts',
          '  return { createClient: () => ({}), cleanup: async () => {} }',
          '}',
        ].join('\n') + '\n',
      )

      const contracts = await readProjectSourceContracts(customDir, registry)
      expect(contracts.dtoOwnership).toBeUndefined()
      expect(contracts.callerVisibleErrors).toBeUndefined()
      expect(contracts.authCallbacks).toBeUndefined()
      expect(contracts.mountedRoutes).toEqual([])
      expect(contracts.apiTestHelpers?.helpers.map((h) => h.name)).toEqual([
        'createClient',
        'cleanup',
      ])
      const renderedCustom = renderProjectSourceContracts(contracts)
      expect(renderedCustom).toContain('`createClient()`')
      expect(renderedCustom).toContain('`cleanup()`')
      expect(renderedCustom).not.toContain('signupUser')
      expect(renderedCustom).not.toContain('assertLogoutRevokes')
      expect(renderedCustom).not.toContain('DTOs:')
      expect(renderedCustom).not.toContain('Errors:')
      expect(renderedCustom).not.toContain('Auth:')
    } finally {
      await rm(customDir, { recursive: true, force: true })
    }
  })

  it('Wave 31: surfaces exact UserMenu direct-logout vs drawer controls and renderApp auto provider init + query cache clear in project contracts', async () => {
    await mkdir(join(dir, 'app', 'src', 'components'), { recursive: true })
    await mkdir(join(dir, 'app', 'src', 'test-utils'), { recursive: true })
    await writeFile(
      join(dir, 'app', 'src', 'components', 'UserMenu.tsx'),
      [
        "import { Button } from '@molecule/app-ui-react'",
        'export function UserMenu() {',
        '  return <Button data-mol-id="log-out" onClick={logout}>Log out</Button>',
        '}',
      ].join('\n'),
    )
    await writeFile(
      join(dir, 'app', 'src', 'test-utils', 'renderApp.tsx'),
      [
        'function ensureProviders() {}',
        'export function clearQueryCache() {}',
        'export async function renderRoute() { ensureProviders(); clearQueryCache() }',
        'export async function renderApp() {}',
      ].join('\n'),
    )

    const directContracts = await readProjectSourceContracts(dir, registry)
    expect(directContracts.authCallbacks?.userMenuControls).toBe('direct-logout')
    expect(directContracts.appTestHelpers?.autoSetupProviders).toBe(true)
    expect(directContracts.appTestHelpers?.autoClearQueryCache).toBe(true)
    const directRendered = renderProjectSourceContracts(directContracts)
    expect(directRendered).toContain('direct button[data-mol-id="log-out"] (no dropdown)')
    expect(directRendered).toContain('(auto setupProviders, auto clearQueryCache)')
    expect(directRendered).not.toContain('\u2014')

    // Swap UserMenu to settings drawer variant: contract switches truthfully to drawer mode.
    await writeFile(
      join(dir, 'app', 'src', 'components', 'UserMenu.tsx'),
      [
        "import { UserMenu as MoleculeUserMenu } from '@molecule/app-ui-react'",
        'export function UserMenu() { return <MoleculeUserMenu data-mol-id="user-menu" /> }',
      ].join('\n'),
    )
    const drawerContracts = await readProjectSourceContracts(dir, registry)
    expect(drawerContracts.authCallbacks?.userMenuControls).toBe('drawer')
    const drawerRendered = renderProjectSourceContracts(drawerContracts)
    expect(drawerRendered).toContain('drawer button[data-mol-id="user-menu"]')
    expect(drawerRendered).not.toContain('no dropdown')
  })

  it('Wave 34 P0.2: keeps declared-capabilities.md <= 2.5 KB (2,500 B) on custom full-stack and 106-package flagship projects with unresolved cores and standalone CLI fallback', async () => {
    // 1. Custom full-stack project (non-blog inventory app) with wired bonds + one unbonded core.
    await mkdir(join(dir, 'api', 'src', 'bonds'), { recursive: true })
    await mkdir(join(dir, 'app', 'src', 'bonds'), { recursive: true })
    await writeFile(
      join(dir, 'package.json'),
      JSON.stringify({ name: 'warehouse-ops', workspaces: ['api', 'app'] }),
    )
    await writeFile(
      join(dir, 'api', 'package.json'),
      JSON.stringify({
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-emails': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
          '@molecule/api-search-sqlite': '1.0.0',
        },
      }),
    )
    await writeFile(
      join(dir, 'app', 'package.json'),
      JSON.stringify({
        dependencies: {
          '@molecule/app-auth': '1.0.0',
          '@molecule/app-http': '1.0.0',
          '@molecule/app-query-tanstack': '1.0.0',
          '@molecule/app-react': '5.0.5',
          '@molecule/app-routing-react-router': '1.0.0',
          '@molecule/app-ui-react': '1.0.0',
          '@molecule/app-ui-tailwind': '1.0.0',
        },
      }),
    )
    await writeFile(
      join(dir, 'app', 'src', 'bonds', 'auth-default.ts'),
      "import { createJWTAuthClient, setClient } from '@molecule/app-auth'\nsetClient(createJWTAuthClient({ baseURL: '/api' }))\n",
    )

    const customRendered = await renderProjectCapabilityMap(dir, registry)
    expect(Buffer.byteLength(customRendered, 'utf8')).toBeLessThanOrEqual(CAPABILITY_MAP_MAX_BYTES)
    expect(customRendered).toContain('docs <pkg>')
    expect(customRendered).toContain('app/src/bonds/auth-default.ts')
    expect(customRendered).toContain('@molecule/api-emails')
    expect(customRendered).toContain('Needs provider:')
    expect(customRendered).not.toContain('\u2014')

    // 2. Massive 106-package flagship template (`templates/apps/blog`) also fits strictly <= 2,500 B.
    const blogTemplateDir = join(import.meta.dirname, '..', '..', '..', 'templates', 'apps', 'blog')
    const flagshipRendered = await renderProjectCapabilityMap(blogTemplateDir, registry)
    expect(Buffer.byteLength(flagshipRendered, 'utf8')).toBeLessThanOrEqual(
      CAPABILITY_MAP_MAX_BYTES,
    )
    expect(flagshipRendered).toContain('docs <pkg>')
    expect(flagshipRendered).toContain('src/bonds/')
    expect(flagshipRendered).not.toContain('\u2014')
  })

  it('Wave 38 W38-12: emits compact auth, API test, and UI test scaffold contract lines when verified in source without fabricating them on partial projects', async () => {
    await writeFile(
      join(dir, 'package.json'),
      JSON.stringify({ name: 'w38-contracts-app', private: true, workspaces: ['api', 'app'] }),
    )
    await createApiProject(join(dir, 'api'), 'w38-contracts-api')
    await createAppProject(join(dir, 'app'), 'w38-contracts-app', 'react', false, '', {}, [
      '@molecule/app-auth',
    ])

    const contracts = await readProjectSourceContracts(dir, registry)
    expect(contracts.authCallbacks?.declaresRouteAccess).toBe(true)
    expect(contracts.authCallbacks?.hasAuthGuard).toBe(true)
    expect(contracts.authCallbacks?.hasAwaitSession).toBe(true)
    expect(contracts.authCallbacks?.authPagesReturnToFrom).toBe(true)
    expect(contracts.apiTestHelpers?.isolatedTempSqlite).toBe(true)
    expect(contracts.appTestHelpers?.routedRenderContract).toBe(true)

    const rendered = renderProjectSourceContracts(contracts)
    expect(rendered).toContain(
      'Declare route `access` in `App.tsx`. Keep `AuthGuard` and `awaitSession`. Login and Signup return to safe `location.state.from` or `/`.',
    )
    expect(rendered).toContain(
      '`await startTestApi()` provides isolated temporary SQLite, `client()`, `signupUser({ email, password })`, `restart()`, `resetRateLimits()` and `cleanup()`.',
    )
    expect(rendered).toContain(
      '`await renderRoute(path, { session, fetch })` mounts the routed app, initializes providers and clears query state. Await `unmount()` for cleanup.',
    )
    expect(rendered).not.toContain('\u2014')

    const fullMap = await renderProjectCapabilityMap(dir, registry)
    expect(Buffer.byteLength(fullMap, 'utf8')).toBeLessThanOrEqual(CAPABILITY_MAP_MAX_BYTES)
    expect(fullMap).not.toContain('\u2014')

    // Partial / customized project without auth redirect state, SQLite testServer, or full renderRoute
    // must not fabricate unverified scaffold lines.
    const partialDir = await mkdtemp(join(tmpdir(), 'mlcl-w38-partial-'))
    try {
      await mkdir(join(partialDir, 'api', 'src', 'test-utils'), { recursive: true })
      await mkdir(join(partialDir, 'app', 'src', 'pages'), { recursive: true })
      await mkdir(join(partialDir, 'app', 'src', 'test-utils'), { recursive: true })
      await writeFile(
        join(partialDir, 'api', 'src', 'test-utils', 'testServer.ts'),
        'export async function startTestApi() { return { client: () => ({}), cleanup: async () => {} } }\n',
      )
      await writeFile(
        join(partialDir, 'app', 'src', 'App.tsx'),
        'export function App() { return null }\n',
      )
      await writeFile(
        join(partialDir, 'app', 'src', 'pages', 'Login.tsx'),
        'export function Login() { return null }\n',
      )
      await writeFile(
        join(partialDir, 'app', 'src', 'test-utils', 'renderApp.tsx'),
        'export async function renderRoute() { return {} }\n',
      )
      const partialContracts = await readProjectSourceContracts(partialDir, registry)
      expect(partialContracts.authCallbacks).toBeUndefined()
      expect(partialContracts.apiTestHelpers?.isolatedTempSqlite).toBeUndefined()
      expect(partialContracts.appTestHelpers?.routedRenderContract).toBeUndefined()
      const partialRendered = renderProjectSourceContracts(partialContracts)
      expect(partialRendered).not.toContain('Declare route `access` in `App.tsx`.')
      expect(partialRendered).not.toContain('isolated temporary SQLite')
      expect(partialRendered).not.toContain('Await `unmount()` for cleanup.')
    } finally {
      await rm(partialDir, { recursive: true, force: true })
    }
  }, 60_000)
})
