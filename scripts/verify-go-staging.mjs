#!/usr/bin/env node
/** Exercise Go staging through the CLI with an isolated Docker command fixture. */
import { createHash } from 'node:crypto'
import { constants } from 'node:fs'
import {
  access,
  appendFile,
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rename,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { delimiter, join, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const driver = 'docker-compose'
const branch = 'Feature/Go_Stage.v2'
const branchSlug = 'feature-go-stage-v2'
const sqlitePath = '/srv/data/go-app.sqlite'
const logLine = 'go-staging-fixture-log'
const statePath = join('.molecule', 'staging.json')
const artifactsPath = join('.molecule', 'staging')
const offlineProfiles = {
  local: { repository: 'Xenova/bge-small-en-v1.5', key: 'MOL_EMBEDDINGS_LOCAL_MODEL_PATH' },
  embeddinggemma: {
    repository: 'onnx-community/embeddinggemma-2-ONNX',
    key: 'MOL_EMBEDDINGS_EMBEDDINGGEMMA_MODEL_PATH',
  },
}
const workerFiles = ['package.json', 'package-lock.json', 'models.lock.json']

class VerificationError extends Error {}

function verify(condition, message) {
  if (!condition) throw new VerificationError(message)
}

function same(left, right) {
  return JSON.stringify(left) === JSON.stringify(right)
}

async function exists(path) {
  try {
    await stat(path)
    return true
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error
    return false
  }
}

function safeEnvironment() {
  const env = {}
  for (const key of [
    'PATH',
    'HOME',
    'USERPROFILE',
    'SYSTEMROOT',
    'TMPDIR',
    'TEMP',
    'TMP',
    'GOPATH',
    'GOMODCACHE',
    'GOCACHE',
    'GOTMPDIR',
    'GOMAXPROCS',
    'GOPROXY',
    'HTTP_PROXY',
    'HTTPS_PROXY',
    'NO_PROXY',
    'SSL_CERT_FILE',
    'SSL_CERT_DIR',
    'NODE_EXTRA_CA_CERTS',
    'NPM_CONFIG_CACHE',
    'DOCKER_CONFIG',
    'DOCKER_CLI_PLUGIN_EXTRA_DIRS',
  ]) {
    if (process.env[key] !== undefined) env[key] = process.env[key]
  }
  return {
    ...env,
    CI: '1',
    NO_COLOR: '1',
    GOWORK: 'off',
    DO_NOT_TRACK: '1',
    MOLECULE_TELEMETRY: '0',
    DATABASE_URL: '',
    DATABASE_PATH: '',
    JWT_SECRET: '',
  }
}

function cliRun(args, cwd, env) {
  return execa(process.execPath, [cli, ...args], {
    cwd,
    env,
    extendEnv: false,
    reject: false,
    timeout: 300_000,
  })
}

function passed(result, label) {
  verify(!result.failed, `${label} failed (${result.timedOut ? 'timeout' : result.exitCode}).`)
  return result.stdout
}

async function createStageFixture(directory, frontend, env, registry, mode, runtimePin) {
  const name = mode
    ? `go-stage-offline-${mode}`
    : frontend
      ? 'go-stage-react-postgres'
      : 'go-stage-sqlite-api'
  const packages = []
  if (frontend) packages.push('@molecule/api-database-postgresql')
  if (mode) packages.push(`@molecule/api-ai-embeddings-${mode}`)
  const selection = [
    ...(frontend ? ['--framework', 'react'] : []),
    ...(packages.length ? ['--packages', packages.join(',')] : []),
  ]
  passed(
    await cliRun(
      [
        'create',
        name,
        '--type',
        frontend ? 'full-stack' : 'api',
        '--backend',
        'go',
        '--skip-install',
        '--no-verify',
        ...selection,
      ],
      directory,
      env,
    ),
    'Create the Go staging scaffold',
  )
  const root = await realpath(join(directory, name))
  const api = frontend ? join(root, 'api') : root
  const modFile = join(api, 'go.mod')
  const sumFile = join(api, 'go.sum')
  if (runtimePin) {
    passed(
      await execa('go', ['mod', 'edit', `-require=${registry.module}@${runtimePin}`], {
        cwd: api,
        env,
        extendEnv: false,
        reject: false,
        timeout: 30_000,
      }),
      'Select the signed offline staging runtime',
    )
  }
  if (!(await exists(sumFile))) await writeFile(sumFile, '', { flag: 'wx', mode: 0o600 })
  if (frontend) {
    const lock = join(root, 'package-lock.json')
    if (!(await exists(lock))) {
      await writeFile(
        lock,
        JSON.stringify({
          name,
          lockfileVersion: 3,
          packages: {
            '': { name, workspaces: ['app'] },
            app: { name: `${name}-app` },
          },
        }),
        { flag: 'wx', mode: 0o600 },
      )
    }
    verify(
      await exists(join(root, 'app', 'package.json')),
      'The Go React fixture is missing its app manifest.',
    )
  }
  const manifest = await readFile(modFile)
  const checksum = await readFile(sumFile)
  verify(
    manifest.toString().includes(`${registry.module} ${runtimePin ?? registry.version}`) &&
      !/^replace\s/m.test(manifest.toString()),
    'The staging scaffold must use its pinned public Molecule runtime.',
  )
  const generated = JSON.parse(await readFile(join(api, 'molecule.go.json'), 'utf8'))
  const database = frontend ? '@molecule/api-database-postgresql' : '@molecule/api-database-sqlite'
  verify(
    generated.injected?.includes(database),
    'The staging fixture did not select its expected database.',
  )
  const hash = createHash('sha256').update(root).digest('hex').slice(0, 12)
  const slug = `go-${hash}-${branchSlug}`
  const offline = mode ? await createOfflineStageFixture(directory, api, mode) : undefined
  return { root, api, frontend, slug, manifest, checksum, modFile, sumFile, offline }
}

async function createOfflineStageFixture(directory, api, mode) {
  const profile = offlineProfiles[mode]
  const worker = join(api, 'embeddings-worker')
  const artifact = Buffer.from('go-offline-stage-synthetic-onnx\n')
  const original = join(directory, `go-offline-$MODEL_ROOT-\${GO_STAGE_LITERAL}-${mode}`)
  await mkdir(join(original, profile.repository, 'onnx'), { recursive: true })
  const modelPath = await realpath(original)
  const file = join(modelPath, profile.repository, 'onnx', 'model.onnx')
  await writeFile(file, artifact)
  const files = {
    'onnx/model.onnx': {
      size: artifact.length,
      sha256: createHash('sha256').update(artifact).digest('hex'),
    },
  }
  await writeFile(
    join(worker, 'models.lock.json'),
    JSON.stringify({
      schemaVersion: 1,
      models: { [mode]: { repository: profile.repository, files } },
    }) + '\n',
  )
  await writeFile(join(worker, 'go-ignored-worker-file'), 'go-uncopied\n')
  await mkdir(join(worker, 'node_modules'))
  await appendFile(join(api, '.env'), `\n${profile.key}='${modelPath}'\n`)
  const expected = await Promise.all(
    ['molecule.go.json', ...workerFiles.map((name) => join('embeddings-worker', name))].map(
      async (name) => [
        name,
        createHash('sha256')
          .update(await readFile(join(api, name)))
          .digest('hex'),
      ],
    ),
  )
  return {
    ...profile,
    modelPath,
    files,
    expected: Object.fromEntries(expected),
  }
}

async function verifyOfflineBridgeHelpers(root, registry, stage, env) {
  const directory = join(root, 'go-stage-bridge-unit')
  await mkdir(directory, { mode: 0o700 })
  const bridge = (
    await readFile(new URL('../templates/go-staging/main.go.tpl', import.meta.url), 'utf8')
  )
    .replaceAll('{{MODULE}}', registry.module)
    .replaceAll('{{DRIVER_PATH}}', stage.path)
  const fixture = await readFile(new URL('./verify-go-offline-staging.go.tpl', import.meta.url))
  await Promise.all([
    writeFile(join(directory, 'main.go'), bridge, { flag: 'wx', mode: 0o600 }),
    writeFile(join(directory, 'offline_bridge_test.go'), fixture, { flag: 'wx', mode: 0o600 }),
    writeFile(
      join(directory, 'go.mod'),
      `module mlcl.local/staging-bridge-test\n\ngo ${registry.goVersion}\n\nrequire ${registry.module} ${stage.offlineEmbeddingsMinimumRuntime}\n`,
      { flag: 'wx', mode: 0o600 },
    ),
  ])
  passed(
    await execa('go', ['test', '-mod=mod', '-run', '^TestOfflineStage', './...'], {
      cwd: directory,
      env: {
        ...env,
        GOSUMDB: 'sum.golang.org',
        GONOSUMDB: 'none',
        GONOPROXY: 'none',
        GOWORK: 'off',
      },
      extendEnv: false,
      reject: false,
      timeout: 300_000,
    }),
    'Verify the offline staging bridge file boundaries',
  )
}

async function findRealDocker(env) {
  if (process.env.MOLECULE_TEST_STAGING_DOCKER !== '1') return undefined
  for (const directory of (env.PATH ?? '').split(delimiter).filter(Boolean)) {
    const executable = resolve(directory, 'docker')
    try {
      await access(executable, constants.X_OK)
      if ((await stat(executable)).isFile()) return await realpath(executable)
    } catch (error) {
      if (error?.code !== 'ENOENT' && error?.code !== 'EACCES' && error?.code !== 'ENOTDIR')
        throw error
    }
  }
  throw new VerificationError(
    'Docker is required for the optional real Compose configuration check.',
  )
}

async function installDockerFixture(directory, projects, env) {
  const executable = join(directory, 'docker')
  const receipt = join(directory, 'calls.jsonl')
  const realDocker = await findRealDocker(env)
  const targets = Object.fromEntries(
    projects.map(({ slug, root, frontend, offline }) => [slug, { root, frontend, offline }]),
  )
  const yaml = createRequire(import.meta.url).resolve('yaml')
  await writeFile(receipt, '', { flag: 'wx', mode: 0o600 })
  await writeFile(
    executable,
    String.raw`#!/usr/bin/env node
'use strict'
const { spawnSync } = require('node:child_process')
const { createHash } = require('node:crypto')
const { appendFileSync, existsSync, lstatSync, readFileSync, readdirSync } = require('node:fs')
const { basename, join } = require('node:path')
const { parse } = require(${JSON.stringify(yaml)})
const record = ${JSON.stringify(receipt)}
const projects = ${JSON.stringify(targets)}
const realDocker = ${JSON.stringify(realDocker ?? null)}
const args = process.argv.slice(2)
const equal = (left, right) => JSON.stringify(left) === JSON.stringify(right)
const note = (event) => appendFileSync(record, JSON.stringify(event) + '\n')
function reject() { note({ action: 'unexpected' }); process.exit(93) }
if (equal(args, ['--version']) || equal(args, ['compose', 'version'])) {
  note({ action: 'version', args })
  process.stdout.write(equal(args, ['--version']) ? 'Docker version 27.0.0\n' : 'Docker Compose version v2.30.0\n')
  process.exit(0)
}
const projectPrefix = 'molecule-staging-'
const slug = args[4]?.startsWith(projectPrefix) ? args[4].slice(projectPrefix.length) : ''
const selection = Object.hasOwn(projects, slug) ? projects[slug] : undefined
const file = join('.molecule', 'staging', 'docker-compose.staging-' + slug + '.yml')
if (!selection || !equal(args.slice(0, 5), ['compose', '-f', file, '-p', projectPrefix + slug])) reject()
const service = selection.frontend ? 'app' : 'api'
const commands = {
  check: ['config', '--quiet'], up: ['up', '--detach', '--build', '--wait'],
  status: ['ps', '--format', 'json'], logs: ['logs', '--tail', '7', service], down: ['down', '--volumes'],
}
const action = Object.keys(commands).find((key) => equal(args.slice(5), commands[key]))
if (!action) reject()
const isolated = basename(process.cwd()).startsWith('go-mlcl-staging-check-') &&
  !Object.values(projects).some(({ root }) => process.cwd() === root)
if (action === 'check' ? !isolated : process.cwd() !== selection.root) reject()
const source = readFileSync(file, 'utf8')
const frontend = existsSync(join('.molecule', 'staging', slug, 'Dockerfile.app'))
const api = parse(source).services?.api
const sqliteInterpolation = ${JSON.stringify('$' + '{DATABASE_PATH}')}
const path = api?.environment?.DATABASE_PATH
const sqliteDefault = ${JSON.stringify(sqlitePath)}
const override = process.env.DATABASE_PATH === sqliteDefault && path === sqliteInterpolation
const cleanPostgres = !process.env.DATABASE_PATH && (path === undefined || path === sqliteDefault)
if (frontend !== selection.frontend || (frontend ? !cleanPostgres : !override) || process.env.DATABASE_URL) reject()
if (selection.offline) {
  const profile = selection.offline
  for (const key of ${JSON.stringify(Object.values(offlineProfiles).map(({ key }) => key))}) {
    if ((key !== profile.key || (action !== 'up' && action !== 'check')) && process.env[key] !== undefined) reject()
  }
  const bind = api?.volumes?.filter((mount) => mount.type === 'bind') ?? []
  const expected = join(profile.modelPath, profile.repository).replaceAll('$', () => '$$')
  if (bind.length !== 1 || bind[0].source !== expected || bind[0].target !== '/srv/models/' + profile.repository ||
      bind[0].read_only !== true || bind[0].bind?.create_host_path !== false ||
      api.environment?.[profile.key] !== '/srv/models' || api.environment?.MOLECULE_EMBEDDINGS_NODE_DIR !== '/srv/embeddings-worker' ||
      !api.healthcheck?.test?.includes('node')) reject()
  const image = readFileSync(join('.molecule', 'staging', slug, 'Dockerfile.api'), 'utf8')
  if (!/node:22[^\n]+@sha256:[a-f0-9]{64}/.test(image) || !image.includes('npm ci --omit=dev --ignore-scripts') || image.includes(profile.modelPath)) reject()
  if (action === 'check') {
    const context = frontend ? 'api' : '.'
    if (existsSync(join(context, '.env')) || existsSync(join(context, 'embeddings-worker', 'node_modules'))) reject()
    const copied = readdirSync(join(context, 'embeddings-worker')).sort()
    if (!equal(copied, ['models.lock.json', 'package-lock.json', 'package.json'])) reject()
    for (const [name, hash] of Object.entries(profile.expected)) {
      const path = join(context, name)
      if (!lstatSync(path).isFile() || createHash('sha256').update(readFileSync(path)).digest('hex') !== hash) reject()
    }
  }
}
const failed = action === 'down' && process.env.GO_STAGE_FIXTURE_FAIL_DOWN === '1'
note({ action, args, slug, isolated, override, failed })
if (failed) process.exit(37)
if (action === 'check' && realDocker) {
  const result = spawnSync(realDocker, args, { stdio: 'ignore', timeout: 60_000 })
  process.exit(result.status === 0 ? 0 : 38)
}
if (action === 'status') {
  const services = frontend ? ['api', 'app', 'db'] : ['api', 'db']
  process.stdout.write(JSON.stringify(services.map((Service) => ({ Service, State: 'running', Health: 'healthy' }))))
}
if (action === 'logs') process.stdout.write(${JSON.stringify(`${logLine}\n`)})
`,
    { flag: 'wx', mode: 0o700 },
  )
  return {
    receipt,
    realConfig: Boolean(realDocker),
    env: { ...env, PATH: `${directory}${delimiter}${env.PATH ?? ''}` },
  }
}

async function readCalls(receipt) {
  const contents = await readFile(receipt, 'utf8')
  return contents
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line))
}

