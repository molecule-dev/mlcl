/**
 * An installed `mlcl create` tests each workspace once on the final tree, beside its check,
 * and reports which workspaces have no tests.
 *
 * In the r33 scaffold eval (2026-11-25) a create ran the API tests twice: in its api inject
 * (2.7 s), and again itself after the install of what inject declared. Then it ran the check
 * (6.3 s), after the tests. Inject now runs with --no-test, and the one run of the tests overlaps
 * the check. A full-stack create also tests the app using its own Vitest config.
 *
 * Runs the REAL oclif command with the install, the child processes (inject, vitest) and the
 * check replaced: what is under test is which children create starts and when.
 *
 * @module
 */

import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Config } from '@oclif/core'
import type * as Execa from 'execa'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { runCheckLocal } from '../../lib/check.js'
import type * as CheckStopHook from '../../lib/check-stop-hook.js'
import type * as NpmInstall from '../../lib/npm-install.js'

type CheckResult = Awaited<ReturnType<typeof runCheckLocal>>

const state = vi.hoisted(() => ({
  spawned: [] as { file: string; args: string[]; cwd: Execa.Options['cwd'] }[],
  smoke: 'passes' as 'passes' | 'fails' | 'empty' | 'empty-old-config' | 'all-skipped',
  appSmoke: null as 'fails' | null,
  realSmoke: false,
  smokePending: false,
  checkStarted: [] as (() => void)[],
  // Whether the smoke run was still going when the check started.
  overlapped: null as boolean | null,
  result: null as unknown,
}))

vi.mock('../../lib/npm-install.js', async (importOriginal) => ({
  ...(await importOriginal<typeof NpmInstall>()),
  npmInstall: vi.fn(async () => undefined),
}))
vi.mock('execa', async (importOriginal) => ({
  ...(await importOriginal<typeof Execa>()),
  execa: vi.fn(async (file: string, args: string[] = [], options: Execa.Options = {}) => {
    state.spawned.push({ file, args, cwd: options.cwd })
    if (file !== 'npx' || !args.includes('vitest')) return { stdout: '', stderr: '' }
    if (state.realSmoke)
      return (await importOriginal<typeof Execa>()).execa(
        'bash',
        ['-c', '"$@" > >(cat) 2> >(cat >&2)', '--', file, ...args],
        {
          ...options,
          env: {
            ...options.env,
            npm_config_offline: 'true',
            npm_config_cache: join(process.cwd(), 'npm-cache'),
            npm_config_logs_max: '0',
          },
        },
      )
    const result = String(options.cwd).endsWith('/app')
      ? (state.appSmoke ?? state.smoke)
      : state.smoke
    // The smoke run ends when the check starts, or after a second when nothing starts it.
    state.smokePending = true
    await new Promise<void>((resolve) => {
      state.checkStarted.push(resolve)
      setTimeout(resolve, 1000)
    })
    state.smokePending = false
    // An app on the old config exits 1 when it has no test files; the current one exits 0.
    if (result === 'fails')
      throw Object.assign(new Error('Command failed: npx vitest run\n 1 failed'), {
        stdout: ' Tests  1 failed | 5 passed (6)',
      })
    if (result === 'empty-old-config')
      throw Object.assign(new Error('Command failed with exit code 1: npx vitest run'), {
        exitCode: 1,
        stderr: 'No test files found, exiting with code 1',
      })
    if (result === 'empty')
      return { stdout: 'No test files found, exiting with code 0', stderr: '' }
    if (result === 'all-skipped') return { stdout: ' Tests  3 skipped (3)', stderr: '' }
    return { stdout: ' Tests  6 passed (6)', stderr: '' }
  }),
}))
vi.mock('../../lib/check-stop-hook.js', async (importOriginal) => ({
  ...(await importOriginal<typeof CheckStopHook>()),
  runRecordedCheck: vi.fn(async () => {
    state.overlapped = state.smokePending
    for (const checked of state.checkStarted) checked()
    return state.result
  }),
}))

const { default: Create } = await import('../create.js')

const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')

const PASSED: CheckResult = {
  ok: true,
  report: 'all passed',
  results: (['typecheck', 'lint', 'build'] as const).map((kind) => ({
    kind,
    name: 'api',
    status: 'passed' as const,
    durationMs: 1,
    errors: [],
    errorTotal: 0,
    logPath: '',
  })),
}

let dir: string
let prevCwd: string

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'mlcl-create-smoke-once-'))
  prevCwd = process.cwd()
  process.chdir(dir)
  state.spawned = []
  state.smoke = 'passes'
  state.appSmoke = null
  state.realSmoke = false
  state.smokePending = false
  state.checkStarted = []
  state.overlapped = null
  state.result = PASSED
})

afterEach(async () => {
  process.chdir(prevCwd)
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  await rm(dir, { recursive: true, force: true })
})

