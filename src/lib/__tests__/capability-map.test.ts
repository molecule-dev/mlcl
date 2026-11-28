import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
  buildCapabilityMap,
  CAPABILITY_MAP_PATH,
  readProjectCapabilityMap,
  refreshAgentsCapabilityMap,
  renderCapabilityMap,
  stampCapabilityBondHeaders,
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
  it('names only declared guided packages and carries their common API configuration', () => {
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
    expect(text).not.toContain('Wired bond:')
    expect(text).toContain('not using @molecule/<name> because')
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
      expect(text).toContain(config)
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

  it('puts the same configuration next to generated auth and HTTP wiring', () => {
    const files = synthesizeAppProjectFiles(
      [],
      ['@molecule/app-auth', '@molecule/app-http'],
      '/tmp/test-app',
      loadRegistry(),
    )
    for (const bond of ['auth-default.ts', 'http-default.ts']) {
      const content = files.find((file) => file.targetPath.endsWith(`bonds/${bond}`))?.content
      expect(content, bond).toContain('Declared capability:')
      expect(content, bond).toContain('Configuration by API shape:')
      expect(content, bond).toContain("authScheme: 'Bearer'")
    }
    const auth = files.find((file) => file.targetPath.endsWith('bonds/auth-default.ts'))!.content
    expect(auth).toContain("authScheme: 'Token'")
    expect(auth).toContain('mapAuthResponse')
    expect(auth).toContain('currentUserEndpoint')
    expect(auth).toContain('profileUpdateMethod')
    expect(auth).toContain("storage: 'memory'")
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
    expect(first).toContain('Declared capability:')
    expect(first).toContain("authScheme: 'Token'")
    expect(first).toContain("storage: 'memory'")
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
