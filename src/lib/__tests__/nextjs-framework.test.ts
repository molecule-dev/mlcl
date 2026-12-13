/**
 * Next.js App Router scaffold contracts and unified `--backend` CLI option tests.
 */
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Config } from '@oclif/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Create from '../../commands/create.js'
import { stampCapabilitySourceHeaders } from '../capability-map.js'
import { getRawRegistry, loadAppFrameworks } from '../registry.js'

const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')

describe('Next.js App Router framework scaffolding', () => {
  let scratch: string

  beforeEach(async () => {
    scratch = await mkdtemp(join(tmpdir(), 'mlcl-nextjs-framework-'))
  })

  afterEach(async () => {
    await rm(scratch, { recursive: true, force: true })
  })

  async function runCreate(
    name: string,
    ...flags: string[]
  ): Promise<{ root: string; result: Record<string, unknown> }> {
    const root = join(scratch, name)
    const config = await Config.load(MLCL_ROOT)
    const command = new Create([root, '--skip-install', '--no-verify', '--json', ...flags], config)
    const log = vi.spyOn(command, 'log').mockImplementation(() => undefined)
    await command.run()
    return {
      root,
      result: JSON.parse(String(log.mock.calls[0]?.[0])) as Record<string, unknown>,
    }
  }

  it('registers nextjs in appFrameworks with exact pins and Next.js bundler config', () => {
    const nextjs = loadAppFrameworks().nextjs
    expect(nextjs).toBeDefined()
    expect(nextjs.bundler).toBe('next')
    expect(nextjs.uiFramework).toBe('react')
    expect(nextjs.buildScript).toBe('tsc --noEmit && next build --webpack')
    for (const [dep, version] of Object.entries({
      ...nextjs.dependencies,
      ...nextjs.devDependencies,
    })) {
      expect(version, `${dep} must be exact-pinned`).toMatch(/^\d+\.\d+\.\d+$/)
    }
    expect(nextjs.dependencies).toHaveProperty('next')
    expect(nextjs.dependencies).not.toHaveProperty('react-router')
    expect(nextjs.templateRequires).toContain('@molecule/app-routing-next')
    expect(nextjs.templateRequires).not.toContain('@molecule/app-routing-react-router')
    expect(getRawRegistry().packages['@molecule/app-routing-next']?.bondWiring).toEqual({
      type: 'none',
      bondCategory: 'routing',
    })
  })

  it(
    'scaffolds a standalone Next.js App Router app with clean client/server boundaries',
    {
      timeout: 90_000,
    },
    async () => {
      const { root, result } = await runCreate('next-app', '--type', 'app', '--framework', 'nextjs')
      expect(result).toMatchObject({ project: 'next-app', type: 'app', framework: 'nextjs' })

      const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8')) as {
        scripts: Record<string, string>
        dependencies: Record<string, string>
        devDependencies: Record<string, string>
        molecule: { framework: string }
      }
      expect(pkg.molecule.framework).toBe('nextjs')
      expect(pkg.scripts.dev).toBe('next dev --webpack')
      expect(pkg.scripts.start).toBe('next start')
      expect(pkg.scripts.build).toBe('tsc --noEmit && next build --webpack')
      expect(pkg.dependencies).toHaveProperty('next')
      expect(pkg.dependencies).toHaveProperty('@molecule/app-routing-next')
      expect(pkg.dependencies).not.toHaveProperty('react-router')
      expect(pkg.dependencies).not.toHaveProperty('@molecule/app-routing-react-router')
      expect(pkg.devDependencies).toHaveProperty('@tailwindcss/postcss')
      expect(pkg.devDependencies).not.toHaveProperty('@tailwindcss/vite')
      expect(pkg.devDependencies).not.toHaveProperty('@molecule/app-vite-config-default')

      for (const [dep, version] of Object.entries({
        ...pkg.dependencies,
        ...pkg.devDependencies,
      })) {
        expect(version, `${dep} must use exact version pin`).not.toMatch(/^[~^]/)
      }

      expect(existsSync(join(root, 'next.config.ts'))).toBe(true)
      expect(existsSync(join(root, 'postcss.config.mjs'))).toBe(true)
      expect(existsSync(join(root, 'vitest.config.ts'))).toBe(true)
      expect(existsSync(join(root, 'next-env.d.ts'))).toBe(true)
      expect(existsSync(join(root, 'vite.config.ts'))).toBe(false)
      expect(existsSync(join(root, 'index.html'))).toBe(false)
      expect(existsSync(join(root, 'src', 'pages'))).toBe(false)

      const nextConfig = await readFile(join(root, 'next.config.ts'), 'utf8')
      expect(nextConfig).toContain("source: '/api/:path*'")
      expect(nextConfig).toContain("source: '/health'")
      expect(nextConfig).toContain("source: '/socket.io/:path*'")

      const layout = await readFile(join(root, 'src', 'app', 'layout.tsx'), 'utf8')
      expect(layout).not.toMatch(/^['"]use client['"]/)
      expect(layout).toContain('suppressHydrationWarning')
      expect(layout).toContain('export const metadata')
      expect(layout).toContain('export const viewport')

      const providers = await readFile(join(root, 'src', 'app', 'providers.tsx'), 'utf8')
      expect(providers.startsWith("'use client'\n")).toBe(true)
      expect(providers).toContain('MoleculeRouterProvider')
      expect(providers).toContain('<Suspense')

      // Re-stamping capability source headers keeps 'use client' on line 1.
      await stampCapabilitySourceHeaders(root)
      const restamped = await readFile(join(root, 'src', 'app', 'providers.tsx'), 'utf8')
      expect(restamped.startsWith("'use client'\n")).toBe(true)
      expect(existsSync(join(root, 'src', 'bonds', 'app-routing-next.ts'))).toBe(false)
      expect(existsSync(join(root, 'src', 'bonds', 'routing-next.ts'))).toBe(false)
    },
  )

  it(
    'scaffolds a full-stack Next.js project with optional settings and email routes',
    {
      timeout: 90_000,
    },
    async () => {
      const { root, result } = await runCreate(
        'next-fullstack',
        '--type',
        'full-stack',
        '--framework',
        'nextjs',
        '--packages',
        '@molecule/api-database-sqlite,@molecule/api-resource-user,@molecule/app-settings-panel-react,@molecule/api-emails-resend',
      )
      expect(result).toMatchObject({
        project: 'next-fullstack',
        type: 'full-stack',
        framework: 'nextjs',
      })
      expect(existsSync(join(root, 'api', 'package.json'))).toBe(true)
      expect(existsSync(join(root, 'app', 'next.config.ts'))).toBe(true)
      expect(existsSync(join(root, 'app', 'src', 'app', 'settings', 'page.tsx'))).toBe(true)
      expect(existsSync(join(root, 'app', 'src', 'app', 'forgot-password', 'page.tsx'))).toBe(true)
      expect(existsSync(join(root, 'app', 'src', 'app', 'reset-password', 'page.tsx'))).toBe(true)
      expect(existsSync(join(root, 'app', 'src', 'components', 'SettingsPanel.tsx'))).toBe(true)

      const configTs = await readFile(join(root, 'app', 'src', 'config.ts'), 'utf8')
      expect(configTs).toContain("process.env.NEXT_PUBLIC_API_URL || '/api'")
    },
  )
})

describe('unified create --backend options', () => {
  let scratch: string

  beforeEach(async () => {
    scratch = await mkdtemp(join(tmpdir(), 'mlcl-create-backend-'))
  })

  afterEach(async () => {
    await rm(scratch, { recursive: true, force: true })
  })

  async function runCreate(
    name: string,
    ...flags: string[]
  ): Promise<{ root: string; result: Record<string, unknown> }> {
    const root = join(scratch, name)
    const config = await Config.load(MLCL_ROOT)
    const command = new Create([root, '--skip-install', '--no-verify', '--json', ...flags], config)
    const log = vi.spyOn(command, 'log').mockImplementation(() => undefined)
    await command.run()
    return {
      root,
      result: JSON.parse(String(log.mock.calls[0]?.[0])) as Record<string, unknown>,
    }
  }

  it('exposes node, python, go, rust, ruby, java, elixir, php, and csharp in Create.flags.backend.options', () => {
    expect(Create.flags.backend.options).toEqual([
      'node',
      'python',
      'go',
      'rust',
      'ruby',
      'java',
      'elixir',
      'php',
      'csharp',
    ])
    expect(Create.flags.language.options).toEqual([
      'typescript',
      'go',
      'rust',
      'ruby',
      'java',
      'elixir',
      'php',
      'csharp',
    ])
  })

  it.each([['--backend'], ['--language']])(
    'creates a standalone Ruby API with %s ruby',
    async (flag) => {
      const { root, result } = await runCreate('ruby-api', flag, 'ruby')
      expect(result).toMatchObject({ ok: true, type: 'api', backend: 'ruby' })
      expect(existsSync(join(root, 'Gemfile'))).toBe(true)
      expect(existsSync(join(root, 'molecule.ruby.json'))).toBe(true)
    },
  )

  it('refuses conflicting Ruby backend selectors before creating files', async () => {
    await expect(
      runCreate('ruby-conflict', '--backend', 'ruby', '--language', 'rust'),
    ).rejects.toThrow('--backend and --language must select the same backend.')
    expect(existsSync(join(scratch, 'ruby-conflict'))).toBe(false)
  })

  it.each([['--backend'], ['--language']])(
    'creates a standalone Rust API with %s rust',
    async (flag) => {
      const { root, result } = await runCreate('rust-api', flag, 'rust')
      expect(result).toMatchObject({ ok: true, type: 'api', backend: 'rust' })
      expect(existsSync(join(root, 'Cargo.toml'))).toBe(true)
    },
  )

  it.each([['--backend'], ['--language']])(
    'creates a standalone Elixir API with %s elixir',
    async (flag) => {
      const { root, result } = await runCreate('elixir-api', flag, 'elixir')
      expect(result).toMatchObject({ ok: true, type: 'api', backend: 'elixir' })
      expect(existsSync(join(root, 'mix.exs'))).toBe(true)
    },
  )

  it('resolves equal Elixir selectors and rejects conflicts before writing', async () => {
    const { result } = await runCreate('elixir-eq', '--backend=elixir', '--language=elixir')
    expect(result).toMatchObject({ ok: true, type: 'api', backend: 'elixir' })
    await expect(
      runCreate('conflict-elixir', '--backend=elixir', '--language=rust'),
    ).rejects.toThrow('--backend and --language must select the same backend.')
    expect(existsSync(join(scratch, 'conflict-elixir'))).toBe(false)
  })

  it('creates a standalone Rust API with --backend=rust', async () => {
    const { root, result } = await runCreate('rust-eq', '--backend=rust')
    expect(result).toMatchObject({ ok: true, type: 'api', backend: 'rust' })
    expect(existsSync(join(root, 'Cargo.toml'))).toBe(true)
  })

  it.each(['typescript', 'go', 'rust'])(
    'rejects Java with a conflicting %s language',
    async (language) => {
      await expect(
        runCreate('java-conflict', '--backend=java', '--language', language),
      ).rejects.toThrow('--backend and --language must select the same backend.')
      expect(existsSync(join(scratch, 'java-conflict'))).toBe(false)
    },
  )
  it.each(['--backend', '--language'])(
    'rejects Hono runtime selection for Java through %s',
    async (flag) => {
      await expect(runCreate('java-runtime', flag, 'java', '--runtime', 'node')).rejects.toThrow(
        '--runtime does not apply to Java.',
      )
      expect(existsSync(join(scratch, 'java-runtime'))).toBe(false)
    },
  )

  it('refuses conflicting C# selectors before creating the project', async () => {
    await expect(
      runCreate('cs-conflict', '--backend', 'csharp', '--language', 'rust'),
    ).rejects.toThrow('--backend and --language must select the same backend.')
    expect(existsSync(join(scratch, 'cs-conflict'))).toBe(false)
  })
  it('refuses conflicting --backend rust and --language selectors', async () => {
    await expect(
      runCreate('rust-conflict-ts', '--backend', 'rust', '--language', 'typescript'),
    ).rejects.toThrow('--backend and --language must select the same backend.')
    await expect(
      runCreate('rust-conflict-go', '--backend', 'rust', '--language', 'go'),
    ).rejects.toThrow('--backend and --language must select the same backend.')
    expect(existsSync(join(scratch, 'rust-conflict-ts'))).toBe(false)
    expect(existsSync(join(scratch, 'rust-conflict-go'))).toBe(false)
  })
})
