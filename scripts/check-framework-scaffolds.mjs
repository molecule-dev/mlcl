#!/usr/bin/env node
/**
 * A fresh app scaffold of one app framework passes its own scripts, as a user runs them.
 *
 *   node scripts/check-framework-scaffolds.mjs <framework> [--with-features] [--no-test] [--keep] [--packs <dir>]
 *   node scripts/check-framework-scaffolds.mjs --shard=<N/M> [--both | --with-features] [--no-test] [--keep] [--packs <dir>]
 *   node scripts/check-framework-scaffolds.mjs --list [--shard=<N/M>]   # the framework names, as JSON
 *   node scripts/check-framework-scaffolds.mjs --classes <app dir>   # only the classes step
 *
 * It runs this checkout's CLI (`bin/run.js`, so build it first): `mlcl create --type app
 * --framework <framework>`, in a temporary directory outside any workspace, then `npm install`
 * from npm at the pins registry.json writes, then `mlcl inject` (what `create --skip-install` tells
 * the user to run once the packages are installed: with no molecule checkout beside the CLI, as in
 * CI or on a user's machine, create cannot read the packages, so the bond files come from this
 * step), then the app's `typecheck`, `lint`, `format:check`,
 * `test` and `build` scripts, checks that eslint read every
 * source file under src/, and checks that every class the app's bonded ClassMap returns gets a
 * style in the app's own build (`classes`, scripts/scaffold-classes.mjs: on a device that is
 * NativeWind's compiler; on the web, the CSS the build wrote). Each framework renders its own templates (templates/app/<framework>/),
 * so a template or a pin change can break one framework's scaffold while every other passes:
 * on 2026-11-22 the svelte layout kept passing `afterNavigate` after the pin moved to
 * @molecule/app-routing-sveltekit 3.0.0, whose `SvelteKitExports` reads `navigating` instead,
 * and every fresh svelte app failed svelte-check until a local run of the workspace gate saw it.
 * Angular also checks what Vite serves for the root component in dev. The plain Angular job
 * runs the same check on the visual showcase and boots its client build in jsdom.
 *
 * The framework names are registry.json's `appFrameworks` keys; CI runs one job per name.
 * --with-features scaffolds a full-stack project instead, with one package for each optional
 * feature the framework's templates gate (registry `optionalFeature`: password reset, two-factor,
 * payments, OAuth, push, the settings page, the footer), and checks its app: without them a
 * scaffold writes none of their pages, so the plain app check never compiles that code. Its API
 * runs the same scripts first (`api typecheck` … `api build`), then starts with its own `start`
 * script and must answer `GET /health` with 200 (`api serve`, scripts/scaffold-api-serve.mjs).
 * MLCL_SCAFFOLD_TMP names the parent directory for the scaffold (default: the OS temp dir).
 * --packs <dir> installs each `npm pack` tarball in <dir> in place of its registry pin (a direct
 * dependency and an `overrides` entry), to check a scaffold change against packages that are not
 * published yet; CI and Release never pass it.
 * Exits 1 naming each failed step with the tail of its output.
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { checkApiServes } from './scaffold-api-serve.mjs'
import { checkScaffoldClasses } from './scaffold-classes.mjs'
import { checkScaffoldScripts, run } from './scaffold-workspace-checks.mjs'

const MLCL = join(dirname(fileURLToPath(import.meta.url)), '..')
const frameworks = Object.keys(
  JSON.parse(readFileSync(join(MLCL, 'registry.json'), 'utf8')).appFrameworks ?? {},
)

/**
 * Selects the deterministic 1-based slice `index/total` from an ordered list.
 *
 * @param {readonly string[]} items - Ordered list of frameworks.
 * @param {string} shardSpec - Shard spec in `index/total` format (1-based).
 * @returns {string[]} The items belonging to this shard.
 */
export function selectShard(items, shardSpec) {
  const match = /^(\d+)\/(\d+)$/.exec(String(shardSpec ?? '').trim())
  if (!match) {
    throw new Error(`invalid --shard value "${shardSpec}" (expected <index>/<total>, e.g. 1/4)`)
  }
  const index = Number(match[1])
  const total = Number(match[2])
  if (
    !Number.isInteger(index) ||
    !Number.isInteger(total) ||
    total < 1 ||
    index < 1 ||
    index > total
  ) {
    throw new Error(`invalid --shard value "${shardSpec}" (index must be between 1 and total)`)
  }
  return items.filter((_, i) => i % total === index - 1)
}