/** Run an installed full-stack create; return its --json result, its warnings and its log. */
async function create(
  json = true,
): Promise<{ json: Record<string, unknown>; warnings: string[]; out: string[] }> {
  const config = await Config.load(MLCL_ROOT)
  const cmd = new Create(
    [
      'proj',
      '--type',
      'full-stack',
      '--framework',
      'react',
      '--packages',
      '@molecule/api-resource-user,@molecule/api-database-sqlite,@molecule/app-auth',
      '--no-interactive',
      ...(json ? ['--json'] : []),
    ],
    config,
  )
  const warnings: string[] = []
  vi.spyOn(cmd, 'warn').mockImplementation((input) => {
    warnings.push(String(input))
    return input
  })
  vi.spyOn(cmd, 'logToStderr').mockImplementation(() => undefined)
  const out: string[] = []
  vi.spyOn(cmd, 'log').mockImplementation((line?: string) => void out.push(line ?? ''))
  await cmd.run()
  const result = out.find((line) => line.trimStart().startsWith('{'))
  return { json: result ? JSON.parse(result) : {}, warnings, out }
}

const injects = (): string[][] =>
  state.spawned.filter((s) => s.file === 'node' && s.args.includes('inject')).map((s) => s.args)
const smokeRuns = (): Execa.Options['cwd'][] =>
  state.spawned.filter((s) => s.file === 'npx' && s.args.includes('vitest')).map((s) => s.cwd)

describe('mlcl create runs the unit tests once, beside its check', () => {
  it('runs inject without its own smoke tests (OLD MUSTFAIL)', async () => {
    await create()
    expect(injects()).toHaveLength(2)
    for (const args of injects()) expect(args).toContain('--no-test')
    expect(smokeRuns()).toEqual([join(dir, 'proj', 'api'), join(dir, 'proj', 'app')])
  }, 120_000)

  it('starts the check while the smoke tests run (OLD MUSTFAIL)', async () => {
    const { json } = await create()
    expect(state.overlapped).toBe(true)
    expect(json.verified).toEqual({ typecheck: 'passed', lint: 'passed', build: 'passed' })
  }, 120_000)

  it('still warns about failing unit tests and reports the check', async () => {
    state.smoke = 'fails'
    const { json, warnings } = await create()
    expect(warnings.some((w) => w.startsWith('api: Unit tests failed'))).toBe(true)
    expect(json.verified).toEqual({ typecheck: 'passed', lint: 'passed', build: 'passed' })
  }, 120_000)

  it.each(['empty', 'empty-old-config'] as const)(
    'says a scaffold with no tests has none yet, neither passed nor failed (%s, OLD MUSTFAIL)',
    async (smoke) => {
      state.smoke = smoke
      const { warnings, out } = await create(false)
      expect(warnings.filter((w) => w.includes('Unit tests'))).toEqual([])
      for (const workspace of ['api', 'app']) {
        expect(out).toContain(
          `${workspace}: No unit tests yet. Add tests for the behavior you build.`,
        )
      }
      expect(out.some((line) => line.includes('Unit tests passed'))).toBe(false)
    },
    120_000,
  )

  it('reports a failing app suite even if the API has no tests', async () => {
    state.smoke = 'empty'
    state.appSmoke = 'fails'
    const { warnings, out } = await create(false)
    expect(out).toContain('api: No unit tests yet. Add tests for the behavior you build.')
    expect(warnings.some((w) => w.startsWith('app: Unit tests failed'))).toBe(true)
  }, 120_000)

  it('counterexample: a suite whose every case is skipped is no pass', async () => {
    state.smoke = 'all-skipped'
    const { warnings } = await create()
    expect(warnings.some((w) => w.startsWith('api: Unit tests failed: No unit test ran'))).toBe(
      true,
    )
  }, 120_000)

  it('reports a passing suite with its count', async () => {
    const { warnings, out } = await create(false)
    expect(warnings.filter((w) => w.includes('Unit tests'))).toEqual([])
    expect(
      out.some((line) => line.startsWith('api: Unit tests passed') && line.includes('6 passed')),
    ).toBe(true)
  }, 120_000)

  it('warns with the same npx failure under a silent npm parent', async () => {
    state.realSmoke = true
    const run = async (level: string): Promise<string | undefined> => {
      vi.stubEnv('npm_config_loglevel', level)
      const { json, warnings } = await create()
      expect(json.verified).toEqual({ typecheck: 'passed', lint: 'passed', build: 'passed' })
      return warnings.find((warning) => warning.startsWith('api: Unit tests failed'))
    }
    const normal = await run('notice')
    expect(normal).toContain('npm error code ENOTCACHED')
    await rm(join(dir, 'proj'), { recursive: true, force: true })
    expect(await run('silent')).toBe(normal)
  }, 120_000)
})
