/**
 * Run a fresh scaffold's checks and ensure ESLint read its sources.
 *
 * @module
 */
import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

/**
 * Runs a command, returning its status and combined output.
 *
 * @param {string} cmd - The executable.
 * @param {string[]} argv - Its arguments.
 * @param {string} cwd - Working directory.
 * @param {NodeJS.ProcessEnv} [env] - Optional environment override.
 * @returns {{ ok: boolean, output: string, stdout: string }} Whether it exited 0, and what it printed.
 */
export function run(cmd, argv, cwd, env) {
  const result = spawnSync(cmd, argv, {
    cwd,
    ...(env ? { env } : {}),
    encoding: 'utf8',
    maxBuffer: 1 << 28,
  })
  const stdout = result.stdout ?? ''
  const output = [stdout, result.stderr, result.error].filter(Boolean).join('\n')
  return { ok: result.status === 0, output, stdout }
}

/**
 * ESLint may silently skip a source file when none of its configs match the file.
 *
 * @param {string} dir - The installed workspace.
 * @param {NodeJS.ProcessEnv} [env] - Optional environment override.
 * @returns {{ step: string, ok: boolean, output: string }} The lint coverage result.
 */
function checkLintCoverage(dir, env) {
  const step = 'lint-coverage'
  const result = run(
    'npx',
    ['--no', '--loglevel=notice', 'eslint', 'src', '--max-warnings', '0', '--format', 'json'],
    dir,
    env,
  )
  if (!result.ok) return { step, ok: false, output: result.output }
  const linted = new Set(JSON.parse(result.stdout).map((entry) => entry.filePath))
  const unread = readdirSync(join(dir, 'src'), { recursive: true })
    .filter((file) => /\.(ts|tsx|vue|svelte|astro)$/.test(file))
    .map((file) => join(dir, 'src', file))
    .filter((file) => !linted.has(file))
    .map((file) => relative(dir, file))
  return {
    step,
    ok: unread.length === 0,
    output: unread.length
      ? `eslint never read ${unread.length} source file(s):\n${unread.join('\n')}`
      : '',
  }
}

/**
 * Runs the scaffold workspace's required scripts at their installed pins.
 *
 * @param {string} workspace - The installed scaffold workspace.
 * @param {boolean} noTest - Omit its test script when explicitly requested.
 * @param {typeof import('../src/lib/check.js').unitRunWithoutTests} classifyUnitRun - The CLI's test result parser.
 * @param {NodeJS.ProcessEnv} [env] - Optional environment override.
 * @returns {{ step: string, ok: boolean, output: string }[]} Each script's result.
 */
export function checkScaffoldScripts(workspace, noTest, classifyUnitRun, env) {
  const scripts = JSON.parse(readFileSync(join(workspace, 'package.json'), 'utf8')).scripts ?? {}
  const steps = ['typecheck', 'lint', 'format:check', ...(noTest ? [] : ['test']), 'build']
  const results = []
  for (const step of steps) {
    if (!scripts[step]) {
      results.push({ step, ok: false, output: `the scaffold has no ${step} script` })
      continue
    }
    // A lint warning fails the user's first build, which runs with --max-warnings 0.
    const extra = step === 'lint' ? ['--', '--max-warnings', '0'] : []
    const { ok, output } = run('npm', ['run', step, '--loglevel=notice', ...extra], workspace, env)
    if (step === 'test' && ok) {
      // An installed scaffold's npm test must exit 0 even when it starts with no test files.
      const test = classifyUnitRun(output, 0)
      if (test?.status === 'skipped') {
        results.push({ step: 'test (0 unit tests)', ok, output })
        continue
      }
      if (test?.status === 'failed') {
        results.push({ step, ok: false, output: test.errors.join('\n') })
        continue
      }
    }
    results.push({ step, ok, output })
    if (step === 'lint' && ok) results.push(checkLintCoverage(workspace, env))
  }
  return results
}
