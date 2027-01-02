import { execFileSync } from 'node:child_process'
import { generateKeyPairSync } from 'node:crypto'
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { delimiter, dirname, join } from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  boundParallelVitestStep,
  buildCoversTscTypecheck,
  type CheckPackage,
  type CheckStepResult,
  computeWorkspaceFingerprints,
  deriveEslintRemediationKey,
  detectConfiguredPlaywrightBrowsers,
  diagnosePlaywrightLaunchFailure,
  discoverPackages,
  extractStepErrors,
  formatCheckReport,
  formatPlaywrightReadinessDiagnostic,
  formatRerunRecommendation,
  groupErrorsByRule,
  missingPlaywrightBrowsers,
  missingPlaywrightSystemLibs,
  mutatingLintDirs,
  planCheckSteps,
  preflightPlaywrightReadiness,
  probeFastBrowserReadiness,
  projectPinnedPlaywrightSetupGuidance,
  recommendedRerunSteps,
  resolveEffectiveE2EProvider,
  resolveMaxConcurrentCheckSteps,
  resolveProjectPlaywrightInstallation,
  runCheckLocal,
  runStandalonePlaywrightPreflight,
  selectRepresentativeErrors,
  type StaticQualityDiagnostic,
} from '../check.js'

const dirs: string[] = []

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
})

function fixtureDir(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'mlcl-check-'))
  dirs.push(dir)
  for (const [name, content] of Object.entries(files)) {
    const p = join(dir, name)
    mkdirSync(p.slice(0, p.lastIndexOf('/')), { recursive: true })
    writeFileSync(p, content)
  }
  return dir
}

const BUDGET = 15 * 60_000

function pkg(overrides: Partial<CheckPackage> = {}): CheckPackage {
  return {
    dir: '/proj',
    rel: '.',
    scripts: {},
    workspaces: false,
    hasTsconfig: false,
    tsconfigReferences: false,
    playwrightConfig: null,
    ...overrides,
  }
}

describe('planCheckSteps', () => {
  it('preserves the project lint script, flags and lifecycle in every repository', () => {
    const { steps } = planCheckSteps(
      [pkg({ scripts: { lint: 'eslint --config company.config.mjs --max-warnings 0 src/' } })],
      { budgetMs: BUDGET, steps: ['lint'] },
    )
    expect(steps[0].command).toBe('npm run --silent lint')
  })
  it('checks a plain root project with its own scripts', () => {
    const { steps, skipped } = planCheckSteps(
      [pkg({ scripts: { build: 'tsc', test: 'vitest run', lint: 'eslint .' } })],
      { budgetMs: BUDGET },
    )
    expect(steps.map((s) => s.kind).sort()).toEqual(['build', 'lint', 'unit'])
    expect(steps.find((s) => s.kind === 'unit')?.command).toBe('CI=1 npm run --silent test')
    expect(skipped.map((s) => s.kind)).toContain('typecheck') // no scripts, no tsconfig
  })

  it('gives Go compiler steps a cold-build budget without changing the caller budget', () => {
    const selection = ['typecheck', 'lint', 'build', 'unit'] as const
    const go = pkg({ go: true })
    const standard = planCheckSteps([go], { budgetMs: BUDGET, steps: [...selection] })
    const bounded = planCheckSteps([go], { budgetMs: 60_000, steps: [...selection] })
    const javascript = planCheckSteps([pkg({ scripts: { lint: 'eslint src' } })], {
      budgetMs: BUDGET,
      steps: ['lint'],
    })
    expect(standard.steps.map(({ kind }) => kind)).toEqual([...selection])
    expect(standard.steps.map(({ timeoutMs }) => timeoutMs)).toEqual(Array(4).fill(300_000))
    expect(bounded.steps.map(({ timeoutMs }) => timeoutMs)).toEqual(Array(4).fill(60_000))
    expect(javascript.steps[0].timeoutMs).toBe(120_000)
  })

  it('prefers typecheck scripts in order, then falls back to tsc', () => {
    const { steps } = planCheckSteps(
      [pkg({ scripts: { 'check-types': 'tsc' }, hasTsconfig: true })],
      { budgetMs: BUDGET, steps: ['typecheck'] },
    )
    expect(steps[0].command).toBe('npm run --silent check-types')
    const fallback = planCheckSteps([pkg({ hasTsconfig: true, tsconfigReferences: true })], {
      budgetMs: BUDGET,
      steps: ['typecheck'],
    })
    expect(fallback.steps[0].command).toContain('tsc -b --pretty false')
  })

  const workspacesRoot = pkg({
    workspaces: true,
    scripts: { build: 'echo root-build-should-not-run' },
  })

  it('a workspaces root orchestrates its members, not itself', () => {
    const api = pkg({ dir: '/proj/api', rel: 'api', scripts: { build: 'tsc' } })
    const { steps } = planCheckSteps([workspacesRoot, api], { budgetMs: BUDGET, steps: ['build'] })
    expect(steps).toHaveLength(1)
    expect(steps[0].dir).toBe('/proj/api')
    expect(steps[0].name).toBe('build (api)')
  })

  it('prefers playwright configs for e2e, then e2e scripts, then skips', () => {
    const configured = planCheckSteps([pkg({ playwrightConfig: 'playwright.config.ts' })], {
      budgetMs: BUDGET,
      steps: ['e2e'],
      e2e: 'e2e/auth.spec.ts',
    })
    expect(configured.steps[0].command).toBe(`npx --no-install playwright test 'e2e/auth.spec.ts'`)
    // A configured package that declares its e2e script runs that script, so whatever it runs
    // first (a `pretest:e2e` that installs its browser) runs too (OLD MUSTFAIL: the check ran
    // the local Playwright beside the script).
    const both = planCheckSteps(
      [
        pkg({
          playwrightConfig: 'playwright.config.ts',
          scripts: { 'test:e2e': 'playwright test' },
        }),
      ],
      { budgetMs: BUDGET, steps: ['e2e'], e2e: 'e2e/auth.spec.ts' },
    )
    expect(both.steps[0].command).toBe(`npm run --silent test:e2e -- 'e2e/auth.spec.ts'`)
    const scripted = planCheckSteps([pkg({ scripts: { 'test:e2e': 'playwright test' } })], {
      budgetMs: BUDGET,
      steps: ['e2e'],
    })
    expect(scripted.steps[0].command).toContain('npm run --silent test:e2e')
    const none = planCheckSteps([pkg()], { budgetMs: BUDGET, steps: ['e2e'] })
    expect(none.steps).toHaveLength(0)
    expect(none.skipped[0].reason).toContain('no playwright.config')

    const withFix = planCheckSteps([pkg({ playwrightConfig: 'playwright.config.ts' })], {
      budgetMs: BUDGET,
      steps: ['e2e'],
      fix: true,
    })
    expect(withFix.steps[0]).toMatchObject({ kind: 'e2e', fix: true })
    expect(configured.steps[0]).not.toHaveProperty('fix')
  })

  it('skips vitest-shaped test scripts that drive e2e runners', () => {
    const { steps } = planCheckSteps([pkg({ scripts: { test: 'playwright test' } })], {
      budgetMs: BUDGET,
      steps: ['unit'],
    })
    expect(steps).toHaveLength(0)
  })

  it('extracts and runs the unit-runner portion when scripts.test combines vitest/node --test/jest with playwright/cypress via &&', () => {
    const vitestAndPw = planCheckSteps(
      [pkg({ scripts: { test: 'vitest run && playwright test' } })],
      { budgetMs: BUDGET, steps: ['unit'] },
    )
    expect(vitestAndPw.steps).toHaveLength(1)
    expect(vitestAndPw.steps[0].command).toBe("CI=1 npm exec --silent --no -c 'vitest run'")
    expect(vitestAndPw.skipped).toHaveLength(0)

    const nodeAndPw = planCheckSteps(
      [pkg({ scripts: { test: 'node --test && npx playwright test' } })],
      { budgetMs: BUDGET, steps: ['unit'] },
    )
    expect(nodeAndPw.steps).toHaveLength(1)
    expect(nodeAndPw.steps[0].command).toBe("CI=1 npm exec --silent --no -c 'node --test'")

    const jestAndCypress = planCheckSteps(
      [pkg({ scripts: { test: 'jest --runInBand && cypress run' } })],
      { budgetMs: BUDGET, steps: ['unit'] },
    )
    expect(jestAndCypress.steps).toHaveLength(1)
    expect(jestAndCypress.steps[0].command).toBe(
      "CI=1 npm exec --silent --no -c 'jest --runInBand'",
    )

    // Counterexamples: non-unit script before playwright still skips; explicit test:unit still wins.
    const buildAndPw = planCheckSteps(
      [pkg({ scripts: { test: 'npm run build && playwright test' } })],
      { budgetMs: BUDGET, steps: ['unit'] },
    )
    expect(buildAndPw.steps).toHaveLength(0)

    const explicitUnit = planCheckSteps(
      [pkg({ scripts: { 'test:unit': 'vitest run', test: 'vitest run && playwright test' } })],
      { budgetMs: BUDGET, steps: ['unit'] },
    )
    expect(explicitUnit.steps[0].command).toBe('CI=1 npm run --silent test:unit')
  })

  // A scaffolded app's build is `tsc --noEmit && vite build` with a `prebuild` of `npm run lint`:
  // run whole beside the typecheck and lint steps, it ran both again and took 10.8 s of an 11.2 s
  // check where Vite needed 4.5 s (harness eval `scaffold`, 2026-11-24).
  const app = pkg({
    scripts: {
      build: 'tsc --noEmit && vite build',
      prebuild: 'npm run lint',
      typecheck: 'tsc --noEmit',
      lint: 'eslint src/',
    },
  })

  it('builds without repeating the typecheck and lint the check runs beside it (OLD MUSTFAIL)', () => {
    const { steps } = planCheckSteps([app], { budgetMs: BUDGET })
    expect(steps.find((s) => s.kind === 'build')?.command).toBe(
      `npm exec --silent --no -c 'vite build'`,
    )
    expect(steps.map((s) => s.kind).sort()).toEqual(['build', 'lint', 'typecheck'])
  })

  it('counterexample: a build run alone keeps its own typecheck and lint', () => {
    const { steps } = planCheckSteps([app], { budgetMs: BUDGET, steps: ['build'] })
    expect(steps[0].command).toBe('npm run --silent build')
  })

  it('counterexample: keeps a prebuild that is not the lint, and the postbuild', () => {
    const codegen = pkg({
      scripts: {
        build: "tsc --noEmit && vite build --mode 'prod'",
        prebuild: 'node scripts/generate-routes.mjs',
        postbuild: 'node scripts/verify-dist.mjs',
        typecheck: 'tsc --noEmit',
      },
    })
    const { steps } = planCheckSteps([codegen], { budgetMs: BUDGET, steps: ['typecheck', 'build'] })
    expect(steps.find((s) => s.kind === 'build')?.command).toBe(
      `npm run --silent prebuild && npm exec --silent --no -c 'vite build --mode '\\''prod'\\''' && npm run --silent postbuild`,
    )
  })

  it('counterexample: a build that does not repeat a check step runs as written', () => {
    const api = pkg({
      scripts: {
        build: 'tsc && npm run db:verify',
        typecheck: 'tsc --noEmit',
        lint: 'eslint src/',
      },
    })
    const { steps } = planCheckSteps([api], { budgetMs: BUDGET })
    expect(steps.find((s) => s.kind === 'build')?.command).toBe('npm run --silent build')
  })

  it('caps each step at the budget', () => {
    const { steps } = planCheckSteps([pkg({ scripts: { build: 'tsc' } })], {
      budgetMs: 5_000,
      steps: ['build'],
    })
    expect(steps[0].timeoutMs).toBe(5_000)
  })

  it.each([
    [BUDGET, 600_000],
    [5_000, 5_000],
  ])('gives Cargo steps up to ten minutes within a %i ms check budget', (budgetMs, timeoutMs) => {
    const { steps } = planCheckSteps([pkg({ runtime: 'rust' })], {
      budgetMs,
      steps: ['typecheck', 'lint', 'build', 'unit'],
    })
    expect(steps).toMatchObject([
      { kind: 'typecheck', cargo: true, timeoutMs },
      { kind: 'lint', cargo: true, timeoutMs },
      { kind: 'build', cargo: true, timeoutMs },
      { kind: 'unit', cargo: true, timeoutMs },
    ])
  })
})

describe('discoverPackages', () => {
  it('checks a standalone PHP API with Composer and respects step filters', () => {
    const root = fixtureDir({
      'molecule.php.json': '{}',
      'composer.json': '{}',
    })
    const found = discoverPackages(root)
    expect(found).toMatchObject([{ rel: '.', runtime: 'php' }])
    const { steps } = planCheckSteps(found, { budgetMs: BUDGET, steps: ['build', 'unit'] })
    expect(steps).toMatchObject([
      { name: 'build', dir: root, command: 'composer validate --strict --no-check-publish' },
      { name: 'unit', dir: root, command: 'composer test', timeoutMs: Math.min(BUDGET, 600_000) },
    ])
    for (const budgetMs of [45_000, 900_000]) {
      const unit = planCheckSteps(found, { budgetMs, steps: ['unit'] }).steps[0]
      expect(unit?.timeoutMs).toBe(Math.min(budgetMs, 600_000))
    }
  })

  it('runs PHP and React checks in their own workspaces', () => {
    const root = fixtureDir({
      'package.json': '{"workspaces":["app"]}',
      'api/molecule.php.json': '{}',
      'api/composer.json': '{}',
      'app/package.json':
        '{"scripts":{"lint":"eslint src","test:unit":"vitest run","typecheck":"tsc"}}',
    })
    const { steps, skipped } = planCheckSteps(discoverPackages(root), {
      budgetMs: BUDGET,
      steps: ['typecheck', 'lint', 'unit'],
    })
    expect(skipped).toEqual([])
    expect(steps.map(({ name, command }) => [name, command]).sort()).toEqual([
      ['lint (api)', 'composer lint'],
      ['lint (app)', 'npm run --silent lint'],
      ['typecheck (api)', 'composer typecheck'],
      ['typecheck (app)', 'npm run --silent typecheck'],
      ['unit (api)', 'composer test'],
      ['unit (app)', 'CI=1 npm run --silent test:unit'],
    ])
  })

  it('does not execute Composer scripts for unrelated PHP projects', () => {
    const root = fixtureDir({ 'composer.json': '{}', 'package.json': '{}' })
    expect(discoverPackages(root)[0].runtime).toBeUndefined()
  })

  it('checks a marked Mix API alone and alongside a React workspace', () => {
    const root = fixtureDir({
      'package.json': '{"workspaces":["app"]}',
      'api/molecule.elixir.json': '{}',
      'api/mix.exs': '',
      'unrelated/mix.exs': '',
      'app/package.json': '{"scripts":{"lint":"eslint .","test":"vitest run"}}',
    })
    for (const dir of [root, join(root, 'api')]) {
      const packages = discoverPackages(dir)
      expect(packages.map((item) => item.rel)).not.toContain('unrelated')
      const { steps } = planCheckSteps(packages, { budgetMs: BUDGET, steps: ['lint', 'unit'] })
      expect(
        steps.filter((step) => step.dir === join(root, 'api')).map((step) => step.command),
      ).toEqual(['mix format --check-formatted', 'mix test'])
      if (dir === root)
        expect(steps.filter((step) => step.dir === join(root, 'app'))).toHaveLength(2)
    }
  })
  it('finds the root and one level down, skipping node_modules and dot-dirs', () => {
    const root = fixtureDir({
      'package.json': '{"scripts":{"build":"tsc"}}',
      'api/package.json': '{}',
      'app/package.json': '{}',
      'node_modules/x/package.json': '{}',
      '.hidden/package.json': '{}',
    })
    const found = discoverPackages(root)
    expect(found.map((p) => p.rel).sort()).toEqual(['.', 'api', 'app'])
    expect(found.find((p) => p.rel === '.')?.workspaces).toBe(false)
  })
})

describe('extractStepErrors', () => {
  it('parses tsc errors in both shapes', () => {
    const log = [
      'src/handlers/user.ts(12,5): error TS2322: Type "string" is not assignable to type "number".',
      'src/x.ts:9:1 - error TS2304: Cannot find name "cm".',
    ].join('\n')
    const { errors, total } = extractStepErrors('typecheck', log, '/proj', '/proj', true)
    expect(total).toBe(2)
    expect(errors[0]).toContain('src/handlers/user.ts:12: TS2322')
    expect(errors[1]).toContain('TS2304 Cannot find name')
  })

  it('parses eslint stylish header + row pairs', () => {
    const log = [
      '/proj/api/src/a.ts',
      '  3:7  error  "x" is never used  @typescript-eslint/no-unused-vars',
    ].join('\n')
    const { errors } = extractStepErrors('lint', log, '/proj', '/proj/api', true)
    expect(errors[0]).toContain('api/src/a.ts:3: "x" is never used')
  })

  it('parses a vitest failure with its error and location', () => {
    const log = [
      'FAIL  src/a.test.ts > adds',
      'AssertionError: expected 1 to be 2',
      ' ❯ src/a.test.ts:6:5',
    ].join('\n')
    const { errors } = extractStepErrors('unit', log, '/proj', '/proj', true)
    expect(errors[0]).toContain('FAIL src/a.test.ts > adds: AssertionError')
    expect(errors[0]).toContain('(at src/a.test.ts:6)')
  })

  it('falls back to the log tail when nothing tool-shaped matches', () => {
    const log = ['some noise', '', 'ECONNREFUSED 127.0.0.1:5432'].join('\n')
    const { errors } = extractStepErrors('build', log, '/proj', '/proj', true)
    expect(errors.some((e) => e.includes('ECONNREFUSED'))).toBe(true)
  })
})

