/**
 * `mlcl inject` runs the project's unit tests by default (`--test`) and turns
 * a failure into an ERROR — which is what makes the command exit 1. A project with no tests yet
 * is reported as having none: not a pass, and not a failed injection.
 *
 * The error was pushed only when the failure carried captured output
 * (`if (testResult.output)`), and `runTests` reports a run that was killed or
 * never spawned as `output: ''` (`[stdout, stderr].filter(Boolean).join('\n')`
 * with neither bound — a suite that hangs and is killed at the 60 s timeout
 * having printed nothing, or a child that cannot spawn at all). So a FAILED
 * test run left `errors` empty, the `this.exit(1)` at the bottom of `run()`
 * never ran, and the command exited 0: an agent or CI job reading the exit
 * status took a failed injection for a success — the exact failure that check
 * exists to prevent.
 *
 * The REAL oclif command is driven against a temp project with `execa` and the
 * post-injection validator mocked, so the test step is the only variable.
 *
 * @module
 */

import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Config } from '@oclif/core'
import type * as Execa from 'execa'
import { execa } from 'execa'
import { afterEach, describe, expect, it, vi } from 'vitest'

import Inject from '../inject.js'

vi.mock('execa', () => ({ execa: vi.fn() }))
const execaMock = vi.mocked(execa)

// The validator's verdict is not this suite's subject — it only has to be
// VALID, because an invalid project skips the unit tests entirely
// (`if (flags.test && validation.valid)`).
vi.mock('../../lib/validator.js', () => ({
  validateInjectionOutput: vi.fn(async () => ({ valid: true, warnings: [], errors: [] })),
}))

const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')

let dir: string | null = null

afterEach(async () => {
  execaMock.mockReset()
  vi.unstubAllEnvs()
  if (dir) await rm(dir, { recursive: true, force: true })
  dir = null
})

/**
 * A project the inject flow plans from — the fixture `inject-deferred-install.test.ts` uses —
 * declaring vitest, which is what makes the command run its tests.
 */
async function writeApiProject({ vitest = true } = {}): Promise<string> {
  dir = await mkdtemp(join(tmpdir(), 'mlcl-inject-smoke-'))
  await mkdir(join(dir, 'src'), { recursive: true })
  // The reviewed command resolves the exact package before it runs the tests.
  // Supply that installed manifest in both standalone and workspace checkouts.
  const database = '@molecule/api-database-pglite'
  const version = '1.0.3'
  const installed = join(dir, 'node_modules', database)
  await mkdir(installed, { recursive: true })
  await writeFile(join(installed, 'package.json'), JSON.stringify({ name: database, version }))
  await writeFile(
    join(dir, 'package.json'),
    JSON.stringify({
      name: 'demo-api',
      version: '1.0.0',
      private: true,
      type: 'module',
      molecule: { projectType: 'api' },
      dependencies: { '@molecule/api-database-postgresql': '1.0.5' },
      devDependencies: {
        [database]: version,
        ...(vitest ? { vitest: '4.0.18' } : {}),
      },
    }),
  )
  return dir
}

/** Build the command with every step but the unit tests turned off. */
async function makeCmd(projectPath: string): Promise<{ cmd: Inject; logs: string[] }> {
  const config = await Config.load(MLCL_ROOT)
  const cmd = new Inject(
    [
      '-m',
      '@molecule/api-database-pglite',
      '-p',
      projectPath,
      '--no-install',
      '--no-format',
      '--no-ai',
    ],
    config,
  )
  vi.spyOn(cmd, 'warn').mockImplementation((input) => input)
  const logs: string[] = []
  vi.spyOn(cmd, 'log').mockImplementation((message?: string) => {
    logs.push(String(message))
  })
  return { cmd, logs }
}

/** Run the command to completion, returning whatever it threw (if anything). */
async function runToSettlement(cmd: Inject): Promise<unknown> {
  try {
    await cmd.run()
    return null
  } catch (error) {
    return error
  }
}

