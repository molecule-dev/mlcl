#!/usr/bin/env node
/** Verify Go upload provider swaps against a dedicated loopback MinIO bucket. */
import { randomBytes, randomUUID } from 'node:crypto'
import { appendFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const filesystem = '@molecule/api-uploads-filesystem'
const s3 = '@molecule/api-uploads-s3'
const mirror = '@molecule/api-uploads-mirror'
const uploadCore = '@molecule/api-uploads'
const fixture = 's3_uploads_test.go'
const steps = ['typecheck', 'lint', 'build', 'unit']
const ownerFiles = ['main.go', fixture, '.env', '.env.example']
const managedFiles = ['molecule.go.json', 'molecule_generated.go', 'go.mod', 'go.sum']

class VerificationError extends Error {}

function verify(condition, message) {
  if (!condition) throw new VerificationError(message)
}

function run(command, args, cwd, env) {
  return execa(command, args, {
    cwd,
    env: { ...env, GOWORK: 'off', MOLECULE_TELEMETRY: '0' },
    reject: false,
    timeout: 180_000,
  })
}

function runCLI(args, cwd, env) {
  return run(process.execPath, [cli, ...args], cwd, env)
}

function passed(result, label) {
  verify(!result.failed, `${label} failed (exit ${result.exitCode ?? 'unknown'}).`)
  return result.stdout
}

function minioSettings(nonce) {
  const endpoint = process.env.DEPLOY_TARGET_S3_ENDPOINT
  const accessKey = process.env.DEPLOY_TARGET_S3_ACCESS_KEY_ID
  const secretKey = process.env.DEPLOY_TARGET_S3_SECRET_ACCESS_KEY
  verify(endpoint && accessKey && secretKey, 'Set the DEPLOY_TARGET_S3 loopback MinIO bindings.')
  let address
  try {
    address = new URL(endpoint)
  } catch (_error) {
    // URL parsing errors can include the operator's endpoint value.
    throw new VerificationError('The MinIO test endpoint is invalid.')
  }
  verify(
    ['http:', 'https:'].includes(address.protocol) &&
      ['127.0.0.1', 'localhost', '[::1]'].includes(address.hostname) &&
      !address.username &&
      !address.password &&
      !address.search &&
      !address.hash &&
      address.pathname === '/',
    'The MinIO fixture requires a loopback origin with no URL credentials.',
  )
  return {
    AWS_S3_ENDPOINT: address.origin,
    AWS_S3_REGION: process.env.DEPLOY_TARGET_S3_REGION || 'us-east-1',
    AWS_S3_FORCE_PATH_STYLE: 'true',
    AWS_ACCESS_KEY_ID: accessKey,
    AWS_SECRET_ACCESS_KEY: secretKey,
    AWS_SESSION_TOKEN: '',
    AWS_EC2_METADATA_DISABLED: 'true',
    AWS_S3_BUCKET: `go-mlcl-uploads-${nonce}`,
    AWS_S3_PREFIX: `go-mlcl-objects-${nonce}`,
  }
}

async function verifyPin(project, env, { module, version }) {
  const result = await run('go', ['mod', 'edit', '-json'], project, env)
  const manifest = JSON.parse(passed(result, 'Read the Go module'))
  verify(
    !manifest.Replace?.length &&
      manifest.Require?.some(({ Path: path, Version: pin }) => path === module && pin === version),
    'The generated application must use the registry runtime pin with no replacement.',
  )
}

async function check(project, env, mode) {
  const result = await runCLI(['check', '--steps', steps.join(','), '--json'], project, {
    ...env,
    GO_MLCL_UPLOAD_PHASE: mode,
  })
  const report = JSON.parse(passed(result, `Generated ${mode} Go check`))
  for (const kind of steps) {
    const checks = report.results?.filter((item) => item.kind === kind)
    verify(
      checks?.length && checks.every(({ status }) => status === 'passed'),
      `Generated ${mode} Go ${kind} did not pass (${checks?.map(({ status }) => status).join(', ') || 'missing result'}).`,
    )
  }
}

async function snapshot(project, names) {
  return Promise.all(names.map((name) => readFile(join(project, name))))
}

async function unchanged(project, names, original) {
  const current = await snapshot(project, names)
  for (const [index, name] of names.entries()) {
    verify(current[index].equals(original[index]), `The operation changed ${name}.`)
  }
}

async function selected(project, expected) {
  const [state, wiring] = await snapshot(project, managedFiles.slice(0, 2))
  const { requested, injected } = JSON.parse(state.toString('utf8'))
  for (const packages of [requested, injected]) {
    verify(
      packages.includes(uploadCore) &&
        [filesystem, s3, mirror].filter((provider) => packages.includes(provider)).join() ===
          expected,
      'The Go uploads selection must retain the interface and exactly one provider.',
    )
  }
  const path = expected.slice('@molecule/api-uploads-'.length)
  verify(
    wiring.toString('utf8').includes(`/bonds/uploads/${path}"`),
    'The scaffold did not render the selected uploads provider.',
  )
}

async function verifyS3Uploads() {
  verify(
    !process.env.MLCL_GO_RUNTIME_DIR,
    'Clear MLCL_GO_RUNTIME_DIR to exercise the public runtime pin.',
  )
  const nonce = randomUUID()
  const minio = minioSettings(nonce)
  const registry = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  const root = await mkdtemp(join(tmpdir(), 'go-s3-uploads-'))
  const project = join(root, 'go-api')
  const env = {
    ...minio,
    DATABASE_PATH: join(project, 'go-s3-uploads.sqlite'),
    DATABASE_URL: '',
    JWT_SECRET: randomBytes(32).toString('hex'),
    SECURE_COOKIES: 'false',
    PARTITIONED_COOKIES: 'false',
    FILE_UPLOAD_PATH: join(project, 'go-uploads'),
  }
  try {
    passed(
      await runCLI(
        ['create', project, '--type', 'api', '--backend', 'go', '--skip-install', '--no-verify'],
        root,
        env,
      ),
      'Create a Go API',
    )
    passed(
      await runCLI(['add', filesystem, '--inject', '--no-install'], project, env),
      'Inject filesystem uploads',
    )
    await appendFile(join(project, 'main.go'), '\n// Application-owned uploads policy.\n')
    const probe = await readFile(new URL('./verify-go-s3-uploads.go.tpl', import.meta.url))
    await writeFile(join(project, fixture), probe, { flag: 'wx' })
    passed(await run('go', ['mod', 'tidy'], project, env), 'Resolve the uploads fixture modules')
    const owned = await snapshot(project, ownerFiles)
    const managed = await snapshot(project, managedFiles)
    await verifyPin(project, env, registry.goApi)
    await selected(project, filesystem)
    await check(project, env, 'filesystem')

    const rejected = await runCLI(
      ['swap', s3, '--replace', '@molecule/api-rate-limit-memory', '--no-interactive'],
      project,
      env,
    )
    verify(rejected.failed, 'The uploads swap accepted a stale provider selection.')
    await unchanged(project, ownerFiles, owned)
    await unchanged(project, managedFiles, managed)

    for (const [next, previous, mode] of [
      [s3, filesystem, 's3'],
      [mirror, s3, 'mirror'],
      [filesystem, mirror, 'filesystem'],
    ]) {
      passed(
        await runCLI(['swap', next, '--replace', previous, '--no-interactive'], project, env),
        `Swap Go uploads to ${mode}`,
      )
      await verifyPin(project, env, registry.goApi)
      await selected(project, next)
      await unchanged(project, ownerFiles, owned)
      await check(project, env, mode)
    }
    await unchanged(project, managedFiles, managed)
    console.log(
      'Go SQLite uploads passed filesystem, MinIO, and mirror swaps with scoped key isolation.',
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verifyS3Uploads()
} catch (error) {
  // Provider diagnostics, process output and endpoint values can contain credentials.
  console.error(
    error instanceof VerificationError ? error.message : 'The Go S3 uploads verifier failed.',
  )
  process.exitCode = 1
}