describe('runCheckLocal', () => {
  it('serializes compiler commands in a Go workspace', async () => {
    const root = fixtureDir({
      'go.mod': 'module go-check.local/test\n\ngo 1.26.0\n',
      'molecule.go.json': '{}\n',
      'bin/go': '#!/bin/sh\nexit 0\n',
    })
    chmodSync(join(root, 'bin', 'go'), 0o755)
    vi.stubEnv('PATH', `${join(root, 'bin')}:${process.env.PATH ?? ''}`)
    let running = 0
    let maximum = 0
    try {
      const result = await runCheckLocal(
        root,
        { steps: ['typecheck', 'lint', 'build', 'unit'] },
        {
          onProgress: (event) => {
            if (event.type === 'start') {
              running++
              maximum = Math.max(maximum, running)
            }
            if (event.type === 'finish') running--
          },
        },
      )
      if ('error' in result) throw new Error(result.error)
      expect(result.results.map(({ status }) => status)).toEqual(Array(4).fill('passed'))
      expect(maximum).toBe(1)
      expect(running).toBe(0)
    } finally {
      vi.unstubAllEnvs()
    }
  })

  describe('unit test counts from the real Vitest runner', () => {
    it.each([
      ['an unfiltered empty suite', '', 'skipped'],
      ['a nonexistent test file', ' missing.test.ts', 'failed'],
      ['a later failing command', ' --passWithNoTests && exit 2', 'failed'],
    ])('reports the status for %s', async (_label, args, status) => {
      const vitest = join(
        dirname(createRequire(import.meta.url).resolve('vitest/package.json')),
        'vitest.mjs',
      )
      const root = fixtureDir({
        'package.json': JSON.stringify({
          scripts: { test: `node ${JSON.stringify(vitest)} run --maxWorkers=4 --color${args}` },
        }),
      })
      const result = await runCheckLocal(root, { steps: ['unit'] })
      if ('error' in result) throw new Error(result.error)
      const [unit] = result.results
      expect(readFileSync(unit.logPath, 'utf8')).toContain('No test files found')
      expect(unit.status).toBe(status)
      expect(result.ok).toBe(status === 'skipped')
    })
  })

  it('reports the real strict lint failure and runs prelint for an inventory project', async () => {
    const root = fixtureDir({
      'package.json': JSON.stringify({
        private: true,
        scripts: {
          prelint: "node -e \"require('fs').writeFileSync('prelint-ran', 'yes')\"",
          lint: 'eslint --config eslint.config.mjs --max-warnings 0 src/',
        },
      }),
      'eslint.config.mjs': "export default [{ rules: { 'no-unused-vars': 'warn' } }]\n",
      'src/inventory.js': 'const inventoryCount = 1\n',
    })
    execFileSync('git', ['init', '-q', root])
    const require = createRequire(import.meta.url)
    const eslint = dirname(require.resolve('eslint/package.json'))
    mkdirSync(join(root, 'node_modules', '.bin'), { recursive: true })
    symlinkSync(join(eslint, 'bin', 'eslint.js'), join(root, 'node_modules', '.bin', 'eslint'))
    const result = await runCheckLocal(root, { steps: ['lint'] }, { budgetMs: 30_000 })
    if ('error' in result) throw new Error(result.error)
    expect(result.ok).toBe(false)
    expect(readFileSync(join(root, 'prelint-ran'), 'utf8')).toBe('yes')
    expect(result.report).toContain('FAILED')
  })

  it('surfaces eslint warnings inline on a passing lint step', async () => {
    const root = fixtureDir({
      'package.json': JSON.stringify({
        private: true,
        scripts: {
          lint: 'eslint --config eslint.config.mjs src/',
        },
      }),
      'eslint.config.mjs': "export default [{ rules: { 'no-unused-vars': 'warn' } }]\n",
      'src/inventory.js': 'const inventoryCount = 1\n',
    })
    execFileSync('git', ['init', '-q', root])
    const require = createRequire(import.meta.url)
    const eslint = dirname(require.resolve('eslint/package.json'))
    mkdirSync(join(root, 'node_modules', '.bin'), { recursive: true })
    symlinkSync(join(eslint, 'bin', 'eslint.js'), join(root, 'node_modules', '.bin', 'eslint'))
    const result = await runCheckLocal(root, { steps: ['lint'] }, { budgetMs: 30_000 })
    if ('error' in result) throw new Error(result.error)
    expect(result.ok).toBe(true)
    expect(result.report).toContain('src/inventory.js:1 warning:')
    expect(result.report).toContain('(no-unused-vars)')
  })
  it('runs a passing build step and reports its output manifest', async () => {
    const root = fixtureDir({
      'package.json': '{"scripts":{"build":"mkdir -p dist && printf hi > dist/index.txt"}}',
    })
    const result = await runCheckLocal(root, { steps: ['build'] }, { budgetMs: 60_000 })
    expect('error' in result).toBe(false)
    if ('error' in result) return
    expect(result.ok).toBe(true)
    expect(result.report).toContain('PASS build')
    expect(result.report).toContain('dist/: 1 file')
    expect(result.report).not.toContain('unreached-source')
  })

  it('passes through the native Vite diagnostic on a successful build', async () => {
    const warning = '[molecule:unreached-source] "src/unused.css" is outside the Vite build graph.'
    const root = fixtureDir({
      'package.json': JSON.stringify({ scripts: { build: 'node build.mjs' } }),
      'build.mjs': `process.stderr.write(${JSON.stringify(warning + '\n')})`,
    })
    const result = await runCheckLocal(root, { steps: ['build'] }, { budgetMs: 30_000 })
    if ('error' in result) throw new Error(result.error)
    expect(result.ok).toBe(true)
    expect(result.report).toContain(warning)
  })

  it('reports a failing script with its real output', async () => {
    const root = fixtureDir({
      'package.json': '{"scripts":{"build":"echo exploded && exit 3"}}',
    })
    const result = await runCheckLocal(root, { steps: ['build'] }, { budgetMs: 60_000 })
    if ('error' in result) throw new Error(result.error)
    expect(result.ok).toBe(false)
    expect(result.report).toContain('FAIL build')
    expect(result.report).toContain('exploded')
  })

  it('runs typecheck, lint and build by default, and the tests only when asked for', async () => {
    const ran = (name: string): string => `node -e "require('fs').writeFileSync('${name}-ran', '')"`
    const root = fixtureDir({
      'package.json': JSON.stringify({
        scripts: {
          typecheck: ran('typecheck'),
          lint: ran('lint'),
          build: ran('build'),
          test: ran('unit'),
          'test:e2e': ran('e2e'),
        },
      }),
    })
    const events: string[] = []
    const result = await runCheckLocal(
      root,
      {},
      { budgetMs: 60_000, onProgress: (event) => events.push(`${event.type} ${event.step.kind}`) },
    )
    if ('error' in result) throw new Error(result.error)
    expect(result.results.map((r) => r.kind).sort()).toEqual(['build', 'lint', 'typecheck'])
    for (const step of ['typecheck', 'lint', 'build']) {
      expect(readFileSync(join(root, `${step}-ran`), 'utf8')).toBe('')
      expect(events).toContain(`start ${step}`)
      expect(events).toContain(`finish ${step}`)
    }
    expect(events.indexOf('start build')).toBeLessThan(events.indexOf('finish build'))
    const tests = await runCheckLocal(root, { steps: ['unit'] }, { budgetMs: 60_000 })
    if ('error' in tests) throw new Error(tests.error)
    expect(tests.results.map((r) => r.kind)).toEqual(['unit'])
    expect(readFileSync(join(root, 'unit-ran'), 'utf8')).toBe('')
  })

  it('serializes Rust Cargo steps while JavaScript steps still start concurrently', async () => {
    const root = fixtureDir({
      'package.json': JSON.stringify({ private: true, workspaces: ['api', 'app'] }),
      'api/Cargo.toml': '[workspace]\n',
      'api/molecule.rust.json': '{}',
      'app/package.json': JSON.stringify({
        scripts: { typecheck: 'true', lint: 'true', build: 'true', test: 'true' },
      }),
      'bin/cargo': '#!/bin/bash\nprintf "cargo %s\\n" "$*"\n',
    })
    chmodSync(join(root, 'bin', 'cargo'), 0o755)
    vi.stubEnv('PATH', [join(root, 'bin'), process.env.PATH].join(delimiter))
    const events: string[] = []
    try {
      const result = await runCheckLocal(
        root,
        { steps: ['typecheck', 'lint', 'build', 'unit'] },
        {
          budgetMs: 15_000,
          onProgress: ({ type, step }) => {
            if (type !== 'note') events.push(`${type} ${step.name}`)
          },
        },
      )
      if ('error' in result) throw new Error(result.error)
      expect(result.ok, result.report).toBe(true)
      const cargo = result.results.filter(({ name }) => name.endsWith(' (api)'))
      expect(cargo.map(({ logPath }) => readFileSync(logPath, 'utf8').trim())).toEqual([
        'cargo check --locked',
        'cargo clippy --locked --all-targets -- -D warnings',
        'cargo build --locked',
        'cargo test --locked',
      ])
      expect(events.filter((event) => event.endsWith(' (api)'))).toEqual([
        'start typecheck (api)',
        'finish typecheck (api)',
        'start lint (api)',
        'finish lint (api)',
        'start build (api)',
        'finish build (api)',
        'start unit (api)',
        'finish unit (api)',
      ])
      const frontend = events.filter((event) => event.endsWith(' (app)'))
      expect(frontend.slice(0, 4).sort()).toEqual([
        'start build (app)',
        'start lint (app)',
        'start typecheck (app)',
        'start unit (app)',
      ])
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it('runs e2e too when an e2e filter is given without steps', async () => {
    const root = fixtureDir({
      'package.json': JSON.stringify({ scripts: { build: 'true', 'test:e2e': 'true' } }),
    })
    const result = await runCheckLocal(root, { e2e: 'e2e/a.spec.ts' }, { budgetMs: 60_000 })
    if ('error' in result) throw new Error(result.error)
    expect(result.results.map((r) => r.kind)).toContain('e2e')
  })

  /**
   * What `playwright install --only-shell chromium` prints off a terminal (playwright-core 1.64:
   * `logPolitely` and `getBasicDownloadProgress`, a bar line at each tenth), `from` dimmed.
   */
  const INSTALL_OUTPUT = [
    'Downloading Chromium Headless Shell 141.0.7390.37 (playwright chromium-headless-shell v1194)\u001b[2m from https://cdn.playwright.dev/dbazure/download/playwright/builds/chromium/1194/chromium-headless-shell-linux-arm64.zip\u001b[22m',
    ...[10, 20, 30, 41, 50, 60, 70, 80, 90, 100].map(
      (p) => `|${'■'.repeat((p / 10) | 0).padEnd(10)}| ${String(p).padStart(3)}% of 106.5 MiB`,
    ),
    'Chromium Headless Shell 141.0.7390.37 (playwright chromium-headless-shell v1194) downloaded to /home/u/.cache/ms-playwright/chromium_headless_shell-1194',
  ]

  /**
   * A project whose `playwright` fails like a real one with no browser until `playwright install`
   * runs. With `installFailure`, the install prints it on stderr and exits 1.
   */
  function playwrightProject(
    failure: string,
    installFailure?: string,
    installDir?: string,
    removeAfterDryRun = false,
  ): string {
    const dir =
      installDir ??
      /Executable doesn't exist at (.*?[\\/](?:chromium_headless_shell|chromium|firefox|webkit|ffmpeg)-\d+)[\\/]/.exec(
        failure,
      )?.[1]
    const root = fixtureDir({
      'package.json': JSON.stringify({ name: 'e2e-fixture' }),
      'playwright.config.ts': 'export default {}\n',
      'install-output.txt': `${INSTALL_OUTPUT.join('\n')}\n`,
      // What `playwright install --dry-run <browser>` prints: where it would install it.
      'dry-run-output.txt': dir
        ? `Chrome Headless Shell 141.0.7390.37\n  Install location:    ${dir}\n`
        : '',
      'node_modules/.bin/playwright': [
        '#!/bin/sh',
        ...(removeAfterDryRun
          ? [
              'if [ "$1" = install ] && [ "$2" = --dry-run ]; then cat dry-run-output.txt; rm node_modules/.bin/playwright; exit 0; fi',
            ]
          : [
              'if [ "$1" = install ] && [ "$2" = --dry-run ]; then cat dry-run-output.txt; exit 0; fi',
            ]),
        ...(installFailure
          ? [`if [ "$1" = install ]; then echo '${installFailure}' >&2; exit 1; fi`]
          : []),
        // What an agent reading the step log while the browser installs would see.
        'if [ "$1" = install ]; then cat node_modules/.cache/mlcl-check/*.log > log-during-install.txt; fi',
        // And once the download output has been read, what the log says then.
        'if [ "$1" = install ]; then shift; echo "$*" >> installed.txt; cat install-output.txt; sleep 1; cat node_modules/.cache/mlcl-check/*.log > log-after-download.txt; exit 0; fi',
        'if [ -f installed.txt ]; then echo "  2 passed (1.0s)"; exit 0; fi',
        'cat <<"EOF"',
        failure,
        'EOF',
        'exit 1',
        '',
      ].join('\n'),
    })
    chmodSync(join(root, 'node_modules', '.bin', 'playwright'), 0o755)
    return root
  }

  it('installs the browser a first e2e run reports missing, then runs it again', async () => {
    // A fresh machine has no Playwright browser: the run fails with this line, and an agent read it,
    // installed Chromium by hand and ran the step a second time (harness eval, 2026-11-23).
    const root = playwrightProject(
      "  1) [chromium] › e2e/smoke.spec.ts:27 › renders — Error: browserType.launch: Executable doesn't exist at /home/u/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell",
    )
    const events: string[] = []
    const result = await runCheckLocal(
      root,
      { steps: ['e2e'] },
      {
        budgetMs: 60_000,
        onProgress: (event) => events.push(event.type === 'note' ? event.text : event.type),
      },
    )
    if ('error' in result) throw new Error(result.error)
    // Said as the install starts, so a caller watching the output knows what the step is doing
    // (OLD MUSTFAIL: an agent saw the install in `ps` and went looking for the browser itself).
    // Then how far the download got, as Playwright prints it: the start, each fifth and the end
    // (OLD MUSTFAIL, 2026-11-25: with the install silent an agent probed for the browser three times
    // in 20 s, and one probe was a failed step).
    expect(events).toEqual([
      'start',
      'has no Playwright browser: installing chromium, then running it again',
      'downloading Chromium Headless Shell 141.0.7390.37',
      'downloaded 20% of 106.5 MiB',
      'downloaded 41% of 106.5 MiB',
      'downloaded 60% of 106.5 MiB',
      'downloaded 80% of 106.5 MiB',
      'downloaded Chromium Headless Shell 141.0.7390.37',
      'finish',
    ])
    const [e2e] = result.results
    expect(e2e.status).toBe('passed')
    expect(readFileSync(join(root, 'installed.txt'), 'utf8')).toBe('--only-shell chromium\n')
    expect(e2e.summary).toContain('installed the Playwright browser first (chromium)')
    // While it installs, the step log says so: Codex read that log beside a pending check, took
    // "Executable doesn't exist" as its own job, installed the browser and probed for it (harness
    // eval `check`, 2026-11-25; OLD MUSTFAIL). The next run replaces it.
    const during = readFileSync(join(root, 'log-during-install.txt'), 'utf8')
    expect(during).toBe(
      'npx mlcl check: the Playwright browser (chromium) is not installed, so the first e2e run could not launch it. The check is installing it now (`npx --no-install --loglevel=notice playwright install --only-shell chromium`) and will run this step again; nothing needs doing meanwhile. This log is replaced when that run ends.\n',
    )
    // Without the first run's failure under it: with that output kept below the note, Codex searched
    // the log for errors, found only "Executable doesn't exist" and looked for the browser itself
    // (harness eval `check`, 2026-11-26; OLD MUSTFAIL).
    expect(during).not.toContain("Executable doesn't exist")
    // Then how far the download got, for an agent reading the log instead of the notes.
    expect(readFileSync(join(root, 'log-after-download.txt'), 'utf8')).toBe(
      `${during}${events.slice(2, -1).join('\n')}\n`,
    )
    expect(readFileSync(e2e.logPath, 'utf8')).not.toContain('mlcl check:')
  })

  it('says the browser install failed, and how to run it, when it cannot install', async () => {
    // The check's process had no route to the network (Codex starts an MCP server without the
    // proxy variables), the install failed, and the report was the first run's alone: the agent
    // read "Executable doesn't exist" as a browser the check never tried to install, installed it
    // from its own shell and ran the check again (harness eval `check`, 2026-11-25; OLD MUSTFAIL).
    const missing =
      "  1) [chromium] › e2e/smoke.spec.ts:27 › renders — Error: browserType.launch: Executable doesn't exist at /home/u/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell"
    const root = playwrightProject(missing, 'Error: getaddrinfo EAI_AGAIN cdn.playwright.dev')
    const result = await runCheckLocal(root, { steps: ['e2e'] }, { budgetMs: 60_000 })
    if ('error' in result) throw new Error(result.error)
    const [e2e] = result.results
    expect(e2e.status).toBe('failed')
    expect(e2e.errors[0]).toBe(
      'Playwright browser install failed. Run `npx --no-install --loglevel=notice playwright install --only-shell chromium` from the check root. The install reported Error: getaddrinfo EAI_AGAIN cdn.playwright.dev',
    )
    expect(e2e.errors.slice(1).join('\n')).toContain("Executable doesn't exist")
    expect(e2e.errorTotal).toBe(e2e.errors.length)
    // Counterexample: once the install has failed, the log no longer says the check will run again.
    expect(readFileSync(e2e.logPath, 'utf8')).not.toContain('will run this step again')
  })

  it('keeps install stderr in the step log and reports the last diagnostic before the stack', async () => {
    const root = playwrightProject(
      "Error: browserType.launch: Executable doesn't exist at /cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell",
      'Error: unable to verify the first certificate\n    at Socket.onConnect (/local/install.js:9:5)',
    )
    const result = await runCheckLocal(root, { steps: ['e2e'] }, { budgetMs: 60_000 })
    if ('error' in result) throw new Error(result.error)
    const [e2e] = result.results
    expect(e2e.errors[0]).toContain('Error: unable to verify the first certificate')
    expect(e2e.errors[0]).not.toContain('Socket.onConnect')
    expect(readFileSync(e2e.logPath, 'utf8')).toContain('Socket.onConnect')
  })

  it('keeps the npm recovery failure and its diagnostic under a silent npm parent', async () => {
    const path = process.env.PATH
    const npx = execFileSync('which', ['npx'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim()
    try {
      const run = async (level: string): Promise<{ status: string; errors: string[] }> => {
        const root = playwrightProject(
          "Error: browserType.launch: Executable doesn't exist at /cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell",
          undefined,
          undefined,
          true,
        )
        const bin = join(root, 'bin')
        mkdirSync(bin)
        writeFileSync(
          join(bin, 'npx'),
          '#!/bin/bash\nexec "$MOL_FIXTURE_NPX" "$@" > >(cat) 2> >(cat >&2)\n',
          { mode: 0o755 },
        )
        vi.stubEnv('MOL_FIXTURE_NPX', npx)
        vi.stubEnv('PATH', `${bin}:${path}`)
        vi.stubEnv('npm_config_cache', join(root, 'npm-cache'))
        vi.stubEnv('npm_config_offline', 'true')
        vi.stubEnv('npm_config_logs_max', '0')
        vi.stubEnv('npm_config_loglevel', level)
        const result = await runCheckLocal(root, { steps: ['e2e'] }, { budgetMs: 60_000 })
        if ('error' in result) throw new Error(result.error)
        const [e2e] = result.results
        expect(readFileSync(e2e.logPath, 'utf8')).toContain('npm error code ENOTCACHED')
        return { status: e2e.status, errors: e2e.errors }
      }
      const normal = await run('notice')
      expect(normal.status).toBe('failed')
      expect(normal.errors[0]).toContain('Playwright browser install failed')
      expect(await run('silent')).toEqual(normal)
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it('reports the suite browser setup failure first without invoking recovery', async () => {
    const diagnostic = 'MOL_E2E_BROWSER_SETUP_FAILED: exit code 7. Error: CDN unavailable'
    const root = playwrightProject(
      [
        '  1) [chromium] › e2e/smoke.spec.ts:27:1 › launches ──────────',
        "    Error: browserType.launch: Executable doesn't exist at /cache/ms-playwright/chromium_headless_shell-1248/chrome",
        '  2) [chromium] › e2e/smoke.spec.ts:36:1 › opens settings ──────────',
        '\x1b[31m    Error: ' + diagnostic + '\x1b[0m',
        '  2 failed',
      ].join('\n'),
    )
    const notes: string[] = []
    const result = await runCheckLocal(
      root,
      { steps: ['e2e'] },
      { budgetMs: 60_000, note: (line) => notes.push(line) },
    )
    if ('error' in result) throw new Error(result.error)
    const [e2e] = result.results
    expect(e2e.status).toBe('failed')
    expect(e2e.errors[0]).toBe(diagnostic)
    expect(e2e.summary).toBe('2 failed')
    expect(notes.join('\n')).not.toContain('installing')
    expect(existsSync(join(root, 'installed.txt'))).toBe(false)
    expect(readFileSync(e2e.logPath, 'utf8')).toContain(diagnostic)
  })

  it('reports cancellation during browser recovery as a timeout with the install command', async () => {
    const root = playwrightProject(
      "Error: browserType.launch: Executable doesn't exist at /cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell",
    )
    const controller = new AbortController()
    const result = await runCheckLocal(
      root,
      { steps: ['e2e'] },
      {
        budgetMs: 60_000,
        signal: controller.signal,
        onProgress: (event) => {
          if (event.type === 'note') controller.abort()
        },
      },
    )
    if ('error' in result) throw new Error(result.error)
    expect(result.results[0]).toMatchObject({ status: 'timeout' })
    expect(result.results[0].errors[0]).toContain('Playwright browser install stopped')
    expect(result.results[0].errors[0]).toContain('playwright install --only-shell chromium')
    expect(result.results[0].errors[0]).toContain('The check was cancelled.')
  })

  it('leaves an e2e run that failed for another reason alone', async () => {
    const root = playwrightProject(
      '  1) [chromium] › e2e/smoke.spec.ts:27 › renders — Error: expect(received).toBe(expected)',
    )
    const result = await runCheckLocal(root, { steps: ['e2e'] }, { budgetMs: 60_000 })
    if ('error' in result) throw new Error(result.error)
    expect(result.results[0].status).toBe('failed')
    expect(existsSync(join(root, 'installed.txt'))).toBe(false)
  })

  it("leaves a missing browser alone when the step's own Playwright would not install it there", async () => {
    // An opaque e2e script can launch some other Playwright's browser: installing with the
    // project's would fetch a browser that run never uses (OLD MUSTFAIL: the check installed it).
    const root = playwrightProject(
      "Error: browserType.launch: Executable doesn't exist at /other/ms-playwright/chromium_headless_shell-1180/chrome-headless-shell-linux64/chrome-headless-shell",
      undefined,
      '/home/u/.cache/ms-playwright/chromium_headless_shell-1248',
    )
    const result = await runCheckLocal(root, { steps: ['e2e'] }, { budgetMs: 60_000 })
    if ('error' in result) throw new Error(result.error)
    const [e2e] = result.results
    expect(e2e.status).toBe('failed')
    expect(existsSync(join(root, 'installed.txt'))).toBe(false)
    expect(readFileSync(e2e.logPath, 'utf8')).toContain("Executable doesn't exist")
  })

  /**
   * A project outside Molecule: a Playwright config, an npm e2e script, and a fake CLI that
   * records each call and launches a browser only once `install` has run.
   */
  function recordingPlaywrightProject(scripts: Record<string, string>, launches: boolean): string {
    const root = fixtureDir({
      'package.json': JSON.stringify({ name: 'pw-fixture', scripts }),
      'playwright.config.ts': 'export default {}\n',
      'node_modules/.bin/playwright': [
        '#!/bin/sh',
        'echo "$*" >> calls.txt',
        'if [ "$1" = install ] && [ "$2" = --dry-run ]; then echo "  Install location:    /cache/ms-playwright/chromium_headless_shell-1248"; exit 0; fi',
        'if [ "$1" = install ]; then touch installed; exit 0; fi',
        ...(launches
          ? [
              'if [ ! -f installed ]; then echo "Error: browserType.launch: Executable doesn\'t exist at /cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell"; exit 1; fi',
            ]
          : []),
        'echo "  1 passed (1.0s)"',
        '',
      ].join('\n'),
    })
    chmodSync(join(root, 'node_modules', '.bin', 'playwright'), 0o755)
    return root
  }

  it("runs the project's e2e script, so its own preparation installs the browser before any run", async () => {
    // Astra's design review (2026-11-26): a failed first run boots the app's server for nothing
    // and leaves "Executable doesn't exist" for an agent to find. OLD MUSTFAIL: the check ran
    // `playwright test` directly, beside the script, and the calls were test → install → test.
    const root = recordingPlaywrightProject(
      { 'pretest:e2e': 'playwright install --only-shell chromium', 'test:e2e': 'playwright test' },
      true,
    )
    const result = await runCheckLocal(root, { steps: ['e2e'] }, { budgetMs: 60_000 })
    if ('error' in result) throw new Error(result.error)
    expect(result.results[0]).toMatchObject({ status: 'passed' })
    expect(readFileSync(join(root, 'calls.txt'), 'utf8')).toBe(
      'install --only-shell chromium\ntest\n',
    )
  })

  it('installs nothing for an e2e run that launches no browser', async () => {
    // Counterexample: a cold machine, specs that only use `request`.
    const root = recordingPlaywrightProject({ 'test:e2e': 'playwright test' }, false)
    const result = await runCheckLocal(root, { steps: ['e2e'] }, { budgetMs: 60_000 })
    if ('error' in result) throw new Error(result.error)
    expect(result.results[0]).toMatchObject({ status: 'passed' })
    expect(readFileSync(join(root, 'calls.txt'), 'utf8')).toBe('test\n')
  })

  it("shows the suite's own browser install while the e2e step runs", async () => {
    // OLD MUSTFAIL: the check said only "e2e (app) started" through the suite's 120 MiB download,
    // and an agent watching it probed for the browser itself (harness eval `check`, 2026-11-26).
    const root = fixtureDir({
      'package.json': JSON.stringify({ scripts: { 'test:e2e': 'sh e2e.sh' } }),
      'e2e.sh': [
        'echo "Molecule browser setup: playwright install --only-shell chromium"',
        "echo 'Downloading Chrome Headless Shell 148.0.7778.5 (playwright chromium-headless-shell v1248) from https://cdn.playwright.dev/x.zip'",
        "echo '|■■■■■■■■■■■■■■■■                                                                |  40% of 119.9 MiB'",
        'echo "  1 passed (1.0s)"',
        '',
      ].join('\n'),
    })
    const notes: string[] = []
    const liveLogs: string[] = []
    const result = await runCheckLocal(
      root,
      { steps: ['e2e'] },
      {
        budgetMs: 60_000,
        onProgress: (event) => {
          if (event.type === 'note') {
            notes.push(event.text)
            liveLogs.push(readFileSync(event.step.logPath, 'utf8'))
          }
        },
      },
    )
    if ('error' in result) throw new Error(result.error)
    expect(result.results[0]).toMatchObject({ status: 'passed' })
    const said = [
      'the suite is installing its Playwright browser (`playwright install --only-shell chromium`); the step goes on when it is done',
      'downloading Chrome Headless Shell 148.0.7778.5',
      'downloaded 40% of 119.9 MiB',
    ]
    expect(notes).toEqual(said)
    // The step's log, read while the step ran, says the same.
    expect(liveLogs.at(-1)).toContain(said.join('\n'))
  })

  it('relays no download progress from a step that did not announce a browser setup', async () => {
    // Counterexample: a test's own output that looks like a progress bar is not the check's to show.
    const root = fixtureDir({
      'package.json': JSON.stringify({
        scripts: {
          'test:e2e':
            "echo '|■■■■■■■■■■■■■■■■                |  40% of 1 MiB' && echo '  1 passed'",
        },
      }),
    })
    const notes: string[] = []
    const result = await runCheckLocal(
      root,
      { steps: ['e2e'] },
      {
        budgetMs: 60_000,
        onProgress: (event) => {
          if (event.type === 'note') notes.push(event.text)
        },
      },
    )
    if ('error' in result) throw new Error(result.error)
    expect(notes).toEqual([])
  })

  it("says the check is running a step instead of showing the last check's log", async () => {
    // An agent reading the step log mid-check read the previous check's failure as this one's.
    const root = fixtureDir({
      'package.json': JSON.stringify({
        scripts: { 'test:e2e': 'cat node_modules/.cache/mlcl-check/e2e.log > seen.txt' },
      }),
      'node_modules/.cache/mlcl-check/e2e.log': 'Error: the last check failed\n',
    })
    const result = await runCheckLocal(root, { steps: ['e2e'] }, { budgetMs: 60_000 })
    if ('error' in result) throw new Error(result.error)
    expect(readFileSync(join(root, 'seen.txt'), 'utf8')).toBe(
      `npx mlcl check (pid ${process.pid}) is running this step; this log is replaced with its output when it ends.\n`,
    )
    expect(readFileSync(result.results[0].logPath, 'utf8')).toBe('')
  })

  it('recovers browsers stored under a custom cache path with spaces', async () => {
    const root = playwrightProject(
      "Error: browserType.launch: Executable doesn't exist at /cache/custom browsers/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell",
    )
    const result = await runCheckLocal(root, { steps: ['e2e'] }, { budgetMs: 60_000 })
    if ('error' in result) throw new Error(result.error)
    expect(result.results[0]).toMatchObject({ status: 'passed' })
    expect(readFileSync(join(root, 'installed.txt'), 'utf8').trim()).toBe('--only-shell chromium')
  })

  it('rejects unknown step names before running anything', async () => {
    const result = await runCheckLocal(process.cwd(), { steps: ['nope' as never] })
    expect('error' in result && result.error).toContain('Unknown step(s): nope')
  })
})

describe('missingPlaywrightBrowsers', () => {
  const missing = (dir: string): string =>
    `Error: browserType.launch: Executable doesn't exist at /h/.cache/ms-playwright/${dir}/chrome`
  it('installs only what the run could not launch', () => {
    expect(missingPlaywrightBrowsers(missing('chromium_headless_shell-1248/x'))).toEqual([
      '--only-shell',
      'chromium',
    ])
    // A headed run launches full Chromium alone (OLD MUSTFAIL: it installed the shell too).
    expect(missingPlaywrightBrowsers(missing('chromium-1248/x'))).toEqual([
      '--no-shell',
      'chromium',
    ])
    expect(
      missingPlaywrightBrowsers(
        `${missing('chromium-1248/x')}\n${missing('chromium_headless_shell-1248/x')}`,
      ),
    ).toEqual(['chromium'])
    expect(
      missingPlaywrightBrowsers(
        `${missing('chromium_headless_shell-1248/x')}\n${missing('firefox-1500/x')}`,
      ),
    ).toEqual(['--only-shell', 'chromium', 'firefox'])
  })
  it('returns null for any other failure', () => {
    expect(missingPlaywrightBrowsers('Error: expect(received).toBe(expected)')).toBeNull()
  })
  it('does not recover a browser launch if the suite already reported failed setup', () => {
    expect(
      missingPlaywrightBrowsers(
        `${missing('chromium_headless_shell-1248/x')}\nError: MOL_E2E_BROWSER_SETUP_FAILED: exit code 7`,
      ),
    ).toBeNull()
  })
})

describe('missingPlaywrightSystemLibs', () => {
  it('detects missing Linux shared libraries and names the exact install-deps command', () => {
    const out = missingPlaywrightSystemLibs(
      'chrome-headless-shell: error while loading shared libraries: libnspr4.so: cannot open shared object file: No such file or directory',
    )
    expect(out).toContain('libnspr4.so')
    expect(out).toContain('npx playwright install-deps chromium')
  })

  it('detects Playwright host-dependencies banner and respects firefox/webkit', () => {
    const out = missingPlaywrightSystemLibs(
      'Host system is missing dependencies to run browsers. Missing firefox dependencies.',
    )
    expect(out).toContain('npx playwright install-deps firefox')
  })

  it('returns null for ordinary Playwright assertion failures', () => {
    expect(missingPlaywrightSystemLibs('Error: expect(received).toBe(expected)')).toBeNull()
  })

  it('extracts missing shared libraries from boxed Playwright Missing libraries banners', () => {
    const out = missingPlaywrightSystemLibs(
      [
        '╔════════════════════════════════════════════════════════════╗',
        '║ Host system is missing dependencies to run browsers.       ║',
        '║ Missing libraries:                                         ║',
        '║   libnspr4.so                                              ║',
        '║   libnss3.so                                               ║',
        '╚════════════════════════════════════════════════════════════╝',
      ].join('\n'),
    )
    expect(out).toContain('libnspr4.so')
    expect(out).toContain('libnss3.so')
    expect(out).toContain('npx playwright install-deps chromium')
  })
})

describe('e2e pre-launch Playwright readiness check', () => {
  // Mirror the real ESM-only `@molecule/app-e2e-playwright` package.json (`"exports": { ".": { "import": "./dist/index.js" } }`,
  // no `"require"` condition and no `./package.json` export) so `createRequire().resolve()` would throw
  // `ERR_PACKAGE_PATH_NOT_EXPORTED` and this test proves ESM-native resolution works.
  const esmBondPkgJson = JSON.stringify({
    name: '@molecule/app-e2e-playwright',
    version: '1.1.2',
    type: 'module',
    main: 'dist/index.js',
    exports: {
      '.': {
        types: './dist/index.d.ts',
        import: './dist/index.js',
      },
    },
  })

  const bondFixture = (bondIndexJs: string, extraScript = 'touch ran.txt'): string =>
    fixtureDir({
      'package.json': JSON.stringify({
        name: 'e2e-readiness-fixture',
        devDependencies: { '@molecule/app-e2e-playwright': '1.1.2' },
        scripts: { 'test:e2e': extraScript },
      }),
      'node_modules/@molecule/app-e2e-playwright/package.json': esmBondPkgJson,
      'node_modules/@molecule/app-e2e-playwright/dist/index.js': bondIndexJs,
    })

  it('fails immediately with a concise 1-line diagnostic for an ESM-only bond when Linux shared libraries are missing without spawning Playwright', async () => {
    const root = bondFixture(`
      export async function checkBrowserReady() {
        return {
          ready: false,
          browser: 'chromium',
          missingLibs: ['libnspr4.so', 'libnss3.so'],
          fixCommand: 'sudo npx playwright install-deps chromium',
          summary: 'Playwright chromium cannot launch: missing shared libraries (libnspr4.so, libnss3.so).',
        }
      }
    `)
    const res = await runCheckLocal(root, { steps: ['e2e'] }, { budgetMs: 30_000 })
    if ('error' in res) throw new Error(res.error)
    expect(res.results).toHaveLength(1)
    expect(res.results[0].status).toBe('failed')
    expect(res.results[0].errors).toHaveLength(1)
    expect(res.results[0].errors[0]).toContain('libnspr4.so, libnss3.so')
    expect(res.results[0].errors[0]).toContain('sudo npx playwright install-deps chromium')
    expect(existsSync(join(root, 'ran.txt'))).toBe(false)
  })

  it('resolves a workspace-hoisted ESM-only @molecule/app-e2e-playwright bond from root node_modules when running app e2e', async () => {
    const root = fixtureDir({
      'package.json': JSON.stringify({
        name: 'fullstack-e2e-fixture',
        workspaces: ['app'],
      }),
      'app/package.json': JSON.stringify({
        name: 'app',
        devDependencies: { '@molecule/app-e2e-playwright': '1.1.2' },
        scripts: { 'test:e2e': 'touch ran.txt' },
      }),
      'node_modules/@molecule/app-e2e-playwright/package.json': esmBondPkgJson,
      'node_modules/@molecule/app-e2e-playwright/dist/index.js': `
        export async function checkBrowserReady() {
          return {
            ready: false,
            browser: 'chromium',
            missingLibs: ['libgbm.so.1'],
            fixCommand: 'sudo npx playwright install-deps chromium',
            summary: 'Playwright chromium cannot launch: missing shared libraries (libgbm.so.1).',
          }
        }
      `,
    })
    const res = await runCheckLocal(root, { steps: ['e2e'] }, { budgetMs: 30_000 })
    if ('error' in res) throw new Error(res.error)
    expect(res.results).toHaveLength(1)
    expect(res.results[0].status).toBe('failed')
    expect(res.results[0].errors[0]).toContain('libgbm.so.1')
    expect(existsSync(join(root, 'app/ran.txt'))).toBe(false)
  })

  it('fails immediately with a concise diagnostic when browser binary is missing and installation fails or is unavailable', async () => {
    const root = bondFixture(`
      export async function checkBrowserReady() {
        return {
          ready: false,
          browser: 'chromium',
          fixCommand: 'npx playwright install chromium',
          summary: 'Playwright chromium executable is not installed.',
        }
      }
    `)
    const res = await runCheckLocal(root, { steps: ['e2e'] }, { budgetMs: 30_000 })
    if ('error' in res) throw new Error(res.error)
    expect(res.results[0].status).toBe('failed')
    expect(res.results[0].errors[0]).toContain('Playwright chromium executable is not installed.')
    expect(res.results[0].errors[0]).toContain('npx playwright install chromium')
    expect(existsSync(join(root, 'ran.txt'))).toBe(false)
  })

  it('installs a missing browser quietly before launching e2e when ensureBrowserReady succeeds without running installDeps', async () => {
    const root = bondFixture(`
      import { writeFileSync } from 'node:fs'
      import { join } from 'node:path'
      export async function checkBrowserReady() {
        return {
          ready: false,
          browser: 'chromium',
          fixCommand: 'npx playwright install chromium',
          summary: 'Playwright chromium executable is not installed.',
        }
      }
      export async function ensureBrowserReady(opts) {
        writeFileSync(join(opts.cwd, 'ensure-opts.json'), JSON.stringify(opts))
        return {
          ready: true,
          installed: true,
          browser: 'chromium',
          summary: 'Playwright chromium installed and verified ready.',
        }
      }
    `)
    const res = await runCheckLocal(root, { steps: ['e2e'] }, { budgetMs: 30_000 })
    if ('error' in res) throw new Error(res.error)
    expect(res.results[0].status).toBe('passed')
    expect(res.results[0].summary).toContain('installed the Playwright browser first (chromium)')
    expect(existsSync(join(root, 'ran.txt'))).toBe(true)
    const opts = JSON.parse(readFileSync(join(root, 'ensure-opts.json'), 'utf8')) as {
      installDeps: boolean
    }
    expect(opts.installDeps).toBe(false)
  })

  it('skips Chromium preflight and install when a Molecule sandbox auto-selects the preview provider', async () => {
    const emptyBrowsersDir = fixtureDir({})
    const markerDir = fixtureDir({ 'app-root': '/workspace\n' })
    const markerPath = join(markerDir, 'app-root')

    // Direct unit check matching @molecule/app-e2e resolveE2EProviderName().
    expect(
      resolveEffectiveE2EProvider({ PLAYWRIGHT_BROWSERS_PATH: emptyBrowsersDir }, markerPath),
    ).toBe('preview')
    expect(
      resolveEffectiveE2EProvider(
        { MOL_E2E_PROVIDER: 'playwright', PLAYWRIGHT_BROWSERS_PATH: emptyBrowsersDir },
        markerPath,
      ),
    ).toBe('playwright')
    const bakedBrowsersDir = fixtureDir({ 'chromium-1234/chrome': '' })
    expect(
      resolveEffectiveE2EProvider({ PLAYWRIGHT_BROWSERS_PATH: bakedBrowsersDir }, markerPath),
    ).toBe('playwright')

    // End-to-end check: even with @molecule/app-e2e-playwright failing Chromium readiness, a
    // sandbox without baked Chromium auto-selects preview and runs e2e without requiring Chromium.
    const root = bondFixture(`
      import { writeFileSync } from 'node:fs'
      import { join } from 'node:path'
      export async function checkBrowserReady(opts) {
        writeFileSync(join(opts.cwd, 'probed-chromium.txt'), 'unexpected')
        return {
          ready: false,
          browser: 'chromium',
          fixCommand: 'npx playwright install chromium',
          summary: 'Playwright chromium executable is not installed.',
        }
      }
    `)
    const prevBrowsersPath = process.env.PLAYWRIGHT_BROWSERS_PATH
    const prevProvider = process.env.MOL_E2E_PROVIDER
    process.env.PLAYWRIGHT_BROWSERS_PATH = emptyBrowsersDir
    delete process.env.MOL_E2E_PROVIDER
    try {
      const res = await runCheckLocal(
        root,
        { steps: ['e2e'] },
        { budgetMs: 30_000, sandboxMarkerPath: markerPath },
      )
      if ('error' in res) throw new Error(res.error)
      expect(res.results[0].status).toBe('passed')
      expect(existsSync(join(root, 'ran.txt'))).toBe(true)
      expect(existsSync(join(root, 'probed-chromium.txt'))).toBe(false)
    } finally {
      if (prevBrowsersPath === undefined) delete process.env.PLAYWRIGHT_BROWSERS_PATH
      else process.env.PLAYWRIGHT_BROWSERS_PATH = prevBrowsersPath
      if (prevProvider === undefined) delete process.env.MOL_E2E_PROVIDER
      else process.env.MOL_E2E_PROVIDER = prevProvider
    }
  })

  it('probes only configured Firefox browser (never Chromium) when playwright.config.ts is Firefox-only', async () => {
    const root = fixtureDir({
      'package.json': JSON.stringify({
        name: 'firefox-only-e2e',
        devDependencies: { '@molecule/app-e2e-playwright': '1.1.2' },
        scripts: { 'test:e2e': 'touch ran.txt' },
      }),
      'playwright.config.ts': [
        "import { defineConfig, devices } from '@playwright/test'",
        'export default defineConfig({',
        '  projects: [',
        "    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },",
        '  ],',
        '})',
        '',
      ].join('\n'),
      'node_modules/@molecule/app-e2e-playwright/package.json': esmBondPkgJson,
      'node_modules/@molecule/app-e2e-playwright/dist/index.js': `
        import { appendFileSync } from 'node:fs'
        import { join } from 'node:path'
        export async function checkBrowserReady(opts) {
          const browser = opts?.browser ?? 'chromium'
          appendFileSync(join(opts.cwd, 'probed-browsers.log'), browser + '\\n')
          if (browser === 'firefox') {
            return { ready: true, browser: 'firefox', summary: 'Firefox ready.' }
          }
          return {
            ready: false,
            browser,
            fixCommand: 'npx playwright install ' + browser,
            summary: 'Playwright ' + browser + ' executable is not installed.',
          }
        }
      `,
    })

    expect(detectConfiguredPlaywrightBrowsers(root, root)).toEqual(['firefox'])

    const prevBrowser = process.env.MOL_E2E_BROWSER
    delete process.env.MOL_E2E_BROWSER
    try {
      const res = await runCheckLocal(root, { steps: ['e2e'] }, { budgetMs: 30_000 })
      if ('error' in res) throw new Error(res.error)
      expect(res.results[0].status).toBe('passed')
      expect(existsSync(join(root, 'ran.txt'))).toBe(true)
      const probed = readFileSync(join(root, 'probed-browsers.log'), 'utf8').trim().split('\n')
      expect(probed).toEqual(['firefox'])
    } finally {
      if (prevBrowser === undefined) delete process.env.MOL_E2E_BROWSER
      else process.env.MOL_E2E_BROWSER = prevBrowser
    }

    // Also verify top-level `use: { browserName: 'firefox' }` without `projects`.
    const topLevelFirefox = fixtureDir({
      'playwright.config.mjs': "export default { use: { browserName: 'firefox' } }\n",
    })
    expect(detectConfiguredPlaywrightBrowsers(topLevelFirefox, topLevelFirefox)).toEqual([
      'firefox',
    ])

    // Round 4 M14: playwright.config.cts discovery, direct Safari device descriptors, destructured
    // devices, aliased devices import, and local `const` project variables NEVER probe Chromium.
    const ctsRoot = fixtureDir({
      'package.json': JSON.stringify({ name: 'cts-e2e' }),
      'playwright.config.cts': "module.exports = { use: { browserName: 'firefox' } }\n",
    })
    expect(discoverPackages(ctsRoot)[0]?.playwrightConfig).toBe('playwright.config.cts')
    expect(detectConfiguredPlaywrightBrowsers(ctsRoot, ctsRoot)).toEqual(['firefox'])

    const safariDirect = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig, devices } from '@playwright/test'",
        "const safariUse = devices['Desktop Safari']",
        "export default defineConfig({ projects: [{ name: 'desktop', use: safariUse }] })",
      ].join('\n'),
    })
    expect(detectConfiguredPlaywrightBrowsers(safariDirect, safariDirect)).toEqual(['webkit'])

    const safariDestructured = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig, devices as pwDevices } from '@playwright/test'",
        "const { 'Desktop Safari': desktopSafari } = pwDevices",
        "export default defineConfig({ projects: [{ name: 'web', use: { ...desktopSafari } }] })",
      ].join('\n'),
    })
    expect(detectConfiguredPlaywrightBrowsers(safariDestructured, safariDestructured)).toEqual([
      'webkit',
    ])

    const constFirefoxProject = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig, devices } from '@playwright/test'",
        "const firefoxProject = { name: 'desktop', use: { ...devices['Desktop Firefox'] } }",
        'const projects = [firefoxProject]',
        'export default defineConfig({ projects })',
      ].join('\n'),
    })
    expect(detectConfiguredPlaywrightBrowsers(constFirefoxProject, constFirefoxProject)).toEqual([
      'firefox',
    ])

    // Round 5 M14: spread Firefox project config and non-Safari-named WebKit device descriptors
    // (`Galaxy Note 3`, `Blackberry PlayBook`, `Kindle Fire HDX`, `Nokia N9`, etc.) NEVER select Chromium.
    const spreadFirefoxProject = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig, devices } from '@playwright/test'",
        "const firefoxBase = { name: 'desktop', use: { ...devices['Desktop Firefox'] } }",
        'export default defineConfig({ projects: [{ ...firefoxBase, use: { ...firefoxBase.use, headless: true } }] })',
      ].join('\n'),
    })
    expect(detectConfiguredPlaywrightBrowsers(spreadFirefoxProject, spreadFirefoxProject)).toEqual([
      'firefox',
    ])

    for (const webkitDevice of [
      'Blackberry PlayBook',
      'BlackBerry Z30',
      'Galaxy Note 3',
      'Galaxy Note II',
      'Galaxy S III',
      'Kindle Fire HDX',
      'Nokia N9',
    ]) {
      const webkitDeviceFixture = fixtureDir({
        'playwright.config.ts': [
          "import { defineConfig, devices } from '@playwright/test'",
          `export default defineConfig({ projects: [{ name: 'mobile', use: { ...devices[${JSON.stringify(webkitDevice)}] } }] })`,
        ].join('\n'),
      })
      expect(
        detectConfiguredPlaywrightBrowsers(webkitDeviceFixture, webkitDeviceFixture),
        webkitDevice,
      ).toEqual(['webkit'])
    }
    // Spread project copied and reused via `copy.use` MUST resolve Firefox (not Chromium), while
    // matching Playwright's actual precedence where explicit `browserName` beats `defaultBrowserType`
    // supplied by `devices['Desktop Firefox']`, and a later explicit `browserName` override wins.
    const spreadCopyUseFixture = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig, devices } from '@playwright/test'",
        "const firefoxProject = { name: 'fx', use: { ...devices['Desktop Firefox'] } }",
        'const copy = { ...firefoxProject }',
        "export default defineConfig({ projects: [{ name: 'a', use: copy.use }] })",
      ].join('\n'),
    })
    expect(detectConfiguredPlaywrightBrowsers(spreadCopyUseFixture, spreadCopyUseFixture)).toEqual([
      'firefox',
    ])

    // Explicit `browserName: 'chromium'` beats `devices['Desktop Firefox']`'s `defaultBrowserType`.
    const explicitWinsOverDeviceFixture = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig, devices } from '@playwright/test'",
        "const firefoxProject = { name: 'fx', use: { ...devices['Desktop Firefox'] } }",
        'const copy = { ...firefoxProject }',
        "export default defineConfig({ projects: [{ name: 'a', use: { browserName: 'chromium', ...copy.use } }] })",
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(
        explicitWinsOverDeviceFixture,
        explicitWinsOverDeviceFixture,
      ),
    ).toEqual(['chromium'])

    // Later explicit `browserName: 'firefox'` spread DOES override earlier `browserName: 'chromium'`.
    const explicitOverrideFixture = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        "const firefoxProject = { name: 'fx', use: { browserName: 'firefox' } }",
        'const copy = { ...firefoxProject }',
        "export default defineConfig({ projects: [{ name: 'a', use: { browserName: 'chromium', ...copy.use } }] })",
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(explicitOverrideFixture, explicitOverrideFixture),
    ).toEqual(['firefox'])

    // Top-level `use.browserName: 'chromium'` merges with a project's `...devices['Desktop Firefox']`
    // (`defaultBrowserType`), so `browserName` from top-level still wins (`chromium`), whereas an
    // explicit project `browserName: 'firefox'` overrides top-level `browserName: 'chromium'`, and
    // a project's `...devices['Desktop Firefox']` overrides top-level `...devices['Desktop Chrome']`.
    const topExplicitVsProjectDevice = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig, devices } from '@playwright/test'",
        "export default defineConfig({ use: { browserName: 'chromium' }, projects: [{ name: 'firefox', use: { ...devices['Desktop Firefox'] } }] })",
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(topExplicitVsProjectDevice, topExplicitVsProjectDevice),
    ).toEqual(['chromium'])

    const topExplicitVsProjectExplicit = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        "export default defineConfig({ use: { browserName: 'chromium' }, projects: [{ name: 'firefox', use: { browserName: 'firefox' } }] })",
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(
        topExplicitVsProjectExplicit,
        topExplicitVsProjectExplicit,
      ),
    ).toEqual(['firefox'])

    const topDeviceVsProjectDevice = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig, devices } from '@playwright/test'",
        "export default defineConfig({ use: { ...devices['Desktop Chrome'] }, projects: [{ name: 'firefox', use: { ...devices['Desktop Firefox'] } }] })",
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(topDeviceVsProjectDevice, topDeviceVsProjectDevice),
    ).toEqual(['firefox'])

    // Project `use` property replaces a spread project's `use` completely (matching JS object spread).
    const spreadProjectReplacedUse = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig, devices } from '@playwright/test'",
        "const firefoxBase = { name: 'fx', use: { browserName: 'firefox' } }",
        "export default defineConfig({ projects: [{ ...firefoxBase, use: { ...devices['Desktop Chrome'] } }] })",
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(spreadProjectReplacedUse, spreadProjectReplacedUse),
    ).toEqual(['chromium'])

    // Replacing a spread Firefox project's `use` with `{ headless: true }` (no browser specified)
    // MUST default to Chromium per Playwright semantics, never inferring Firefox from `name`.
    const spreadFirefoxReplacedHeadlessOnly = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig, devices } from '@playwright/test'",
        "const firefoxProject = { name: 'firefox', use: { ...devices['Desktop Firefox'] } }",
        'export default defineConfig({ projects: [{ ...firefoxProject, use: { headless: true } }] })',
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(
        spreadFirefoxReplacedHeadlessOnly,
        spreadFirefoxReplacedHeadlessOnly,
      ),
    ).toEqual(['chromium'])

    // Display name (`login` vs `setup`) MUST NOT drop inherited top-level WebKit alongside Firefox.
    const loginNamedProject = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig, devices } from '@playwright/test'",
        "export default defineConfig({ use: { ...devices['Desktop Safari'] }, projects: [{ name: 'login', testMatch: /auth\\.setup\\.ts/ }, { name: 'app', use: { ...devices['Desktop Firefox'] } }] })",
      ].join('\n'),
    })
    const setupNamedProject = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig, devices } from '@playwright/test'",
        "export default defineConfig({ use: { ...devices['Desktop Safari'] }, projects: [{ name: 'setup', testMatch: /auth\\.setup\\.ts/ }, { name: 'app', use: { ...devices['Desktop Firefox'] } }] })",
      ].join('\n'),
    })
    expect(detectConfiguredPlaywrightBrowsers(loginNamedProject, loginNamedProject)).toEqual([
      'webkit',
      'firefox',
    ])
    expect(detectConfiguredPlaywrightBrowsers(setupNamedProject, setupNamedProject)).toEqual([
      'webkit',
      'firefox',
    ])

    // Variadic `defineConfig(base, override, ...)` MUST merge all arguments left-to-right (both
    // top-level `use` and `projects` merged by name / appended per Playwright's real semantics).
    const variadicMerged = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        'export default defineConfig(',
        "  { use: { browserName: 'webkit' } },",
        "  { projects: [{ name: 'ff', use: { browserName: 'firefox' } }, { name: 'wk' }] },",
        ')',
      ].join('\n'),
    })
    expect(detectConfiguredPlaywrightBrowsers(variadicMerged, variadicMerged)).toEqual([
      'firefox',
      'webkit',
    ])

    const variadicNestedProjectMerge = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        "const base = defineConfig({ projects: [{ name: 'ff', use: { browserName: 'firefox' } }] })",
        "export default defineConfig(base, { projects: [{ name: 'ff', use: { headless: true } }, { name: 'wk', use: { browserName: 'webkit' } }] })",
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(variadicNestedProjectMerge, variadicNestedProjectMerge),
    ).toEqual(['firefox', 'webkit'])

    // Round-13 MEDIUM 3: Later unnamed projects in variadic `defineConfig` follow Playwright's
    // `projectOverrides = new Map()` deduplication (keyed by `project.name`, including `undefined`),
    // while explicit `browserName: undefined` clears an inherited `browserName`.
    const variadicSecondConfigTwoUnnamed = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        'export default defineConfig(',
        "  { use: { browserName: 'webkit' } },",
        "  { projects: [{ use: { browserName: 'firefox' } }, { use: { browserName: 'chromium' } }] },",
        ')',
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(
        variadicSecondConfigTwoUnnamed,
        variadicSecondConfigTwoUnnamed,
      ),
    ).toEqual(['chromium'])

    // Round-14 MEDIUM 5: Match Playwright 1.64.1 `FullProjectInternal` (`mergeObjects(topUse, projUse)`
    // skips `undefined`), so project `{ browserName: undefined, ...devices['Desktop Firefox'] }`
    // preserves inherited top-level `browserName: 'webkit'`, whereas `defineConfig` object-spread
    // merging DOES allow top-level or project-override `browserName: undefined` to clear earlier
    // `browserName`, and nested `defineConfig(...)` calls evaluate inner calls before outer calls.
    const explicitUndefinedInProjectKeepsTopBrowser = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig, devices } from '@playwright/test'",
        'export default defineConfig(',
        "  { use: { browserName: 'webkit' } },",
        "  { projects: [{ name: 'ff', use: { browserName: undefined, ...devices['Desktop Firefox'] } }] },",
        ')',
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(
        explicitUndefinedInProjectKeepsTopBrowser,
        explicitUndefinedInProjectKeepsTopBrowser,
      ),
    ).toEqual(['webkit'])

    const explicitUndefinedTopLevelClearsBrowser = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig, devices } from '@playwright/test'",
        'export default defineConfig(',
        "  { use: { browserName: 'webkit' } },",
        "  { use: { browserName: undefined }, projects: [{ name: 'ff', use: { ...devices['Desktop Firefox'] } }] },",
        ')',
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(
        explicitUndefinedTopLevelClearsBrowser,
        explicitUndefinedTopLevelClearsBrowser,
      ),
    ).toEqual(['firefox'])

    const explicitUndefinedProjectOverrideClearsEarlierProject = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig, devices } from '@playwright/test'",
        'export default defineConfig(',
        "  { projects: [{ name: 'ff', use: { browserName: 'webkit' } }] },",
        "  { projects: [{ name: 'ff', use: { browserName: undefined, ...devices['Desktop Firefox'] } }] },",
        ')',
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(
        explicitUndefinedProjectOverrideClearsEarlierProject,
        explicitUndefinedProjectOverrideClearsEarlierProject,
      ),
    ).toEqual(['firefox'])

    const nestedDefineConfigFirstArg = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        'export default defineConfig(',
        '  defineConfig({',
        "    projects: [{ use: { browserName: 'webkit' } }, { use: { browserName: 'firefox' } }],",
        '  }),',
        "  { projects: [{ use: { browserName: 'chromium' } }] },",
        ')',
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(nestedDefineConfigFirstArg, nestedDefineConfigFirstArg),
    ).toEqual(['chromium', 'firefox'])

    const nestedDefineConfigSecondArg = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        'export default defineConfig(',
        "  { projects: [{ name: 'a', use: { browserName: 'firefox' } }] },",
        '  defineConfig(',
        "    { use: { browserName: 'webkit' } },",
        "    { projects: [{ use: { browserName: 'chromium' } }, { use: { browserName: 'webkit' } }] },",
        '  ),',
        ')',
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(nestedDefineConfigSecondArg, nestedDefineConfigSecondArg),
    ).toEqual(['firefox', 'webkit'])

    // Round-15 MEDIUM 5: Match Playwright 1.64.1 on explicit `projects: undefined`, nested
    // `...defineConfig(...)` object spreads, and `...cfg.use` spreads.
    const explicitProjectsUndefinedClearsProjects = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        'export default defineConfig(',
        "  { use: { browserName: 'firefox' }, projects: [{ name: 'wk', use: { browserName: 'webkit' } }] },",
        '  { projects: undefined },',
        ')',
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(
        explicitProjectsUndefinedClearsProjects,
        explicitProjectsUndefinedClearsProjects,
      ),
    ).toEqual(['firefox'])

    const explicitProjectsUndefinedThenReadded = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        'export default defineConfig(',
        "  { use: { browserName: 'firefox' }, projects: [{ name: 'wk', use: { browserName: 'webkit' } }] },",
        '  { projects: undefined },',
        "  { projects: [{ name: 'ch', use: { browserName: 'chromium' } }] },",
        ')',
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(
        explicitProjectsUndefinedThenReadded,
        explicitProjectsUndefinedThenReadded,
      ),
    ).toEqual(['chromium'])

    const nestedDefineConfigObjectSpread = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        'export default defineConfig({',
        "  ...defineConfig({ use: { browserName: 'webkit' } }, { use: { browserName: 'firefox' } }),",
        '})',
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(
        nestedDefineConfigObjectSpread,
        nestedDefineConfigObjectSpread,
      ),
    ).toEqual(['firefox'])

    const oneArgVsTwoArgDefineConfigSpread = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        "export default { use: { browserName: 'webkit' }, ...defineConfig({ timeout: 5000 }) }",
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(
        oneArgVsTwoArgDefineConfigSpread,
        oneArgVsTwoArgDefineConfigSpread,
      ),
    ).toEqual(['webkit'])

    const twoArgDefineConfigSpreadOverwritesUse = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        "export default { use: { browserName: 'webkit' }, ...defineConfig({ timeout: 5000 }, { retries: 1 }) }",
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(
        twoArgDefineConfigSpreadOverwritesUse,
        twoArgDefineConfigSpreadOverwritesUse,
      ),
    ).toEqual([])

    const spreadCfgUseOverride = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        "const cfg = defineConfig({ use: { browserName: 'webkit' } }, { use: { browserName: 'firefox' } })",
        "export default defineConfig({ use: { browserName: 'webkit', ...cfg.use } })",
      ].join('\n'),
    })
    expect(detectConfiguredPlaywrightBrowsers(spreadCfgUseOverride, spreadCfgUseOverride)).toEqual([
      'firefox',
    ])

    // Round-16 MEDIUM 4: `cfg.use` and `cfg.projects` on an object literal whose earlier WebKit
    // property is overridden by a subsequent `...defineConfig(...)` spread MUST resolve Firefox!
    const cfgUseOverriddenByDefineConfigSpread = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        'const cfg = {',
        "  use: { browserName: 'webkit' },",
        "  ...defineConfig({ use: { browserName: 'firefox' } }),",
        '}',
        'export default defineConfig({ use: cfg.use })',
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(
        cfgUseOverriddenByDefineConfigSpread,
        cfgUseOverriddenByDefineConfigSpread,
      ),
    ).toEqual(['firefox'])

    const cfgProjectsOverriddenByDefineConfigSpread = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        'const cfg = {',
        "  projects: [{ name: 'wk', use: { browserName: 'webkit' } }],",
        "  ...defineConfig({ projects: [{ name: 'ff', use: { browserName: 'firefox' } }] }),",
        '}',
        'export default defineConfig({ projects: cfg.projects })',
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(
        cfgProjectsOverriddenByDefineConfigSpread,
        cfgProjectsOverriddenByDefineConfigSpread,
      ),
    ).toEqual(['firefox'])

    const cfgProjectsAliasedThenSpread = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        'const cfg = {',
        "  projects: [{ name: 'wk', use: { browserName: 'webkit' } }],",
        "  ...defineConfig({ projects: [{ name: 'ff', use: { browserName: 'firefox' } }] }),",
        '}',
        'const projs = cfg.projects',
        'export default defineConfig({ projects: [...projs] })',
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(
        cfgProjectsAliasedThenSpread,
        cfgProjectsAliasedThenSpread,
      ),
    ).toEqual(['firefox'])

    // Round-17 MEDIUM 4, 5, 6: Project spread of `defineConfig(...)`, nested opaque spreads
    // (`patch = { ...defineConfig(...) }`), and destructured aliases (`const { use: options } = cfg`)
    // MUST match installed Playwright 1.64.1!
    const projectSpreadDefineConfig = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        "const cfg = defineConfig({ use: { browserName: 'firefox' } })",
        "export default defineConfig({ projects: [{ use: { browserName: 'webkit' }, ...cfg }] })",
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(projectSpreadDefineConfig, projectSpreadDefineConfig),
    ).toEqual(['firefox'])

    const nestedOpaqueSpreadUse = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig, devices } from '@playwright/test'",
        "const patch = { ...defineConfig({ use: { browserName: 'firefox' } }) }",
        "const cfg = { use: devices['Desktop Safari'], ...patch }",
        'export default { use: cfg.use }',
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(nestedOpaqueSpreadUse, nestedOpaqueSpreadUse),
    ).toEqual(['firefox'])

    const destructuredUseAlias = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        "const cfg = defineConfig({ use: { browserName: 'firefox' } })",
        'const { use: options } = cfg',
        'export default { use: options }',
      ].join('\n'),
    })
    expect(detectConfiguredPlaywrightBrowsers(destructuredUseAlias, destructuredUseAlias)).toEqual([
      'firefox',
    ])

    const destructuredShorthandUseAndProjects = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        "const cfg = defineConfig({ projects: [{ name: 'ff', use: { browserName: 'firefox' } }] })",
        'const { projects: projs } = cfg',
        'export default { projects: projs }',
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(
        destructuredShorthandUseAndProjects,
        destructuredShorthandUseAndProjects,
      ),
    ).toEqual(['firefox'])

    // Round-18 LOW 1, MEDIUM 5, MEDIUM 6: Playwright 1.64.1 config extension precedence
    // (`.js` before `.mts`), named project spread override, direct `defineConfig(...)` inside
    // `projects` array, and destructuring defaults (1-arg vs 2-arg `defineConfig`).
    const jsBeforeMtsPrecedence = fixtureDir({
      'playwright.config.js': "export default { use: { browserName: 'firefox' } }\n",
      'playwright.config.mts': "export default { use: { browserName: 'webkit' } }\n",
    })
    expect(
      detectConfiguredPlaywrightBrowsers(jsBeforeMtsPrecedence, jsBeforeMtsPrecedence),
    ).toEqual(['firefox'])

    const namedProjectSpreadOverride = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        "const ff = defineConfig({ name: 'ff', use: { browserName: 'firefox' } })",
        'export default defineConfig(',
        '  { projects: [{ ...ff }] },',
        "  { projects: [{ name: 'ff', use: { browserName: 'webkit' } }] },",
        ')',
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(namedProjectSpreadOverride, namedProjectSpreadOverride),
    ).toEqual(['webkit'])

    const directDefineConfigInProjects = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        'export default defineConfig({',
        "  projects: [defineConfig({ use: { browserName: 'firefox' } })],",
        '})',
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(
        directDefineConfigInProjects,
        directDefineConfigInProjects,
      ),
    ).toEqual(['firefox'])

    const destructuringDefaultOneArg = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        "const { use: options = { browserName: 'firefox' } } = defineConfig({})",
        'export default { use: options }',
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(destructuringDefaultOneArg, destructuringDefaultOneArg),
    ).toEqual(['firefox'])

    const destructuringDefaultTwoArg = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        "const { use: options = { browserName: 'firefox' } } = defineConfig({}, {})",
        'export default { use: options }',
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(destructuringDefaultTwoArg, destructuringDefaultTwoArg),
    ).toEqual([])

    // Round-19 MEDIUM 7: Overriding `{ ...ff }` via `{ name: ff.name, use: { browserName: 'webkit' } }`
    // MUST resolve `ff.name` and return ONLY `['webkit']`!
    const namedRefProjectOverride = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        "const ff = defineConfig({ name: 'ff', use: { browserName: 'firefox' } })",
        'export default defineConfig(',
        '  { projects: [{ ...ff }] },',
        "  { projects: [{ name: ff.name, use: { browserName: 'webkit' } }] },",
        ')',
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(namedRefProjectOverride, namedRefProjectOverride),
    ).toEqual(['webkit'])

    // Round-19 MEDIUM 8: `detectConfiguredPlaywrightBrowsers` honors `--project` filters (case-
    // insensitive, wildcards, and transitive `dependencies`) so unselected browsers are skipped!
    const multiProjectConfig = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        'export default defineConfig({',
        '  projects: [',
        "    { name: 'ff', use: { browserName: 'firefox' } },",
        "    { name: 'wk', use: { browserName: 'webkit' } },",
        '  ],',
        '})',
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(multiProjectConfig, multiProjectConfig, {
        projects: ['wk'],
      }),
    ).toEqual(['webkit'])
    expect(
      detectConfiguredPlaywrightBrowsers(multiProjectConfig, multiProjectConfig, {
        projects: ['FF'],
      }),
    ).toEqual(['firefox'])
  })

  it('probes only the Playwright browser(s) needed by --project=<name> during e2e preflight', async () => {
    const root = bondFixture(
      `
      import { appendFileSync } from 'node:fs'
      import { join } from 'node:path'
      export async function checkBrowserReady({ cwd, browser }) {
        appendFileSync(join(cwd, 'probed-browsers.txt'), String(browser ?? 'default') + '\\n')
        if (browser === 'firefox') {
          return {
            ready: false,
            browser: 'firefox',
            error: 'Firefox missing system libraries',
            fixCommand: 'npx playwright install-deps firefox',
            missingLibs: ['libgtk-3.so.0'],
          }
        }
        return { ready: true, browser: browser ?? 'chromium' }
      }
    `,
      "node -e \"require('node:fs').writeFileSync('ran.txt', process.argv.slice(1).join(' '))\" --",
    )
    writeFileSync(
      join(root, 'playwright.config.ts'),
      [
        "import { defineConfig } from '@playwright/test'",
        'export default defineConfig({',
        '  projects: [',
        "    { name: 'ff', use: { browserName: 'firefox' } },",
        "    { name: 'wk', use: { browserName: 'webkit' } },",
        '  ],',
        '})',
      ].join('\n'),
    )
    const res = await runCheckLocal(
      root,
      { steps: ['e2e'], e2e: '--project=wk' },
      { budgetMs: 30_000 },
    )
    if ('error' in res) throw new Error(res.error)
    expect(res.results).toHaveLength(1)
    expect(res.results[0].status).toBe('passed')
    expect(readFileSync(join(root, 'probed-browsers.txt'), 'utf8').trim()).toBe('webkit')
    expect(readFileSync(join(root, 'ran.txt'), 'utf8').trim()).toBe('--project=wk')
  })

  it('honors Playwright 1.64.1 variadic --project, --no-deps, project default: false, and -c/--config during e2e preflight', async () => {
    // 1. Unit checks on `detectConfiguredPlaywrightBrowsers`:
    const depsAndDefaultDir = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        'export default defineConfig({',
        '  projects: [',
        "    { name: 'setup', default: false, use: { browserName: 'firefox' } },",
        "    { name: 'cleanup', default: false, use: { browserName: 'chromium' } },",
        "    { name: 'wk', dependencies: ['setup'], teardown: 'cleanup', use: { browserName: 'webkit' } },",
        "    { name: 'ff-opt', default: false, use: { browserName: 'firefox' } },",
        '  ],',
        '})',
      ].join('\n'),
      'playwright.ci.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        'export default defineConfig({',
        '  projects: [',
        "    { name: 'wk', use: { browserName: 'webkit' } },",
        "    { name: 'ff', use: { browserName: 'firefox' } },",
        '  ],',
        '})',
      ].join('\n'),
      'e2e-alt/playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        "export default defineConfig({ use: { browserName: 'webkit' } })",
      ].join('\n'),
    })
    // Default run includes default project `wk` plus its `setup` & `cleanup`, excluding unrelated `ff-opt` (default: false).
    expect(detectConfiguredPlaywrightBrowsers(depsAndDefaultDir, depsAndDefaultDir).sort()).toEqual(
      ['chromium', 'firefox', 'webkit'],
    )
    // `--no-deps` skips `dependencies` and `teardown`, probing ONLY `webkit`.
    expect(
      detectConfiguredPlaywrightBrowsers(depsAndDefaultDir, depsAndDefaultDir, {
        projects: ['wk'],
        noDeps: true,
      }),
    ).toEqual(['webkit'])
    // Non-default `ff-opt` is excluded when no `--project` is passed (with `--no-deps`), and included when explicitly named.
    const defaultFalseOnlyDir = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        'export default defineConfig({',
        '  projects: [',
        "    { name: 'wk', use: { browserName: 'webkit' } },",
        "    { name: 'ff', default: false, use: { browserName: 'firefox' } },",
        '  ],',
        '})',
      ].join('\n'),
    })
    expect(detectConfiguredPlaywrightBrowsers(defaultFalseOnlyDir, defaultFalseOnlyDir)).toEqual([
      'webkit',
    ])
    expect(
      detectConfiguredPlaywrightBrowsers(defaultFalseOnlyDir, defaultFalseOnlyDir, {
        projects: ['ff'],
      }),
    ).toEqual(['firefox'])
    // Explicit config file and config directory override `playwright.config.ts`.
    expect(
      detectConfiguredPlaywrightBrowsers(depsAndDefaultDir, depsAndDefaultDir, {
        configFile: 'playwright.ci.config.ts',
        projects: ['wk', 'ff'],
      }).sort(),
    ).toEqual(['firefox', 'webkit'])
    expect(
      detectConfiguredPlaywrightBrowsers(depsAndDefaultDir, depsAndDefaultDir, {
        configFile: 'e2e-alt',
      }),
    ).toEqual(['webkit'])

    // Round-21 MEDIUM 6: `defineConfig(base, { projects: [{ name: 'wk', dependencies: [] }] })`
    // and explicit `teardown: undefined` MUST clear inherited base dependencies/teardown cleanly!
    const clearedDepsDir = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        'const base = {',
        '  projects: [',
        "    { name: 'ff', default: false, use: { browserName: 'firefox' } },",
        "    { name: 'cleanup', default: false, use: { browserName: 'chromium' } },",
        "    { name: 'wk', dependencies: ['ff'], teardown: 'cleanup', use: { browserName: 'webkit' } },",
        '  ],',
        '}',
        'export default defineConfig(base, {',
        '  projects: [',
        "    { name: 'wk', dependencies: [], teardown: undefined },",
        '  ],',
        '})',
      ].join('\n'),
    })
    expect(detectConfiguredPlaywrightBrowsers(clearedDepsDir, clearedDepsDir)).toEqual(['webkit'])
    expect(
      detectConfiguredPlaywrightBrowsers(clearedDepsDir, clearedDepsDir, { projects: ['wk'] }),
    ).toEqual(['webkit'])

    // Round-22 MEDIUM 4: Project `dependencies` and `teardown` names match EXACT case-sensitively
    // (Playwright 1.64.1 uses `===`), so `dependencies: ['setup']` pulls `setup` (Firefox) and
    // NOT `Setup` (Chromium)!
    const caseSensitiveDepsDir = fixtureDir({
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test'",
        'export default defineConfig({',
        '  projects: [',
        "    { name: 'setup', default: false, use: { browserName: 'firefox' } },",
        "    { name: 'Setup', default: false, use: { browserName: 'chromium' } },",
        "    { name: 'wk', dependencies: ['setup'], use: { browserName: 'webkit' } },",
        '  ],',
        '})',
      ].join('\n'),
    })
    expect(
      detectConfiguredPlaywrightBrowsers(caseSensitiveDepsDir, caseSensitiveDepsDir).sort(),
    ).toEqual(['firefox', 'webkit'])
    expect(
      detectConfiguredPlaywrightBrowsers(caseSensitiveDepsDir, caseSensitiveDepsDir, {
        projects: ['WK'],
      }).sort(),
    ).toEqual(['firefox', 'webkit'])

    // 2. End-to-end `runCheckLocal` CLI flag parsing (`--project wk ff`, `--no-deps`, `-c <file>`, `default: false`):
    const bondBody = `
      import { appendFileSync } from 'node:fs'
      import { join } from 'node:path'
      export async function checkBrowserReady({ cwd, browser }) {
        appendFileSync(join(cwd, 'probed-browsers.txt'), String(browser ?? 'default') + '\\n')
        return { ready: true, browser: browser ?? 'chromium' }
      }
    `
    const e2eCmd =
      "node -e \"require('node:fs').writeFileSync('ran.txt', process.argv.slice(1).join(' '))\" --"

    // 2a. Variadic `--project wk ff` probes BOTH webkit and firefox.
    const variadicRoot = bondFixture(bondBody, e2eCmd)
    writeFileSync(
      join(variadicRoot, 'playwright.config.ts'),
      [
        "import { defineConfig } from '@playwright/test'",
        'export default defineConfig({',
        '  projects: [',
        "    { name: 'wk', use: { browserName: 'webkit' } },",
        "    { name: 'ff', default: false, use: { browserName: 'firefox' } },",
        "    { name: 'ch', use: { browserName: 'chromium' } },",
        '  ],',
        '})',
      ].join('\n'),
    )
    const variadicRes = await runCheckLocal(
      variadicRoot,
      { steps: ['e2e'], e2e: '--project wk ff' },
      { budgetMs: 30_000 },
    )
    if ('error' in variadicRes) throw new Error(variadicRes.error)
    expect(variadicRes.results[0].status).toBe('passed')
    expect(
      readFileSync(join(variadicRoot, 'probed-browsers.txt'), 'utf8').trim().split('\n').sort(),
    ).toEqual(['firefox', 'webkit'])

    // 2b. `--project wk --no-deps` skips Firefox `setup` dependency and probes ONLY `webkit`.
    const noDepsRoot = bondFixture(bondBody, e2eCmd)
    writeFileSync(
      join(noDepsRoot, 'playwright.config.ts'),
      [
        "import { defineConfig } from '@playwright/test'",
        'export default defineConfig({',
        '  projects: [',
        "    { name: 'setup', use: { browserName: 'firefox' } },",
        "    { name: 'wk', dependencies: ['setup'], use: { browserName: 'webkit' } },",
        '  ],',
        '})',
      ].join('\n'),
    )
    const noDepsRes = await runCheckLocal(
      noDepsRoot,
      { steps: ['e2e'], e2e: '--project wk --no-deps' },
      { budgetMs: 30_000 },
    )
    if ('error' in noDepsRes) throw new Error(noDepsRes.error)
    expect(noDepsRes.results[0].status).toBe('passed')
    expect(readFileSync(join(noDepsRoot, 'probed-browsers.txt'), 'utf8').trim()).toBe('webkit')

    // 2c. Explicit `-c playwright.ci.config.ts` reads the CI config (`webkit`) instead of default `playwright.config.ts` (`firefox`).
    const customCfgRoot = bondFixture(bondBody, e2eCmd)
    writeFileSync(
      join(customCfgRoot, 'playwright.config.ts'),
      "import { defineConfig } from '@playwright/test'\nexport default defineConfig({ use: { browserName: 'firefox' } })\n",
    )
    writeFileSync(
      join(customCfgRoot, 'playwright.ci.config.ts'),
      "import { defineConfig } from '@playwright/test'\nexport default defineConfig({ use: { browserName: 'webkit' } })\n",
    )
    const customCfgRes = await runCheckLocal(
      customCfgRoot,
      { steps: ['e2e'], e2e: '-c playwright.ci.config.ts' },
      { budgetMs: 30_000 },
    )
    if ('error' in customCfgRes) throw new Error(customCfgRes.error)
    expect(customCfgRes.results[0].status).toBe('passed')
    expect(readFileSync(join(customCfgRoot, 'probed-browsers.txt'), 'utf8').trim()).toBe('webkit')

    // Round-23 MEDIUM 8: Explicit `--browser=<name>` / `--browser <name>` CLI flag MUST be honored
    // both when NO `playwright.config.*` exists AND when a config has no `projects`!
    const noConfigDir = fixtureDir({})
    expect(
      detectConfiguredPlaywrightBrowsers(noConfigDir, noConfigDir, { browser: 'firefox' }),
    ).toEqual(['firefox'])
    expect(
      detectConfiguredPlaywrightBrowsers(noConfigDir, noConfigDir, { browser: 'all' }),
    ).toEqual(['chromium', 'firefox', 'webkit'])
    expect(
      detectConfiguredPlaywrightBrowsers(noConfigDir, noConfigDir, {
        browser: 'all',
        projects: ['webkit'],
      }),
    ).toEqual(['webkit'])
    const topUseNoProjectsDir = fixtureDir({
      'playwright.config.ts':
        "import { defineConfig } from '@playwright/test'\nexport default defineConfig({ use: { browserName: 'webkit' } })\n",
    })
    expect(
      detectConfiguredPlaywrightBrowsers(topUseNoProjectsDir, topUseNoProjectsDir, {
        browser: 'firefox',
      }),
    ).toEqual(['firefox'])

    // End-to-end `runCheckLocal` with `--browser=firefox` and NO `playwright.config.*` probes `firefox`!
    const cliBrowserRoot = bondFixture(bondBody, e2eCmd)
    const cliBrowserRes = await runCheckLocal(
      cliBrowserRoot,
      { steps: ['e2e'], e2e: '--browser=firefox' },
      { budgetMs: 30_000 },
    )
    if ('error' in cliBrowserRes) throw new Error(cliBrowserRes.error)
    expect(cliBrowserRes.results[0].status).toBe('passed')
    expect(readFileSync(join(cliBrowserRoot, 'probed-browsers.txt'), 'utf8').trim()).toBe('firefox')

    const cliBrowserSpaceRoot = bondFixture(bondBody, e2eCmd)
    const cliBrowserSpaceRes = await runCheckLocal(
      cliBrowserSpaceRoot,
      { steps: ['e2e'], e2e: '--browser webkit' },
      { budgetMs: 30_000 },
    )
    if ('error' in cliBrowserSpaceRes) throw new Error(cliBrowserSpaceRes.error)
    expect(cliBrowserSpaceRes.results[0].status).toBe('passed')
    expect(readFileSync(join(cliBrowserSpaceRoot, 'probed-browsers.txt'), 'utf8').trim()).toBe(
      'webkit',
    )
  })

  it('does not start browser installation when cancelled or budget-expired during readiness probing', async () => {
    const root = bondFixture(`
      import { writeFileSync } from 'node:fs'
      import { join } from 'node:path'
      export async function checkBrowserReady() {
        await new Promise((r) => setTimeout(r, 80))
        return {
          ready: false,
          browser: 'chromium',
          fixCommand: 'npx playwright install chromium',
          summary: 'Playwright chromium executable is not installed.',
        }
      }
      export async function ensureBrowserReady(opts) {
        writeFileSync(join(opts.cwd, 'unexpected-install.txt'), 'installed after cancel')
        return { ready: true, installed: true, browser: 'chromium' }
      }
    `)
    const ac = new AbortController()
    setTimeout(() => ac.abort(new Error('cancelled during probe')), 20)
    const res = await runCheckLocal(
      root,
      { steps: ['e2e'] },
      { budgetMs: 30_000, signal: ac.signal },
    )
    if ('error' in res) throw new Error(res.error)
    expect(res.results).toHaveLength(1)
    expect(res.results[0].status).toBe('timeout')
    // Wait briefly to confirm ensureBrowserReady is never invoked after cancellation.
    await new Promise((r) => setTimeout(r, 120))
    expect(existsSync(join(root, 'unexpected-install.txt'))).toBe(false)
    expect(existsSync(join(root, 'ran.txt'))).toBe(false)
  })

  it('does not invoke ensureBrowserReady when cancellation is triggered inside the installation progress callback', async () => {
    const root = bondFixture(`
      import { writeFileSync } from 'node:fs'
      import { join } from 'node:path'
      export async function checkBrowserReady() {
        return {
          ready: false,
          browser: 'chromium',
          fixCommand: 'npx playwright install chromium',
          summary: 'Playwright chromium executable is not installed.',
        }
      }
      export async function ensureBrowserReady(opts) {
        writeFileSync(join(opts.cwd, 'callback-cancel-install.txt'), 'should not install')
        return { ready: true, installed: true, browser: 'chromium' }
      }
    `)
    const ac = new AbortController()
    const res = await runCheckLocal(
      root,
      { steps: ['e2e'] },
      {
        budgetMs: 30_000,
        signal: ac.signal,
        onProgress: (ev) => {
          if (ev.type === 'note' && ev.text.includes('installing')) {
            ac.abort(new Error('cancelled from progress callback'))
          }
        },
      },
    )
    if ('error' in res) throw new Error(res.error)
    expect(res.results).toHaveLength(1)
    expect(res.results[0].status).toBe('timeout')
    expect(existsSync(join(root, 'callback-cancel-install.txt'))).toBe(false)
    expect(existsSync(join(root, 'ran.txt'))).toBe(false)
  })

  it('respects MOL_E2E_SKIP_BROWSER_INSTALL=1 in reactive install retry even when preflight is skipped', async () => {
    const root = fixtureDir({
      'package.json': JSON.stringify({
        name: 'skip-reactive-install',
        scripts: {
          'test:e2e':
            'node -e "console.error(\\"Executable doesn\'t exist at /tmp/ms-playwright/chromium-1234/chrome-linux/chrome\\"); process.exit(1)"',
        },
      }),
      'node_modules/.bin/playwright': [
        '#!/bin/sh',
        'echo "unexpected playwright invocation: $*" >> playwright-invoked.log',
        'exit 0',
      ].join('\n'),
    })
    chmodSync(join(root, 'node_modules', '.bin', 'playwright'), 0o755)

    const prevSkipPreflight = process.env.MOL_E2E_SKIP_BROWSER_PREFLIGHT
    const prevSkipInstall = process.env.MOL_E2E_SKIP_BROWSER_INSTALL
    process.env.MOL_E2E_SKIP_BROWSER_PREFLIGHT = '1'
    process.env.MOL_E2E_SKIP_BROWSER_INSTALL = '1'
    try {
      const res = await runCheckLocal(root, { steps: ['e2e'] }, { budgetMs: 30_000 })
      if ('error' in res) throw new Error(res.error)
      expect(res.results[0].status).toBe('failed')
      expect(existsSync(join(root, 'playwright-invoked.log'))).toBe(false)
    } finally {
      if (prevSkipPreflight === undefined) delete process.env.MOL_E2E_SKIP_BROWSER_PREFLIGHT
      else process.env.MOL_E2E_SKIP_BROWSER_PREFLIGHT = prevSkipPreflight
      if (prevSkipInstall === undefined) delete process.env.MOL_E2E_SKIP_BROWSER_INSTALL
      else process.env.MOL_E2E_SKIP_BROWSER_INSTALL = prevSkipInstall
    }
  })

  it('surfaces a rejected browser readiness probe error instead of masking it as a budget timeout', async () => {
    const root = bondFixture(`
      export async function checkBrowserReady() {
        throw new Error('custom readiness boom')
      }
    `)
    const res = await runCheckLocal(root, { steps: ['e2e'] }, { budgetMs: 30_000 })
    if ('error' in res) throw new Error(res.error)
    expect(res.results).toHaveLength(1)
    expect(res.results[0].status).toBe('failed')
    expect(res.results[0].errors[0]).toContain('custom readiness boom')
    expect(res.results[0].errors[0]).not.toContain('still running when the check budget ran out')
    expect(existsSync(join(root, 'ran.txt'))).toBe(false)
  })

  it('bounds 26 KB apt/error output, returns an exact bounded remediation command, and preserves explicit authorization for privileged installs', async () => {
    const hugeAptNoise = Array.from(
      { length: 450 },
      (_, idx) =>
        `Get:${idx + 1} http://archive.ubuntu.com/ubuntu noble/main amd64 pkg-${idx} [64.2 kB]`,
    ).join('\n')
    expect(hugeAptNoise.length).toBeGreaterThan(26_000)

    const root = bondFixture(`
      import { writeFileSync } from 'node:fs'
      import { join } from 'node:path'
      export async function checkBrowserReady() {
        return {
          ready: false,
          browser: 'chromium',
          missingLibs: ['libnspr4.so', 'libnss3.so'],
          fixCommand: 'sudo npx playwright install-deps chromium',
          error: ${JSON.stringify(`${hugeAptNoise}\nchrome-headless-shell: error while loading shared libraries: libnspr4.so: cannot open shared object file`)},
          summary: 'Playwright chromium cannot launch: missing shared libraries (libnspr4.so, libnss3.so).',
        }
      }
      export async function ensureBrowserReady(opts) {
        writeFileSync(join(opts.cwd, 'unexpected-priv-install.txt'), JSON.stringify(opts))
        return { ready: true, browser: 'chromium', summary: 'should never run' }
      }
    `)

    const preflight = await preflightPlaywrightReadiness(
      root,
      { dir: root, extraEnv: {} },
      new AbortController().signal,
    )
    expect(preflight).not.toBeNull()
    expect(preflight!.ok).toBe(false)
    if (preflight && !preflight.ok) {
      expect(preflight.reason).toBe('missing-libs')
      expect(preflight.browser).toBe('chromium')
      expect(preflight.missingLibs).toEqual(['libnspr4.so', 'libnss3.so'])
      expect(preflight.requiresPrivilegedInstall).toBe(true)
      expect(preflight.fixCommand).toBe(
        'bash -c \'( sudo npx playwright install-deps chromium ) >/tmp/pw-install.log 2>&1 || { rc=$?; tail -n 40 /tmp/pw-install.log; exit "$rc"; }\'',
      )
      expect(preflight.diagnostic).toContain(preflight.fixCommand!)
      expect(preflight.diagnostic.length).toBeLessThanOrEqual(300)
      expect(preflight.detail.length).toBeLessThan(1800)
      expect(preflight.detail).toContain('truncated')
      expect(preflight.detail).toContain('libnspr4.so')
      expect(preflight.diagnostic).not.toContain('\u2014')
    }
    expect(existsSync(join(root, 'unexpected-priv-install.txt'))).toBe(false)

    // Missing libs surfaced only in raw error (no missingLibs/fixCommand fields) still extracts
    // the library, keeps the target browser, and emits a bounded command and detail.
    const rawErrorRoot = bondFixture(`
      export async function checkBrowserReady() {
        return {
          ready: false,
          browser: 'firefox',
          error: ${JSON.stringify(`${hugeAptNoise}\nerror while loading shared libraries: libgtk-3.so.0: cannot open shared object file`)},
          summary: 'Playwright firefox failed launch.',
        }
      }
    `)
    const rawRes = await preflightPlaywrightReadiness(
      rawErrorRoot,
      { dir: rawErrorRoot, extraEnv: { MOL_E2E_BROWSER: 'firefox' } },
      new AbortController().signal,
    )
    expect(rawRes).not.toBeNull()
    expect(rawRes!.ok).toBe(false)
    if (rawRes && !rawRes.ok) {
      expect(rawRes.reason).toBe('missing-libs')
      expect(rawRes.browser).toBe('firefox')
      expect(rawRes.missingLibs).toEqual(['libgtk-3.so.0'])
      expect(rawRes.requiresPrivilegedInstall).toBe(true)
      expect(rawRes.fixCommand).toBe(
        'bash -c \'( npx playwright install-deps firefox ) >/tmp/pw-install.log 2>&1 || { rc=$?; tail -n 40 /tmp/pw-install.log; exit "$rc"; }\'',
      )
      expect(rawRes.detail.length).toBeLessThan(1800)
    }

    // Generic launch failure and already-bounded install-deps commands stay bounded without double-wrapping.
    const alreadyBounded = formatPlaywrightReadinessDiagnostic({
      ready: false,
      browser: 'chromium',
      missingLibs: ['libnspr4.so'],
      fixCommand:
        "bash -o pipefail -c 'sudo npx playwright install-deps chromium 2>&1 | tail -n 20'",
      summary: 'missing libs',
    })
    expect(alreadyBounded.match(/pipefail/g)).toHaveLength(1)

    const genericHuge = formatPlaywrightReadinessDiagnostic({
      ready: false,
      browser: 'chromium',
      error: `${hugeAptNoise}\nFatal: crashpad handler failed`,
      summary: 'Playwright chromium failed headless launch check.',
    })
    expect(genericHuge.length).toBeLessThanOrEqual(300)
    expect(genericHuge).toContain('Fatal: crashpad handler failed')
  })

  it('supports probe-only missing-binary checks (autoInstall: false), ready controls, and missing-libs after binary install', async () => {
    // 1. Read-only preflight (`autoInstall: false`) reports missing-binary without installing.
    const missingBinRoot = bondFixture(`
      import { writeFileSync } from 'node:fs'
      import { join } from 'node:path'
      export async function checkBrowserReady() {
        return {
          ready: false,
          browser: 'chromium',
          fixCommand: 'npx playwright install chromium',
          summary: 'Playwright chromium executable is not installed.',
        }
      }
      export async function ensureBrowserReady(opts) {
        writeFileSync(join(opts.cwd, 'should-not-install.txt'), 'nope')
        return { ready: true, installed: true, browser: 'chromium', summary: 'ok' }
      }
    `)
    const readOnlyRes = await preflightPlaywrightReadiness(
      missingBinRoot,
      { dir: missingBinRoot, extraEnv: {} },
      new AbortController().signal,
      () => {},
      { autoInstall: false },
    )
    expect(readOnlyRes).not.toBeNull()
    expect(readOnlyRes!.ok).toBe(false)
    if (readOnlyRes && !readOnlyRes.ok) {
      expect(readOnlyRes.reason).toBe('missing-binary')
      expect(readOnlyRes.requiresPrivilegedInstall).toBe(false)
      expect(readOnlyRes.fixCommand).toBe('npx playwright install chromium')
    }
    expect(existsSync(join(missingBinRoot, 'should-not-install.txt'))).toBe(false)

    // 2. When autoInstall installs the binary (`installDeps: false`) and then hits missing libs,
    //    it never escalates privileges and returns the bounded install-deps command.
    const binThenLibsRoot = bondFixture(`
      import { writeFileSync } from 'node:fs'
      import { join } from 'node:path'
      export async function checkBrowserReady() {
        return {
          ready: false,
          browser: 'chromium',
          fixCommand: 'npx playwright install chromium',
          summary: 'Playwright chromium executable is not installed.',
        }
      }
      export async function ensureBrowserReady(opts) {
        writeFileSync(join(opts.cwd, 'ensure-call.json'), JSON.stringify(opts))
        return {
          ready: false,
          installed: true,
          browser: 'chromium',
          missingLibs: ['libnspr4.so'],
          fixCommand: 'sudo npx playwright install-deps chromium',
          error: 'x'.repeat(28000) + '\\nlibnspr4.so: cannot open shared object file',
          summary: 'Playwright chromium cannot launch: missing shared libraries (libnspr4.so).',
        }
      }
    `)
    const binThenLibsRes = await preflightPlaywrightReadiness(
      binThenLibsRoot,
      { dir: binThenLibsRoot, extraEnv: {} },
      new AbortController().signal,
    )
    expect(binThenLibsRes).not.toBeNull()
    expect(binThenLibsRes!.ok).toBe(false)
    if (binThenLibsRes && !binThenLibsRes.ok) {
      expect(binThenLibsRes.reason).toBe('missing-libs')
      expect(binThenLibsRes.requiresPrivilegedInstall).toBe(true)
      expect(binThenLibsRes.fixCommand).toContain('sudo npx playwright install-deps chromium')
      expect(binThenLibsRes.fixCommand).toContain('tail -n 40')
      expect(binThenLibsRes.detail.length).toBeLessThan(1800)
    }
    const ensureOpts = JSON.parse(
      readFileSync(join(binThenLibsRoot, 'ensure-call.json'), 'utf8'),
    ) as { installDeps: boolean }
    expect(ensureOpts.installDeps).toBe(false)

    // 3. Ready-browser control returns `{ ok: true, installed: false, browser: 'chromium' }`.
    const readyRoot = bondFixture(`
      export async function checkBrowserReady() {
        return { ready: true, browser: 'chromium', summary: 'Chromium ready.' }
      }
    `)
    const readyRes = await preflightPlaywrightReadiness(
      readyRoot,
      { dir: readyRoot, extraEnv: {} },
      new AbortController().signal,
    )
    expect(readyRes).toEqual({ ok: true, installed: false, browser: 'chromium' })
  })

  it('skips browser preflight for explicit preview env and preview-only projects even when Playwright is hoisted', async () => {
    // 1. Explicit MOL_E2E_PROVIDER=preview skips checkBrowserReady completely.
    const explicitPreviewRoot = bondFixture(`
      import { writeFileSync } from 'node:fs'
      import { join } from 'node:path'
      export async function checkBrowserReady(opts) {
        writeFileSync(join(opts.cwd, 'unexpected-probe.txt'), 'probed')
        return { ready: false, browser: 'chromium', summary: 'missing' }
      }
    `)
    const explicitRes = await preflightPlaywrightReadiness(
      explicitPreviewRoot,
      { dir: explicitPreviewRoot, extraEnv: { MOL_E2E_PROVIDER: 'preview' } },
      new AbortController().signal,
    )
    expect(explicitRes).toBeNull()
    expect(existsSync(join(explicitPreviewRoot, 'unexpected-probe.txt'))).toBe(false)

    // 2. Preview-only project (`@molecule/app-e2e-preview` declared, `@molecule/app-e2e-playwright` NOT declared)
    //    skips Playwright preflight even if `@molecule/app-e2e-playwright` is hoisted in workspace node_modules.
    const previewOnlyRoot = fixtureDir({
      'package.json': JSON.stringify({
        name: 'preview-only-workspace',
        workspaces: ['app'],
      }),
      'app/package.json': JSON.stringify({
        name: 'app',
        devDependencies: { '@molecule/app-e2e-preview': '1.0.0' },
        scripts: { 'test:e2e': 'touch ran.txt' },
      }),
      'node_modules/@molecule/app-e2e-playwright/package.json': esmBondPkgJson,
      'node_modules/@molecule/app-e2e-playwright/dist/index.js': `
        import { writeFileSync } from 'node:fs'
        import { join } from 'node:path'
        export async function checkBrowserReady(opts) {
          writeFileSync(join(opts.cwd, 'unexpected-hoisted-probe.txt'), 'probed')
          return { ready: false, browser: 'chromium', summary: 'missing' }
        }
      `,
    })
    const prevProvider = process.env.MOL_E2E_PROVIDER
    delete process.env.MOL_E2E_PROVIDER
    try {
      const previewOnlyRes = await preflightPlaywrightReadiness(
        previewOnlyRoot,
        { dir: join(previewOnlyRoot, 'app'), extraEnv: {} },
        new AbortController().signal,
      )
      expect(previewOnlyRes).toBeNull()
      expect(existsSync(join(previewOnlyRoot, 'app', 'unexpected-hoisted-probe.txt'))).toBe(false)
    } finally {
      if (prevProvider === undefined) delete process.env.MOL_E2E_PROVIDER
      else process.env.MOL_E2E_PROVIDER = prevProvider
    }
  })

  it('bounds thrown readiness probe errors so huge error stacks never dump 26 KB into diagnostics', async () => {
    const hugeThrown = `${'apt-get line output '.repeat(1400)}\nFinal fatal error line`
    const root = bondFixture(`
      export async function checkBrowserReady() {
        throw new Error(${JSON.stringify(hugeThrown)})
      }
    `)
    const res = await preflightPlaywrightReadiness(
      root,
      { dir: root, extraEnv: {} },
      new AbortController().signal,
    )
    expect(res).not.toBeNull()
    expect(res!.ok).toBe(false)
    if (res && !res.ok) {
      expect(res.reason).toBe('probe-error')
      expect(res.requiresPrivilegedInstall).toBe(false)
      expect(res.diagnostic.length).toBeLessThanOrEqual(300)
      expect(res.detail.length).toBeLessThan(1800)
    }
  })

  it('passes MOL_E2E_BROWSER_VERIFIED to the e2e command after successful preflight so global-setup avoids duplicate probes', async () => {
    const root = fixtureDir({
      'package.json': JSON.stringify({
        name: 'e2e-dedupe-check',
        devDependencies: { '@molecule/app-e2e-playwright': '1.2.0' },
        scripts: {
          'test:e2e':
            "node -e \"require('node:fs').writeFileSync('verified-env.txt', process.env.MOL_E2E_BROWSER_VERIFIED || '')\"",
        },
      }),
      'playwright.config.ts': 'export default { projects: [{ name: "chromium" }] }\n',
      'node_modules/@molecule/app-e2e-playwright/package.json': esmBondPkgJson,
      'node_modules/@molecule/app-e2e-playwright/dist/index.js': `
        export async function checkBrowserReady() {
          return { ready: true, browser: 'chromium', summary: 'Chromium ready.' }
        }
      `,
    })
    const prevSkip = process.env.MOL_E2E_SKIP_BROWSER_PREFLIGHT
    const prevProv = process.env.MOL_E2E_PROVIDER
    delete process.env.MOL_E2E_SKIP_BROWSER_PREFLIGHT
    delete process.env.MOL_E2E_PROVIDER
    try {
      const result = await runCheckLocal(root, { steps: ['e2e'] })
      expect(result.ok).toBe(true)
      expect(readFileSync(join(root, 'verified-env.txt'), 'utf8')).toBe('chromium')
    } finally {
      if (prevSkip === undefined) delete process.env.MOL_E2E_SKIP_BROWSER_PREFLIGHT
      else process.env.MOL_E2E_SKIP_BROWSER_PREFLIGHT = prevSkip
      if (prevProv === undefined) delete process.env.MOL_E2E_PROVIDER
      else process.env.MOL_E2E_PROVIDER = prevProv
    }
  })
})

