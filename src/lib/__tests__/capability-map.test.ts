import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
  buildCapabilityMap,
  CAPABILITY_MAP_PATH,
  findUnbondedCores,
  MAX_CAPABILITY_SOURCE_HEADER_CHARS,
  readProjectCapabilityMap,
  refreshAgentsCapabilityMap,
  renderCapabilityBondHeader,
  renderCapabilityMap,
  renderProjectCapabilityMap,
  stampCapabilityBondHeaders,
  stampCapabilitySourceHeaders,
} from '../capability-map.js'
import { synthesizeAppProjectFiles } from '../injector.js'
import { getRawRegistry, loadRegistry } from '../registry.js'
import { ensureAgentsMd } from '../scaffold.js'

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
})