/**
 * Builds the isolated subprocess environment for one framework run inside a shard or single run.
 *
 * React exercises npm 12 + `npm_config_strict_allow_scripts=true` when `MLCL_REACT_NPM_BIN` is
 * provided; non-React frameworks explicitly drop `npm_config_strict_allow_scripts` so React's npm
 * 12 setting can never leak across frameworks sharing a runner. When `isolateDatabase` is true and
 * `DATABASE_URL` points to PostgreSQL, each framework gets its own database name so sequential
 * `--with-features` runs never share schema state.
 *
 * @param {string} framework - The framework key from registry.json.
 * @param {NodeJS.ProcessEnv} [baseEnv] - Base environment (defaults to `process.env`).
 * @param {{ isolateDatabase?: boolean }} [options] - Isolation flags.
 * @returns {NodeJS.ProcessEnv} Environment to pass to child processes.
 */
export function envForFramework(framework, baseEnv = process.env, options = {}) {
  const env = { ...baseEnv }
  if (framework === 'react') {
    if (baseEnv.MLCL_REACT_NPM_BIN) {
      env.PATH = `${baseEnv.MLCL_REACT_NPM_BIN}${delimiter}${baseEnv.PATH ?? ''}`
      env.npm_config_strict_allow_scripts = 'true'
    }
  } else {
    delete env.npm_config_strict_allow_scripts
  }
  if (options.isolateDatabase && env.DATABASE_URL) {
    try {
      const parsed = new URL(env.DATABASE_URL)
      if (parsed.protocol === 'postgres:' || parsed.protocol === 'postgresql:') {
        parsed.pathname = `/scaffold_${framework.replace(/[^a-z0-9]/gi, '_').toLowerCase()}`
        env.DATABASE_URL = parsed.toString()
      }
    } catch (_error) {
      // Leave unparseable DATABASE_URL untouched so the API's own check reports it.
    }
  }
  return env
}

/**
 * The packages that turn on every optional feature this framework's templates gate (a feature an
 * API provider brings, this framework's own package such as the settings panel, or the package
 * `features.json` says selects it), as `mlcl create` derives them.
 *
 * @param {string} framework - The framework key.
 * @returns {Promise<string[]>} The package names.
 */
async function featurePackages(framework) {
  const { templateFeaturePackages } = await import('../dist/lib/optional-features.js')
  const { loadRegistry } = await import('../dist/lib/registry.js')
  return templateFeaturePackages(join(MLCL, 'templates', 'app'), framework, loadRegistry())
}

/**
 * Points the app's package.json at the tarballs in a directory: each one replaces the pin of the
 * package it holds, as a direct dependency (when the app has one) and in `overrides`, so every
 * package that depends on it gets the same copy.
 *
 * @param {string} dir - The app.
 * @param {string} packDir - The directory of `npm pack` tarballs.
 * @returns {string[]} The packages replaced.
 */
function usePacks(dir, packDir) {
  const file = join(dir, 'package.json')
  const pkg = JSON.parse(readFileSync(file, 'utf8'))
  const names = []
  for (const tarball of readdirSync(packDir).filter((name) => name.endsWith('.tgz'))) {
    const path = resolve(packDir, tarball)
    const manifest = JSON.parse(
      execFileSync('tar', ['-xOzf', path, 'package/package.json'], { encoding: 'utf8' }),
    )
    const spec = `file:${path}`
    for (const field of ['dependencies', 'devDependencies'])
      if (pkg[field]?.[manifest.name]) pkg[field][manifest.name] = spec
    pkg.overrides = { ...pkg.overrides, [manifest.name]: spec }
    names.push(manifest.name)
  }
  writeFileSync(file, JSON.stringify(pkg, null, 2) + '\n')
  return names
}

/**
 * Checks the installed project's client transform without starting a listener.
 *
 * @param {string} dir - The project directory.
 * @param {string} url - The root component's module URL.
 * @param {string} component - The exported component class name.
 * @param {NodeJS.ProcessEnv} [env] - Optional environment override.
 * @returns {{ ok: boolean, output: string }} The dev AOT check result.
 */
function checkAngularDevAot(dir, url, component, env) {
  return run(
    process.execPath,
    [join(MLCL, 'scripts', 'check-angular-dev-aot.mjs'), url, component],
    dir,
    env,
  )
}

/**
 * Checks the generated visual showcase in the standalone CI checkout.
 *
 * @param {string} parent - The temporary directory for the scaffold gate.
 * @param {string | undefined} packs - Optional tarball directory.
 * @param {NodeJS.ProcessEnv} [env] - Optional environment override.
 * @returns {Promise<{ step: string, ok: boolean, output: string }[]>} The showcase check results.
 */