describe('formatCheckReport', () => {
  it('orders steps by kind and renders skips as SKIP rows', () => {
    const report = formatCheckReport(
      [
        {
          kind: 'e2e',
          name: 'e2e',
          status: 'skipped',
          durationMs: 0,
          errors: [],
          errorTotal: 0,
          logPath: '',
          reason: 'no playwright.config.* and no e2e script',
        },
        {
          kind: 'unit',
          name: 'unit',
          status: 'passed',
          durationMs: 1200,
          errors: [],
          errorTotal: 0,
          logPath: '',
        },
        {
          kind: 'lint',
          name: 'lint',
          status: 'failed',
          durationMs: 800,
          errors: ['src/a.ts:1: boom'],
          errorTotal: 1,
          logPath: '/log/lint.log',
        },
      ],
      2000,
    )
    expect(report).toContain('check: FAILED: 1 failed, 1 passed, 1 skipped')
    expect(report).not.toContain('\u2014')
    const lines = report.split('\n')
    expect(lines.findIndex((l) => l.startsWith('FAIL'))).toBeLessThan(
      lines.findIndex((l) => l.startsWith('PASS')),
    )
    expect(lines.findIndex((l) => l.startsWith('PASS'))).toBeLessThan(
      lines.findIndex((l) => l.startsWith('SKIP')),
    )
  })

  /**
   * X0 flash-m99 (2026-10-17): `check` printed `full log: /tmp/mol-check/…` under a
   * step whose every error it had ALREADY listed, and the model went after the file
   * twice (a `read_file` refused as outside the workspace, then a `cat`) for the same
   * five lines. The pointer is for what the report could not fit.
   */
  it('names the log only for the errors the report could not list', () => {
    const step = (errorTotal: number, errors: string[]): CheckStepResult => ({
      kind: 'lint',
      name: 'lint',
      status: 'failed',
      durationMs: 800,
      errors,
      errorTotal,
      logPath: '/tmp/mol-check/lint.log',
    })
    const all = formatCheckReport([step(1, ['src/a.ts:1: boom'])], 2000)
    expect(all).toContain('src/a.ts:1: boom')
    expect(all).not.toContain('full log')

    const cut = formatCheckReport([step(4, ['src/a.ts:1: boom'])], 2000)
    expect(cut).toContain('4 errors (first 1)')
    expect(cut).toContain('  3 more in the full log: /tmp/mol-check/lint.log')

    // A step that failed with no parsed error line: the log is all there is, so it is
    // named without a count.
    const silent = formatCheckReport([step(0, [])], 2000)
    expect(silent).toContain('  full log: /tmp/mol-check/lint.log')
  })

  it('adds an eslint --fix hint when lint passes with simple-import-sort warnings', async () => {
    const root = fixtureDir({
      'package.json': JSON.stringify({
        scripts: {
          lint: "printf '/app/src/a.ts\\n  1:1  warning  Run autofix to sort these imports!  simple-import-sort/imports\\n\\n✖ 1 problem (0 errors, 1 warning)\\n'",
        },
      }),
    })
    const result = await runCheckLocal(root, { steps: ['lint'] }, { budgetMs: 30_000 })
    if ('error' in result) throw new Error(result.error)
    expect(result.results[0].status).toBe('passed')
    expect(result.results[0].buildWarnings).toContain(
      'Hint: run `npx eslint --fix src` in the workspace to auto-fix import sort warnings.',
    )

    // Counterexample: non-autofixable warning emits no eslint --fix hint.
    const other = fixtureDir({
      'package.json': JSON.stringify({
        scripts: {
          lint: "printf '/app/src/b.ts\\n  5:1  warning  Missing return type  @typescript-eslint/explicit-function-return-type\\n\\n✖ 1 problem (0 errors, 1 warning)\\n'",
        },
      }),
    })
    const otherResult = await runCheckLocal(other, { steps: ['lint'] }, { budgetMs: 30_000 })
    if ('error' in otherResult) throw new Error(otherResult.error)
    expect(otherResult.results[0].buildWarnings?.join('\n') ?? '').not.toContain('eslint --fix')
  })

  it('keeps long static quality warnings untruncated in buildWarnings and persists them to step.logPath', async () => {
    const unusedPackages = [
      '@molecule/app-achievement-card-react',
      '@molecule/app-action-menu-react',
      '@molecule/app-activity-feed-react',
      '@molecule/app-keyboard-shortcuts',
      '@molecule/app-relative-time-react',
      '@molecule/app-clipboard',
      '@molecule/app-color-picker',
      '@molecule/app-command-palette',
      '@molecule/app-data-table',
      '@molecule/app-date-range-picker',
      '@molecule/app-file-upload',
      '@molecule/app-markdown-editor',
    ]
    const root = fixtureDir({
      'package.json': JSON.stringify({
        scripts: { lint: 'true' },
        dependencies: {
          '@molecule/app-ui': '1.0.0',
          ...Object.fromEntries(unusedPackages.map((name) => [name, '1.0.0'])),
        },
      }),
      'src/index.ts': "export * from '@molecule/app-ui'\n",
    })
    const result = await runCheckLocal(root, { steps: ['lint'] }, { budgetMs: 30_000 })
    if ('error' in result) throw new Error(result.error)
    const step = result.results[0]
    expect(step.status).toBe('passed')
    const unusedWarning = step.buildWarnings?.find((line) =>
      line.includes('never imported in this workspace'),
    )
    expect(unusedWarning).toBeDefined()
    expect(unusedWarning!.length).toBeGreaterThan(300)
    expect(unusedWarning).not.toContain('…')
    for (const pkg of [
      '@molecule/app-achievement-card-react',
      '@molecule/app-action-menu-react',
      '@molecule/app-activity-feed-react',
      '@molecule/app-keyboard-shortcuts',
      '@molecule/app-relative-time-react',
    ]) {
      expect(unusedWarning).toContain(pkg)
    }
    const persistedLog = readFileSync(step.logPath, 'utf8')
    expect(persistedLog).toContain('[molecule:quality:warning]')
    expect(persistedLog).toContain(unusedWarning!)
  })

  it('surfaces both ESLint and static quality warnings alongside errors when lint fails so callers fix both in one pass', async () => {
    const root = fixtureDir({
      'package.json': JSON.stringify({
        scripts: {
          lint: 'printf "%s\\n  1:1  error    Broken  no-undef\\n  6:1  warning  Missing return type on function  @typescript-eslint/explicit-function-return-type\\n" "$PWD/src/index.ts" && exit 1',
        },
        dependencies: {
          '@molecule/app-ui': '1.0.0',
          '@molecule/app-auth-ui-react': '1.0.0',
          '@molecule/app-oauth-buttons-react': '1.0.0',
          '@molecule/app-oauth-logos-react': '1.0.0',
        },
      }),
      'src/index.ts': "export * from '@molecule/app-ui'\n",
    })
    const result = await runCheckLocal(root, { steps: ['lint'] }, { budgetMs: 30_000 })
    if ('error' in result) throw new Error(result.error)
    const step = result.results[0]
    expect(step.status).toBe('failed')
    expect(step.buildWarnings?.some((line) => line.includes('@molecule/app-auth-ui-react'))).toBe(
      true,
    )
    expect(
      step.buildWarnings?.some((line) =>
        line.includes('@typescript-eslint/explicit-function-return-type'),
      ),
    ).toBe(true)
  })

  it('groups extracted errors by cause before applying MAX_REPORTED_ERRORS so distinct error codes surface together', () => {
    const errors = [
      'src/a.ts:1: TS2322 Type string is not assignable',
      'src/a.ts:2: TS2322 Type number is not assignable',
      'src/a.ts:3: TS2322 Type boolean is not assignable',
      'src/a.ts:4: TS2322 Type null is not assignable',
      'src/a.ts:5: TS2322 Type undefined is not assignable',
      'src/b.ts:10: TS2307 Cannot find module foo',
      'src/c.ts:4: TS2554 Expected 2 arguments',
    ]
    const selected = selectRepresentativeErrors(errors, 5)
    expect(selected).toHaveLength(5)
    expect(selected.some((e) => e.includes('TS2322'))).toBe(true)
    expect(selected.some((e) => e.includes('TS2307'))).toBe(true)
    expect(selected.some((e) => e.includes('TS2554'))).toBe(true)

    // Distinct TS2322 causes (e.g. aria-current vs IconName vs CardVariant) surface together.
    const sameCodeDistinctCauses = [
      "src/Header.tsx:10: TS2322 Types of property 'aria-current' are incompatible",
      "src/Header.tsx:11: TS2322 Types of property 'aria-current' are incompatible",
      "src/Header.tsx:12: TS2322 Types of property 'aria-current' are incompatible",
      "src/Header.tsx:13: TS2322 Types of property 'aria-current' are incompatible",
      "src/Header.tsx:14: TS2322 Types of property 'aria-current' are incompatible",
      "src/Home.tsx:22: TS2322 Type '\"pen\"' is not assignable to type 'IconName'",
      "src/Card.tsx:40: TS2322 Type '\"subtle\"' is not assignable to type 'CardVariant'",
    ]
    const distinct = selectRepresentativeErrors(sameCodeDistinctCauses, 5)
    expect(distinct.some((e) => e.includes('aria-current'))).toBe(true)
    expect(distinct.some((e) => e.includes('IconName'))).toBe(true)
    expect(distinct.some((e) => e.includes('CardVariant'))).toBe(true)
  })

  it('passes -- --fix to simple eslint scripts when fix=true and leaves compound scripts untouched', () => {
    const simple = planCheckSteps([pkg({ scripts: { lint: 'eslint --max-warnings 0 src' } })], {
      budgetMs: BUDGET,
      steps: ['lint'],
      fix: true,
    })
    expect(simple.steps[0].command).toBe('npm run --silent lint -- --fix')

    const compound = planCheckSteps(
      [pkg({ scripts: { lint: 'eslint src && prettier --check src' } })],
      { budgetMs: BUDGET, steps: ['lint'], fix: true },
    )
    expect(compound.steps[0].command).toBe('npm run --silent lint')
  })

  it('deduplicates build errors already reported by the matching typecheck step', async () => {
    const errCmd =
      "printf 'src/index.ts(12,5): error TS2322: Type string is not assignable to number\\n' && exit 1"
    const root = fixtureDir({
      'package.json': JSON.stringify({
        scripts: {
          typecheck: errCmd,
          build: errCmd,
        },
      }),
    })
    const result = await runCheckLocal(
      root,
      { steps: ['typecheck', 'build'] },
      { budgetMs: 30_000 },
    )
    if ('error' in result) throw new Error(result.error)
    const tc = result.results.find((r) => r.kind === 'typecheck')!
    const build = result.results.find((r) => r.kind === 'build')!
    expect(tc.errors[0]).toContain('TS2322')
    expect(build.errors).toEqual(['Same type errors as typecheck (fix typecheck first).'])
  })
})