function commandArgs(project, ...operation) {
  return [
    'compose',
    '-f',
    join(artifactsPath, `docker-compose.staging-${project.slug}.yml`),
    '-p',
    `molecule-staging-${project.slug}`,
    ...operation,
  ]
}

function verifyCalls(calls, expected, label) {
  verify(
    same(
      calls.map(({ args }) => args),
      expected,
    ),
    `${label} issued unexpected Docker arguments.`,
  )
}

async function requireStageState(project, portRange) {
  const file = await readFile(join(project.root, statePath))
  const state = JSON.parse(file.toString())
  const record = state.environments?.[project.slug]
  const ports = [record?.ports?.api, record?.ports?.app, record?.ports?.db]
  verify(
    state.version === 1 &&
      Object.keys(state.environments ?? {}).length === 1 &&
      record?.slug === project.slug &&
      record.branch === branch &&
      record.driver === driver &&
      record.status === 'running' &&
      Number.isFinite(Date.parse(record.createdAt)) &&
      new Set(ports).size === 3 &&
      ports.every(
        (port) => Number.isInteger(port) && port >= portRange.start && port <= portRange.end,
      ),
    'The Go staging state did not reserve distinct ports for the canonical branch.',
  )
  verify(
    record.urls?.api === `http://localhost:${ports[0]}` &&
      (project.frontend ? record.urls?.app === `http://localhost:${ports[1]}` : !record.urls?.app),
    'The Go staging state reported incorrect application URLs.',
  )
  return { file, record }
}

