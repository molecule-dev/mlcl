#!/usr/bin/env node
/** Exercise the generated PGlite engine, stateful auth, and database swap. */
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'
import semver from 'semver'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const pglite = '@molecule/api-database-pglite'
const sqlite = '@molecule/api-database-sqlite'
const files = ['main.go', 'main_test.go', '.env', '.env.example']
const flags = ['--backend', 'go', '--skip-install', '--no-verify']
const env = {
  GOWORK: 'off',
  MOLECULE_TELEMETRY: '0',
  PGLITE_DATA_DIR: '',
  PGLITE_NODE_DIR: '',
  PGLITE_PGVECTOR: '',
  PGLITE_EXTENSIONS: '',
}

class VerificationError extends Error {}

function verify(condition, message) {
  if (!condition) throw new VerificationError(message)
}

function run(command, args, cwd) {
  return execa(command, args, { cwd, env, reject: false, timeout: 240_000 })
}

function command(args, cwd) {
  return run(process.execPath, [cli, ...args], cwd)
}

function passed(result, label) {
  verify(!result.failed, `${label} failed (${result.timedOut ? 'timeout' : result.exitCode}).`)
  return result.stdout
}

async function check(project, registry) {
  const { requested, injected } = JSON.parse(
    await readFile(join(project, 'molecule.go.json'), 'utf8'),
  )
  for (const packages of [requested, injected]) {
    verify(
      packages.includes(pglite) && !packages.includes(sqlite),
      'The app must select just PGlite.',
    )
  }
  const manifest = JSON.parse(
    passed(await run('go', ['mod', 'edit', '-json'], project), 'Read the generated Go module'),
  )
  const pin = semver.rsort([registry.version, registry.packages[pglite].minimumRuntime])[0]
  verify(
    !manifest.Replace?.length &&
      manifest.Require?.some((item) => item.Path === registry.module && item.Version === pin),
    'The app must use the expected signed PGlite runtime.',
  )
  const steps = ['typecheck', 'lint', 'build', 'unit']
  const result = await command(['check', '--steps', steps.join(','), '--json'], project)
  const report = JSON.parse(passed(result, 'Check generated PGlite project'))
  for (const step of steps) {
    const matching = report.results?.filter(({ kind }) => kind === step)
    verify(
      matching?.length && matching.every(({ status }) => status === 'passed'),
      `The PGlite ${step} check did not pass.`,
    )
  }
}

async function verifyPGlite() {
  verify(
    !process.env.MLCL_GO_RUNTIME_DIR,
    'Clear MLCL_GO_RUNTIME_DIR to verify the signed PGlite runtime.',
  )
  const { goApi } = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  const probe = await readFile(new URL('./verify-go-pglite.go.tpl', import.meta.url))
  const root = await mkdtemp(join(tmpdir(), 'go-pglite-scaffolds-'))
  try {
    const name = 'go-pglite-api'
    passed(
      await command(['create', name, '--type', 'api', ...flags], root),
      'Create the SQLite app',
    )
    const project = join(root, name)
    const owned = await Promise.all(files.map((file) => readFile(join(project, file))))
    const commandLine = ['swap', pglite, '--replace', sqlite, '--no-interactive']
    passed(await command(commandLine, project), 'Install PGlite through the Go database swap')
    for (const [index, file] of files.entries()) {
      verify(
        owned[index].equals(await readFile(join(project, file))),
        `The swap changed a user-owned file (${file}).`,
      )
    }
    await writeFile(join(project, 'pglite_auth_test.go'), probe, { flag: 'wx' })
    await check(project, goApi)

    const full = 'go-pglite-react'
    const generatedResponse = passed(
      await command(
        [
          'create',
          full,
          '--type',
          'full-stack',
          '--framework',
          'react',
          ...flags,
          '--packages',
          pglite,
          '--json',
        ],
        root,
      ),
      'Create the React PGlite project',
    )
    const generated = JSON.parse(generatedResponse)
    verify(
      generated.pendingSetup?.includes('npm ci --prefix api/pglite-runtime --ignore-scripts'),
      'The deferred scaffold must report how to install the engine.',
    )
    const api = join(root, full, 'api')
    const settings = (await readFile(join(api, '.env.example'), 'utf8')).split('\n')
    verify(
      settings.includes('PGLITE_DATA_DIR=') &&
        settings.includes('PGLITE_NODE_DIR=') &&
        settings.includes('PGLITE_PGVECTOR=') &&
        settings.includes('PGLITE_EXTENSIONS=') &&
        settings.includes('PGLITE_INT8_AS_STRING='),
      'The example must leave the private settings blank.',
    )
    passed(
      await run(
        'npm',
        ['ci', '--prefix', 'pglite-runtime', '--ignore-scripts', '--no-audit', '--no-fund'],
        api,
      ),
      'Install the deferred PGlite dependencies',
    )
    passed(await run('go', ['mod', 'tidy'], api), 'Resolve the Go module for the React API')
    await writeFile(join(api, 'pglite_auth_test.go'), probe, { flag: 'wx' })
    await check(api, goApi)
    console.log(
      'Go PGlite scaffolds passed live provider swaps, isolated installs, auth and vector persistence, and mlcl check.',
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verifyPGlite()
} catch (error) {
  console.error(
    error instanceof VerificationError ? error.message : 'The Go PGlite verifier failed.',
  )
  process.exitCode = 1
}