describe('C# project checks', () => {
  it.each(['', 'api/'])('discovers a managed solution at %s and keeps React checks', (prefix) => {
    const root = fixtureDir({
      [prefix + 'Api.slnx']: '<Solution/>',
      [prefix + 'molecule.csharp.json']: '{}',
      ...(prefix
        ? {
            'package.json': JSON.stringify({ workspaces: ['app'] }),
            'app/package.json': JSON.stringify({
              scripts: { lint: 'eslint src', test: 'vitest run' },
            }),
          }
        : {}),
    })
    const { steps } = planCheckSteps(discoverPackages(root), {
      budgetMs: BUDGET,
      steps: ['lint', 'build', 'unit'],
    })
    expect(
      steps.filter((s) => s.dir === join(root, prefix ? 'api' : '.')).map((s) => s.command),
    ).toEqual([
      'dotnet format Api.slnx --verify-no-changes',
      'dotnet build Api.slnx -c Release -warnaserror',
      'dotnet test Api.slnx',
    ])
    if (prefix)
      expect(steps.filter((s) => s.dir === join(root, 'app')).map((s) => s.kind)).toEqual([
        'lint',
        'unit',
      ])
  })
})

describe('Ruby check discovery', () => {
  it('only plans Rails commands for a Molecule Gemfile', () => {
    const root = fixtureDir({ Gemfile: '', 'unrelated/Gemfile': '' })
    expect(discoverPackages(root)).toEqual([])
    writeFileSync(join(root, 'molecule.ruby.json'), '{}')
    const { steps } = planCheckSteps(discoverPackages(root), { budgetMs: BUDGET })
    expect(steps.map((step) => step.command)).toEqual([
      'bundle exec ruby -c config.ru',
      'bundle exec rubocop',
      'bundle exec ruby -r ./config/environment -e "Rails.application.eager_load!"',
      'bundle exec rspec',
    ])
  })

  it('checks both the React app and Rails API in a workspace', () => {
    const root = fixtureDir({
      'package.json': JSON.stringify({ private: true, workspaces: ['app'] }),
      'api/Gemfile': '',
      'api/molecule.ruby.json': '{}',
      'app/package.json': JSON.stringify({ scripts: { lint: 'eslint .', test: 'vitest run' } }),
    })
    const { steps } = planCheckSteps(discoverPackages(root), {
      budgetMs: BUDGET,
      steps: ['lint', 'unit'],
    })
    expect(steps.map((step) => step.name).sort()).toEqual([
      'lint (api)',
      'lint (app)',
      'unit (api)',
      'unit (app)',
    ])
  })
})