function envValue(contents, name) {
  const prefix = `${name}=`
  return contents
    .split('\n')
    .find((line) => line.startsWith(prefix))
    ?.slice(prefix.length)
}

async function protectStageSecrets(project, outputs) {
  const directory = join(project.root, artifactsPath, project.slug)
  const files = [join(directory, '.env.private'), join(directory, '.env.database')]
  const [api, db] = await Promise.all(files.map((file) => readFile(file, 'utf8')))
  const jwt = envValue(api, 'JWT_SECRET')
  const dsn = envValue(api, 'DATABASE_URL')
  const password = envValue(db, 'POSTGRES_PASSWORD')
  verify(
    /^[A-Za-z0-9_-]{43}$/.test(jwt ?? '') && /^[A-Za-z0-9_-]{43}$/.test(password ?? ''),
    'Staging did not generate its private credentials.',
  )
  let address
  try {
    address = new URL(dsn)
  } catch (_error) {
    // A URL parse error can include the private DSN.
    throw new VerificationError('Staging did not generate a private PostgreSQL DSN.')
  }
  verify(
    address.protocol === 'postgresql:' &&
      address.hostname === 'db' &&
      address.port === '5432' &&
      address.username === 'go_stage' &&
      address.password === password &&
      address.pathname === `/go-stage-${project.slug.slice(0, 50)}`,
    'The private staging DSN did not identify the isolated PostgreSQL service.',
  )
  for (const file of files) {
    verify(
      process.platform === 'win32' || ((await stat(file)).mode & 0o077) === 0,
      'A staging credential file allowed group or public access.',
    )
  }
  const ignored = await readFile(join(directory, '.gitignore'), 'utf8')
  verify(
    ignored.includes('.env.private') && ignored.includes('.env.database'),
    'Staging did not exclude its credential files from Git.',
  )
  const compose = await readFile(
    join(project.root, artifactsPath, `docker-compose.staging-${project.slug}.yml`),
    'utf8',
  )
  const secrets = [jwt, password, dsn]
  verify(
    ![...outputs, compose].some((output) => secrets.some((value) => output.includes(value))),
    'Staging exposed generated credential values.',
  )
  return { files, secrets }
}