async function checkAngularShowcase(parent, packs, env) {
  const { createShowcaseProject } = await import('../dist/lib/visual-test.js')
  const { getMoleculeVersion } = await import('../dist/lib/registry.js')
  const { npmInstallArgs } = await import('../dist/lib/npm-install.js')
  const dir = await createShowcaseProject('angular', parent)
  // The visual runner links the local fleet. CI installs the showcase's imports from npm.
  const packages = [
    '@molecule/app-angular',
    '@molecule/app-icons',
    '@molecule/app-icons-molecule',
    '@molecule/app-theme',
    '@molecule/app-theme-css-variables',
    '@molecule/app-ui',
    '@molecule/app-ui-angular',
    '@molecule/app-ui-showcase',
    '@molecule/app-ui-tailwind',
  ]
  const file = join(dir, 'package.json')
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  for (const name of packages) manifest.dependencies[name] = getMoleculeVersion(name)
  writeFileSync(file, JSON.stringify(manifest, null, 2) + '\n')
  if (packs) usePacks(dir, packs)
  const install = run(
    'npm',
    [...npmInstallArgs({ preferOffline: true }), '--ignore-scripts'],
    dir,
    env,
  )
  if (!install.ok) return [{ step: 'showcase-install', ...install }]
  return [
    {
      step: 'showcase-dev-aot',
      ...checkAngularDevAot(dir, '/src/Showcase.ts', 'ShowcaseComponent', env),
    },
    {
      step: 'showcase-render',
      ...run(
        process.execPath,
        [join(MLCL, 'scripts', 'check-angular-showcase-render.mjs')],
        dir,
        env,
      ),
    },
  ]
}

/**
 * Runs a single `(framework, withFeatures)` scaffold verification in an isolated temp directory.
 *
 * @param {string} framework - The framework key.
 * @param {{ withFeatures: boolean, noTest: boolean, keep: boolean, packs?: string, isolateDatabase?: boolean }} options - Run options.
 * @returns {Promise<{ name: string, ok: boolean, ran: string[], failures: { step: string, output: string }[] }>} Check outcome.
 */
export async function checkFramework(
  framework,
  { withFeatures, noTest, keep, packs, isolateDatabase = false },
) {
  const env = envForFramework(framework, process.env, {
    isolateDatabase: isolateDatabase && withFeatures,
  })
  // The project name is the directory name and must be lowercase; mkdtemp's suffix names the parent.
  const parent = mkdtempSync(join(process.env.MLCL_SCAFFOLD_TMP ?? tmpdir(), 'mlcl-scaffold-'))
  const name = `${withFeatures ? 'features' : 'app'}-${framework}`
  const dir = join(parent, name)
  // A full-stack project keeps its app under app/; npm installs both halves from the root.
  const appDir = withFeatures ? join(dir, 'app') : dir
  const failures = []
  const ran = []
  try {
    const created = run(
      process.execPath,
      [
        join(MLCL, 'bin', 'run.js'),
        'create',
        dir,
        '--no-interactive',
        '--skip-install',
        '--type',
        withFeatures ? 'full-stack' : 'app',
        '--packages',
        ['@molecule/app-routing', ...(withFeatures ? await featurePackages(framework) : [])].join(
          ',',
        ),
        '--framework',
        framework,
      ],
      parent,
      env,
    )
    if (!created.ok) failures.push({ step: 'create', output: created.output })
    else {
      if (packs) console.log(`packs in place of their pins: ${usePacks(dir, packs).join(', ')}`)
      const installed = run(
        'npm',
        ['install', '--no-audit', '--no-fund', '--loglevel=notice'],
        dir,
        env,
      )
      const inject = (workspace) =>
        run(
          process.execPath,
          [
            join(MLCL, 'bin', 'run.js'),
            'inject',
            '--force',
            '--no-install',
            '--no-ai',
            '--no-test',
            '-p',
            workspace,
          ],
          dir,
          env,
        )
      let injected = null
      if (installed.ok)
        for (const workspace of withFeatures ? [join(dir, 'api'), appDir] : [dir]) {
          injected = inject(workspace)
          if (!injected.ok) break
        }
      if (!installed.ok) failures.push({ step: 'install', output: installed.output })
      else if (!injected?.ok) failures.push({ step: 'inject', output: injected?.output ?? '' })
      else {
        const { unitRunWithoutTests } = await import('../dist/lib/check.js')
        // A full-stack project's API runs the same scripts first, then starts and answers /health.
        for (const workspace of withFeatures ? [join(dir, 'api'), appDir] : [appDir]) {
          const label = (step) => (workspace === appDir ? step : `api ${step}`)
          for (const { step, ok, output } of checkScaffoldScripts(
            workspace,
            noTest,
            unitRunWithoutTests,
            env,
          )) {
            ran.push(label(step))
            if (!ok) failures.push({ step: label(step), output })
          }
          if (
            workspace !== appDir &&
            !failures.some((failure) => failure.step === label('build'))
          ) {
            const served = await checkApiServes(workspace, env)
            ran.push(label('serve'))
            if (!served.ok) failures.push({ step: label('serve'), output: served.output })
          }
        }
        // A web app is judged on the CSS its build wrote, so a failed build has nothing to judge.
        if (!failures.some((failure) => failure.step === 'build')) {
          const classes = await checkScaffoldClasses(appDir)
          ran.push('classes')
          if (!classes.ok) failures.push({ step: 'classes', output: classes.output })
        }
        if (framework === 'angular') {
          const dev = checkAngularDevAot(appDir, '/src/app.component.ts', 'AppComponent', env)
          ran.push('dev-aot')
          if (!dev.ok) failures.push({ step: 'dev-aot', output: dev.output })
          if (!withFeatures) {
            for (const { step, ok, output } of await checkAngularShowcase(parent, packs, env)) {
              ran.push(step)
              if (!ok) failures.push({ step, output })
            }
          }
        }
      }
    }
  } finally {
    if (keep) console.log(`kept ${dir}`)
    else rmSync(parent, { recursive: true, force: true })
  }
  return { name, ok: failures.length === 0, ran, failures }
}