describe('e2e ordering and MLCL_CHECK_BUILT handoff', () => {
  it('runs e2e after both build and lint finish and sets MLCL_CHECK_BUILT=1 when build passed', async () => {
    const root = fixtureDir({
      'package.json': JSON.stringify({
        name: 'tmp-e2e-order',
        scripts: {
          build: "node -e \"require('node:fs').appendFileSync('order.log', 'build\\n')\"",
          lint: "node -e \"setTimeout(() => require('node:fs').appendFileSync('order.log', 'lint\\n'), 120)\"",
          'test:e2e':
            "node -e \"require('node:fs').appendFileSync('order.log', 'e2e:' + (process.env.MLCL_CHECK_BUILT || '0') + '\\n')\"",
        },
      }),
    })
    const res = await runCheckLocal(root, { steps: ['build', 'lint', 'e2e'] })
    expect('error' in res).toBe(false)
    if (!('error' in res)) {
      expect(res.ok).toBe(true)
    }
    const order = readFileSync(join(root, 'order.log'), 'utf8').trim().split('\n')
    expect(order[order.length - 1]).toBe('e2e:1')
    expect(order.slice(0, 2).sort()).toEqual(['build', 'lint'])
  })
})

describe('redundant tsc elimination and --fix lint ordering', () => {
  it('marks build as covering equivalent tsc typecheck only when provably identical', () => {
    // Positive cases: build runs equivalent tsc on the same tsconfig.json.
    expect(
      buildCoversTscTypecheck(
        pkg({ scripts: { build: 'tsc', typecheck: 'tsc --noEmit' }, hasTsconfig: true }),
        'typecheck',
      ),
    ).toBe(true)
    expect(
      buildCoversTscTypecheck(
        pkg({ scripts: { build: 'tsc && npm run db:verify', typecheck: 'tsc --noEmit' } }),
        'typecheck',
      ),
    ).toBe(true)
    expect(
      buildCoversTscTypecheck(
        pkg({ scripts: { build: 'tsc && vite build', typecheck: 'tsc --noEmit' } }),
        'typecheck',
      ),
    ).toBe(true)
    expect(
      buildCoversTscTypecheck(
        pkg({ scripts: { build: 'tsc --noEmit && vite build', typecheck: 'tsc --noEmit' } }),
        'typecheck',
      ),
    ).toBe(true)
    expect(
      buildCoversTscTypecheck(
        pkg({
          scripts: {
            build: 'tsc --noEmit && node scripts/prerender.mjs --build',
            typecheck: 'tsc --noEmit',
          },
        }),
        'typecheck',
      ),
    ).toBe(true)
    expect(
      buildCoversTscTypecheck(
        pkg({
          scripts: {
            build: './node_modules/.bin/tsc --noEmit && vite build',
            typecheck: 'tsc --noEmit',
          },
        }),
        'typecheck',
      ),
    ).toBe(true)
    expect(
      buildCoversTscTypecheck(pkg({ scripts: { build: 'tsc' }, hasTsconfig: true }), undefined),
    ).toBe(true)
    expect(
      buildCoversTscTypecheck(
        pkg({ scripts: { build: 'tsc -b' }, hasTsconfig: true, tsconfigReferences: true }),
        undefined,
      ),
    ).toBe(true)
    expect(
      buildCoversTscTypecheck(
        pkg({
          scripts: {
            build: 'npm run typecheck && esbuild src/index.ts',
            typecheck: 'tsc --noEmit',
          },
        }),
        'typecheck',
      ),
    ).toBe(true)

    // Conservative non-skip counterexamples: loosened/different flags, shell operators, or non-tsc builds.
    expect(
      buildCoversTscTypecheck(
        pkg({ scripts: { build: 'tsc --skipLibCheck', typecheck: 'tsc --noEmit' } }),
        'typecheck',
      ),
    ).toBe(false)
    expect(
      buildCoversTscTypecheck(
        pkg({ scripts: { build: 'tsc --noCheck', typecheck: 'tsc --noEmit' } }),
        'typecheck',
      ),
    ).toBe(false)
    expect(
      buildCoversTscTypecheck(
        pkg({ scripts: { build: 'tsc -p tsconfig.build.json', typecheck: 'tsc --noEmit' } }),
        'typecheck',
      ),
    ).toBe(false)
    expect(
      buildCoversTscTypecheck(
        pkg({ scripts: { build: 'tsc --project tsconfig.prod.json', typecheck: 'tsc --noEmit' } }),
        'typecheck',
      ),
    ).toBe(false)
    expect(
      buildCoversTscTypecheck(
        pkg({ scripts: { build: 'tsc || true', typecheck: 'tsc --noEmit' } }),
        'typecheck',
      ),
    ).toBe(false)
    expect(
      buildCoversTscTypecheck(
        pkg({ scripts: { build: 'tsc; vite build', typecheck: 'tsc --noEmit' } }),
        'typecheck',
      ),
    ).toBe(false)
    expect(
      buildCoversTscTypecheck(
        pkg({ scripts: { build: 'vite build', typecheck: 'tsc --noEmit' } }),
        'typecheck',
      ),
    ).toBe(false)
    expect(
      buildCoversTscTypecheck(
        pkg({ scripts: { build: 'tsc', typecheck: 'tsc --noEmit --strict' } }),
        'typecheck',
      ),
    ).toBe(false)
    expect(
      buildCoversTscTypecheck(
        pkg({ scripts: { build: 'tsc' }, hasTsconfig: true, tsconfigReferences: true }),
        undefined,
      ),
    ).toBe(false)
    expect(
      buildCoversTscTypecheck(
        pkg({
          scripts: { build: 'cd packages/widget && tsc --noEmit', typecheck: 'tsc --noEmit' },
        }),
        'typecheck',
      ),
    ).toBe(false)
    expect(
      buildCoversTscTypecheck(
        pkg({
          scripts: { build: 'echo ok # && tsc --noEmit', typecheck: 'tsc --noEmit' },
        }),
        'typecheck',
      ),
    ).toBe(false)
    expect(
      buildCoversTscTypecheck(
        pkg({
          scripts: {
            build: 'tsc -p tsconfig.build.json && vite build',
            typecheck: 'tsc --noEmit',
          },
        }),
        'typecheck',
      ),
    ).toBe(false)
    expect(
      buildCoversTscTypecheck(
        pkg({
          scripts: {
            build: '(cd sub && tsc --noEmit) && vite build',
            typecheck: 'tsc --noEmit',
          },
        }),
        'typecheck',
      ),
    ).toBe(false)
    expect(
      buildCoversTscTypecheck(
        pkg({
          scripts: {
            build: 'pushd packages/widget && tsc --noEmit && popd',
            typecheck: 'tsc --noEmit',
          },
        }),
        'typecheck',
      ),
    ).toBe(false)
    expect(
      buildCoversTscTypecheck(
        pkg({
          scripts: { build: 'tsc -b && vite build', typecheck: 'tsc --noEmit' },
        }),
        'typecheck',
      ),
    ).toBe(false)
    expect(
      buildCoversTscTypecheck(
        pkg({
          scripts: { build: 'echo ok & tsc --noEmit', typecheck: 'tsc --noEmit' },
        }),
        'typecheck',
      ),
    ).toBe(false)

    // When buildStepCommand strips leading `tsc --noEmit && `, build no longer runs tsc.
    const strippedPlan = planCheckSteps(
      [
        pkg({
          scripts: { build: 'tsc --noEmit && vite build', typecheck: 'tsc --noEmit' },
          hasTsconfig: true,
        }),
      ],
      { budgetMs: BUDGET, steps: ['typecheck', 'build'] },
    )
    const strippedBuild = strippedPlan.steps.find((s) => s.kind === 'build')
    expect(
      strippedBuild && 'typecheckFromBuild' in strippedBuild
        ? strippedBuild.typecheckFromBuild
        : undefined,
    ).toBeUndefined()
  })

  it('skips duplicate tsc when build passes with equivalent tsc, runs fallback on build failure, and runs both on non-equivalent flags', async () => {
    const makeTscFixture = (scripts: Record<string, string>): string => {
      const root = fixtureDir({
        'package.json': JSON.stringify({ name: 'tsc-dedupe', scripts }),
        'tsconfig.json': '{}\n',
        'node_modules/.bin/tsc': [
          '#!/bin/sh',
          'printf "tsc %s\\n" "$*" >> tsc-calls.log',
          'exit 0',
        ].join('\n'),
      })
      chmodSync(join(root, 'node_modules', '.bin', 'tsc'), 0o755)
      return root
    }

    // 1. Equivalent build ("tsc") + typecheck ("tsc --noEmit") -> tsc runs ONCE, typecheck credited!
    const skipRoot = makeTscFixture({ typecheck: 'tsc --noEmit', build: 'tsc' })
    const progressEvents: string[] = []
    const skipRes = await runCheckLocal(
      skipRoot,
      { steps: ['typecheck', 'build'] },
      {
        budgetMs: 30_000,
        onProgress: (ev) => {
          if (ev.type !== 'note') progressEvents.push(`${ev.type} ${ev.step.kind}`)
        },
      },
    )
    if ('error' in skipRes) throw new Error(skipRes.error)
    expect(skipRes.ok).toBe(true)
    const calls = readFileSync(join(skipRoot, 'tsc-calls.log'), 'utf8').trim().split('\n')
    expect(calls).toHaveLength(1)
    const tc = skipRes.results.find((r) => r.kind === 'typecheck')!
    expect(tc.status).toBe('passed')
    expect(tc.durationMs).toBe(0)
    expect(tc.summary).toBe('completed by the build')
    expect(progressEvents.filter((e) => e === 'start typecheck')).toHaveLength(1)
    expect(progressEvents.filter((e) => e === 'finish typecheck')).toHaveLength(1)

    // 2. Build fails after/before tsc -> typecheck is NOT falsely credited and still runs!
    const failBuildRoot = makeTscFixture({
      typecheck: 'tsc --noEmit',
      build: 'tsc && exit 2',
    })
    const failRes = await runCheckLocal(
      failBuildRoot,
      { steps: ['typecheck', 'build'] },
      { budgetMs: 30_000 },
    )
    if ('error' in failRes) throw new Error(failRes.error)
    expect(failRes.ok).toBe(false)
    expect(failRes.results.find((r) => r.kind === 'build')?.status).toBe('failed')
    expect(failRes.results.find((r) => r.kind === 'typecheck')?.status).toBe('passed')
    expect(
      readFileSync(join(failBuildRoot, 'tsc-calls.log'), 'utf8').trim().split('\n'),
    ).toHaveLength(2)

    // 3. Counterexample: build loosens checking with --skipLibCheck -> BOTH run (2 tsc calls).
    const looseRoot = makeTscFixture({
      typecheck: 'tsc --noEmit',
      build: 'tsc --skipLibCheck',
    })
    const looseRes = await runCheckLocal(
      looseRoot,
      { steps: ['typecheck', 'build'] },
      { budgetMs: 30_000 },
    )
    if ('error' in looseRes) throw new Error(looseRes.error)
    expect(looseRes.ok).toBe(true)
    expect(readFileSync(join(looseRoot, 'tsc-calls.log'), 'utf8').trim().split('\n')).toHaveLength(
      2,
    )
  })

  it('finishes mutating eslint --fix before starting build/typecheck in the same workspace', async () => {
    const root = fixtureDir({
      'package.json': JSON.stringify({
        name: 'fix-order',
        scripts: {
          lint: 'eslint src',
          build:
            "node -e \"require('node:fs').appendFileSync('events.log', 'build:' + require('node:fs').readFileSync('src/a.ts','utf8').trim() + '\\n')\"",
          typecheck:
            "node -e \"require('node:fs').appendFileSync('events.log', 'typecheck:' + require('node:fs').readFileSync('src/a.ts','utf8').trim() + '\\n')\"",
        },
      }),
      'src/a.ts': 'unfixed\n',
      'node_modules/.bin/eslint': [
        '#!/bin/sh',
        'sleep 0.1',
        'printf "fixed\\n" > src/a.ts',
        'printf "lint-done\\n" >> events.log',
        'exit 0',
      ].join('\n'),
    })
    chmodSync(join(root, 'node_modules', '.bin', 'eslint'), 0o755)
    const res = await runCheckLocal(
      root,
      { steps: ['lint', 'typecheck', 'build'], fix: true },
      { budgetMs: 30_000 },
    )
    if ('error' in res) throw new Error(res.error)
    expect(res.ok).toBe(true)
    const lines = readFileSync(join(root, 'events.log'), 'utf8').trim().split('\n')
    expect(lines[0]).toBe('lint-done')
    expect(lines.slice(1).sort()).toEqual(['build:fixed', 'typecheck:fixed'])
  })

  it('serializes npm run lint ahead of build, typecheck, and unit when package.json lint script itself passes --fix or --write', async () => {
    const root = fixtureDir({
      'package.json': JSON.stringify({
        name: 'script-fix-order',
        scripts: {
          lint: 'eslint src/ --fix',
          build:
            "node -e \"require('node:fs').appendFileSync('events.log', 'build:' + require('node:fs').readFileSync('src/a.ts','utf8').trim() + '\\n')\"",
          typecheck:
            "node -e \"require('node:fs').appendFileSync('events.log', 'typecheck:' + require('node:fs').readFileSync('src/a.ts','utf8').trim() + '\\n')\"",
          test: "node -e \"require('node:fs').appendFileSync('events.log', 'unit:' + require('node:fs').readFileSync('src/a.ts','utf8').trim() + '\\n')\"",
        },
      }),
      'src/a.ts': 'unfixed\n',
      'node_modules/.bin/eslint': [
        '#!/bin/sh',
        'sleep 0.1',
        'printf "fixed\\n" > src/a.ts',
        'printf "lint-done\\n" >> events.log',
        'exit 0',
      ].join('\n'),
    })
    chmodSync(join(root, 'node_modules', '.bin', 'eslint'), 0o755)
    // Note: fix is NOT passed on CLI; mutation lives inside package.json scripts.lint.
    const res = await runCheckLocal(
      root,
      { steps: ['lint', 'typecheck', 'build', 'unit'] },
      { budgetMs: 30_000 },
    )
    if ('error' in res) throw new Error(res.error)
    expect(res.ok).toBe(true)
    const lines = readFileSync(join(root, 'events.log'), 'utf8').trim().split('\n')
    expect(lines[0]).toBe('lint-done')
    expect(lines.slice(1).sort()).toEqual(['build:fixed', 'typecheck:fixed', 'unit:fixed'])

    // Verify workspace-targeted `npm --workspace app run lint` detects `--write` and ignores `--fix-dry-run`.
    const wsRoot = fixtureDir({
      'package.json': JSON.stringify({ name: 'ws-root', workspaces: ['app', 'api'] }),
      'app/package.json': JSON.stringify({
        name: 'ws-app',
        scripts: { lint: 'prettier --write src/' },
      }),
      'api/package.json': JSON.stringify({
        name: 'ws-api',
        scripts: { lint: 'eslint src/ --fix-dry-run' },
      }),
    })
    expect(mutatingLintDirs('npm --workspace app run lint', wsRoot)).toEqual(
      expect.arrayContaining([wsRoot, join(wsRoot, 'app')]),
    )
    expect(mutatingLintDirs('npm --workspace api run lint', wsRoot)).toEqual([])
  })

  it('executes vitest without running playwright when scripts.test chains vitest run && playwright test', async () => {
    const root = fixtureDir({
      'package.json': JSON.stringify({
        name: 'combined-unit-e2e',
        scripts: { test: 'vitest run && playwright test' },
      }),
      'node_modules/.bin/vitest': [
        '#!/bin/sh',
        'printf "vitest:%s\\n" "$*" >> runner.log',
        'exit 0',
      ].join('\n'),
      'node_modules/.bin/playwright': [
        '#!/bin/sh',
        'printf "playwright:%s\\n" "$*" >> runner.log',
        'exit 1',
      ].join('\n'),
    })
    chmodSync(join(root, 'node_modules', '.bin', 'vitest'), 0o755)
    chmodSync(join(root, 'node_modules', '.bin', 'playwright'), 0o755)

    const res = await runCheckLocal(root, { steps: ['unit'] }, { budgetMs: 30_000 })
    if ('error' in res) throw new Error(res.error)
    expect(res.ok).toBe(true)
    expect(res.results).toHaveLength(1)
    expect(res.results[0].kind).toBe('unit')
    expect(res.results[0].status).toBe('passed')
    expect(readFileSync(join(root, 'runner.log'), 'utf8').trim()).toBe('vitest:run')
  })

  it('includes a precise rerun recommendation derived strictly from failed steps without em-dashes', () => {
    const mk = (
      kind: CheckStepResult['kind'],
      status: CheckStepResult['status'],
      errors: string[] = [],
    ): CheckStepResult => ({
      kind,
      name: `${kind} (app)`,
      status,
      durationMs: 500,
      errors,
      errorTotal: errors.length,
      logPath: `/tmp/${kind}.log`,
    })

    const onlyLintFailed = [
      mk('typecheck', 'passed'),
      mk('lint', 'failed', ['src/App.tsx:1: quality issue']),
      mk('build', 'passed'),
      mk('unit', 'passed'),
    ]
    expect(recommendedRerunSteps(onlyLintFailed)).toEqual(['lint'])
    const lintReport = formatCheckReport(onlyLintFailed, 2500)
    expect(lintReport).toContain('Rerun only failed steps:')
    expect(lintReport).toContain('--steps lint')
    expect(lintReport).toContain('steps: "lint"')
    expect(formatRerunRecommendation(onlyLintFailed)).not.toContain('\u2014')

    const multiFailed = [
      mk('typecheck', 'failed', ['src/a.ts:1: TS2322']),
      mk('lint', 'passed'),
      mk('build', 'failed', ['build error']),
      mk('unit', 'passed'),
    ]
    expect(recommendedRerunSteps(multiFailed)).toEqual(['typecheck', 'build'])
    const multiReport = formatCheckReport(multiFailed, 4000)
    expect(multiReport).toContain('--steps typecheck,build')
    expect(multiReport).toContain('steps: "typecheck,build"')

    const allPassed = [mk('typecheck', 'passed'), mk('lint', 'passed'), mk('build', 'passed')]
    expect(recommendedRerunSteps(allPassed)).toEqual([])
    expect(formatRerunRecommendation(allPassed)).toBeNull()
    expect(formatCheckReport(allPassed, 1200)).not.toContain('Rerun')
  })

  it('returns compact actionable Playwright launch diagnostics instead of dumping multi-KB raw logs', () => {
    const multiKbMissingLibs = [
      '  1) [chromium] › e2e/smoke.spec.ts:10:1 › renders',
      '    Error: browserType.launch: Target page, context or browser has been closed',
      '    Browser logs:',
      '    <launching> /cache/ms-playwright/chromium_headless_shell-1248/chrome --flag ' +
        'a'.repeat(3000),
      '    chrome-headless-shell: error while loading shared libraries: libnspr4.so: cannot open shared object file: No such file or directory',
      '    at /proj/e2e/smoke.spec.ts:10:1',
      '  1 failed',
    ].join('\n')

    const libDiag = diagnosePlaywrightLaunchFailure(multiKbMissingLibs)
    expect(libDiag?.kind).toBe('missing-libs')
    expect(libDiag?.missingLibs).toEqual(['libnspr4.so'])
    expect(libDiag?.diagnostic).not.toContain('\u2014')

    const libExtracted = extractStepErrors('e2e', multiKbMissingLibs, '/proj', '/proj', true)
    expect(libExtracted.errors).toHaveLength(1)
    expect(libExtracted.errors[0]).toContain('libnspr4.so')
    expect(libExtracted.errors[0]).toContain('npx playwright install-deps chromium')
    expect(libExtracted.errors[0]!.length).toBeLessThan(320)
    expect(libExtracted.summary).toBe('1 failed')

    const multiKbMissingBinary = [
      '  1) [chromium] › e2e/smoke.spec.ts:10:1 › renders',
      "    Error: browserType.launch: Executable doesn't exist at /cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell",
      '    ╔' + '═'.repeat(80) + '╗',
      '    ║ Looks like Playwright Test or Playwright was just installed or updated. ' +
        ' '.repeat(3000),
      '    ╚' + '═'.repeat(80) + '╝',
      '  1 failed',
    ].join('\n')

    const binDiag = diagnosePlaywrightLaunchFailure(multiKbMissingBinary)
    expect(binDiag?.kind).toBe('missing-binary')
    expect(binDiag?.fixCommand).toBe('npx playwright install --only-shell chromium')
    expect(binDiag?.diagnostic).not.toContain('\u2014')

    const binExtracted = extractStepErrors('e2e', multiKbMissingBinary, '/proj', '/proj', true)
    expect(binExtracted.errors).toHaveLength(1)
    expect(binExtracted.errors[0]).toContain("Executable doesn't exist")
    expect(binExtracted.errors[0]).toContain('npx playwright install --only-shell chromium')
    expect(binExtracted.errors[0]!.length).toBeLessThan(320)
  })

  it('Wave 24: collapses 34 KB unit/ldd browser shared-lib errors and surfaces browser readiness on standard build checks with full log path', async () => {
    // 1. `ldd` missing shared-lib lines + >4 libs summarize concisely with zero em-dashes.
    const lddOutput = [
      '\tlinux-vdso.so.1 (0x00007fff)',
      '\tlibnspr4.so => not found',
      '\tlibnss3.so => not found',
      '\tlibnssutil3.so => not found',
      '\tlibgbm.so.1 => not found',
      '\tlibasound.so.2 => not found',
    ].join('\n')
    const lddDiag = diagnosePlaywrightLaunchFailure(lddOutput, { stepKind: 'unit' })
    expect(lddDiag?.kind).toBe('missing-libs')
    expect(lddDiag?.missingLibs).toEqual([
      'libnspr4.so',
      'libnss3.so',
      'libnssutil3.so',
      'libgbm.so.1',
      'libasound.so.2',
    ])
    expect(lddDiag?.diagnostic).toContain('libnspr4.so')
    expect(lddDiag?.diagnostic).toContain('+1 more')
    expect(lddDiag?.diagnostic).toContain(
      'bash -c \'( npx playwright install-deps chromium ) >/tmp/pw-install.log 2>&1 || { rc=$?; tail -n 40 /tmp/pw-install.log; exit "$rc"; }\'',
    )
    expect(lddDiag?.diagnostic).not.toContain('\u2014')

    // 2. Unit-step browser tests (e.g. vitest launching Chromium directly) collapse 34 KB logs into 1 line.
    const thirtyFourKbUnitFailure = [
      ' FAIL  src/__tests__/browser.test.ts > renders layout',
      'Error: browserType.launch: Target page, context or browser has been closed',
      'Browser logs:',
      '<launching> /ms-playwright/chromium/chrome --flag ' + 'x'.repeat(34_000),
      'chrome-headless-shell: error while loading shared libraries: libnspr4.so: cannot open shared object file: No such file or directory',
      ' Tests  1 failed (1)',
    ].join('\n')
    const unitExtracted = extractStepErrors('unit', thirtyFourKbUnitFailure, '/proj', '/proj', true)
    expect(unitExtracted.errors).toHaveLength(1)
    expect(unitExtracted.errors[0]).toContain('libnspr4.so')
    expect(unitExtracted.errors[0]).toContain('npx playwright install-deps chromium')
    expect(unitExtracted.errors[0]!.length).toBeLessThan(320)
    expect(unitExtracted.errors[0]).not.toContain('\u2014')
    expect(unitExtracted.summary).toBe('Tests 1 failed (1)')

    // 3. Standalone Playwright project (no `@molecule/app-e2e-playwright` bond) probes shared libs cleanly.
    const standaloneRoot = fixtureDir({
      'package.json': JSON.stringify({
        name: 'static-pw-fixture',
        devDependencies: { playwright: '1.52.0' },
        scripts: { build: 'node -e "process.exit(0)"' },
      }),
    })
    const standaloneRes = await preflightPlaywrightReadiness(
      standaloneRoot,
      { dir: standaloneRoot },
      new AbortController().signal,
      () => {},
      {
        autoInstall: false,
        probeStandalone: async (browser) => ({
          ready: false,
          browser,
          missingLibs: ['libnspr4.so', 'libnss3.so'],
          fixCommand: `npx playwright install-deps ${browser}`,
          error: lddOutput,
          summary: `Playwright ${browser} missing shared libraries.`,
        }),
      },
    )
    expect(standaloneRes?.ok).toBe(false)
    if (standaloneRes && !standaloneRes.ok) {
      expect(standaloneRes.reason).toBe('missing-libs')
      expect(standaloneRes.missingLibs).toEqual([
        'libnspr4.so',
        'libnss3.so',
        'libnssutil3.so',
        'libgbm.so.1',
        'libasound.so.2',
      ])
      expect(standaloneRes.diagnostic).toContain('libnspr4.so, libnss3.so')
      expect(standaloneRes.diagnostic).toContain('npx playwright install-deps chromium')
      expect(standaloneRes.diagnostic).not.toContain('\u2014')
    }

    // 4. Standard `build` check on a Playwright project with missing shared libs stays `ok: true`,
    //    writes full details to `browser-readiness.log`, and surfaces ONE concise actionable warning.
    const esmBondPkg = JSON.stringify({
      name: '@molecule/app-e2e-playwright',
      version: '1.1.2',
      type: 'module',
      exports: { '.': { import: './dist/index.js' } },
    })
    const standardCheckRoot = fixtureDir({
      'package.json': JSON.stringify({
        name: 'blog-readiness-fixture',
        devDependencies: { '@molecule/app-e2e-playwright': '1.1.2' },
        scripts: { build: 'node -e "process.exit(0)"' },
      }),
      'node_modules/@molecule/app-e2e-playwright/package.json': esmBondPkg,
      'node_modules/@molecule/app-e2e-playwright/dist/index.js': `
        export async function checkBrowserReady() {
          return {
            ready: false,
            browser: 'chromium',
            missingLibs: ['libnspr4.so'],
            fixCommand: 'npx playwright install-deps chromium',
            error: ${JSON.stringify('verbose apt/ldd detail:\n' + 'y'.repeat(10_000))},
            summary: 'Missing libnspr4.so',
          }
        }
      `,
    })
    const standardRes = await runCheckLocal(
      standardCheckRoot,
      { steps: ['build'] },
      { budgetMs: 30_000 },
    )
    if ('error' in standardRes) throw new Error(standardRes.error)
    expect(standardRes.ok).toBe(true)
    const buildStep = standardRes.results.find((r) => r.kind === 'build')
    expect(buildStep?.buildWarnings).toHaveLength(1)
    const advisory = buildStep!.buildWarnings![0]!
    expect(advisory).toContain('Browser readiness:')
    expect(advisory).toContain('libnspr4.so')
    expect(advisory).toContain('npx playwright install-deps chromium')
    expect(advisory).toContain('browser-readiness.log')
    expect(advisory.length).toBeLessThan(450)
    expect(advisory).not.toContain('\u2014')
    const savedLog = readFileSync(
      join(standardCheckRoot, 'node_modules', '.cache', 'mlcl-check', 'browser-readiness.log'),
      'utf8',
    )
    expect(savedLog).toContain('libnspr4.so')
    expect(savedLog).toContain('truncated')
  })

  it('treats uncertain standalone Chromium executable resolution as inconclusive and never collapses unrelated native/SQLite shared-lib errors into Chromium install advice', async () => {
    // 1. Standalone Playwright headless-shell-only install: `chromium.executablePath()` points to
    //    an absent full chromium binary while a headless-shell binary exists alongside it.
    //    Preflight MUST return null (inconclusive) so normal runner execution and recovery run.
    const headlessShellRoot = fixtureDir({
      'package.json': JSON.stringify({
        name: 'headless-shell-only-fixture',
        devDependencies: { playwright: '1.64.1' },
        scripts: { 'test:e2e': 'node -e "process.exit(0)"' },
      }),
      'cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell': '#!/bin/sh\n',
      'node_modules/playwright/package.json': JSON.stringify({
        name: 'playwright',
        main: './index.cjs',
      }),
      'node_modules/playwright/index.cjs': `
        const path = require('node:path')
        module.exports = {
          chromium: {
            executablePath: () => path.join(__dirname, '..', '..', 'cache', 'ms-playwright', 'chromium-1248', 'chrome-linux64', 'chrome'),
          },
        }
      `,
    })
    const headlessShellPreflight = await preflightPlaywrightReadiness(
      headlessShellRoot,
      { dir: headlessShellRoot },
      new AbortController().signal,
      () => {},
      { autoInstall: false },
    )
    expect(headlessShellPreflight).toBeNull()

    // Explicit standalone missing-binary probe also stays inconclusive so runner + install recovery run.
    const standaloneMissingBin = await preflightPlaywrightReadiness(
      headlessShellRoot,
      { dir: headlessShellRoot },
      new AbortController().signal,
      () => {},
      {
        autoInstall: false,
        probeStandalone: async (browser) => ({
          ready: false,
          browser,
          fixCommand: `npx playwright install ${browser}`,
          error: `Executable doesn't exist at /cache/ms-playwright/${browser}-1248/chrome`,
          summary: `Playwright ${browser} executable is not installed.`,
        }),
      },
    )
    expect(standaloneMissingBin).toBeNull()

    // 2. Unrelated native SQLite shared-library failure alongside a test assertion failure MUST NOT
    //    be collapsed into Playwright/Chromium `install-deps` advice.
    const sqliteWithAssertionUnitLog = [
      ' FAIL  src/__tests__/db.test.ts > queries articles',
      'Error: dlopen failed: error while loading shared libraries: libsqlite3.so.0: cannot open shared object file: No such file or directory',
      ' FAIL  src/__tests__/auth.test.ts > rejects expired session',
      'AssertionError: expected 200 to be 401',
      ' ❯ src/__tests__/auth.test.ts:18:24',
      ' Tests  2 failed (2)',
    ].join('\n')
    expect(
      diagnosePlaywrightLaunchFailure(sqliteWithAssertionUnitLog, { stepKind: 'unit' }),
    ).toBeNull()
    const unitErrors = extractStepErrors('unit', sqliteWithAssertionUnitLog, '/proj', '/proj', true)
    expect(unitErrors.errors.join('\n')).not.toContain('playwright install-deps')
    expect(unitErrors.errors.join('\n')).toContain('expected 200 to be 401')

    // Even inside an e2e step log mentioning `[chromium]`, a missing SQLite library + assertion
    // failure (without a browser launch failure) must not collapse into Chromium advice.
    const sqliteWithAssertionE2eLog = [
      '  1) [chromium] › e2e/smoke.spec.ts:12:1 › loads articles',
      '    node: error while loading shared libraries: libsqlite3.so.0: cannot open shared object file: No such file or directory',
      '    Error: expect(received).toBe(expected) // expected 200 to be 201',
      '  1 failed',
    ].join('\n')
    expect(
      diagnosePlaywrightLaunchFailure(sqliteWithAssertionE2eLog, { stepKind: 'e2e' }),
    ).toBeNull()
    const e2eErrors = extractStepErrors('e2e', sqliteWithAssertionE2eLog, '/proj', '/proj', true)
    expect(e2eErrors.errors.join('\n')).not.toContain('playwright install-deps')

    // Pure `ldd` output for a non-browser SQLite native library also returns null.
    const sqliteLdd = ['\tlinux-vdso.so.1 (0x00007fff)', '\tlibsqlite3.so.0 => not found'].join(
      '\n',
    )
    expect(diagnosePlaywrightLaunchFailure(sqliteLdd, { stepKind: 'unit' })).toBeNull()

    // 3. Playwright project label `[chromium]` followed by an unrelated native shared-lib error
    //    (e.g. ImageMagick `libMagickCore.so`) + test assertion failure MUST NOT be misclassified
    //    as a Chromium launch failure and MUST preserve the assertion failure!
    const imageMagickSameLineE2eLog = [
      '  1) [chromium] › e2e/media.spec.ts:14:1 › converts image: convert: error while loading shared libraries: libMagickCore.so.7: cannot open shared object file: No such file or directory',
      '    Error: expect(received).toBe(expected) // expected 200 to be 201',
      '  1 failed',
    ].join('\n')
    expect(
      diagnosePlaywrightLaunchFailure(imageMagickSameLineE2eLog, { stepKind: 'e2e' }),
    ).toBeNull()
    const imageMagickMultiLineE2eLog = [
      '  1) [chromium] › e2e/media.spec.ts:14:1 › converts uploaded thumbnail',
      '    convert: error while loading shared libraries: libMagickCore.so.7: cannot open shared object file: No such file or directory',
      '    Error: expect(received).toBe(expected) // expected 500 to be 200',
      '  1 failed',
    ].join('\n')
    expect(
      diagnosePlaywrightLaunchFailure(imageMagickMultiLineE2eLog, { stepKind: 'e2e' }),
    ).toBeNull()
    expect(
      diagnosePlaywrightLaunchFailure(
        'Error: Failed to launch imagemagick: error while loading shared libraries: libMagickCore.so.7: cannot open shared object file',
        { stepKind: 'e2e' },
      ),
    ).toBeNull()
    const imageMagickExtracted = extractStepErrors(
      'e2e',
      imageMagickMultiLineE2eLog,
      '/proj',
      '/proj',
      true,
    )
    expect(imageMagickExtracted.errors.join('\n')).not.toContain('playwright install-deps')
    expect(imageMagickExtracted.errors.join('\n')).toContain('expected 500 to be 200')

    // 4. Even when a REAL browser launch shared-lib failure occurs alongside another test's
    //    assertion failure, extractStepErrors MUST keep BOTH the concise launch diagnostic AND
    //    the accompanying test assertion failure (never suppressing accompanying assertions!).
    const mixedE2eLog = [
      '  1) [chromium] › e2e/browser.spec.ts:8:1 › launches page',
      '    Error: browserType.launch: Target page, context or browser has been closed',
      '    Browser logs:',
      '    <launching> /cache/ms-playwright/chromium_headless_shell-1248/chrome',
      '    chrome-headless-shell: error while loading shared libraries: libnspr4.so: cannot open shared object file: No such file or directory',
      '  2) [chromium] › e2e/api.spec.ts:22:1 › rejects invalid payload',
      '    Error: expect(received).toBe(expected) // expected 500 to be 400',
      '  2 failed',
    ].join('\n')
    const mixedE2eExtracted = extractStepErrors('e2e', mixedE2eLog, '/proj', '/proj', true)
    expect(mixedE2eExtracted.errors.join('\n')).toContain('libnspr4.so')
    expect(mixedE2eExtracted.errors.join('\n')).toContain('npx playwright install-deps chromium')
    expect(mixedE2eExtracted.errors.join('\n')).toContain('expected 500 to be 400')
    expect(mixedE2eExtracted.summary).toBe('2 failed')

    const mixedUnitLog = [
      ' FAIL  src/__tests__/browser.test.ts > opens headless browser',
      'Error: browserType.launch: Target page, context or browser has been closed',
      'Browser logs:',
      '<launching> /ms-playwright/chromium/chrome',
      'chrome-headless-shell: error while loading shared libraries: libgbm.so.1: cannot open shared object file: No such file or directory',
      ' FAIL  src/__tests__/auth.test.ts > enforces token expiry',
      'AssertionError: expected 200 to be 401',
      ' ❯ src/__tests__/auth.test.ts:19:14',
      ' Tests  2 failed (2)',
    ].join('\n')
    const mixedUnitExtracted = extractStepErrors('unit', mixedUnitLog, '/proj', '/proj', true)
    expect(mixedUnitExtracted.errors.join('\n')).toContain('libgbm.so.1')
    expect(mixedUnitExtracted.errors.join('\n')).toContain('expected 200 to be 401')
    expect(mixedUnitExtracted.summary).toBe('Tests 2 failed (2)')

    // 5. Non-browser binary (ImageMagick `convert`) missing `libX11.so.6` must NOT trigger
    //    Chromium installation advice and must NOT suppress the actual loader error, even when
    //    prefixed with `Error: Failed to launch convert:`!
    for (const errLine of [
      '    Error: convert: error while loading shared libraries: libX11.so.6: cannot open shared object file: No such file or directory',
      '    Error: Failed to launch convert: error while loading shared libraries: libX11.so.6: cannot open shared object file: No such file or directory',
    ]) {
      const imageMagickX11Log = [
        '  1) [chromium] › e2e/media.spec.ts:12:1 › renders thumbnail',
        errLine,
        '  1 failed',
      ].join('\n')
      expect(
        diagnosePlaywrightLaunchFailure(imageMagickX11Log, { stepKind: 'e2e' }),
        errLine,
      ).toBeNull()
      const imageMagickX11Extracted = extractStepErrors(
        'e2e',
        imageMagickX11Log,
        '/proj',
        '/proj',
        true,
      )
      expect(imageMagickX11Extracted.errors.join('\n'), errLine).not.toContain(
        'playwright install-deps',
      )
      expect(imageMagickX11Extracted.errors.join('\n'), errLine).toContain('libX11.so.6')
    }

    // 6. Mixed non-browser loader error + missing Playwright executable must report the missing
    //    executable (`playwright install`), NOT misclassify as `install-deps`, and preserve the
    //    non-browser loader failure.
    const mixedNonBrowserAndMissingBin = [
      '  1) [chromium] › e2e/media.spec.ts:12:1 › renders playwright install-deps instructions',
      '    Error: convert: error while loading shared libraries: libX11.so.6: cannot open shared object file: No such file or directory',
      '  2) [chromium] › e2e/home.spec.ts:5:1 › loads home',
      "    Error: browserType.launch: Executable doesn't exist at /cache/ms-playwright/chromium-1248/chrome-linux/chrome",
      '  2 failed',
    ].join('\n')
    const mixedDiag = diagnosePlaywrightLaunchFailure(mixedNonBrowserAndMissingBin, {
      stepKind: 'e2e',
    })
    expect(mixedDiag?.kind).toBe('missing-binary')
    expect(mixedDiag?.fixCommand).toContain('playwright install')
    expect(mixedDiag?.fixCommand).not.toContain('install-deps')
    const mixedBinExtracted = extractStepErrors(
      'e2e',
      mixedNonBrowserAndMissingBin,
      '/proj',
      '/proj',
      true,
    )
    expect(mixedBinExtracted.errors.join('\n')).toContain('playwright install')
    expect(mixedBinExtracted.errors.join('\n')).toContain('libX11.so.6')
  })

  it('preserves full multi-sentence ESLint remediation guidance above 300 chars when a rule id is present', () => {
    const rule = 'molecule-local/no-vacuous-optional-chain-assertion'
    const message =
      '`login.body.user?.id` and `signedUp.user?.id` both read undefined when `login.body.user` and `signedUp.user` are missing, so `.toBe(signedUp.user?.id)` passes when neither exists. Assert one of them first (`expect(signedUp.user).not.toBeNull()` for `T | null`, `.toBeDefined()` for `T | undefined`), then read it with `!.` or `.`.'
    expect(message.length).toBeGreaterThan(300)
    const rawLog = [
      '/proj/api/src/__tests__/records.test.ts',
      `  50:5  error  ${message}  ${rule}`,
      '',
      '✖ 1 problem (1 error, 0 warnings)',
    ].join('\n')
    const extracted = extractStepErrors('lint', rawLog, '/proj', '/proj/api', true)
    expect(extracted.errors).toHaveLength(1)
    expect(extracted.errors[0]).toContain('then read it with `!.` or `.`.')
    expect(extracted.errors[0]).toContain(`(${rule})`)
  })
})

