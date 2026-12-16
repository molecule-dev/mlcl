import { existsSync } from 'node:fs'
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { applyFeatureSections } from '../optional-features.js'
import { createPhpFullStack } from '../php-full-stack.js'
import { createPhpProject } from '../php-project.js'
import { getTemplatesDir } from '../scaffold.js'

// Exercise the actual React generator offline. The PHP CI job installs the pinned runtime.
vi.mock('../php-project.js', () => ({ createPhpProject: vi.fn() }))

describe('PHP and React workspace', () => {
  let root: string
  const database = '@molecule/api-database-sqlite'
  const settings = '@molecule/app-settings-panel-react'
  const create = (): ReturnType<typeof createPhpFullStack> =>
    createPhpFullStack({
      root,
      name: 'test-php',
      packages: [database, settings],
      install: false,
      requireInject: false,
    })

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'mlcl-php-react-'))
    vi.mocked(createPhpProject).mockReset()
  })

  afterEach(async () => {
    await rm(root, { force: true, recursive: true })
  })

  it('keeps the standard React components and routes HTTP and realtime through Vite', async () => {
    vi.mocked(createPhpProject).mockResolvedValue([database])
    const result = await create()
    expect(createPhpProject).toHaveBeenCalledWith(
      join(root, 'api'),
      'test-php-api',
      [database, '@molecule/api-realtime-ws'],
      false,
      '127.0.0.1:4000',
    )
    expect(result.packages).toContain(database)
    expect(result.packages.filter((name) => name === settings)).toHaveLength(1)
    expect(result.pendingSetup).toContain('npm install')
    expect(result.pendingSetup).toContain(
      'composer --working-dir=api install --no-interaction --prefer-dist',
    )
    expect(result.pendingSetup).toContain('npm ci --prefix api/tests/published --ignore-scripts')
    const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
    expect(manifest).toMatchObject({
      workspaces: ['app'],
      molecule: { projectType: 'full-stack', backend: 'php', framework: 'react' },
      scripts: {
        'dev:api': expect.stringContaining('php api/bin/migrate.php && concurrently'),
        'dev:http': expect.stringContaining('public/index.php'),
        'dev:realtime': expect.stringContaining('bin/realtime.php'),
        'dev:app': 'npm run dev --workspace=app',
      },
    })
    const app = join(root, 'app')
    const header = await readFile(join(app, 'src/components/Header.tsx'), 'utf8')
    const expectedHeader = applyFeatureSections(
      await readFile(join(getTemplatesDir(), 'app/react/components/Header.tsx.tpl'), 'utf8'),
      new Set(['auth', 'settings']),
    )
    expect(header).toBe(expectedHeader)
    expect(existsSync(join(app, 'src/components/UserMenu.tsx'))).toBe(true)
    expect(existsSync(join(app, 'src/pages/Login.tsx'))).toBe(true)
    const proxy = await readFile(join(app, 'vite.config.ts'), 'utf8')
    expect(proxy).toContain('process.env.MOLECULE_LISTEN_ADDR')
    expect(proxy).toContain('process.env.MOLECULE_REALTIME_ADDR')
    expect(proxy).toContain("'/api/realtime': { target: realtime, ws: true }")
  }, 60_000)

  it('preserves existing work when a backend cannot be scaffolded', async () => {
    await writeFile(join(root, '.npmrc'), 'save-exact=true\n')
    vi.mocked(createPhpProject).mockRejectedValue(new Error('Invalid bond selection'))
    await expect(create()).rejects.toThrow('Invalid bond selection')
    expect(await readdir(root)).toEqual(['.npmrc'])
    expect(await readFile(join(root, '.npmrc'), 'utf8')).toBe('save-exact=true\n')
  })

  it('refuses to overwrite a frontend before starting the API scaffold', async () => {
    await writeFile(join(root, 'app'), 'existing work')
    await expect(create()).rejects.toThrow('overwrite app')
    expect(createPhpProject).not.toHaveBeenCalled()
    expect(await readFile(join(root, 'app'), 'utf8')).toBe('existing work')
  })
})
