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
const providers = ['amazon', 'molecule', 'google', 'deepl', 'bergamot']
const cloudEndpoints = {
  google: {
    key: 'GOOGLE_TRANSLATE_API_KEY',
    endpointOverride: 'GOOGLE_TRANSLATE_BASE_URL',
    origins: ['https://translation.googleapis.com'],
  },
  deepl: {
    key: 'DEEPL_API_KEY',
    endpointOverride: 'DEEPL_BASE_URL',
    origins: ['https://api.deepl.com', 'https://api-free.deepl.com'],
  },
}
const providerPackage = (name) => `${core}-${name}`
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
      selected.includes(core) &&
        providers.every((name) => selected.includes(providerPackage(name)) === (mode === name)),
      'Unexpected Go translation selection.',
    )
  }
  assert(
    source.includes('config.Translation = translationProvider') === providers.includes(mode),
    'Go translation wiring differs from the selected provider.',
  )
  if (mode === 'molecule') {
    assert(
      source.includes('ServicesURL: "https://api.molecule.dev/api/v1/services"'),
      'The hosted translation key is not scoped to the canonical service.',
    )
  }
  if (mode === 'amazon') {
    assert(
      source.includes('translationawssdk.NewDefaultEndpointResolverV2()') &&
        /Credentials:\s+translationSettings\.Credentials/.test(source) &&
        !source.includes('AWS_TRANSLATE_ENDPOINT'),
      'Amazon Translate did not scope credentials to the official endpoint.',
    )
  }
  if (mode === 'bergamot') {
    assert(
      source.includes('/bonds/translation/bergamot') &&
        source.includes('translationProvider.Close') &&
        !source.includes('translationKeyEnv'),
      'Bergamot should own its workers and use no hosted credentials.',
    )
  }
  if (Object.hasOwn(cloudEndpoints, mode)) {
    const { key, endpointOverride, origins } = cloudEndpoints[mode]
    assert(
      origins.every((origin) => source.includes(`"${origin}"`)) &&
        source.includes(`translationKeyEnv = "${key}"`) &&
        /BaseURL:\s+translationEndpoint/.test(source) &&
        !source.includes(endpointOverride),
      'The translation scaffold did not scope its credential to the selected service.',
    )
    if (mode === 'deepl') {
      assert(
        source.includes('strings.HasSuffix(translationKey, ":fx")'),
        'DeepL did not select its API Free endpoint by key suffix.',
      )
    }
  }
  const result = await run('go', ['mod', 'edit', '-json'], project, env)
  const manifest = JSON.parse(passed(result, 'Read the generated translation module'))
  assert(
    !manifest.Replace?.length &&
      manifest.Require?.some(
        (entry) => entry.Path === goApi.module && entry.Version === goApi.version,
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
  const names = [
    'PATH',
    'HOME',
    'TMPDIR',
    'GOCACHE',
    'GOMODCACHE',
    'GOPATH',
    'GOTOOLCHAIN',
    'HTTP_PROXY',
    'HTTPS_PROXY',
    'ALL_PROXY',
    'NO_PROXY',
    'http_proxy',
    'https_proxy',
    'all_proxy',
    'no_proxy',
  ]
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
    providers.every((name) =>
      semver.gte(goApi.version, goApi.packages[providerPackage(name)].minimumRuntime),
    ),
    'The configured Go version must meet the translation providers’ floors.',
  )
  const root = await mkdtemp(join(tmpdir(), 'go-translation-'))
  try {
    const bergamotCache = process.env.MOLECULE_TEST_BERGAMOT_CACHE
    const awsProfile = join(root, 'go-translation-aws-profile')
    await writeFile(awsProfile, '', { flag: 'wx', mode: 0o600 })
    const env = {
      ...isolatedEnv(),
      DATABASE_PATH: join(root, 'go-translation.sqlite'),
      DATABASE_URL: '',
      AWS_CONFIG_FILE: awsProfile,
      AWS_SHARED_CREDENTIALS_FILE: awsProfile,
      AWS_EC2_METADATA_DISABLED: 'true',
      AWS_ACCESS_KEY_ID: 'go-translation-fixture',
      AWS_SECRET_ACCESS_KEY: randomBytes(24).toString('hex'),
      AWS_TRANSLATE_ENDPOINT: 'http://127.0.0.1:1',
      GOOGLE_TRANSLATE_API_KEY: 'go-google-translation-fixture',
      GOOGLE_TRANSLATE_BASE_URL: 'http://127.0.0.1:1',
      DEEPL_API_KEY: 'go-deepl-translation-fixture:fx',
      DEEPL_BASE_URL: 'http://127.0.0.1:1',
      BERGAMOT_CACHE_DIR: bergamotCache || join(root, 'go-bergamot-cache'),
      GO_MLCL_BERGAMOT_LIVE: bergamotCache ? '1' : '',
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
    const ownedExample = await readFile(join(project, '.env.example'))
    const molecule = providerPackage('molecule')
    const amazon = providerPackage('amazon')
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

    const conflict = await runCLI(['add', amazon, '--inject'], project, env)
    assert(
      conflict.failed &&
        !conflict.timedOut &&
        conflict.stderr.includes('Select one Go translation provider'),
      'Translation injection accepted two providers.',
    )
    await verifySelection(project, 'molecule', goApi, env)
    passed(
      await runCLI(['swap', amazon, '--replace', molecule], project, env),
      'Swap hosted translation for Amazon Translate',
    )
    await verifySelection(project, 'amazon', goApi, env)
    await check(project, 'amazon', env)
    passed(
      await runCLI(['swap', molecule, '--replace', amazon], project, env),
      'Swap Amazon Translate for hosted translation',
    )
    await verifySelection(project, 'molecule', goApi, env)
    assert(
      (await readFile(join(project, 'main.go'))).equals(owned),
      'Translation swap changed application-owned code.',
    )
    await check(project, 'molecule', env)

    const selectedAtCreation = await scaffold(root, 'go-hosted-translation', molecule, env)
    await verifySelection(selectedAtCreation, 'molecule', goApi, env)
    let previous = molecule
    for (const mode of Object.keys(cloudEndpoints)) {
      const next = providerPackage(mode)
      const created = await scaffold(root, `go-${mode}-translation`, next, env)
      await verifySelection(created, mode, goApi, env)
      const example = await readFile(join(created, '.env.example'), 'utf8')
      assert(
        example.split('\n').includes(`${cloudEndpoints[mode].key}=`),
        'The new translation scaffold did not include its empty credential binding.',
      )
      passed(
        await runCLI(['swap', next, '--replace', previous], project, env),
        `Swap to ${mode} translation`,
      )
      await verifySelection(project, mode, goApi, env)
      await check(project, mode, env)
      previous = next
    }
    const bergamot = providerPackage('bergamot')
    const offline = await scaffold(root, 'go-bergamot-translation', bergamot, env)
    await verifySelection(offline, 'bergamot', goApi, env)
    const offlineExample = (await readFile(join(offline, '.env.example'), 'utf8')).split('\n')
    assert(
      ['BERGAMOT_CACHE_DIR=', 'BERGAMOT_WASM_PATH=', 'BERGAMOT_GLUE_PATH='].every((entry) =>
        offlineExample.includes(entry),
      ) && !offlineExample.includes('MOLECULE_API_KEY='),
      'Bergamot should expose only local model settings.',
    )
    passed(
      await runCLI(['swap', bergamot, '--replace', previous], project, env),
      'Swap to Bergamot',
    )
    await verifySelection(project, 'bergamot', goApi, env)
    await check(project, 'bergamot', env)
    assert(
      (await readFile(join(project, 'main.go'))).equals(owned) &&
        (await readFile(join(project, '.env.example'))).equals(ownedExample),
      'Cloud translation swaps changed application-owned project files.',
    )
    console.log(
      bergamotCache
        ? 'Go SQLite passed translation providers and live Bergamot CPU inference.'
        : 'Go SQLite passed translation providers, including offline Bergamot wiring and swaps.',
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