describe('Wave 26 P1.4: browser readiness preflight, version/revision resolution, and quiet no-sudo remediation', () => {
  function makePlaywrightProject(
    options: {
      version?: string
      revision?: string
      cachedRevision?: string
      createBinary?: boolean
    } = {},
  ): { root: string; browsersPath: string; expectedExec: string; cliPath: string } {
    const version = options.version ?? '1.64.1'
    const revision = options.revision ?? '1248'
    const cachedRevision = options.cachedRevision ?? revision
    const root = mkdtempSync(join(tmpdir(), 'mlcl-browser-preflight-'))
    dirs.push(root)
    const browsersPath = join(root, 'pw-cache')
    const cachedExec = join(
      browsersPath,
      `chromium_headless_shell-${cachedRevision}`,
      'chrome-headless-shell-linux64',
      'chrome-headless-shell',
    )
    const expectedExec = join(
      browsersPath,
      `chromium_headless_shell-${revision}`,
      'chrome-headless-shell-linux64',
      'chrome-headless-shell',
    )
    const coreDir = join(root, 'node_modules', 'playwright-core')
    const cliPath = join(coreDir, 'cli.js')
    mkdirSync(coreDir, { recursive: true })
    writeFileSync(
      join(root, 'package.json'),
      JSON.stringify({
        name: 'pw-preflight-project',
        devDependencies: { 'playwright-core': version },
      }),
    )
    writeFileSync(
      join(coreDir, 'package.json'),
      JSON.stringify({ name: 'playwright-core', version, main: './index.cjs' }),
    )
    writeFileSync(
      join(coreDir, 'browsers.json'),
      JSON.stringify({
        browsers: [
          { name: 'chromium', revision },
          { name: 'chromium-headless-shell', revision },
        ],
      }),
    )
    writeFileSync(cliPath, 'process.exit(0);\n')
    writeFileSync(
      join(coreDir, 'index.cjs'),
      `module.exports = { chromium: { executablePath: () => ${JSON.stringify(expectedExec)} } };\n`,
    )
    if (options.createBinary !== false) {
      mkdirSync(dirname(cachedExec), { recursive: true })
      writeFileSync(cachedExec, '#!/bin/sh\nexit 0\n')
      chmodSync(cachedExec, 0o755)
    }
    return { root, browsersPath, expectedExec, cliPath }
  }

  it('resolves exact project Playwright version and browser revision, detecting mismatched cached revisions', async () => {
    const { root, browsersPath, cliPath } = makePlaywrightProject({
      version: '1.64.1',
      revision: '1248',
      cachedRevision: '1100',
      createBinary: true,
    })
    const env = { ...process.env, PLAYWRIGHT_BROWSERS_PATH: browsersPath }
    const resolved = resolveProjectPlaywrightInstallation(root, root, 'chromium', env)
    expect(resolved).not.toBeNull()
    expect(resolved?.playwrightVersion).toBe('1.64.1')
    expect(resolved?.revision).toBe('1248')
    expect(resolved?.cliPath).toBe(cliPath)
    // Cached revision 1100 does NOT satisfy expected revision 1248!
    expect(resolved?.executableExists).toBe(false)

    const fast = await probeFastBrowserReadiness(root, {
      deps: { platform: 'linux', env, uid: 1000 },
    })
    expect(fast.status).toBe('missing-binary')
    expect(fast.playwrightVersion).toBe('1.64.1')
    expect(fast.revision).toBe('1248')
    expect(fast.nextAction).toBe('check_project({ steps: "preflight-browser", fix: true })')
    expect(fast.fixCommand).toBeUndefined()
    expect(fast.summary).not.toContain('\u2014')
  })

  it('installs missing browser binary quietly using project CLI and re-probes actual headless launch', async () => {
    const { root, browsersPath, expectedExec, cliPath } = makePlaywrightProject({
      version: '1.64.1',
      revision: '1248',
      createBinary: false,
    })
    const env = { ...process.env, PLAYWRIGHT_BROWSERS_PATH: browsersPath }
    const commandsRun: Array<{ file: string; args: readonly string[] }> = []
    let launchProbeCount = 0

    const res = await runStandalonePlaywrightPreflight(root, root, {
      browser: 'chromium',
      autoInstall: true,
      installDeps: false,
      deps: {
        platform: 'linux',
        env,
        uid: 1000,
        runCommand: async (file, args) => {
          commandsRun.push({ file, args })
          if (args.includes('install')) {
            mkdirSync(dirname(expectedExec), { recursive: true })
            writeFileSync(expectedExec, '#!/bin/sh\nexit 0\n')
            chmodSync(expectedExec, 0o755)
            return {
              exitCode: 0,
              stdout: 'Downloading chromium...\n'.repeat(150),
              stderr: '',
            }
          }
          if (file === 'ldd') {
            return { exitCode: 0, stdout: '\tlinux-vdso.so.1 (0x00007fff)\n', stderr: '' }
          }
          return { exitCode: 0, stdout: '', stderr: '' }
        },
        probeLaunch: async () => {
          launchProbeCount++
          return { ok: true, executablePath: expectedExec }
        },
      },
    })

    expect(res.ready).toBe(true)
    expect(res.installed).toBe(true)
    expect(res.installedDeps).toBe(false)
    expect(launchProbeCount).toBe(1)
    expect(commandsRun.some((c) => c.args[0] === cliPath && c.args[1] === 'install')).toBe(true)
    expect(commandsRun.some((c) => c.file === 'sudo')).toBe(false)
    expect(res.summary.length).toBeLessThan(260)
    expect(res.summary).not.toContain('\u2014')
  })

  it('never invokes sudo for non-root users even with installDeps: true, emitting bounded remediation command', async () => {
    const { root, browsersPath } = makePlaywrightProject({ createBinary: true })
    const env = { ...process.env, PLAYWRIGHT_BROWSERS_PATH: browsersPath }
    const commandsRun: Array<{ file: string; args: readonly string[] }> = []

    const lddMissingOutput = [
      '\tlinux-vdso.so.1 (0x00007fff)',
      '\tlibnspr4.so => not found',
      '\tlibnss3.so => not found',
      '\tlibgbm.so.1 => not found',
    ].join('\n')

    // 1. Unauthorized (`installDeps: false`), even as root -> zero install-deps, bounded command!
    const unauth = await runStandalonePlaywrightPreflight(root, root, {
      browser: 'chromium',
      installDeps: false,
      deps: {
        platform: 'linux',
        env,
        uid: 0,
        runCommand: async (file, args) => {
          commandsRun.push({ file, args })
          return { exitCode: 0, stdout: lddMissingOutput, stderr: '' }
        },
      },
    })
    expect(unauth.ready).toBe(false)
    expect(unauth.reason).toBe('missing-libs')
    expect(unauth.missingLibs).toEqual(['libnspr4.so', 'libnss3.so', 'libgbm.so.1'])
    expect(unauth.fixCommand).toContain("bash -c '( ")
    expect(unauth.fixCommand).toContain('tail -n 40')
    expect(commandsRun.some((c) => c.args.includes('install-deps'))).toBe(false)
    expect(commandsRun.some((c) => c.file === 'sudo')).toBe(false)

    // 2. Authorized (`installDeps: true`), non-root (`uid: 1000`) -> REFUSES sudo cleanly!
    commandsRun.length = 0
    const nonRoot = await runStandalonePlaywrightPreflight(root, root, {
      browser: 'chromium',
      installDeps: true,
      deps: {
        platform: 'linux',
        env,
        uid: 1000,
        runCommand: async (file, args) => {
          commandsRun.push({ file, args })
          return { exitCode: 0, stdout: lddMissingOutput, stderr: '' }
        },
      },
    })
    expect(nonRoot.ready).toBe(false)
    expect(nonRoot.reason).toBe('missing-libs')
    expect(nonRoot.requiresPrivilegedInstall).toBe(true)
    expect(nonRoot.summary).toContain('refusing to run sudo automatically')
    expect(nonRoot.fixCommand).toContain("bash -c '( ")
    expect(nonRoot.fixCommand).toContain('tail -n 40')
    expect(commandsRun.some((c) => c.file === 'sudo')).toBe(false)
    expect(commandsRun.some((c) => c.args.includes('install-deps'))).toBe(false)
    expect(nonRoot.summary).not.toContain('\u2014')
  })

  it('remediates missing Linux OS libs quietly when authorized AND root, captures verbose apt output locally, and re-probes actual launch', async () => {
    const { root, browsersPath, expectedExec, cliPath } = makePlaywrightProject({
      createBinary: true,
    })
    const env = { ...process.env, PLAYWRIGHT_BROWSERS_PATH: browsersPath }
    const commandsRun: Array<{ file: string; args: readonly string[] }> = []
    let depsInstalled = false
    let launchChecks = 0

    const rootFixed = await runStandalonePlaywrightPreflight(root, root, {
      browser: 'chromium',
      installDeps: true,
      deps: {
        platform: 'linux',
        env,
        uid: 0,
        runCommand: async (file, args) => {
          commandsRun.push({ file, args })
          if (file === 'ldd') {
            return {
              exitCode: 0,
              stdout: depsInstalled
                ? '\tlinux-vdso.so.1 (0x00007fff)\n'
                : '\tlibnspr4.so => not found\n\tlibnss3.so => not found\n',
              stderr: '',
            }
          }
          if (args[0] === cliPath && args[1] === 'install-deps') {
            depsInstalled = true
            return {
              exitCode: 0,
              stdout: 'Get:1 http://archive.ubuntu.com/ubuntu noble/main libnspr4\n'.repeat(400),
              stderr: '',
            }
          }
          return { exitCode: 0, stdout: '', stderr: '' }
        },
        probeLaunch: async () => {
          launchChecks++
          return { ok: depsInstalled, executablePath: expectedExec }
        },
      },
    })

    expect(rootFixed.ready).toBe(true)
    expect(rootFixed.installedDeps).toBe(true)
    expect(launchChecks).toBe(1)
    expect(commandsRun.some((c) => c.args[0] === cliPath && c.args[1] === 'install-deps')).toBe(
      true,
    )
    expect(commandsRun.some((c) => c.file === 'sudo')).toBe(false)
    // Summary stays compact while full apt log is captured locally in capturedLog!
    expect(rootFixed.summary.length).toBeLessThan(260)
    expect(rootFixed.summary).toContain('libnspr4.so')
    expect(rootFixed.summary).toContain('verified headless launch')
    expect(rootFixed.summary).not.toContain('\u2014')
    expect(rootFixed.capturedLog.length).toBeGreaterThan(5_000)
  })

  it('bounds network/timeout installation errors cleanly and performs zero work on unrelated projects', async () => {
    const { root, browsersPath } = makePlaywrightProject({ createBinary: false })
    const env = { ...process.env, PLAYWRIGHT_BROWSERS_PATH: browsersPath }

    const netFail = await runStandalonePlaywrightPreflight(root, root, {
      browser: 'chromium',
      autoInstall: true,
      deps: {
        platform: 'linux',
        env,
        uid: 1000,
        runCommand: async () => ({
          exitCode: 1,
          stdout: 'Attempt failed: EAI_AGAIN\n'.repeat(300),
          stderr: 'Error: getaddrinfo EAI_AGAIN cdn.playwright.dev',
          timedOut: true,
        }),
      },
    })
    expect(netFail.ready).toBe(false)
    expect(netFail.reason).toBe('install-failed')
    expect(netFail.summary).toContain('timed out')
    expect(netFail.summary.length).toBeLessThan(260)
    expect(netFail.summary).not.toContain('\u2014')

    // Unrelated project (no Playwright dependency, no playwright.config.*) -> skipped with ZERO work!
    const unrelated = mkdtempSync(join(tmpdir(), 'mlcl-unrelated-preflight-'))
    dirs.push(unrelated)
    writeFileSync(
      join(unrelated, 'package.json'),
      JSON.stringify({
        name: 'plain-api-service',
        scripts: { build: 'node -e "process.exit(0)"' },
      }),
    )
    const fastUnrelated = await probeFastBrowserReadiness(unrelated)
    expect(fastUnrelated.status).toBe('not-applicable')

    const checkRes = await runCheckLocal(unrelated, { steps: ['preflight-browser'] })
    expect('error' in checkRes).toBe(false)
    if (!('error' in checkRes)) {
      expect(checkRes.ok).toBe(true)
      expect(checkRes.results).toHaveLength(1)
      expect(checkRes.results[0]?.kind).toBe('preflight-browser')
      expect(checkRes.results[0]?.status).toBe('skipped')
    }
  })

  it('supports preflight-browser step on a project without @molecule/app-e2e-playwright bond and without silent sudo', async () => {
    const { root, browsersPath } = makePlaywrightProject({ createBinary: false })
    const prevPath = process.env.PLAYWRIGHT_BROWSERS_PATH
    const prevSkipInstall = process.env.MOL_E2E_SKIP_BROWSER_INSTALL
    process.env.PLAYWRIGHT_BROWSERS_PATH = browsersPath
    process.env.MOL_E2E_SKIP_BROWSER_INSTALL = '1'
    try {
      const checkRes = await runCheckLocal(root, { steps: ['preflight-browser'] })
      expect('error' in checkRes).toBe(false)
      if (!('error' in checkRes)) {
        expect(checkRes.ok).toBe(false)
        expect(checkRes.results[0]?.kind).toBe('preflight-browser')
        expect(checkRes.results[0]?.status).toBe('failed')
        expect(checkRes.results[0]?.errors[0]).toContain('playwright 1.64.1')
        expect(checkRes.results[0]?.errors[0]).toContain('rev 1248')
        expect(checkRes.results[0]?.errors[0]).not.toContain('\u2014')
      }
    } finally {
      if (prevPath === undefined) delete process.env.PLAYWRIGHT_BROWSERS_PATH
      else process.env.PLAYWRIGHT_BROWSERS_PATH = prevPath
      if (prevSkipInstall === undefined) delete process.env.MOL_E2E_SKIP_BROWSER_INSTALL
      else process.env.MOL_E2E_SKIP_BROWSER_INSTALL = prevSkipInstall
    }
  })

  it('Wave 27 P1.3: covers absent package, absent binary, missing libraries, restricted host, remote preview, and failed re-probe cleanly', async () => {
    // 1. Absent package (`@playwright/test` not in package.json): offers project-pinned setup
    //    command without raw installer logs, and distinguishes root vs `app/` workspaces.
    const rootOnly = mkdtempSync(join(tmpdir(), 'mlcl-absent-pw-root-'))
    dirs.push(rootOnly)
    writeFileSync(join(rootOnly, 'package.json'), JSON.stringify({ name: 'static-demo' }))
    const rootGuidance = projectPinnedPlaywrightSetupGuidance(rootOnly)
    expect(rootGuidance.declared).toBe(false)
    expect(rootGuidance.fixCommand).toBe('npm install -D @playwright/test')
    expect(rootGuidance.summary).toContain('preflight cannot supply a missing npm package')
    expect(rootGuidance.summary).not.toContain('\u2014')

    const absentCheck = await runCheckLocal(rootOnly, { steps: ['preflight-browser'] })
    expect('error' in absentCheck).toBe(false)
    if (!('error' in absentCheck)) {
      expect(absentCheck.ok).toBe(true)
      expect(absentCheck.results[0]?.status).toBe('skipped')
      expect(absentCheck.results[0]?.reason).toContain('npm install -D @playwright/test')
      expect(absentCheck.results[0]?.fixCommand).toBe('npm install -D @playwright/test')
      expect(absentCheck.results[0]?.reason).not.toContain('\u2014')
    }

    const fullStack = mkdtempSync(join(tmpdir(), 'mlcl-absent-pw-app-'))
    dirs.push(fullStack)
    mkdirSync(join(fullStack, 'app'), { recursive: true })
    writeFileSync(join(fullStack, 'package.json'), JSON.stringify({ name: 'fullstack-demo' }))
    writeFileSync(join(fullStack, 'app', 'package.json'), JSON.stringify({ name: 'app' }))
    const appGuidance = projectPinnedPlaywrightSetupGuidance(fullStack)
    expect(appGuidance.fixCommand).toBe('npm --prefix app install -D @playwright/test')

    // Declared in package.json but missing from node_modules -> tells caller `npm install`.
    const declaredOnly = mkdtempSync(join(tmpdir(), 'mlcl-declared-pw-'))
    dirs.push(declaredOnly)
    writeFileSync(
      join(declaredOnly, 'package.json'),
      JSON.stringify({ name: 'declared-demo', devDependencies: { '@playwright/test': '1.64.1' } }),
    )
    const fastNotInstalled = await probeFastBrowserReadiness(declaredOnly)
    expect(fastNotInstalled.status).toBe('not-installed')
    expect(fastNotInstalled.fixCommand).toBe('npm install')
    expect(fastNotInstalled.summary).toContain('npm install')
    expect(fastNotInstalled.summary).not.toContain('\u2014')

    // 2. Remote / preview provider: skips local preflight cleanly with accurate remote reason
    //    (never falsely claiming Playwright is missing!).
    const prevRemote = process.env.PW_TEST_CONNECT_WS_ENDPOINT
    process.env.PW_TEST_CONNECT_WS_ENDPOINT = 'ws://127.0.0.1:9323/pw'
    try {
      const fastRemote = await probeFastBrowserReadiness(declaredOnly)
      expect(fastRemote.status).toBe('skipped')
      const remoteCheck = await runCheckLocal(rootOnly, { steps: ['preflight-browser'] })
      expect('error' in remoteCheck).toBe(false)
      if (!('error' in remoteCheck)) {
        expect(remoteCheck.ok).toBe(true)
        expect(remoteCheck.results[0]?.status).toBe('skipped')
        expect(remoteCheck.results[0]?.reason).toContain('remote browser endpoint')
        expect(remoteCheck.results[0]?.fixCommand).toBeUndefined()
      }
    } finally {
      if (prevRemote === undefined) delete process.env.PW_TEST_CONNECT_WS_ENDPOINT
      else process.env.PW_TEST_CONNECT_WS_ENDPOINT = prevRemote
    }

    // 3. MOL_E2E_INSTALL_DEPS=1 respects permissions: non-root (uid 1000) refuses silent sudo,
    //    root (uid 0) runs bounded quiet install-deps AND fails cleanly when launch re-probe fails!
    const { root, browsersPath } = makePlaywrightProject({ createBinary: true })
    const restricted = await runStandalonePlaywrightPreflight(root, root, {
      deps: {
        platform: 'linux',
        uid: 1000,
        env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: browsersPath, MOL_E2E_INSTALL_DEPS: '1' },
        runCommand: async (file) => {
          if (file === 'ldd') {
            return { exitCode: 0, stdout: '\tlibnspr4.so => not found\n', stderr: '' }
          }
          throw new Error(`unexpected privileged command ${file}`)
        },
        probeLaunch: async () => ({
          ok: false,
          error: 'libnspr4.so: cannot open shared object file',
        }),
      },
    })
    expect(restricted.ready).toBe(false)
    expect(restricted.reason).toBe('missing-libs')
    expect(restricted.requiresPrivilegedInstall).toBe(true)
    expect(restricted.summary).toContain('refusing to run sudo')
    expect(restricted.summary).not.toContain('\u2014')

    let probeCount = 0
    const failedReprobe = await runStandalonePlaywrightPreflight(root, root, {
      deps: {
        platform: 'linux',
        uid: 0,
        env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: browsersPath, MOL_E2E_INSTALL_DEPS: '1' },
        runCommand: async (file, args) => {
          if (file === 'ldd') {
            return { exitCode: 0, stdout: '\tlibnspr4.so => not found\n', stderr: '' }
          }
          if (args.includes('install-deps')) {
            return { exitCode: 0, stdout: 'Setting up libnspr4...\n'.repeat(200), stderr: '' }
          }
          return { exitCode: 0, stdout: '', stderr: '' }
        },
        probeLaunch: async () => {
          probeCount++
          return {
            ok: false,
            error: 'browserType.launch: Target page, context or browser has been closed (sandbox)',
          }
        },
      },
    })
    expect(probeCount).toBe(1)
    expect(failedReprobe.ready).toBe(false)
    expect(failedReprobe.installedDeps).toBe(true)
    expect(failedReprobe.reason).toBe('launch-failed')
    expect(failedReprobe.summary).toContain('failed launch re-probe')
    expect(failedReprobe.summary.length).toBeLessThan(260)
    // Raw installer log stays local in `capturedLog`, NOT dumped into `summary`!
    expect(failedReprobe.capturedLog).toContain('Setting up libnspr4')
    expect(failedReprobe.summary).not.toContain('Setting up libnspr4')
    expect(failedReprobe.summary).not.toContain('\u2014')
  })

  it('Wave 29c Stream 13a: extracts actionable Playwright E2E assertion, Expected/Received, strict-mode candidates, and hydration errors directly into errors[]', () => {
    const playwrightLog = [
      'Running 2 tests using 1 worker',
      '',
      'Console error: Hydration failed because the server rendered HTML did not match the client.',
      '',
      '  1) [chromium] › e2e/items.spec.ts:14:5 › filters catalog items ──────────────────────',
      '',
      '    Error: expect(locator).toHaveText(expected) failed',
      '',
      "    Locator: getByRole('heading', { level: 1 })",
      '    Expected: "Inventory"',
      '    Received: "Loading..."',
      '    Timeout: 10000ms',
      '    Error: element(s) not found',
      '',
      '      at /proj/app/e2e/items.spec.ts:29:12',
      '',
      '  2) [chromium] › e2e/nav.spec.ts:8:3 › opens primary navigation link ─────────────────',
      '',
      "    Error: locator.click: Error: strict mode violation: getByRole('link', { name: 'Home' }) resolved to 2 elements:",
      "        1) <a href=\"/\">Brand Home</a> aka getByRole('link', { name: 'Brand Home' })",
      "        2) <a href=\"/\">Home</a> aka getByRole('navigation').getByRole('link', { name: 'Home' })",
      '',
      '    Call log:',
      "      - waiting for getByRole('link', { name: 'Home' })",
      '',
      '  2 failed',
    ].join('\n')

    const extracted = extractStepErrors('e2e', playwrightLog, '/proj', '/proj/app', true)
    const joined = extracted.errors.join('\n')
    expect(extracted.summary).toBe('2 failed')
    expect(joined).toContain('app/e2e/items.spec.ts:29')
    expect(joined).toContain('filters catalog items')
    expect(joined).toContain("Locator: getByRole('heading', { level: 1 })")
    expect(joined).toContain('Expected: "Inventory"')
    expect(joined).toContain('Received: "Loading..."')
    expect(joined).toContain('Error: element(s) not found')
    expect(joined).toContain('strict mode violation')
    expect(joined).toContain('1) <a href="/">Brand Home</a>')
    expect(joined).toContain('2) <a href="/">Home</a>')
    expect(joined).toContain('Hydration failed')
    expect(joined).not.toContain('\u2014')
  })
})

