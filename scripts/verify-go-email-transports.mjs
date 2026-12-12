#!/usr/bin/env node
/** Check signed Go email scaffolds with a fake local sendmail executable. */
import { appendFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const core = '@molecule/api-emails'
const capture = '@molecule/api-emails-capture'
const sendmail = '@molecule/api-emails-sendmail'
const smtp = '@molecule/api-smtp'
const fixture = 'email_transports_test.go'
const managed = ['molecule.go.json', 'molecule_generated.go', 'go.mod', 'go.sum']
const owned = ['main.go', '.env', '.env.example', fixture]
const steps = ['typecheck', 'lint', 'build', 'unit']

class VerificationError extends Error {}

function verify(condition, message) {
  if (!condition) throw new VerificationError(message)
}

function checked(result, label) {
  verify(!result.failed, `${label} failed (${result.timedOut ? 'timeout' : result.exitCode}).`)
  return result.stdout
}

function snapshot(project, files) {
  return Promise.all(files.map((file) => readFile(join(project, file))))
}

async function unchanged(project, files, expected) {
  const current = await snapshot(project, files)
  verify(
    current.every((content, index) => content.equals(expected[index])),
    'An email transport operation modified preserved project files.',
  )
}

async function verifyEmailTransports() {
  verify(!process.env.MLCL_GO_RUNTIME_DIR, 'Clear MLCL_GO_RUNTIME_DIR to use the signed Go module.')
  const { goApi } = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  const probe = await readFile(new URL('./verify-go-email-transports.go.tpl', import.meta.url))
  const root = await mkdtemp(join(tmpdir(), 'go-email-transports-'))
  const executable = join(root, 'go-inactive-sendmail')
  const env = {
    GOWORK: 'off',
    MOLECULE_TELEMETRY: '0',
    MOLECULE_ACTIVITY_MODE: '',
    MOLECULE_ACTIVITY_URL: '',
    MOLECULE_APP_ID: '',
    MOLECULE_VAULT_TOKEN: '',
    DATABASE_PATH: join(root, 'go-email-transports.sqlite'),
    EMAIL_FROM: 'go-placeholder@example.invalid',
    APP_ORIGIN: 'http://127.0.0.1:1',
    SENDMAIL_PATH: executable,
    SMTP_HOST: '127.0.0.1',
    SMTP_PORT: '1',
    SMTP_TLS: 'plain',
    SMTP_USER: '',
    SMTP_PASSWORD: '',
    SMTP_ACCESS_TOKEN: '',
  }

  function run(command, args, cwd, extraEnv) {
    return execa(command, args, {
      cwd,
      env: { ...env, ...extraEnv },
      reject: false,
      timeout: 600_000,
    })
  }

  function runCLI(args, cwd, extraEnv) {
    return run(process.execPath, [cli, ...args], cwd, extraEnv)
  }

  function swap(project, next, previous) {
    return runCLI(['swap', next, '--replace', previous, '--no-interactive'], project)
  }

  async function create(name, selected, fullStack = false) {
    checked(
      await runCLI(
        [
          'create',
          name,
          '--type',
          fullStack ? 'full-stack' : 'api',
          '--backend',
          'go',
          '--skip-install',
          '--no-verify',
          ...(fullStack ? ['--framework', 'react'] : []),
          ...(selected ? ['--packages', selected] : []),
        ],
        root,
      ),
      'Create the Go email transport fixture',
    )
    const project = join(root, name, ...(fullStack ? ['api'] : []))
    await writeFile(join(project, fixture), probe, { flag: 'wx' })
    checked(await run('go', ['mod', 'tidy'], project), 'Resolve signed fixture modules')
    return project
  }

  async function check(project, selection) {
    const state = JSON.parse(await readFile(join(project, managed[0]), 'utf8'))
    verify(
      [state.requested, state.injected].every((packages) =>
        [capture, sendmail, smtp].every(
          (provider) => packages.includes(provider) === (provider === selection),
        ),
      ) &&
        (!selection || state.injected.includes(core)),
      'The generated project did not select the expected email transport.',
    )
    const module = JSON.parse(
      checked(await run('go', ['mod', 'edit', '-json'], project), 'Inspect the Go module'),
    )
    verify(
      !module.Replace?.length &&
        module.Require?.some(
          ({ Path: path, Version: pin }) => path === goApi.module && pin === goApi.version,
        ),
      'The generated Go project must use the signed runtime with no replacements.',
    )
    const mode = selection === capture ? 'capture' : selection === sendmail ? 'sendmail' : ''
    const output = checked(
      await runCLI(['check', '--steps', steps.join(','), '--json'], project, {
        GO_MLCL_EMAIL_TRANSPORT_MODE: mode,
      }),
      'Generated Go email transport checks',
    )
    const report = JSON.parse(output)
    for (const step of steps) {
      const results = report.results?.filter(({ kind }) => kind === step)
      verify(
        results?.length && results.every(({ status }) => status === 'passed'),
        `The generated Go email transport ${step} did not pass.`,
      )
    }
    if (mode) {
      const result = await run(
        'go',
        ['test', '-count=1', '-run', '^TestGeneratedEmailTransport$', '-v', './...'],
        project,
        {
          GO_MLCL_EMAIL_TRANSPORT_MODE: mode,
        },
      )
      verify(
        /^--- PASS: TestGeneratedEmailTransport\b/m.test(
          checked(result, `Test the ${mode} transport`),
        ),
        'The generated email transport test did not run.',
      )
    }
    console.log(`Go email transport ${mode || (selection ? 'SMTP' : 'default')} checks passed`)
  }

  try {
    // The ordinary app health test checks this path but must never execute it.
    await writeFile(executable, '#!/bin/sh\nexit 1\n', { flag: 'wx', mode: 0o700 })
    const project = await create('go-email-transport-api')
    await check(project)
    const ownerFiles = await snapshot(project, owned)
    checked(await runCLI(['add', capture, '--inject'], project), 'Inject Go email capture')
    await check(project, capture)
    const captured = await snapshot(project, managed)
    const duplicate = await runCLI(['add', sendmail, '--inject', '--no-install'], project)
    verify(duplicate.failed && !duplicate.timedOut, 'The project accepted two email transports.')
    const stale = await swap(project, sendmail, smtp)
    verify(stale.failed && !stale.timedOut, 'Swap accepted a stale email transport.')
    await unchanged(project, managed, captured)

    const entry = join(project, 'main.go')
    await appendFile(entry, '\nvar _ = goEmailFixtureUndefinedSymbol\n')
    const rejected = await swap(project, sendmail, capture)
    verify(
      rejected.failed &&
        !rejected.timedOut &&
        /undefined: goEmailFixtureUndefinedSymbol/.test(`${rejected.stdout}\n${rejected.stderr}`),
      'Swap did not detect the expected app compiler failure.',
    )
    await unchanged(project, managed, captured)
    await writeFile(entry, ownerFiles[0])

    for (const [next, previous] of [
      [sendmail, capture],
      [smtp, sendmail],
      [capture, smtp],
    ]) {
      checked(await swap(project, next, previous), 'Swap the Go email transport')
      await check(project, next)
      await unchanged(project, owned, ownerFiles)
    }
    await unchanged(project, managed, captured)

    const fullStack = await create(
      'go-email-transport-react',
      `${capture},@molecule/api-webhook-capture`,
      true,
    )
    const example = (await readFile(join(fullStack, '.env.example'), 'utf8')).split('\n')
    verify(
      ['EMAIL_FROM=', 'APP_ORIGIN='].every(
        (name) => example.filter((line) => line.startsWith(name)).join('') === name,
      ),
      'The React Go API must leave email capture settings empty.',
    )
    await check(fullStack, capture)
    console.log('Go email transport injection, swaps, rollback, and React API fixtures passed')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verifyEmailTransports()
} catch (error) {
  // Keep raw command output private because test subprocesses inherit the local environment.
  console.error(
    error instanceof VerificationError
      ? error.message
      : 'Go email transport verification could not complete.',
  )
  process.exitCode = 1
}