async function verifyStaging() {
  const registry = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  const range = registry.stagingDrivers?.[driver]?.defaultPortRange
  verify(
    range && registry.goApi?.version,
    'The staging registry lacks its pinned Go runtime or port range.',
  )
  const root = await mkdtemp(join(tmpdir(), 'go-mlcl-stage-verifier-'))
  try {
    const env = safeEnvironment()
    const sqlite = await createStageFixture(root, false, env, registry.goApi)
    const react = await createStageFixture(root, true, env, registry.goApi)
    const goStage = registry.goApi.packages['@molecule/api-staging-docker-compose']?.stagingDriver
    const offlinePin = goStage?.offlineEmbeddingsMinimumRuntime
    const projects = [sqlite, react]
    if (offlinePin) {
      await verifyOfflineBridgeHelpers(root, registry.goApi, goStage, env)
      projects.push(await createStageFixture(root, false, env, registry.goApi, 'local', offlinePin))
      projects.push(
        await createStageFixture(root, true, env, registry.goApi, 'embeddinggemma', offlinePin),
      )
    }
    verify(
      new Set(projects.map(({ slug }) => slug)).size === projects.length,
      'The same branch did not get distinct project-scoped staging names.',
    )
    const bin = join(root, 'bin')
    await mkdir(bin, { mode: 0o700 })
    const docker = await installDockerFixture(bin, projects, env)
    const outputs = []
    const secretValues = []
    let cursor = 0

    async function stage(project, args, extraEnv = {}) {
      const ignoredModelKeys = project.offline
        ? Object.fromEntries(
            Object.values(offlineProfiles)
              .map(({ key }) => key)
              .filter((key) => key !== project.offline.key || args[0] !== 'up')
              .map((key) => [key, '/go-staging-unavailable-model']),
          )
        : {}
      const result = await cliRun(['stage', ...args], project.api, {
        ...docker.env,
        ...ignoredModelKeys,
        ...extraEnv,
      })
      const output = `${result.stdout}\n${result.stderr}`
      verify(
        !secretValues.some((secret) => output.includes(secret)),
        'A staging command exposed a generated credential.',
      )
      outputs.push(output)
      const calls = await readCalls(docker.receipt)
      const current = calls.slice(cursor)
      cursor = calls.length
      return { result, calls: current }
    }

    const prerequisites = [['--version'], ['compose', 'version']]
    for (const project of projects) {
      if (project.offline) {
        const overlap = join(project.api, 'go-unsafe-models')
        await mkdir(join(overlap, project.offline.repository), { recursive: true })
        const invalid = await stage(
          project,
          ['up', '--driver', driver, '--branch', branch, '--check'],
          {
            [project.offline.key]: overlap,
          },
        )
        verify(
          invalid.result.failed &&
            /outside the Go staging project/.test(
              `${invalid.result.stdout}\n${invalid.result.stderr}`,
            ),
          'Go staging check accepted an in-project model bundle.',
        )
        verifyCalls(invalid.calls, prerequisites, 'A rejected in-project model bundle')
        await rm(overlap, { recursive: true, force: true })
      }
      const { result, calls } = await stage(project, [
        'up',
        '--driver',
        driver,
        '--branch',
        branch,
        '--check',
      ])
      const output = passed(result, 'Go staging configuration check')
      verify(
        project.frontend
          ? output.includes('Services api, db, app')
          : output.includes('Services api, db') && !output.includes('Services api, db, app'),
        'The staging configuration check reported the wrong services.',
      )
      verifyCalls(
        calls,
        [...prerequisites, commandArgs(project, 'config', '--quiet')],
        'The Go staging check',
      )
      verify(
        calls[2]?.isolated === true && calls[2].override === !project.frontend,
        'The check did not use its isolated layout and database settings.',
      )
      for (const item of projects) {
        verify(
          !(await exists(join(item.root, statePath))) &&
            !(await exists(join(item.root, artifactsPath))),
          'The Go staging check left deployment state in a scaffold.',
        )
      }
    }

    const active = new Map()
    for (const project of projects) {
      const { result, calls } = await stage(project, ['up', '--driver', driver, '--branch', branch])
      const output = passed(result, 'Go staging deployment')
      verifyCalls(
        calls,
        [...prerequisites, commandArgs(project, 'up', '--detach', '--build', '--wait')],
        'The Go staging deployment',
      )
      verify(
        calls[2]?.isolated === false && calls[2].override === !project.frontend,
        'Go staging passed an incorrect database override to Compose.',
      )
      const state = await requireStageState(project, range)
      verify(
        output.includes(project.slug) &&
          output.includes(state.record.urls.api) &&
          (!project.frontend || output.includes(state.record.urls.app)),
        'Stage up did not show the canonical slug and service URLs.',
      )
      const credentials = await protectStageSecrets(project, outputs)
      active.set(project, { ...state, files: credentials.files })
      secretValues.push(...credentials.secrets)
      if (project.offline) {
        await rename(project.offline.modelPath, `${project.offline.modelPath}-moved`)
      }
    }

    for (const project of projects) {
      const { result, calls } = await stage(project, [
        'status',
        project.frontend ? project.slug : branch,
      ])
      verify(
        passed(result, 'Go staging status').includes('Healthy'),
        'Go staging status did not report healthy services.',
      )
      verifyCalls(calls, [commandArgs(project, 'ps', '--format', 'json')], 'Go staging status')
      const service = project.frontend ? 'app' : 'api'
      const logs = await stage(project, [
        'logs',
        '--branch',
        branch,
        '--service',
        service,
        '--tail',
        '7',
      ])
      verify(
        passed(logs.result, 'Go staging logs').includes(logLine),
        'Go staging logs omitted its fixture line.',
      )
      verifyCalls(
        logs.calls,
        [commandArgs(project, 'logs', '--tail', '7', service)],
        'Go staging logs',
      )
      const list = await stage(project, ['list', '--json'])
      const entries = JSON.parse(passed(list.result, 'Go staging list'))
      verify(
        Array.isArray(entries) &&
          entries.length === 1 &&
          entries[0]?.slug === project.slug &&
          entries[0]?.branch === branch,
        'Go staging list exposed another project or lost its environment.',
      )
      verifyCalls(list.calls, [], 'Go staging list')
    }

    const cross = await stage(react, ['down', '--branch', sqlite.slug, '--force'])
    verify(
      cross.result.failed && !cross.result.timedOut,
      'Go staging accepted the other project’s slug.',
    )
    verifyCalls(cross.calls, [], 'A cross-project teardown')
    for (const [project, item] of active) {
      verify(
        (await readFile(join(project.root, statePath))).equals(item.file),
        'A staging operation changed unrelated project state.',
      )
    }

    for (const project of projects) {
      const { file, files } = active.get(project)
      const composeFile = join(
        project.root,
        artifactsPath,
        `docker-compose.staging-${project.slug}.yml`,
      )
      const compose = await readFile(composeFile)
      const failed = await stage(project, ['down', '--branch', project.slug, '--force'], {
        GO_STAGE_FIXTURE_FAIL_DOWN: '1',
      })
      verify(
        failed.result.failed && !failed.result.timedOut && failed.calls[0]?.failed === true,
        'Failed Docker teardown did not fail the staging command.',
      )
      verifyCalls(
        failed.calls,
        [commandArgs(project, 'down', '--volumes')],
        'Failed Go staging teardown',
      )
      verify(
        (await readFile(join(project.root, statePath))).equals(file) &&
          (await readFile(composeFile)).equals(compose) &&
          (await Promise.all(files.map(exists))).every(Boolean),
        'Failed teardown removed active Go staging state or artifacts.',
      )

      const down = await stage(project, ['down', '--branch', project.slug, '--force'])
      passed(down.result, 'Go staging teardown')
      verifyCalls(down.calls, [commandArgs(project, 'down', '--volumes')], 'Go staging teardown')
      verify(
        !(await exists(composeFile)) && !(await Promise.all(files.map(exists))).some(Boolean),
        'Go staging teardown left private artifacts behind.',
      )
      active.delete(project)
      for (const [other, item] of active) {
        verify(
          (await readFile(join(other.root, statePath))).equals(item.file),
          'Go staging teardown modified the other project.',
        )
      }
      const list = await stage(project, ['list', '--json'])
      verify(
        same(JSON.parse(passed(list.result, 'Go staging list after teardown')), []),
        'Torn-down staging state was still listed.',
      )
      verifyCalls(list.calls, [], 'Go staging list after teardown')
      if (project.offline) {
        const { modelPath, repository, files } = project.offline
        const artifact = await readFile(
          join(`${modelPath}-moved`, repository, 'onnx', 'model.onnx'),
        )
        verify(
          !(await exists(modelPath)) &&
            createHash('sha256').update(artifact).digest('hex') === files['onnx/model.onnx'].sha256,
          'Teardown recreated or changed offline model assets.',
        )
      }
    }

    for (const project of projects) {
      verify(
        (await readFile(project.modFile)).equals(project.manifest) &&
          (await readFile(project.sumFile)).equals(project.checksum),
        'The Go staging bridge changed a scaffold module or checksum file.',
      )
    }
    process.stdout.write(
      `Go staging verified SQLite and PostgreSQL React CLI lifecycles${docker.realConfig ? ' with real Compose validation' : ' with a Docker command fixture'}.\n`,
    )
    if (offlinePin)
      process.stdout.write(
        'Go staging verified both offline worker profiles and teardown after removing model availability.\n',
      )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

verifyStaging().catch((error) => {
  process.stderr.write(
    `${error instanceof VerificationError ? error.message : 'The Go staging verifier failed.'}\n`,
  )
  process.exitCode = 1
})
