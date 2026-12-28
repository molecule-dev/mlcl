/**
 * `mlcl add` run from a full-stack project root must not treat the root as the project: the
 * package belongs in `api/` or `app/` by its own stack. (It used to land in the root
 * package.json and `--inject` scaffolded a phantom second project there.)
 *
 * @module
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { stripVTControlCharacters } from 'node:util'

import { Config } from '@oclif/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AUTH_PRECONFIGURATION_GUIDANCE } from '../../lib/auth-contract.js'
import {
  CAPABILITY_MAP_PATH,
  readProjectCapabilityMap,
  renderCapabilityMap,
} from '../../lib/capability-map.js'
import { missingMoleculePeers } from '../../lib/peer-closure.js'
import Add from '../add.js'

const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')

describe('mlcl add from a full-stack project root', () => {
  let dir: string
  let prevCwd: string

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'mlcl-add-ws-'))
    prevCwd = process.cwd()
    process.chdir(dir)
    for (const sub of ['', 'api', 'app']) {
      mkdirSync(join(dir, sub), { recursive: true })
      writeFileSync(join(dir, sub, 'package.json'), '{"name":"x","dependencies":{}}\n')
    }
  })

  afterEach(async () => {
    process.chdir(prevCwd)
    vi.restoreAllMocks()
    await rm(dir, { recursive: true, force: true })
  })

  it('moves the old inline map to the reference and includes the added package', async () => {
    writeFileSync(
      join(dir, 'app', 'package.json'),
      `${JSON.stringify({ name: 'x', dependencies: { '@molecule/app-auth': '1.0.0' } })}\n`,
    )
    const map = renderCapabilityMap(await readProjectCapabilityMap(dir))
    writeFileSync(join(dir, 'AGENTS.md'), `# Project\n\n${map}\n`)
    expect(map).not.toContain('`@molecule/app-http`')
    const config = await Config.load(MLCL_ROOT)
    const cmd = new Add(['@molecule/app-http', '--no-install'], config)
    vi.spyOn(cmd, 'warn').mockImplementation((input) => input)
    vi.spyOn(cmd, 'log').mockImplementation(() => undefined)
    await cmd.run()
    const agents = readFileSync(join(dir, 'AGENTS.md'), 'utf8')
    expect(agents).toContain(`(${CAPABILITY_MAP_PATH})`)
    expect(agents).not.toContain('`@molecule/app-auth`')
    const reference = readFileSync(join(dir, CAPABILITY_MAP_PATH), 'utf8')
    expect(reference).toContain('`@molecule/app-http`')
    expect(reference).toContain('`@molecule/app-auth`')
  })

  it('refuses a package whose stack it cannot tell, and writes nothing', async () => {
    const config = await Config.load(MLCL_ROOT)
    const cmd = new Add(['left-pad', '--no-install'], config)
    vi.spyOn(cmd, 'warn').mockImplementation((input) => input)
    vi.spyOn(cmd, 'log').mockImplementation(() => undefined)
    await expect(cmd.run()).rejects.toThrow()
    for (const sub of ['', 'api', 'app']) {
      expect(readFileSync(join(dir, sub, 'package.json'), 'utf8')).toBe(
        '{"name":"x","dependencies":{}}\n',
      )
    }
  })

  it('declares the @molecule packages the added one requires, once', async () => {
    // Scaffolds install with --legacy-peer-deps, which installs no peers: a provider
    // added alone left its core out of node_modules.
    writeFileSync(
      join(dir, 'api', 'package.json'),
      `${JSON.stringify({ name: 'x', dependencies: { '@molecule/api-bond': '1.0.0' } })}\n`,
    )
    const config = await Config.load(MLCL_ROOT)
    const cmd = new Add(['@molecule/api-emails-mailgun', '--no-install', '--dev'], config)
    vi.spyOn(cmd, 'warn').mockImplementation((input) => input)
    const log = vi.spyOn(cmd, 'log').mockImplementation(() => undefined)
    await cmd.run()
    const manifest = JSON.parse(readFileSync(join(dir, 'api', 'package.json'), 'utf8')) as {
      dependencies: Record<string, string>
      devDependencies: Record<string, string>
    }
    expect(manifest.devDependencies['@molecule/api-emails-mailgun']).toMatch(/^\d+\.\d+\.\d+$/)
    expect(manifest.devDependencies['@molecule/api-emails']).toMatch(/^\d+\.\d+\.\d+$/)
    // Already declared: kept where it is, at the version the project pins.
    expect(manifest.dependencies).toEqual({ '@molecule/api-bond': '1.0.0' })
    expect(manifest.devDependencies['@molecule/api-bond']).toBeUndefined()
    expect(
      missingMoleculePeers([
        ...Object.keys(manifest.dependencies),
        ...Object.keys(manifest.devDependencies),
      ]),
    ).toEqual([])
    expect(log).toHaveBeenCalledWith(expect.stringContaining('@molecule/api-emails'))
  })

  it('writes only the package when its peers are already declared', async () => {
    const config = await Config.load(MLCL_ROOT)
    const first = new Add(['@molecule/api-emails-capture', '--no-install'], config)
    vi.spyOn(first, 'warn').mockImplementation((input) => input)
    vi.spyOn(first, 'log').mockImplementation(() => undefined)
    await first.run()
    const before = JSON.parse(readFileSync(join(dir, 'api', 'package.json'), 'utf8')) as {
      dependencies: Record<string, string>
    }
    const second = new Add(['@molecule/api-sms-capture', '--no-install'], config)
    vi.spyOn(second, 'warn').mockImplementation((input) => input)
    vi.spyOn(second, 'log').mockImplementation(() => undefined)
    await second.run()
    const after = JSON.parse(readFileSync(join(dir, 'api', 'package.json'), 'utf8')) as {
      dependencies: Record<string, string>
    }
    const added = Object.keys(after.dependencies).filter((n) => !(n in before.dependencies))
    expect(added).toContain('@molecule/api-sms-capture')
    expect(added).not.toContain('@molecule/api-activity')
    expect(missingMoleculePeers(Object.keys(after.dependencies))).toEqual([])
  })

  it('prints the keep-the-configured-bond guidance returned to CLI and MCP add callers', async () => {
    const config = await Config.load(MLCL_ROOT)
    vi.spyOn(config, 'runCommand').mockResolvedValue(undefined)
    const cmd = new Add(['@molecule/app-auth', '--no-install', '--inject'], config)
    const log = vi.spyOn(cmd, 'log').mockImplementation(() => undefined)
    await cmd.run()
    expect(log).toHaveBeenCalledWith(AUTH_PRECONFIGURATION_GUIDANCE)
    expect(config.runCommand).toHaveBeenCalledWith(
      'inject',
      expect.arrayContaining(['--molecule', '@molecule/app-auth']),
    )
  })

  it('--inject wires the providers it declared with the package', async () => {
    const config = await Config.load(MLCL_ROOT)
    vi.spyOn(config, 'runCommand').mockResolvedValue(undefined)
    const cmd = new Add(['@molecule/api-uploads-filesystem', '--no-install', '--inject'], config)
    vi.spyOn(cmd, 'warn').mockImplementation((input) => input)
    vi.spyOn(cmd, 'log').mockImplementation(() => undefined)
    await cmd.run()
    const [command, args] = vi.mocked(config.runCommand).mock.calls[0] as [string, string[]]
    expect(command).toBe('inject')
    const molecules = args.filter((_arg, i) => args[i - 1] === '--molecule')
    expect(molecules[0]).toBe('@molecule/api-uploads-filesystem')
    expect(molecules).toContain('@molecule/api-middleware-body-parser-express')
    expect(molecules).not.toContain('@molecule/api-uploads')
    // inject prints how to call the added package before its next steps, so the steps end the output.
    expect(args.filter((_arg, i) => args[i - 1] === '--guide')).toEqual([
      '@molecule/api-uploads-filesystem',
    ])
  })

  it('adds several packages in one call, with one inject per workspace (OLD MUSTFAIL)', async () => {
    // `mlcl add a b --inject`, as with `npm install a b`, exited 2 on the second name; agents
    // then re-ran it one name at a time (harness eval `add`, 3 of 5 Codex runs).
    const config = await Config.load(MLCL_ROOT)
    vi.spyOn(config, 'runCommand').mockResolvedValue(undefined)
    const cmd = new Add(
      [
        '@molecule/api-uploads-filesystem',
        '@molecule/api-emails-resend',
        '@molecule/app-i18n-default',
        '--no-install',
        '--inject',
      ],
      config,
    )
    vi.spyOn(cmd, 'warn').mockImplementation((input) => input)
    vi.spyOn(cmd, 'log').mockImplementation(() => undefined)
    await cmd.run()
    const api = JSON.parse(readFileSync(join(dir, 'api', 'package.json'), 'utf8')).dependencies
    const app = JSON.parse(readFileSync(join(dir, 'app', 'package.json'), 'utf8')).dependencies
    expect(api).toHaveProperty('@molecule/api-uploads-filesystem')
    expect(api).toHaveProperty('@molecule/api-emails-resend')
    expect(app).toHaveProperty('@molecule/app-i18n-default')
    expect(app).not.toHaveProperty('@molecule/api-emails-resend')
    const calls = vi.mocked(config.runCommand).mock.calls as [string, string[]][]
    expect(calls).toHaveLength(2)
    const injected = (args: string[]): string[] =>
      args.filter((_arg, i) => args[i - 1] === '--molecule')
    const apiCall = calls.find(([, args]) => args.includes(join(dir, 'api')))![1]
    expect(injected(apiCall)).toEqual(
      expect.arrayContaining(['@molecule/api-uploads-filesystem', '@molecule/api-emails-resend']),
    )
    expect(new Set(injected(apiCall)).size).toBe(injected(apiCall).length)
    const appCall = calls.find(([, args]) => args.includes(join(dir, 'app')))![1]
    expect(injected(appCall)[0]).toBe('@molecule/app-i18n-default')
  })

  it('counterexample: one name still runs exactly one inject', async () => {
    const config = await Config.load(MLCL_ROOT)
    vi.spyOn(config, 'runCommand').mockResolvedValue(undefined)
    const cmd = new Add(['@molecule/api-emails-resend', '--no-install', '--inject'], config)
    vi.spyOn(cmd, 'warn').mockImplementation((input) => input)
    vi.spyOn(cmd, 'log').mockImplementation(() => undefined)
    await cmd.run()
    expect(vi.mocked(config.runCommand).mock.calls).toHaveLength(1)
  })

  it('does not silently install or wire default providers for unrelated unbonded cores already in package.json', async () => {
    writeFileSync(
      join(dir, 'app', 'package.json'),
      `${JSON.stringify({
        name: 'x-app',
        dependencies: {
          '@molecule/app-client-search': '1.0.4',
          '@molecule/app-file-upload': '1.1.0',
          '@molecule/app-virtual-scroll': '1.0.4',
        },
      })}\n`,
    )
    const config = await Config.load(MLCL_ROOT)
    vi.spyOn(config, 'runCommand').mockResolvedValue(undefined)
    const cmd = new Add(
      ['@molecule/app-keyboard-shortcuts-hotkeys', '--no-install', '--inject'],
      config,
    )
    vi.spyOn(cmd, 'warn').mockImplementation((input) => input)
    vi.spyOn(cmd, 'log').mockImplementation(() => undefined)
    await cmd.run()

    const app = JSON.parse(readFileSync(join(dir, 'app', 'package.json'), 'utf8')).dependencies
    expect(app).toHaveProperty('@molecule/app-keyboard-shortcuts-hotkeys')
    expect(app).toHaveProperty('@molecule/app-keyboard-shortcuts')
    // Unrelated pre-existing unbonded cores must NOT have default providers auto-installed
    expect(app).not.toHaveProperty('@molecule/app-client-search-minisearch')
    expect(app).not.toHaveProperty('@molecule/app-file-upload-filepond')
    expect(app).not.toHaveProperty('@molecule/app-virtual-scroll-tanstack')

    const [, args] = vi.mocked(config.runCommand).mock.calls[0] as [string, string[]]
    const injected = args.filter((_arg, i) => args[i - 1] === '--molecule')
    expect(injected).toContain('@molecule/app-keyboard-shortcuts-hotkeys')
    expect(injected).not.toContain('@molecule/app-client-search-minisearch')
    expect(injected).not.toContain('@molecule/app-file-upload-filepond')
    expect(injected).not.toContain('@molecule/app-virtual-scroll-tanstack')
  })

  it('auto-declares a provider core interface (implements) even when it is not a peerDependency', async () => {
    const config = await Config.load(MLCL_ROOT)
    const cmd = new Add(['@molecule/api-ai-deepseek', '--no-install'], config)
    vi.spyOn(cmd, 'warn').mockImplementation((input) => input)
    vi.spyOn(cmd, 'log').mockImplementation(() => undefined)
    await cmd.run()
    const api = JSON.parse(readFileSync(join(dir, 'api', 'package.json'), 'utf8')).dependencies
    expect(api['@molecule/api-ai-deepseek']).toMatch(/^\d+\.\d+\.\d+$/)
    expect(api['@molecule/api-ai']).toMatch(/^\d+\.\d+\.\d+$/)
  })

  it('H4: reconciles unmodified public _runtime.ts on incremental @molecule/app-auth add and prints incompatibility warnings for customized runtimes', async () => {
    const { writeAppResourceModule } = await import('../../lib/app-resource-modules.js')
    const { readDeclaredPackages } = await import('../../lib/capability-map.js')
    const { getMoleculeVersion, getRawRegistry } = await import('../../lib/registry.js')
    const registry = getRawRegistry()

    writeFileSync(
      join(dir, 'api', 'package.json'),
      `${JSON.stringify({
        name: 'x-api',
        dependencies: {
          '@molecule/api-resource-article': getMoleculeVersion('@molecule/api-resource-article'),
        },
      })}\n`,
    )
    writeFileSync(
      join(dir, 'app', 'package.json'),
      `${JSON.stringify({
        name: 'x-app',
        dependencies: {
          '@molecule/app-http': getMoleculeVersion('@molecule/app-http'),
          '@molecule/app-query': getMoleculeVersion('@molecule/app-query'),
          '@molecule/app-query-react': getMoleculeVersion('@molecule/app-query-react'),
        },
      })}\n`,
    )

    // 1. Generate a public resource client + public `_runtime.ts` before auth is installed.
    const declaredBefore = await readDeclaredPackages(dir)
    const initial = await writeAppResourceModule(
      dir,
      registry,
      declaredBefore,
      '@molecule/api-resource-article',
    )
    expect(initial.written).toHaveLength(1)
    const runtimePath = join(dir, 'app', 'src', 'resources', '_runtime.ts')
    expect(readFileSync(runtimePath, 'utf8')).not.toContain('getAuthClient')
    expect(readFileSync(runtimePath, 'utf8')).toContain('function resourceHttp')

    // 2. Incrementally add `@molecule/app-auth --inject`: unmodified public `_runtime.ts`
    //    upgrades cleanly to authenticated mode, guarding `articles.ts` automatically!
    const config = await Config.load(MLCL_ROOT)
    vi.spyOn(config, 'runCommand').mockResolvedValue(undefined)
    const logged: string[] = []
    const cmd = new Add(['@molecule/app-auth', '--no-install', '--inject'], config)
    vi.spyOn(cmd, 'warn').mockImplementation((input) => input)
    vi.spyOn(cmd, 'log').mockImplementation((msg?: string) => {
      if (msg) logged.push(msg)
    })
    await cmd.run()
    const upgradedRuntime = readFileSync(runtimePath, 'utf8')
    expect(upgradedRuntime).toContain('getAuthClient')
    expect(upgradedRuntime).toContain('function resourceHttp')
    expect(upgradedRuntime).toContain('The session changed.')
    expect(upgradedRuntime).toMatch(/export\s*\{[^}]*\bresourceHttp\b/)
    expect(readFileSync(join(dir, 'app', 'src', 'resources', 'articles.ts'), 'utf8')).toContain(
      'resourceHttp',
    )

    // 3. Customized `_runtime.ts` missing `resourceHttp` must be preserved AND its incompatibility
    //    diagnostic must be printed clearly (never silently discarded!).
    const customRuntime =
      'export function dropRow() {}\nexport function readPage() {}\nexport function scopeResource() {}\nexport function useResourceViewer() {}\nexport function getWriteViewer() {}\n'
    writeFileSync(runtimePath, customRuntime)
    const loggedCustom: string[] = []
    const cmdCustom = new Add(
      ['@molecule/api-resource-comment', '--no-install', '--inject'],
      config,
    )
    vi.spyOn(cmdCustom, 'warn').mockImplementation((input) => input)
    vi.spyOn(cmdCustom, 'log').mockImplementation((msg?: string) => {
      if (msg) loggedCustom.push(msg)
    })
    await cmdCustom.run()
    expect(readFileSync(runtimePath, 'utf8')).toBe(customRuntime)
    expect(loggedCustom.join('\n')).toContain('Warning:')
    expect(loggedCustom.join('\n')).toContain('resourceHttp')
  })

  it('enforces --max-chars for single-package workspaces, multi-workspace 6-package adds, and inject --guide', async () => {
    const makeFreshFullStack = async (): Promise<string> => {
      const subDir = await mkdtemp(join(tmpdir(), 'mlcl-add-ws-budget-'))
      for (const sub of ['', 'api', 'app']) {
        mkdirSync(join(subDir, sub), { recursive: true })
        writeFileSync(join(subDir, sub, 'package.json'), '{"name":"x","dependencies":{}}\n')
      }
      return subDir
    }
    const dir1 = await makeFreshFullStack()
    const dir6 = await makeFreshFullStack()
    try {
      process.chdir(dir1)

      // 1. Single-package workspace with `--inject --max-chars 1200` must NOT bypass `--max-chars`
      //    by delegating unbounded `--guide` to `inject`.
      const config = await Config.load(MLCL_ROOT)
      const injectArgvs: string[][] = []
      vi.spyOn(config, 'runCommand').mockImplementation(async (id, argv) => {
        if (id === 'inject' && Array.isArray(argv)) injectArgvs.push([...argv])
      })
      const singleLogged: string[] = []
      const singleCmd = new Add(
        ['@molecule/api-emails-resend', '--no-install', '--inject', '--max-chars', '1200'],
        config,
      )
      vi.spyOn(singleCmd, 'warn').mockImplementation((input) => input)
      vi.spyOn(singleCmd, 'log').mockImplementation((msg?: string) => {
        if (msg) singleLogged.push(msg)
      })
      await singleCmd.run()
      expect(injectArgvs).toHaveLength(1)
      expect(injectArgvs[0]).not.toContain('--guide')
      expect(singleLogged.join('\n').length).toBeLessThanOrEqual(1_200)

      // 2. Mixed 6-package full-stack batch (5 API + 1 App) with `--inject --max-chars 7200`
      //    enforces the budget on BOTH the 5-package api/ workspace AND the 1-package app/ workspace!
      process.chdir(dir6)
      const injectArgvs6: string[][] = []
      vi.spyOn(config, 'runCommand').mockImplementation(async (id, argv) => {
        if (id === 'inject' && Array.isArray(argv)) injectArgvs6.push([...argv])
      })
      const batchLogged: string[] = []
      const batchCmd = new Add(
        [
          '@molecule/api-uploads-filesystem',
          '@molecule/api-emails-resend',
          '@molecule/api-cache-memory',
          '@molecule/api-queue-memory',
          '@molecule/api-payments-stripe',
          '@molecule/app-charts',
          '--no-install',
          '--inject',
          '--max-chars',
          '7200',
        ],
        config,
      )
      vi.spyOn(batchCmd, 'warn').mockImplementation((input) => input)
      vi.spyOn(batchCmd, 'log').mockImplementation((msg?: string) => {
        if (msg) batchLogged.push(msg)
      })
      await batchCmd.run()
      expect(injectArgvs6.length).toBeGreaterThanOrEqual(2)
      for (const argv of injectArgvs6) {
        expect(argv).not.toContain('--guide')
      }
      // Account for realistic inject file-list output (~1,500 chars) + logged add guidance staying <= 7,200.
      expect(batchLogged.join('\n').length).toBeLessThanOrEqual(5_400)

      // 3. `mlcl inject --guide ... --max-chars` enforces the aggregate guidance budget directly.
      const { default: Inject } = await import('../inject.js')
      expect(Inject.flags['max-chars']).toBeDefined()

      // 4. Round-4 M15: tight `--max-chars 500` (1 pkg) and `--max-chars 1200` (6 pkgs) stay <= budget.
      const dirTight1 = await makeFreshFullStack()
      const dirTight6 = await makeFreshFullStack()
      try {
        process.chdir(dirTight1)
        const tight1Logged: string[] = []
        const tight1Cmd = new Add(
          ['@molecule/api-database', '--no-install', '--max-chars', '500'],
          config,
        )
        vi.spyOn(tight1Cmd, 'warn').mockImplementation((input) => input)
        vi.spyOn(tight1Cmd, 'log').mockImplementation((msg?: string) => {
          if (msg) tight1Logged.push(msg)
        })
        await tight1Cmd.run()
        expect(tight1Logged.join('\n').length).toBeLessThanOrEqual(500)

        process.chdir(dirTight6)
        const tight6Logged: string[] = []
        const tight6Cmd = new Add(
          [
            '@molecule/api-uploads-filesystem',
            '@molecule/api-emails-resend',
            '@molecule/api-cache-memory',
            '@molecule/api-queue-memory',
            '@molecule/api-payments-stripe',
            '@molecule/api-database-sqlite',
            '--no-install',
            '--max-chars',
            '1200',
          ],
          config,
        )
        vi.spyOn(tight6Cmd, 'warn').mockImplementation((input) => input)
        vi.spyOn(tight6Cmd, 'log').mockImplementation((msg?: string) => {
          if (msg) tight6Logged.push(msg)
        })
        await tight6Cmd.run()
        expect(tight6Logged.join('\n').length).toBeLessThanOrEqual(1_200)

        // 5. Round-5 M15: multi-workspace `mlcl inject --guide ... --max-chars 1200` partitions
        //    the budget across api/ and app/ (total guidance <= 1,200, never 2,232!) AND 6
        //    generated resource-client notices in `mlcl add --max-chars 1200` stay <= 1,200!
        const { getMoleculeVersion } = await import('../../lib/registry.js')
        const { symlinkSync } = await import('node:fs')
        const { fileURLToPath } = await import('node:url')
        const { dirname } = await import('node:path')
        const workspaceModules = dirname(
          dirname(fileURLToPath(import.meta.resolve('vitest/package.json'))),
        )
        const dirMultiInject = await makeFreshFullStack()
        const dirSixRes = await makeFreshFullStack()
        try {
          symlinkSync(workspaceModules, join(dirMultiInject, 'node_modules'))
          mkdirSync(join(dirMultiInject, 'api', 'src'), { recursive: true })
          mkdirSync(join(dirMultiInject, 'app', 'src'), { recursive: true })
          writeFileSync(
            join(dirMultiInject, 'api', 'package.json'),
            `${JSON.stringify({
              name: 'x-api',
              molecule: { projectType: 'api' },
              dependencies: {
                '@molecule/api-uploads-filesystem': getMoleculeVersion(
                  '@molecule/api-uploads-filesystem',
                ),
                '@molecule/api-emails-resend': getMoleculeVersion('@molecule/api-emails-resend'),
                '@molecule/api-cache-memory': getMoleculeVersion('@molecule/api-cache-memory'),
              },
            })}\n`,
          )
          writeFileSync(
            join(dirMultiInject, 'app', 'package.json'),
            `${JSON.stringify({
              name: 'x-app',
              molecule: { projectType: 'app', framework: 'react' },
              dependencies: {
                '@molecule/app-i18n-default': getMoleculeVersion('@molecule/app-i18n-default'),
                '@molecule/app-storage-localstorage': getMoleculeVersion(
                  '@molecule/app-storage-localstorage',
                ),
                '@molecule/app-theme-css-variables': getMoleculeVersion(
                  '@molecule/app-theme-css-variables',
                ),
              },
            })}\n`,
          )
          process.chdir(dirMultiInject)
          const injectCmd = new Inject(
            [
              '--molecule',
              '@molecule/api-uploads-filesystem',
              '--molecule',
              '@molecule/api-emails-resend',
              '--molecule',
              '@molecule/api-cache-memory',
              '--molecule',
              '@molecule/app-i18n-default',
              '--molecule',
              '@molecule/app-storage-localstorage',
              '--molecule',
              '@molecule/app-theme-css-variables',
              '--guide',
              '@molecule/api-uploads-filesystem',
              '--guide',
              '@molecule/api-emails-resend',
              '--guide',
              '@molecule/api-cache-memory',
              '--guide',
              '@molecule/app-i18n-default',
              '--guide',
              '@molecule/app-storage-localstorage',
              '--guide',
              '@molecule/app-theme-css-variables',
              '--no-install',
              '--no-test',
              '--max-chars',
              '1200',
            ],
            config,
          )
          const captureStdout = (): {
            all: string[]
            direct: string[]
            restore: () => void
          } => {
            const all: string[] = []
            const direct: string[] = []
            const writeSpy = vi
              .spyOn(process.stdout, 'write')
              .mockImplementation((chunk: string | Uint8Array) => {
                const s = typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8')
                direct.push(s)
                all.push(s)
                return true
              })
            const consoleSpy = vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
              const line = `${args.map((a) => String(a)).join(' ')}\n`
              all.push(line)
            })
            return {
              all,
              direct,
              restore: () => {
                writeSpy.mockRestore()
                consoleSpy.mockRestore()
              },
            }
          }

          vi.spyOn(injectCmd, 'warn').mockImplementation((input) => input)
          const injectCapture = captureStdout()
          try {
            await injectCmd.run()
          } finally {
            injectCapture.restore()
          }
          // Round-7 M15(a): FULL stdout (`process.stdout.write` + `console.log` / `Command.log`)
          // from multi-workspace `inject --guide ... --max-chars 1200` MUST stay <= 1,200 chars,
          // with ZERO unbudgeted spinner/Clack writes directly to `process.stdout.write`!
          const rawInjectStdout = injectCapture.all.join('')
          const plainInjectStdout = stripVTControlCharacters(rawInjectStdout)
          expect(injectCapture.direct.join('')).toBe('')
          expect(rawInjectStdout.length).toBeGreaterThan(0)
          expect(rawInjectStdout.length).toBeLessThanOrEqual(1_200)
          expect(plainInjectStdout.length).toBeLessThanOrEqual(1_200)
          expect(plainInjectStdout).toContain('@molecule/api-')

          // Round-7 M15(b): REAL UNMOCKED `mlcl add --no-install --inject --max-chars 1200`
          // with 6 client-generating resource packages MUST keep TOTAL FULL stdout
          // (`process.stdout.write` + `console.log` across Add + live nested Inject) strictly
          // <= 1,200 chars AND generate all 6 app resource client files on disk!
          symlinkSync(workspaceModules, join(dirSixRes, 'node_modules'))
          mkdirSync(join(dirSixRes, 'api', 'src'), { recursive: true })
          mkdirSync(join(dirSixRes, 'app', 'src'), { recursive: true })
          writeFileSync(
            join(dirSixRes, 'api', 'package.json'),
            `${JSON.stringify({
              name: 'x-api',
              molecule: { projectType: 'api' },
              dependencies: {
                '@molecule/api-database-sqlite': getMoleculeVersion(
                  '@molecule/api-database-sqlite',
                ),
              },
            })}\n`,
          )
          writeFileSync(
            join(dirSixRes, 'app', 'package.json'),
            `${JSON.stringify({
              name: 'x-app',
              molecule: { projectType: 'app', framework: 'react' },
              dependencies: {
                '@molecule/app-http': getMoleculeVersion('@molecule/app-http'),
                '@molecule/app-query': getMoleculeVersion('@molecule/app-query'),
                '@molecule/app-query-react': getMoleculeVersion('@molecule/app-query-react'),
              },
            })}\n`,
          )
          process.chdir(dirSixRes)
          const realConfig = await Config.load(MLCL_ROOT)
          // Dispatch `runCommand('inject', argv)` directly to the live source `Inject` class
          // (not stale `dist/commands/inject.js` and never mocked away).
          vi.spyOn(realConfig, 'runCommand').mockImplementation(async (id, argv) => {
            if (id === 'inject') {
              const nestedInject = new Inject(Array.isArray(argv) ? [...argv] : [], realConfig)
              vi.spyOn(nestedInject, 'warn').mockImplementation((input) => input)
              await nestedInject.run()
            }
          })
          const addCapture = captureStdout()
          try {
            const sixResCmd = new Add(
              [
                '@molecule/api-resource-article',
                '@molecule/api-resource-comment',
                '@molecule/api-resource-review',
                '@molecule/api-resource-address',
                '@molecule/api-resource-tag',
                '@molecule/api-resource-product',
                '--no-install',
                '--inject',
                '--max-chars',
                '1200',
              ],
              realConfig,
            )
            vi.spyOn(sixResCmd, 'warn').mockImplementation((input) => input)
            await sixResCmd.run()
          } finally {
            addCapture.restore()
          }
          const combinedRaw = addCapture.all.join('')
          const combinedPlain = stripVTControlCharacters(combinedRaw)
          expect(addCapture.direct.join('')).toBe('')
          expect(combinedRaw.length).toBeGreaterThan(0)
          expect(combinedRaw.length).toBeLessThanOrEqual(1_200)
          expect(combinedPlain.length).toBeLessThanOrEqual(1_200)
          expect(combinedPlain).toContain('Generated app resource clients (6):')
          // Verify live nested inject ran AND all 6 resource client modules exist on disk.
          expect(existsSync(join(dirSixRes, 'api', 'src', 'App', 'router.ts'))).toBe(true)
          const generatedClients = readdirSync(join(dirSixRes, 'app', 'src', 'resources')).filter(
            (name) => name.endsWith('.ts') && name !== '_runtime.ts',
          )
          expect(generatedClients).toHaveLength(6)

          // Round-8 M15: `mlcl add --capability "send email with resend" --no-install --max-chars 1200`
          // must suppress unbudgeted Clack output and keep FULL stdout strictly <= 1,200 chars!
          const dirCap = await makeFreshFullStack()
          try {
            process.chdir(dirCap)
            const capCapture = captureStdout()
            try {
              const capCmd = new Add(
                ['--capability', 'send email with resend', '--no-install', '--max-chars', '1200'],
                config,
              )
              vi.spyOn(capCmd, 'warn').mockImplementation((input) => input)
              await capCmd.run()
            } finally {
              capCapture.restore()
            }
            const capRaw = capCapture.all.join('')
            const capPlain = stripVTControlCharacters(capRaw)
            expect(capCapture.direct.join('')).toBe('')
            expect(capRaw.length).toBeGreaterThan(0)
            expect(capRaw.length).toBeLessThanOrEqual(1_200)
            expect(capPlain.length).toBeLessThanOrEqual(1_200)
            expect(capPlain).toContain('@molecule/api-emails-resend')
          } finally {
            await rm(dirCap, { recursive: true, force: true })
          }
        } finally {
          await rm(dirMultiInject, { recursive: true, force: true })
          await rm(dirSixRes, { recursive: true, force: true })
        }
      } finally {
        await rm(dirTight1, { recursive: true, force: true })
        await rm(dirTight6, { recursive: true, force: true })
      }
    } finally {
      process.chdir(prevCwd)
      await rm(dir1, { recursive: true, force: true })
      await rm(dir6, { recursive: true, force: true })
    }
  })
})