/**
 * CLI entry point.
 */
async function main() {
  const args = process.argv.slice(2)
  /**
   * The value after a flag (supports both `--flag value` and `--flag=value`).
   *
   * @param {string} flag - The flag name (with `--`).
   * @returns {string | undefined} Its value, when given.
   */
  const flagValue = (flag) => {
    const inline = args.find((arg) => arg.startsWith(`${flag}=`))
    if (inline) return inline.slice(flag.length + 1)
    const idx = args.indexOf(flag)
    return idx >= 0 ? args[idx + 1] : undefined
  }
  const shard = flagValue('--shard')
  if (args.includes('--list')) {
    const selected = shard ? selectShard(frameworks, shard) : frameworks
    console.log(JSON.stringify(selected))
    process.exit(0)
  }
  const classesOnly = flagValue('--classes')
  if (classesOnly) {
    const result = await checkScaffoldClasses(resolve(classesOnly))
    if (!result.ok) {
      console.error(`✗ ${classesOnly} [classes]\n${result.output}`)
      process.exit(1)
    }
    console.log(`✓ ${classesOnly} [classes]: ${result.output}`)
    process.exit(0)
  }
  const packs = flagValue('--packs')
  const flagValues = new Set([packs, shard].filter(Boolean))
  const noTest = args.includes('--no-test')
  const keep = args.includes('--keep')
  const withFeatures = args.includes('--with-features')
  const both = args.includes('--both')

  let targets
  if (shard) {
    targets = selectShard(frameworks, shard)
  } else {
    const framework = args.find((arg) => !arg.startsWith('--') && !flagValues.has(arg))
    if (!framework || !frameworks.includes(framework)) {
      console.error(
        `usage: check-framework-scaffolds.mjs <framework> | --shard=<N/M> [--both | --with-features] [--no-test] [--keep] [--packs <dir>]; ` +
          `the framework is one of registry.json's appFrameworks: ${frameworks.join(', ')}`,
      )
      process.exit(2)
    }
    targets = [framework]
  }

  const modes = both ? [false, true] : [withFeatures]
  const allFailures = []
  for (const framework of targets) {
    for (const features of modes) {
      const result = await checkFramework(framework, {
        withFeatures: features,
        noTest,
        keep,
        packs,
        isolateDatabase: Boolean(shard),
      })
      if (result.ok) {
        console.log(`✓ ${result.name}: a fresh scaffold passes ${result.ran.join(', ')}`)
      } else {
        for (const { step, output } of result.failures) {
          console.error(`✗ ${result.name} [${step}]\n${output.split('\n').slice(-40).join('\n')}\n`)
        }
        allFailures.push(result)
      }
    }
  }
  if (allFailures.length) process.exit(1)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main()
}
