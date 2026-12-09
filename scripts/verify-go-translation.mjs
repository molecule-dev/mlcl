#!/usr/bin/env node
/** Check Go translation scaffolds and their typed bindings without sending translations. */
import { randomBytes } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'
import semver from 'semver'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const core = '@molecule/api-ai-translation'
const molecule = '@molecule/api-ai-translation-molecule'
const steps = ['typecheck', 'lint', 'build', 'unit']

class VerificationError extends Error {}

function assert(condition, message) {
  if (!condition) throw new VerificationError(message)
}

function run(command, args, cwd, env) {
  return execa(command, args, { cwd, env, extendEnv: false, reject: false, timeout: 300_000 })
}

function runCLI(args, cwd, env) {
  return run(process.execPath, [cli, ...args], cwd, env)
}

function passed(result, label) {
  assert(
    !result.failed,
    result.timedOut
      ? `${label} timed out.`
      : `${label} failed (exit ${result.exitCode ?? 'unknown'}).`,
  )
  return result.stdout
}

async function scaffold(root, name, selected, env) {
  passed(
    await runCLI(
      [
        'create',
        name,
        '--type',
        'api',
        '--backend',
        'go',
        '--skip-install',
        '--no-verify',
        '--packages',
        selected,
      ],
      root,
      env,
    ),
    'Create a Go translation fixture',
  )
  return join(root, name)
}

async function verifySelection(project, mode, goApi, env) {
  const state = JSON.parse(await readFile(join(project, 'molecule.go.json'), 'utf8'))
  const source = await readFile(join(project, 'molecule_generated.go'), 'utf8')
  for (const selected of [state.requested, state.injected]) {
    assert(
      selected.includes(core) && selected.includes(molecule) === (mode === 'molecule'),
      'Unexpected Go translation selection.',
    )
  }
  assert(
    source.includes('config.Translation = translationProvider') === (mode === 'molecule'),
    'Go translation wiring differs from the selected provider.',
  )
  if (mode === 'molecule') {
    assert(
      source.includes('ServicesURL: "https://api.molecule.dev/api/v1/services"'),
      'The hosted translation key is not scoped to the canonical service.',
    )
  }
  const result = await run('go', ['mod', 'edit', '-json'], project, env)
  const manifest = JSON.parse(passed(result, 'Read the generated translation module'))
  assert(
    !manifest.Replace?.length &&
      manifest.Require?.some(
        ({ Path, Version }) => Path === goApi.module && Version === goApi.version,
      ),
    'Expected the signed configured Go runtime and no replacement.',
  )
}

async function check(project, mode, env) {
  const report = JSON.parse(
    passed(
      await runCLI(['check', '--steps', steps.join(','), '--json'], project, {
        ...env,
        GO_MLCL_TRANSLATION_MODE: mode,
      }),
      `Go translation ${mode} check`,
    ),
  )
  for (const kind of steps) {
    const results = report.results?.filter((result) => result.kind === kind)
    assert(
      results?.length && results.every((result) => result.status === 'passed'),
      `Go translation ${mode} ${kind} failed.`,
    )
  }
}

function isolatedEnv() {
  const names = ['PATH', 'HOME', 'TMPDIR', 'GOCACHE', 'GOMODCACHE', 'GOPATH', 'GOTOOLCHAIN']
  const system = Object.fromEntries(
    names.flatMap((name) => {
      const value = process.env[name]
      return value === undefined ? [] : [[name, value]]
    }),
  )
  return {
    ...system,
    GOWORK: 'off',
    MOLECULE_TELEMETRY: '0',
    JWT_SECRET: randomBytes(32).toString('hex'),
    MOLECULE_API_KEY: 'mk_go-translation-fixture',
    SECURE_COOKIES: 'false',
    PARTITIONED_COOKIES: 'false',
  }
}

async function verifyTranslations() {
  assert(
    !process.env.MLCL_GO_RUNTIME_DIR,
    'Clear MLCL_GO_RUNTIME_DIR to use the signed public runtime.',
  )
  const { goApi } = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  assert(
    semver.gte(goApi.version, goApi.packages[molecule].minimumRuntime),
    'The configured Go version must meet the hosted translation floor.',
  )
  const root = await mkdtemp(join(tmpdir(), 'go-translation-'))
  try {
    const env = {
      ...isolatedEnv(),
      DATABASE_PATH: join(root, 'go-translation.sqlite'),
      DATABASE_URL: '',
    }
    const project = await scaffold(root, 'go-translation-api', core, env)
    const probe = await readFile(new URL('./verify-go-translation.go.tpl', import.meta.url))
    await writeFile(join(project, 'go_translation_test.go'), probe, { flag: 'wx' })
    passed(
      await run('go', ['mod', 'tidy'], project, env),
      'Resolve the generated translation test dependencies',
    )
    await verifySelection(project, 'core', goApi, env)
    await check(project, 'core', env)

    const owned = await readFile(join(project, 'main.go'))
    passed(
      await runCLI(['add', molecule, '--inject'], project, env),
      'Inject hosted Molecule translation',
    )
    await verifySelection(project, 'molecule', goApi, env)
    assert(
      (await readFile(join(project, 'main.go'))).equals(owned),
      'Translation injection changed application-owned code.',
    )
    await check(project, 'molecule', env)

    const selectedAtCreation = await scaffold(root, 'go-hosted-translation', molecule, env)
    await verifySelection(selectedAtCreation, 'molecule', goApi, env)
    console.log(
      'Go SQLite passed explicit hosted translation wiring, injection and compiler checks.',
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verifyTranslations()
} catch (error) {
  console.error(
    error instanceof VerificationError ? error.message : 'The Go translation verifier failed.',
  )
  process.exitCode = 1
}