describe('Wave 29d: dependency-aware check cache, parallel Vitest worker cap, and production browser smoke', () => {
  it('reuses api cached typecheck/build/unit when app/ changes, invalidates dependents on api/shared/root edits, and falls back conservatively on uncertain configs', async () => {
    const externalDir = mkdtempSync(join(tmpdir(), 'mlcl-dep-cache-'))
    dirs.push(externalDir)
    const runLog = join(externalDir, 'runs.log')
    const rec = (name: string, extra = ''): string =>
      `node -e "require('node:fs').appendFileSync('${runLog}', '${name}\\n'); ${extra}"`
    const count = (name: string): number =>
      existsSync(runLog)
        ? readFileSync(runLog, 'utf8')
            .trim()
            .split('\n')
            .filter((line) => line === name).length
        : 0

    const root = fixtureDir({
      'package.json': JSON.stringify({
        name: 'fullstack-dep-cache',
        workspaces: ['core', 'shared', 'api', 'app'],
      }),
      'tsconfig.base.json': JSON.stringify({ compilerOptions: { strict: true } }),
      'core/package.json': JSON.stringify({
        name: '@demo/core',
        scripts: {
          typecheck: rec('tc-core'),
          build: rec(
            'build-core',
            "require('node:fs').mkdirSync('dist',{recursive:true});require('node:fs').writeFileSync('dist/index.js','1')",
          ),
          test: rec('unit-core'),
        },
      }),
      'core/src/index.ts': 'export const CORE_V = 1\n',
      'shared/package.json': JSON.stringify({
        name: '@demo/shared',
        dependencies: { '@demo/core': '1.0.0' },
        scripts: {
          typecheck: rec('tc-shared'),
          build: rec(
            'build-shared',
            "require('node:fs').mkdirSync('dist',{recursive:true});require('node:fs').writeFileSync('dist/index.js','1')",
          ),
          test: rec('unit-shared'),
        },
      }),
      'shared/src/index.ts':
        "import { CORE_V } from '@demo/core'\nexport const SHARED_V = CORE_V\n",
      'api/package.json': JSON.stringify({
        name: '@demo/api',
        scripts: {
          typecheck: rec('tc-api'),
          build: rec(
            'build-api',
            "require('node:fs').mkdirSync('dist',{recursive:true});require('node:fs').writeFileSync('dist/server.js','1')",
          ),
          test: rec('unit-api'),
        },
      }),
      'api/tsconfig.json': JSON.stringify({ extends: '../tsconfig.base.json' }),
      // Mirror server.ts.tpl's runtime string path to ../../app/dist (NOT a module import!).
      'api/src/server.ts':
        "import { resolve } from 'node:path'\nexport const appDist = resolve('../../app/dist')\n",
      'app/package.json': JSON.stringify({
        name: '@demo/app',
        dependencies: { '@demo/shared': '1.0.0' },
        scripts: {
          typecheck: rec('tc-app'),
          build: rec(
            'build-app',
            "require('node:fs').mkdirSync('dist',{recursive:true});require('node:fs').writeFileSync('dist/index.html','ok')",
          ),
          test: rec('unit-app'),
        },
      }),
      'app/tsconfig.json': JSON.stringify({ extends: '../tsconfig.base.json' }),
      'app/src/Home.tsx':
        "import { SHARED_V } from '@demo/shared'\nexport const Home = () => SHARED_V\n",
    })

    // 1. Cold run executes all 4 packages.
    const r1 = await runCheckLocal(
      root,
      { steps: ['typecheck', 'build', 'unit'] },
      { budgetMs: 30_000 },
    )
    if ('error' in r1) throw new Error(r1.error)
    expect(r1.ok).toBe(true)
    expect(count('tc-api')).toBe(1)
    expect(count('build-api')).toBe(1)
    expect(count('unit-api')).toBe(1)
    expect(count('tc-app')).toBe(1)
    expect(count('build-app')).toBe(1)
    expect(count('unit-app')).toBe(1)

    // 2. Editing app/ reuses api/, shared/, and core/ cached typecheck/build/unit!
    writeFileSync(
      join(root, 'app', 'src', 'Home.tsx'),
      "import { SHARED_V } from '@demo/shared'\nexport const Home = () => SHARED_V + 1\n",
    )
    const r2 = await runCheckLocal(
      root,
      { steps: ['typecheck', 'build', 'unit'] },
      { budgetMs: 30_000 },
    )
    if ('error' in r2) throw new Error(r2.error)
    expect(r2.ok).toBe(true)
    expect(r2.results.find((s) => s.name === 'typecheck (api)')?.reused).toBe(true)
    expect(r2.results.find((s) => s.name === 'build (api)')?.reused).toBe(true)
    expect(r2.results.find((s) => s.name === 'unit (api)')?.reused).toBe(true)
    expect(r2.results.find((s) => s.name === 'typecheck (app)')?.reused).toBeUndefined()
    expect(r2.results.find((s) => s.name === 'build (app)')?.reused).toBeUndefined()
    expect(r2.results.find((s) => s.name === 'unit (app)')?.reused).toBeUndefined()
    expect(count('tc-api')).toBe(1)
    expect(count('build-api')).toBe(1)
    expect(count('unit-api')).toBe(1)
    expect(count('tc-app')).toBe(2)

    // 3. Transitive edit: editing core/ invalidates core/, shared/, AND app/, while independent api/ still reuses!
    writeFileSync(join(root, 'core', 'src', 'index.ts'), 'export const CORE_V = 2\n')
    const r3 = await runCheckLocal(
      root,
      { steps: ['typecheck', 'build', 'unit'] },
      { budgetMs: 30_000 },
    )
    if ('error' in r3) throw new Error(r3.error)
    expect(r3.results.find((s) => s.name === 'typecheck (api)')?.reused).toBe(true)
    expect(r3.results.find((s) => s.name === 'typecheck (core)')?.reused).toBeUndefined()
    expect(r3.results.find((s) => s.name === 'typecheck (shared)')?.reused).toBeUndefined()
    expect(r3.results.find((s) => s.name === 'typecheck (app)')?.reused).toBeUndefined()
    expect(count('tc-api')).toBe(1)
    expect(count('tc-shared')).toBe(2)
    expect(count('tc-app')).toBe(3)

    // 4. Relative cross-package import: once app imports from ../../api/src/server.js, editing api/
    //    invalidates BOTH api/ and app/!
    writeFileSync(
      join(root, 'app', 'src', 'Home.tsx'),
      "import { appDist } from '../../api/src/server.js'\nexport const Home = () => appDist\n",
    )
    const r4a = await runCheckLocal(root, { steps: ['typecheck'] }, { budgetMs: 30_000 })
    if ('error' in r4a) throw new Error(r4a.error)
    expect(r4a.results.find((s) => s.name === 'typecheck (api)')?.reused).toBe(true)
    expect(r4a.results.find((s) => s.name === 'typecheck (app)')?.reused).toBeUndefined()

    writeFileSync(
      join(root, 'api', 'src', 'server.ts'),
      "import { resolve } from 'node:path'\nexport const appDist = resolve('../../app/dist') + '/'\n",
    )
    const r4b = await runCheckLocal(root, { steps: ['typecheck'] }, { budgetMs: 30_000 })
    if ('error' in r4b) throw new Error(r4b.error)
    expect(r4b.results.find((s) => s.name === 'typecheck (api)')?.reused).toBeUndefined()
    expect(r4b.results.find((s) => s.name === 'typecheck (app)')?.reused).toBeUndefined()
    expect(r4b.results.find((s) => s.name === 'typecheck (core)')?.reused).toBe(true)

    // 5. Shared root config edit invalidates ALL packages conservatively.
    writeFileSync(
      join(root, 'tsconfig.base.json'),
      JSON.stringify({ compilerOptions: { strict: true, noImplicitOverride: true } }),
    )
    const r5 = await runCheckLocal(root, { steps: ['typecheck'] }, { budgetMs: 30_000 })
    if ('error' in r5) throw new Error(r5.error)
    expect(r5.results.every((s) => !s.reused)).toBe(true)

    // 6. Uncertain dependency scope (unparseable tsconfig.json in api/) falls back conservatively
    //    so editing core/ invalidates api/ instead of falsely reusing it!
    writeFileSync(join(root, 'api', 'tsconfig.json'), '{ invalid json')
    const fpUncertain = computeWorkspaceFingerprints(root, discoverPackages(root))
    expect(fpUncertain?.dependenciesByDir.get(join(root, 'api'))).toBeNull()
    const r6a = await runCheckLocal(root, { steps: ['typecheck'] }, { budgetMs: 30_000 })
    if ('error' in r6a) throw new Error(r6a.error)
    writeFileSync(join(root, 'core', 'src', 'index.ts'), 'export const CORE_V = 3\n')
    const r6b = await runCheckLocal(root, { steps: ['typecheck'] }, { budgetMs: 30_000 })
    if ('error' in r6b) throw new Error(r6b.error)
    expect(r6b.results.find((s) => s.name === 'typecheck (api)')?.reused).toBeUndefined()
  })

  it('W38-10: ignores generated package-root .keys/ during lint fingerprint while still invalidating on API source, ESLint config, and nested .keys/ edits', async () => {
    const externalDir = mkdtempSync(join(tmpdir(), 'mlcl-keys-cache-'))
    dirs.push(externalDir)
    const runLog = join(externalDir, 'runs.log')
    const rec = (name: string): string =>
      `node -e "require('node:fs').appendFileSync('${runLog}', '${name}\\n')"`
    const count = (name: string): number =>
      existsSync(runLog)
        ? readFileSync(runLog, 'utf8')
            .trim()
            .split('\n')
            .filter((line) => line === name).length
        : 0

    const root = fixtureDir({
      'package.json': JSON.stringify({
        name: 'api-keys-cache-test',
        workspaces: ['api'],
      }),
      'api/package.json': JSON.stringify({
        name: '@demo/api',
        scripts: {
          lint: rec('lint-api'),
        },
      }),
      'api/eslint.config.js': 'export default []\n',
      'api/src/server.ts': 'export const version = 1\n',
    })

    // 1. Cold API lint runs once.
    const r1 = await runCheckLocal(root, { steps: ['lint'] }, { budgetMs: 30_000 })
    if ('error' in r1) throw new Error(r1.error)
    expect(r1.ok).toBe(true)
    expect(r1.results.find((s) => s.name === 'lint (api)')?.reused).toBeUndefined()
    expect(count('lint-api')).toBe(1)

    const fpBeforeKeys = computeWorkspaceFingerprints(root, discoverPackages(root))
    const apiFpBefore = fpBeforeKeys?.byDir.get(join(root, 'api'))
    expect(apiFpBefore).toBeDefined()

    // 2. Generate test JWT keys under api/.keys/development/ (matching @molecule/api-jwt).
    const devKeysDir = join(root, 'api', '.keys', 'development')
    mkdirSync(devKeysDir, { recursive: true })
    const { privateKey, publicKey } = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    })
    writeFileSync(join(devKeysDir, 'jwt_private_key.pem'), privateKey)
    writeFileSync(join(devKeysDir, 'jwt_public_key.pem'), publicKey)

    const fpAfterKeys = computeWorkspaceFingerprints(root, discoverPackages(root))
    const apiFpAfter = fpAfterKeys?.byDir.get(join(root, 'api'))
    expect(apiFpAfter?.appSource).toBe(apiFpBefore?.appSource)
    expect(apiFpAfter?.configAndScripts).toBe(apiFpBefore?.configAndScripts)

    // 3. Repeat lint and assert cache reuse (no second lint execution).
    const r2 = await runCheckLocal(root, { steps: ['lint'] }, { budgetMs: 30_000 })
    if ('error' in r2) throw new Error(r2.error)
    expect(r2.ok).toBe(true)
    expect(r2.results.find((s) => s.name === 'lint (api)')?.reused).toBe(true)
    expect(count('lint-api')).toBe(1)

    // 4. Modify API source and assert invalidation.
    writeFileSync(join(root, 'api', 'src', 'server.ts'), 'export const version = 2\n')
    const r3 = await runCheckLocal(root, { steps: ['lint'] }, { budgetMs: 30_000 })
    if ('error' in r3) throw new Error(r3.error)
    expect(r3.ok).toBe(true)
    expect(r3.results.find((s) => s.name === 'lint (api)')?.reused).toBeUndefined()
    expect(count('lint-api')).toBe(2)

    // 5. Modify ESLint config and assert invalidation.
    writeFileSync(join(root, 'api', 'eslint.config.js'), 'export default [{ rules: {} }]\n')
    const r4 = await runCheckLocal(root, { steps: ['lint'] }, { budgetMs: 30_000 })
    if ('error' in r4) throw new Error(r4.error)
    expect(r4.ok).toBe(true)
    expect(r4.results.find((s) => s.name === 'lint (api)')?.reused).toBeUndefined()
    expect(count('lint-api')).toBe(3)

    // 6. Unrelated nested source directory named `.keys/` is NOT ignored and invalidates cache.
    mkdirSync(join(root, 'api', 'src', '.keys'), { recursive: true })
    writeFileSync(join(root, 'api', 'src', '.keys', 'helper.ts'), 'export const k = 1\n')
    const r5 = await runCheckLocal(root, { steps: ['lint'] }, { budgetMs: 30_000 })
    if ('error' in r5) throw new Error(r5.error)
    expect(r5.ok).toBe(true)
    expect(r5.results.find((s) => s.name === 'lint (api)')?.reused).toBeUndefined()
    expect(count('lint-api')).toBe(4)
  })

  it('bounds concurrent Vitest workers under parallel check runs while preserving explicit overrides', async () => {
    const unitStep = {
      kind: 'unit' as const,
      name: 'unit (app)',
      dir: '/proj/app',
      command: 'CI=1 npm run --silent test',
      timeoutMs: 60_000,
      logPath: '/tmp/unit.log',
    }
    const vitestPkg = pkg({ dir: '/proj/app', rel: 'app', scripts: { test: 'vitest run' } })
    const bounded = boundParallelVitestStep(unitStep, vitestPkg, {})
    expect(bounded.command).toBe('CI=1 npm run --silent test -- --maxWorkers=2')
    expect(bounded.extraEnv?.VITEST_MAX_WORKERS).toBe('2')

    // Respects explicit CLI worker cap in package.json script.
    const alreadyCapped = boundParallelVitestStep(
      unitStep,
      pkg({ dir: '/proj/app', rel: 'app', scripts: { test: 'vitest run --maxWorkers=1' } }),
      {},
    )
    expect(alreadyCapped.command).toBe('CI=1 npm run --silent test')
    expect(alreadyCapped.extraEnv?.VITEST_MAX_WORKERS).toBe('2')

    // Respects explicit VITEST_MAX_WORKERS env override.
    const envOverride = boundParallelVitestStep(unitStep, vitestPkg, { VITEST_MAX_WORKERS: '4' })
    expect(envOverride.command).toBe('CI=1 npm run --silent test')
    expect(envOverride.extraEnv?.VITEST_MAX_WORKERS).toBeUndefined()

    // Live parallel runCheckLocal injects --maxWorkers=2 and VITEST_MAX_WORKERS=2 into parallel unit steps.
    const externalDir = mkdtempSync(join(tmpdir(), 'mlcl-worker-cap-'))
    dirs.push(externalDir)
    const argsOut = join(externalDir, 'vitest-args.json')
    const root = fixtureDir({
      'package.json': JSON.stringify({ name: 'worker-cap-ws', workspaces: ['api', 'app'] }),
      'api/package.json': JSON.stringify({
        name: 'api',
        scripts: { test: 'node -e "process.exit(0)"' },
      }),
      'app/package.json': JSON.stringify({
        name: 'app',
        scripts: { test: 'vitest run' },
      }),
      'app/node_modules/.bin/vitest': `#!/usr/bin/env node
const fs = require('node:fs');
fs.writeFileSync(${JSON.stringify(argsOut)}, JSON.stringify({ argv: process.argv.slice(2), env: process.env.VITEST_MAX_WORKERS || null }));
console.log(' Tests  1 passed (1)');
`,
    })
    chmodSync(join(root, 'app', 'node_modules', '.bin', 'vitest'), 0o755)
    const prevMax = process.env.VITEST_MAX_WORKERS
    delete process.env.VITEST_MAX_WORKERS
    try {
      const res = await runCheckLocal(
        root,
        { steps: ['unit'], noCache: true },
        { budgetMs: 30_000 },
      )
      if ('error' in res) throw new Error(res.error)
      expect(res.ok).toBe(true)
      const captured = JSON.parse(readFileSync(argsOut, 'utf8')) as {
        argv: string[]
        env: string | null
      }
      expect(captured.argv).toContain('--maxWorkers=2')
      expect(captured.env).toBe('2')
    } finally {
      if (prevMax === undefined) delete process.env.VITEST_MAX_WORKERS
      else process.env.VITEST_MAX_WORKERS = prevMax
    }
  })

  it('production smoke runs browser CSP/error check when Playwright is ready and cleanly skips with note when unavailable', async () => {
    // 1. Project without Playwright: HTTP smoke passes and emits explicit browser-skip note.
    const noBrowserRoot = fixtureDir({
      'package.json': JSON.stringify({
        name: 'smoke-no-pw',
        scripts: { start: 'node server.cjs' },
      }),
      'server.cjs': `
        const http = require('node:http');
        http.createServer((_req, res) => {
          res.writeHead(200, { 'content-type': 'text/html' });
          res.end('<!doctype html><html><body>ok</body></html>');
        }).listen(Number(process.env.PORT), '127.0.0.1');
      `,
    })
    const noBrowserRes = await runCheckLocal(
      noBrowserRoot,
      { steps: ['serve'], smoke: true },
      { budgetMs: 30_000 },
    )
    if ('error' in noBrowserRes) throw new Error(noBrowserRes.error)
    expect(noBrowserRes.ok).toBe(true)
    const serveStep = noBrowserRes.results.find((r) => r.kind === 'serve')
    expect(serveStep?.status).toBe('passed')
    expect(serveStep?.summary).toContain('production browser smoke skipped')
    expect(serveStep?.summary).not.toContain('\u2014')

    // 2. Project with stubbed ready Playwright runtime: fails loudly when a CSP violation occurs
    //    and passes with explicit summary when clean.
    const makeStubbedPwProject = (cspViolation: boolean): string => {
      const fakeCache = mkdtempSync(join(tmpdir(), 'mlcl-smoke-pw-cache-'))
      dirs.push(fakeCache)
      const fakeExec = join(
        fakeCache,
        'chromium_headless_shell-1248',
        'chrome-headless-shell-linux64',
        'chrome-headless-shell',
      )
      mkdirSync(dirname(fakeExec), { recursive: true })
      writeFileSync(fakeExec, '#!/bin/sh\nexit 0\n')
      chmodSync(fakeExec, 0o755)
      const project = fixtureDir({
        'package.json': JSON.stringify({
          name: 'smoke-with-pw',
          devDependencies: { 'playwright-core': '1.64.1' },
          scripts: { start: 'node server.cjs' },
        }),
        'playwright.config.ts': 'export default {}\n',
        'server.cjs': `
          const http = require('node:http');
          http.createServer((_req, res) => {
            res.writeHead(200, { 'content-type': 'text/html' });
            res.end('<!doctype html><html><body>ok</body></html>');
          }).listen(Number(process.env.PORT), '127.0.0.1');
        `,
        'node_modules/playwright-core/package.json': JSON.stringify({
          name: 'playwright-core',
          version: '1.64.1',
          main: './index.cjs',
        }),
        'node_modules/playwright-core/browsers.json': JSON.stringify({
          browsers: [{ name: 'chromium-headless-shell', revision: '1248' }],
        }),
        'node_modules/playwright-core/index.cjs': `
          module.exports = {
            chromium: {
              executablePath: () => ${JSON.stringify(fakeExec)},
              async launch() {
                return {
                  async newContext() {
                    return {
                      async newPage() {
                        return {
                          async addInitScript() {},
                          on() {},
                          async goto() { return { status: () => 200 }; },
                          async waitForLoadState() {},
                          async waitForTimeout() {},
                          async evaluate() {
                            return ${cspViolation ? '[{ directive: "style-src", blockedURI: "inline" }]' : '[]'};
                          },
                        };
                      },
                    };
                  },
                  async close() {},
                };
              },
            },
          };
        `,
      })
      return project
    }

    const prevBrowsersPath = process.env.PLAYWRIGHT_BROWSERS_PATH
    try {
      const cleanRoot = makeStubbedPwProject(false)
      const cleanRes = await runCheckLocal(
        cleanRoot,
        { steps: ['serve'], smoke: true },
        { budgetMs: 30_000 },
      )
      if ('error' in cleanRes) throw new Error(cleanRes.error)
      expect(cleanRes.ok).toBe(true)
      expect(cleanRes.results[0]?.summary).toContain('production browser smoke passed')
      expect(cleanRes.results[0]?.summary).toContain('0 CSP violations')

      const dirtyRoot = makeStubbedPwProject(true)
      const dirtyRes = await runCheckLocal(
        dirtyRoot,
        { steps: ['serve'], smoke: true },
        { budgetMs: 30_000 },
      )
      if ('error' in dirtyRes) throw new Error(dirtyRes.error)
      expect(dirtyRes.ok).toBe(false)
      expect(dirtyRes.results[0]?.errors.join('\n')).toContain('CSP violation (style-src)')
    } finally {
      if (prevBrowsersPath === undefined) delete process.env.PLAYWRIGHT_BROWSERS_PATH
      else process.env.PLAYWRIGHT_BROWSERS_PATH = prevBrowsersPath
    }
  })

  it('bounds heavy check step concurrency so 2-vCPU boxes do not starve parallel tests', async () => {
    expect(resolveMaxConcurrentCheckSteps(1)).toBe(2)
    expect(resolveMaxConcurrentCheckSteps(2)).toBe(2)
    expect(resolveMaxConcurrentCheckSteps(3)).toBe(3)
    expect(resolveMaxConcurrentCheckSteps(4)).toBe(4)
    expect(resolveMaxConcurrentCheckSteps(16)).toBe(4)
    expect(resolveMaxConcurrentCheckSteps(2, 1)).toBe(1)

    const root = fixtureDir({
      'package.json': JSON.stringify({
        name: 'bounded-concurrency',
        private: true,
        scripts: {
          typecheck: 'node -e "setTimeout(() => {}, 180)"',
          lint: 'node -e "setTimeout(() => {}, 180)"',
          build: 'node -e "setTimeout(() => {}, 180)"',
          test: 'node -e "setTimeout(() => {}, 180)"',
        },
      }),
    })

    let active = 0
    let peakActive = 0
    const res = await runCheckLocal(
      root,
      { steps: ['typecheck', 'lint', 'build', 'unit'], noCache: true },
      {
        budgetMs: 30_000,
        maxConcurrency: 2,
        onProgress: (ev) => {
          if (ev.type === 'start') {
            active++
            if (active > peakActive) peakActive = active
          } else if (ev.type === 'finish') {
            active--
          }
        },
      },
    )
    if ('error' in res) throw new Error(res.error)
    expect(res.ok).toBe(true)
    expect(res.results).toHaveLength(4)
    expect(peakActive).toBeLessThanOrEqual(2)
    expect(peakActive).toBe(2)
  })

  it('Wave 35 B1: attaches staticDiagnostics on failed lint steps and groups by (ruleId, remediationKey), deduplicates identical locations, and preserves unknown diagnostics individually', async () => {
    const staticDiagnostics: StaticQualityDiagnostic[] = [
      {
        source: 'molecule-static-quality',
        ruleId: 'query-error-state',
        severity: 'error',
        file: 'app/src/pages/Home.tsx',
        line: 12,
        remediationKey: 'query-error-state:tags',
        binding: 'tags',
        message:
          '`tags` can fail independently. Show an inline error with a retry calling `tags.refetch`. Keep the main content available.',
      },
      {
        source: 'molecule-static-quality',
        ruleId: 'query-error-state',
        severity: 'error',
        file: 'app/src/pages/Home.tsx',
        line: 18,
        remediationKey: 'query-error-state:feed',
        binding: 'feed',
        message:
          '`feed` can fail independently. Show an inline error with a retry calling `feed.refetch`. Keep the main content available.',
      },
      {
        source: 'molecule-static-quality',
        ruleId: 'domain-page-coverage',
        severity: 'error',
        file: 'app/src/__tests__/app.test.tsx',
        line: 1,
        remediationKey: 'domain-page-coverage',
        message:
          'Frontend unit tests cover only 1 of 4 domain pages (uncovered: /editor (pages/Editor.tsx)): cover 2 more (at least 3 total).',
      },
    ]

    const grouped = groupErrorsByRule(
      [
        'app/src/pages/Home.tsx:12: Molecule static quality [query-error-state]: `tags` can fail independently. Show an inline error with a retry calling `tags.refetch`. Keep the main content available.',
        // Exact duplicate location + rule + remediation MUST be deduplicated (not counted 2x)
        'app/src/pages/Home.tsx:12: Molecule static quality [query-error-state]: `tags` can fail independently. Show an inline error with a retry calling `tags.refetch`. Keep the main content available.',
        // Distinct remediation under the same rule MUST remain a separate group
        'app/src/pages/Home.tsx:18: Molecule static quality [query-error-state]: `feed` can fail independently. Show an inline error with a retry calling `feed.refetch`. Keep the main content available.',
        // Distinct static quality rule MUST never collapse under generic lint
        'app/src/__tests__/app.test.tsx:1: Molecule static quality [domain-page-coverage]: Frontend unit tests cover only 1 of 4 domain pages (uncovered: /editor (pages/Editor.tsx)): cover 2 more (at least 3 total).',
        // Same rule + same remediation at two different lines collapses into one 2x group
        'app/src/pages/A.tsx:4: Molecule static quality [hardcoded-tailwind-color]: Hardcoded Tailwind color breaks dark mode.',
        'app/src/pages/B.tsx:9: Molecule static quality [hardcoded-tailwind-color]: Hardcoded Tailwind color breaks dark mode.',
        // Distinct unknown diagnostics preserve individual identity; identical raw whitespace-normalized duplicates deduplicate
        'app/src/custom.ts:3: Custom check failure alpha',
        'app/src/custom.ts:3: Custom check failure   alpha',
        'app/src/custom.ts:7: Custom check failure beta',
        'Unformatted tool diagnostic one',
        'Unformatted tool diagnostic   one',
        'Unformatted tool diagnostic two',
      ],
      { staticDiagnostics },
    )

    expect(grouped.lines).toHaveLength(8)
    expect(grouped.lines[0]).toContain('[query-error-state]')
    expect(grouped.lines[0]).toContain('`tags`')
    expect(grouped.lines[0]).not.toContain('(2x)')
    expect(grouped.lines[1]).toContain('[query-error-state]')
    expect(grouped.lines[1]).toContain('`feed`')
    expect(grouped.lines[2]).toContain('[domain-page-coverage]')
    expect(grouped.lines[3]).toContain('app/src/pages/A.tsx:4, app/src/pages/B.tsx:9 (2x)')
    expect(grouped.lines[3]).toContain('[hardcoded-tailwind-color]')
    expect(grouped.lines[4]).toContain('Custom check failure alpha')
    expect(grouped.lines[5]).toContain('Custom check failure beta')
    expect(grouped.lines[6]).toBe('Unformatted tool diagnostic one')
    expect(grouped.lines[7]).toBe('Unformatted tool diagnostic two')
    for (const line of grouped.lines) expect(line).not.toContain('\u2014')

    // End-to-end check run attaches structured `staticDiagnostics` on failed lint step
    const root = fixtureDir({
      'package.json': JSON.stringify({ name: 'diag-app', workspaces: ['app'] }),
      'app/package.json': JSON.stringify({
        name: 'diag-web',
        scripts: { lint: 'node -e "process.exit(0)"', test: 'vitest run' },
        dependencies: {
          '@molecule/app-react': '1.0.0',
          '@molecule/app-ui': '1.0.0',
          '@molecule/app-ui-react': '1.0.0',
          '@molecule/app-query-react': '1.0.0',
        },
      }),
      'app/src/pages/Home.tsx': [
        "import { useQuery } from '@molecule/app-query-react'",
        'export function Home() {',
        "  const tags = useQuery({ key: ['tags'], fetch: (signal) => fetch('/api/tags', { signal }) })",
        '  return <main>{String(tags.data)}</main>',
        '}',
      ].join('\n'),
      'app/src/pages/Editor.tsx': 'export function Editor() { return <main>Editor</main> }\n',
      'app/src/pages/Profile.tsx': 'export function Profile() { return <main>Profile</main> }\n',
      'app/src/__tests__/app.test.tsx': [
        "import { createRoot } from 'react-dom/client'",
        "import { it } from 'vitest'",
        "import { Editor } from '../pages/Editor.js'",
        "it('mounts editor', () => { createRoot(document.body).render(<Editor />); document.body.click() })",
      ].join('\n'),
    })
    const res = await runCheckLocal(root, { steps: ['lint'], noCache: true }, { budgetMs: 30_000 })
    if ('error' in res) throw new Error(res.error)
    expect(res.ok).toBe(false)
    const lintStep = res.results.find((s) => s.kind === 'lint')
    expect(lintStep?.staticDiagnostics).toBeDefined()
    const ruleIds = new Set(lintStep!.staticDiagnostics!.map((d) => d.ruleId))
    expect(ruleIds.has('query-error-state')).toBe(true)
    expect(ruleIds.has('domain-page-coverage')).toBe(true)
    expect(ruleIds.has('lint')).toBe(false)
    for (const d of lintStep!.staticDiagnostics!) {
      expect(d.remediationKey).toBeTruthy()
      expect(d.message).not.toContain('\u2014')
    }
    expect(res.report).toContain('[query-error-state]')
    expect(res.report).toContain('[domain-page-coverage]')
    expect(res.report).not.toContain('\u2014')
  })

  it('Wave 35 B2: reports package source and configuration changed paths accurately without calling API edits app source, and reuses all eligible API steps on frontend-only edits', async () => {
    const root = fixtureDir({
      'package.json': JSON.stringify({
        name: 'blog-cache-ws',
        private: true,
        workspaces: ['api', 'app'],
        scripts: { build: 'echo ok', start: 'echo ok' },
      }),
      'README.md': '# Blog\n\nRun `npm run build` and `NODE_ENV=production npm start`.\n',
      'api/package.json': JSON.stringify({
        name: 'blog-api',
        scripts: {
          typecheck: 'node -e "process.exit(0)"',
          lint: 'node -e "process.exit(0)"',
          build:
            "node -e \"const fs=require('node:fs');fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/index.js','export const ok=1\\n')\"",
          test: 'node -e "console.log(\'Tests  2 passed (2)\')"',
        },
        dependencies: { '@molecule/api-http': '1.0.0' },
      }),
      'api/tsconfig.json': JSON.stringify({ compilerOptions: { strict: true } }),
      'api/.env.example': 'PORT=4000\nSQLITE_PATH=./dev.db\n',
      'api/src/devSeed.ts': 'export const seedVersion = 1\n',
      'app/package.json': JSON.stringify({
        name: 'blog-app',
        scripts: {
          typecheck: 'node -e "process.exit(0)"',
          lint: 'node -e "process.exit(0)"',
          build:
            "node -e \"const fs=require('node:fs');fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/index.html','<h1>ok</h1>')\"",
          test: 'node -e "console.log(\'Tests  2 passed (2)\')"',
        },
        dependencies: { react: '19.0.0', '@molecule/app-ui-react': '1.0.0' },
      }),
      'app/tsconfig.json': JSON.stringify({ compilerOptions: { strict: true } }),
      'app/src/Home.tsx': 'export const Home = () => "v1"\n',
    })

    // 1. Cold check populates cache for all API and app steps.
    const cold = await runCheckLocal(
      root,
      { steps: ['typecheck', 'lint', 'build', 'unit'] },
      { budgetMs: 30_000 },
    )
    if ('error' in cold) throw new Error(cold.error)
    expect(cold.ok, cold.report).toBe(true)

    // 2. Editing BOTH api/src/devSeed.ts and api/.env.example invalidates API steps with accurate label & changed paths.
    writeFileSync(join(root, 'api', 'src', 'devSeed.ts'), 'export const seedVersion = 2\n')
    writeFileSync(join(root, 'api', '.env.example'), 'PORT=4000\nSQLITE_PATH=./dev-v2.db\n')
    const afterApiBoth = await runCheckLocal(
      root,
      { steps: ['typecheck', 'lint', 'build', 'unit'] },
      { budgetMs: 30_000 },
    )
    if ('error' in afterApiBoth) throw new Error(afterApiBoth.error)
    expect(afterApiBoth.ok, afterApiBoth.report).toBe(true)
    for (const stepName of ['typecheck (api)', 'lint (api)', 'build (api)', 'unit (api)']) {
      const step = afterApiBoth.results.find((s) => s.name === stepName)
      expect(step?.reused).toBeUndefined()
      expect(step?.rerunReason).toBe(
        'Package source and configuration changed: api/src/devSeed.ts, api/.env.example',
      )
      expect(step?.rerunReason).not.toContain('app source')
    }
    expect(afterApiBoth.report).not.toContain('app source')
    expect(afterApiBoth.report).not.toContain('\u2014')

    // 3. Editing ONLY api/src/devSeed.ts reports "Package source changed: api/src/devSeed.ts".
    writeFileSync(join(root, 'api', 'src', 'devSeed.ts'), 'export const seedVersion = 3\n')
    const afterApiSrc = await runCheckLocal(
      root,
      { steps: ['typecheck', 'unit'] },
      { budgetMs: 30_000 },
    )
    if ('error' in afterApiSrc) throw new Error(afterApiSrc.error)
    expect(afterApiSrc.results.find((s) => s.name === 'typecheck (api)')?.rerunReason).toBe(
      'Package source changed: api/src/devSeed.ts',
    )
    expect(afterApiSrc.results.find((s) => s.name === 'unit (api)')?.rerunReason).toBe(
      'Package source changed: api/src/devSeed.ts',
    )

    // Re-populate full cache before frontend-only edit.
    const warmed = await runCheckLocal(
      root,
      { steps: ['typecheck', 'lint', 'build', 'unit'] },
      { budgetMs: 30_000 },
    )
    if ('error' in warmed) throw new Error(warmed.error)
    expect(warmed.ok).toBe(true)

    // 4. Exclusively frontend (`app/`) edit MUST reuse ALL eligible API steps (`typecheck`, `lint`, `build`, `unit`).
    writeFileSync(join(root, 'app', 'src', 'Home.tsx'), 'export const Home = () => "v2"\n')
    const afterAppOnly = await runCheckLocal(
      root,
      { steps: ['typecheck', 'lint', 'build', 'unit'] },
      { budgetMs: 30_000 },
    )
    if ('error' in afterAppOnly) throw new Error(afterAppOnly.error)
    expect(afterAppOnly.ok, afterAppOnly.report).toBe(true)
    for (const apiStepName of ['typecheck (api)', 'lint (api)', 'build (api)', 'unit (api)']) {
      expect(afterAppOnly.results.find((s) => s.name === apiStepName)?.reused).toBe(true)
    }
    for (const appStepName of ['typecheck (app)', 'lint (app)', 'build (app)', 'unit (app)']) {
      const appStep = afterAppOnly.results.find((s) => s.name === appStepName)
      expect(appStep?.reused).toBeUndefined()
      expect(appStep?.rerunReason).toBe('Package source changed: app/src/Home.tsx')
    }
  })

  it('Wave 37B: plans full-stack serve via RuntimePlan without swapping App onto API port 4000 and defaults requireOk to true', () => {
    const root = fixtureDir({
      'package.json': JSON.stringify({
        name: 'blog-fullstack',
        workspaces: ['api', 'app'],
        scripts: {
          dev: 'concurrently -k -n api,app npm:dev:api npm:dev:app',
          'dev:api': 'npm run dev --workspace=api',
          'dev:app': 'npm run dev --workspace=app',
          start: 'npm run start --workspace=api',
        },
      }),
      'api/package.json': JSON.stringify({
        name: 'blog-api',
        scripts: { dev: 'tsx src/server.ts' },
      }),
      'app/package.json': JSON.stringify({ name: 'blog-app', scripts: { dev: 'vite' } }),
    })

    const { steps } = planCheckSteps(discoverPackages(root), {
      budgetMs: BUDGET,
      steps: ['serve'],
      serve: {
        ready: new URL('http://localhost:4000/health/ready'),
        run: 'curl -sf "$MLCL_SERVE_URL"',
      },
    })
    const serveStep = steps.find((step) => step.kind === 'serve')
    expect(serveStep).toBeDefined()
    expect(serveStep?.kind).toBe('serve')
    if (serveStep?.kind === 'serve') {
      expect(serveStep.requireOk).toBe(true)
      expect(serveStep.targetRole).toBe('api')
      expect(serveStep.projectKind).toBe('full-stack')
      expect(serveStep.services).toHaveLength(2)
      const apiSvc = serveStep.services?.find((svc) => svc.role === 'api')
      const appSvc = serveStep.services?.find((svc) => svc.role === 'app')
      expect(apiSvc?.port).toBe(4000)
      expect(apiSvc?.readyPath).toBe('/health/ready')
      expect(appSvc?.port).toBe(3000)
      expect(appSvc?.dependsOn).toEqual(['api'])
      expect(appSvc?.upstreamEnv).toEqual({ api: 'VITE_API_PROXY_TARGET' })
      expect(appSvc?.proxyReadyPath).toBe('/health/ready')
    }
  })

  it('Wave 37-09: groups ESLint findings by rule + remedy so distinct no-raw-class-names fixes survive same-line dedup while 60 autofix lines collapse', () => {
    const rule = 'molecule-local/no-raw-class-names'
    const aliasRule = '@molecule/no-raw-class-names'
    const appColourAccent = `app/src/pages/Home.tsx:42: Tailwind class "bg-accent text-on-accent" is written as text, and names a colour this app defines ('accent', 'on-accent') that is not declared for the type checker. Declare it in \`src/app-colors.d.ts\`: \`export {}\` and \`declare module '@molecule/app-ui' { interface AppColors { 'accent': true; 'on-accent': true } }\`. The fix then writes the call. (${rule})`
    const appColourBrand = `app/src/pages/Home.tsx:50: Tailwind class "bg-brand" is written as text, and names a colour this app defines ('brand') that is not declared for the type checker. Declare it in \`src/app-colors.d.ts\`: \`export {}\` and \`declare module '@molecule/app-ui' { interface AppColors { 'brand': true } }\`. The fix then writes the call. (${rule})`
    const appFontInter = `app/src/pages/Home.tsx:42: Tailwind class "font-['Inter']" is written as text, and names a font family ('Inter') that is not declared for the type checker. Declare it in \`src/app-fonts.d.ts\`: \`export {}\` and \`declare module '@molecule/app-ui' { interface AppFonts { Inter: true } }\`. The fix then writes the call. (${rule})`
    const unsupportedHalf = `app/src/pages/Home.tsx:42: Tailwind class "h-0.5" is written as text, and the class map has no call that returns it: add one to UIClassMap in @molecule/app-ui and the ClassMap bonds. The other classes of its string are cm.sp('p', 4). (${rule})`
    const unsupportedRounded = `app/src/pages/Card.tsx:12: Tailwind class "rounded-xl" is written as text. Take it from getClassMap(): use the \`cm.*\` method that returns it, or add that method to UIClassMap in @molecule/app-ui and the ClassMap bonds. (${aliasRule})`
    const drawsNothingLine = `app/src/pages/Home.tsx:42: Class "transform" is written as text, and draws nothing: it is a switch of Tailwind 3, which Tailwind 4 needs for nothing. Remove it. (${rule})`
    const builtLine = `app/src/pages/Home.tsx:60: A class name is built from text here (\`gap-\${n}\`). Pass typed values to a ClassMap method instead, such as cm.gap(n). (${rule})`
    const loadTimeLine = `app/src/pages/Home.tsx:5: Tailwind class "p-4" is written as text in a value the module builds as it loads, before the app has a class map, so no call can stand there. Write cm.sp('p', 4) instead, inside the function that uses the value. (${rule})`
    const autofixLines = Array.from(
      { length: 60 },
      (_, idx) =>
        `app/src/pages/List.tsx:${idx + 1}: Tailwind class "p-${(idx % 6) + 1} flex" is written as text. Write cm.sp('p', ${(idx % 6) + 1}), cm.flex() instead: calls on the class map. (${rule})`,
    )

    expect(deriveEslintRemediationKey(rule, appColourAccent)).toBe('app-colour:accent,on-accent')
    expect(deriveEslintRemediationKey(rule, appColourBrand)).toBe('app-colour:brand')
    expect(deriveEslintRemediationKey(rule, appFontInter)).toBe('app-font:inter')
    expect(deriveEslintRemediationKey(rule, unsupportedHalf)).toBe('unsupported:h-0.5')
    expect(deriveEslintRemediationKey(aliasRule, unsupportedRounded)).toBe('unsupported:rounded-xl')
    expect(deriveEslintRemediationKey(rule, drawsNothingLine)).toBe('draws-nothing')
    expect(deriveEslintRemediationKey(rule, builtLine)).toBe('built')
    expect(deriveEslintRemediationKey(rule, loadTimeLine)).toBe('load-time')
    expect(deriveEslintRemediationKey(rule, autofixLines[0]!)).toBe('autofix-calls')

    const allErrors = [
      ...autofixLines,
      appColourAccent,
      appColourBrand,
      appFontInter,
      unsupportedHalf,
      unsupportedRounded,
      drawsNothingLine,
      builtLine,
      loadTimeLine,
    ]

    // Every distinct remedy survives selectRepresentativeErrors even behind 60 autofix errors.
    const selected = selectRepresentativeErrors(allErrors, 10)
    expect(
      selected.some((line) => line.includes('src/app-colors.d.ts') && line.includes("'accent'")),
    ).toBe(true)
    expect(
      selected.some((line) => line.includes('src/app-colors.d.ts') && line.includes("'brand'")),
    ).toBe(true)
    expect(
      selected.some((line) => line.includes('src/app-fonts.d.ts') && line.includes("'Inter'")),
    ).toBe(true)
    expect(selected.some((line) => line.includes('"h-0.5"'))).toBe(true)
    expect(selected.some((line) => line.includes('"rounded-xl"'))).toBe(true)
    expect(selected.some((line) => line.includes('draws nothing'))).toBe(true)
    expect(selected.some((line) => line.includes('built from text'))).toBe(true)
    expect(selected.some((line) => line.includes('module builds as it loads'))).toBe(true)
    expect(selected.some((line) => line.includes('app/src/pages/List.tsx:1:'))).toBe(true)

    // groupErrorsByRule keeps all 4 same-line Home.tsx:42 remedies separate while collapsing 60 autofix lines into 1 group.
    const grouped = groupErrorsByRule(allErrors)
    expect(grouped.lines).toHaveLength(9)
    expect(grouped.coveredCount).toBe(68)
    expect(grouped.lines[0]).toContain('(60x)')
    expect(
      grouped.lines.some(
        (line) => line.includes('Home.tsx:42:') && line.includes('src/app-colors.d.ts'),
      ),
    ).toBe(true)
    expect(
      grouped.lines.some(
        (line) => line.includes('Home.tsx:42:') && line.includes('src/app-fonts.d.ts'),
      ),
    ).toBe(true)
    expect(
      grouped.lines.some((line) => line.includes('Home.tsx:42:') && line.includes('"h-0.5"')),
    ).toBe(true)
    expect(
      grouped.lines.some((line) => line.includes('Home.tsx:42:') && line.includes('draws nothing')),
    ).toBe(true)

    // Non-no-raw-class-names ESLint rules collapse identical normalized remedies while keeping distinct remedies separate.
    const otherGrouped = groupErrorsByRule([
      "src/a.ts:1: 'foo' is defined but never used. (@typescript-eslint/no-unused-vars)",
      "src/b.ts:2: 'bar' is defined but never used. (@typescript-eslint/no-unused-vars)",
      "src/a.ts:1: 'foo' is assigned a value but never used. (@typescript-eslint/no-unused-vars)",
    ])
    expect(otherGrouped.lines).toHaveLength(2)
    expect(otherGrouped.lines[0]).toContain('src/a.ts:1, src/b.ts:2 (2x)')
    expect(otherGrouped.lines[1]).toContain('assigned a value but never used')

    // Wave 37 Phase 5: distinct `Write ... instead` shapes (manual non-autofix rewrite and
    // deferred load-time helper) never collapse into `autofix-calls` or `load-time`.
    const loadTimeDeferred = `app/src/pages/Home.tsx:6: Tailwind class "p-4" is written as text in a value the module builds as it loads, before the app has a class map. Write () => getClassMap().sp('p', 4) instead: a function, called where the value is used. (${rule})`
    const customWriteInstead = `app/src/pages/Home.tsx:7: Custom theme token "bg-hero" is written as text. Write var(--hero-bg) instead in theme.css. (${rule})`
    expect(deriveEslintRemediationKey(rule, loadTimeDeferred)).toBe('load-time-deferred')
    expect(deriveEslintRemediationKey(rule, customWriteInstead)).not.toBe('autofix-calls')
    const mixedWriteGrouped = groupErrorsByRule([
      autofixLines[0]!,
      autofixLines[1]!,
      loadTimeLine,
      loadTimeDeferred,
      customWriteInstead,
    ])
    expect(mixedWriteGrouped.lines).toHaveLength(4)
  })

  it('Wave 37 Phase 5: planCheckSteps preserves App / readiness when frontend /health/ready is targeted and uses /health for Hono APIs', () => {
    const dir = mkdtempSync(join(tmpdir(), 'mlcl-check-p5-plan-'))
    try {
      mkdirSync(join(dir, 'api'), { recursive: true })
      mkdirSync(join(dir, 'app'), { recursive: true })
      writeFileSync(
        join(dir, 'package.json'),
        JSON.stringify({ name: 'p5-fs', workspaces: ['api', 'app'] }),
      )
      writeFileSync(
        join(dir, 'api', 'package.json'),
        JSON.stringify({
          name: 'p5-api',
          scripts: { dev: 'tsx src/server.ts' },
          dependencies: { express: '5.0.0' },
        }),
      )
      writeFileSync(
        join(dir, 'app', 'package.json'),
        JSON.stringify({ name: 'p5-app', scripts: { dev: 'vite' } }),
      )
      const planned = planCheckSteps(discoverPackages(dir), {
        budgetMs: BUDGET,
        steps: ['serve'],
        serve: {
          ready: new URL('http://localhost:3000/health/ready'),
          run: 'node -e "process.exit(0)"',
        },
      })
      const serveStep = planned.steps.find((s) => s.kind === 'serve')
      expect(serveStep && 'services' in serveStep ? serveStep.services : undefined).toBeDefined()
      if (serveStep && 'services' in serveStep && serveStep.services) {
        const appSvc = serveStep.services.find((svc) => svc.role === 'app')
        expect(appSvc?.readyPath).toBe('/')
        expect(appSvc?.proxyReadyPath).toBe('/health/ready')
        expect(appSvc?.targetReadyUrl?.href).toBe('http://localhost:3000/health/ready')
      }

      // Hono API uses `/health` for both API readyPath and App proxyReadyPath.
      writeFileSync(
        join(dir, 'api', 'package.json'),
        JSON.stringify({
          name: 'p5-hono-api',
          scripts: { dev: 'tsx src/server.ts' },
          dependencies: { '@molecule/api-server-default-hono': '1.0.0', hono: '4.0.0' },
        }),
      )
      const honoPlanned = planCheckSteps(discoverPackages(dir), {
        budgetMs: BUDGET,
        steps: ['serve'],
        serve: {
          ready: new URL('http://localhost:3000/'),
          run: 'node -e "process.exit(0)"',
        },
      })
      const honoServe = honoPlanned.steps.find((s) => s.kind === 'serve')
      if (honoServe && 'services' in honoServe && honoServe.services) {
        expect(honoServe.services.find((svc) => svc.role === 'api')?.readyPath).toBe('/health')
        expect(honoServe.services.find((svc) => svc.role === 'app')?.proxyReadyPath).toBe('/health')
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
