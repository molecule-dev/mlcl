#!/usr/bin/env node
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const fixture = await readFile(new URL('./verify-go-cron.go.tpl', import.meta.url))
const core = '@molecule/api-cron'
const local = `${core}-node-cron`
const distributed = `${core}-bullmq`
const root = await mkdtemp(join(tmpdir(), 'go-cron-'))
const runtime = join(root, 'worker')
const queue = `go-mlcl-cron-${randomUUID()}`
const redis = process.env.MOLECULE_TEST_REDIS_URL

function run(program, args, cwd, bullmq = false, options = {}) {
  return execa(program, args, {
    cwd,
    env: {
      GOWORK: 'off',
      MOLECULE_TELEMETRY: '0',
      DATABASE_URL: '',
      DATABASE_PATH: join(root, 'go-cron.sqlite'),
      JWT_SECRET: randomBytes(32).toString('hex'),
      SECURE_COOKIES: 'false',
      PARTITIONED_COOKIES: 'false',
      MOLECULE_CRON_TIMEZONE: 'UTC',
      MOLECULE_CRON_QUEUE: bullmq ? queue : '',
      MOLECULE_BULLMQ_NODE_DIR: bullmq ? runtime : '',
      REDIS_URL: bullmq ? redis : '',
    },
    reject: false,
    timeout: 180_000,
    ...options,
  })
}

function passed(result, label) {
  assert.ok(!result.failed, `${label} failed (${result.timedOut ? 'timeout' : result.exitCode})`)
  return result.stdout
}

function runCLI(args, cwd, bullmq) {
  return run(process.execPath, [cli, ...args], cwd, bullmq)
}

async function verify(project, bullmq) {
  const state = JSON.parse(await readFile(join(project, 'molecule.go.json'), 'utf8'))
  assert.ok(state.injected.includes(core), 'Generated cron app omitted the cron core package')
  assert.ok(state.injected.includes(bullmq ? distributed : local), 'Unexpected cron provider')
  assert.ok(!state.injected.includes(bullmq ? local : distributed), 'Conflicting cron providers')
  const checks = ['typecheck', 'lint', 'build', 'unit']
  const report = JSON.parse(
    passed(
      await runCLI(['check', '--steps', checks.join(','), '--json'], project, bullmq),
      `Check generated Go ${bullmq ? 'BullMQ' : 'in-process'} cron app`,
    ),
  )
  for (const name of checks) {
    const entries = report.results.filter(({ kind }) => kind === name)
    assert.ok(
      entries.length && entries.every(({ status }) => status === 'passed'),
      `Cron ${name} did not pass`,
    )
  }
}

let installed = false
try {
  assert.ok(redis, 'Set the dedicated Redis URL for the live BullMQ scheduler test')
  assert.ok(!process.env.MLCL_GO_RUNTIME_DIR, 'Use the signed Go runtime for the cron verifier')
  passed(
    await run(
      'npm',
      [
        'install',
        '--prefix',
        runtime,
        '--ignore-scripts',
        '--no-audit',
        '--no-fund',
        '--save-exact',
        'bullmq@5.81.3',
        'ioredis@5.11.1',
      ],
      root,
    ),
    'Install the pinned BullMQ runtime',
  )
  installed = true
  const project = join(root, 'go-cron-api')
  passed(
    await runCLI(
      [
        'create',
        'go-cron-api',
        '--type',
        'api',
        '--backend',
        'go',
        '--skip-install',
        '--no-verify',
      ],
      root,
    ),
    'Create a Go cron API',
  )
  passed(await runCLI(['add', core, '--inject'], project), 'Inject the default cron provider')
  await writeFile(join(project, 'cron_fixture_test.go'), fixture, { flag: 'wx' })
  await verify(project, false)
  passed(
    await runCLI(['swap', distributed, '--replace', local, '--no-interactive'], project),
    'Swap to BullMQ cron',
  )
  await verify(project, true)
  passed(
    await runCLI(['swap', local, '--replace', distributed, '--no-interactive'], project),
    'Swap back to in-process cron',
  )
  await verify(project, false)
  console.log('Go cron passed injection, live Redis ticks, provider swaps, and compiler checks.')
} catch (error) {
  console.error(
    error instanceof assert.AssertionError ? error.message : 'The Go cron verifier failed.',
  )
  process.exitCode = 1
} finally {
  if (installed) {
    const cleanup = await run(
      process.execPath,
      [
        '--input-type=module',
        '--eval',
        `
      import Redis from 'ioredis';
      import {readFileSync} from 'node:fs';
      const {endpoint,queue} = JSON.parse(readFileSync(0));
      if (!/^go-mlcl-cron-[a-f0-9-]{36}$/.test(queue)) process.exit(1);
      const client = new Redis(endpoint,{maxRetriesPerRequest:1});
      client.on('error',()=>{});
      try {
        for (const prefix of ['bull:'+queue+':',queue+':']) {
          let cursor = '0';
          do {
            const [next,keys] = await client.scan(cursor,'MATCH',prefix+'*','COUNT',100);
            cursor = next;
            const own = keys.filter(key=>key.startsWith(prefix));
            if (own.length) await client.del(...own);
          } while (cursor !== '0');
        }
      } finally {client.disconnect()}
    `,
      ],
      runtime,
      false,
      { input: JSON.stringify({ endpoint: redis, queue }), timeout: 10_000 },
    )
    if (cleanup.failed) {
      console.error('Could not clean the isolated Redis cron test keys.')
      process.exitCode = 1
    }
  }
  await rm(root, { recursive: true, force: true })
}