describe('mlcl inject reports a unit-test failure even when it captured no output', () => {
  it('fails the command when the test run was killed and printed nothing', async () => {
    const project = await writeApiProject()
    // `runTests` builds its message from `error.stdout` / `error.stderr`; a
    // plain Error carries NEITHER, which is exactly the killed-hung-suite /
    // never-spawned shape that produced `output: ''`.
    execaMock.mockRejectedValue(new Error('vitest was killed'))
    const { cmd, logs } = await makeCmd(project)

    const thrown = await runToSettlement(cmd)

    expect(execaMock).toHaveBeenCalledWith(
      'npx',
      ['--no', '--loglevel=notice', 'vitest', 'run', '--reporter=verbose'],
      expect.objectContaining({ cwd: project }),
    )
    // The failure must be REPORTED (it is the printed errors that tell the
    // reader what happened)…
    expect(logs.join('\n'), 'the unit-test failure must be reported').toContain('Unit tests failed')
    // …and the exit status must say so too, or an agent/CI job reads success.
    expect(thrown, 'a failed test run must fail the command (exit 1), not resolve').toMatchObject({
      oclif: { exit: 1 },
    })
  })

  it('runs the suite with a timeout that kills the whole process tree', async () => {
    // `npx` is a WRAPPER: the vitest runner and its workers are its children.
    // execa's default kill signals the direct child only, so a suite that hangs
    // and is killed at the timeout left those workers running — reparented to
    // init, holding the project's ports and CPU — while `mlcl inject` reported
    // the failure and exited, and a later run then started a SECOND suite
    // against the same project. `killDescendants` is what makes the timeout
    // take the tree (execa spawns the child as its own process-group leader and
    // signals the group), so its absence is a leaked suite, not a style choice.
    const project = await writeApiProject()
    execaMock.mockRejectedValue(new Error('vitest was killed'))
    const { cmd } = await makeCmd(project)

    await runToSettlement(cmd)

    expect(execaMock).toHaveBeenCalledWith(
      'npx',
      ['--no', '--loglevel=notice', 'vitest', 'run', '--reporter=verbose'],
      expect.objectContaining({
        cwd: project,
        timeout: expect.any(Number),
        killDescendants: true,
      }),
    )
  })

  it('keeps quoting the output of a failing run that DID print some', async () => {
    // Non-vacuousness: the ordinary failure shape keeps its diagnostic, so the
    // fix cannot have replaced the quoted output with a generic sentence.
    const project = await writeApiProject()
    execaMock.mockRejectedValue(
      Object.assign(new Error('tests failed'), { stdout: 'Tests  2 failed (2)' }),
    )
    const { cmd, logs } = await makeCmd(project)

    const thrown = await runToSettlement(cmd)

    expect(logs.join('\n')).toContain('Tests  2 failed (2)')
    expect(thrown).toMatchObject({ oclif: { exit: 1 } })
  })

  it('reports the same npx failure under a silent npm parent', async () => {
    const actual = await vi.importActual<typeof Execa>('execa')
    execaMock.mockImplementation((file, args, options) =>
      actual.execa('bash', ['-c', '"$@" > >(cat) 2> >(cat >&2)', '--', file, ...args], options),
    )
    vi.stubEnv('npm_config_offline', 'true')
    vi.stubEnv('npm_config_logs_max', '0')
    const run = async (level: string): Promise<string | undefined> => {
      const project = await writeApiProject()
      vi.stubEnv('npm_config_cache', join(project, 'npm-cache'))
      vi.stubEnv('npm_config_loglevel', level)
      const { cmd, logs } = await makeCmd(project)
      expect(await runToSettlement(cmd)).toMatchObject({ oclif: { exit: 1 } })
      await rm(project, { recursive: true, force: true })
      return logs.join('\n').match(/npm error code .+/)?.[0]
    }
    const normal = await run('notice')
    expect(normal).toBe('npm error code ENOTCACHED')
    expect(await run('silent')).toBe(normal)
  })

  describe('a project with no unit tests yet', () => {
    it.each([
      ['the current config, which exits 0', { stdout: 'No test files found, exiting with code 0' }],
      ['an older config, which exits 1', null],
    ] as const)(
      'says it has none, neither passed nor failed, under %s (OLD MUSTFAIL)',
      async (_label, resolved) => {
        const project = await writeApiProject()
        if (resolved) execaMock.mockResolvedValue(resolved as never)
        else
          execaMock.mockRejectedValue(
            Object.assign(new Error('Command failed with exit code 1'), {
              exitCode: 1,
              stderr: 'No test files found, exiting with code 1',
            }),
          )
        const { cmd, logs } = await makeCmd(project)

        const thrown = await runToSettlement(cmd)

        expect(thrown, 'no tests is not a failed injection').toBeNull()
        const joined = logs.join('\n')
        expect(joined).not.toContain('Unit tests failed')
        expect(joined).not.toContain('Unit tests passed')
      },
    )

    it('fails when the runner is killed after reporting no test files', async () => {
      const project = await writeApiProject()
      execaMock.mockRejectedValue(
        Object.assign(new Error('vitest was killed'), {
          stderr: 'No test files found, exiting with code 1',
        }),
      )
      const { cmd } = await makeCmd(project)

      expect(await runToSettlement(cmd)).toMatchObject({ oclif: { exit: 1 } })
    })

    it('counterexample: a run whose every case is skipped fails the command', async () => {
      const project = await writeApiProject()
      execaMock.mockResolvedValue({ stdout: ' Tests  3 skipped (3)' } as never)
      const { cmd, logs } = await makeCmd(project)

      const thrown = await runToSettlement(cmd)

      expect(logs.join('\n')).toContain('No unit test ran: Tests 3 skipped (3)')
      expect(thrown).toMatchObject({ oclif: { exit: 1 } })
    })

    it('runs no test command in a project that does not declare vitest', async () => {
      const project = await writeApiProject({ vitest: false })
      const { cmd } = await makeCmd(project)

      expect(await runToSettlement(cmd)).toBeNull()
      expect(execaMock.mock.calls.some(([file]) => file === 'npx')).toBe(false)
    })
  })
})
