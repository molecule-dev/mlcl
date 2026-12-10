/**
 * Regression & command-level tests for `mlcl env push`, `mlcl env pull`, and
 * `mlcl env import` against a real local HTTP mock of `api.molecule.dev`
 * matching `molecule-dev/api/src/App/Resource/EnvVars/index.ts`.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Config } from '@oclif/core'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { loadEnvFile } from '../../lib/env-store.js'
import EnvImport from '../env/import.js'
import EnvPull from '../env/pull.js'
import EnvPush from '../env/push.js'

const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')

describe('mlcl env push / pull / import', () => {
  let dir: string
  let prevCwd: string
  let prevApiUrl: string | undefined
  let prevToken: string | undefined
  let server: Server
  let rawForbidden = false
  const requests: Array<{ method: string; path: string; body?: unknown }> = []

  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), 'mlcl-env-cmd-'))
    prevCwd = process.cwd()
    prevApiUrl = process.env.MOLECULE_API_URL
    prevToken = process.env.MOLECULE_TOKEN
    requests.length = 0
    rawForbidden = false

    // Minimal full-stack workspace so defaultEnvPath resolves api/.env and VITE_* routes to app/.env.
    mkdirSync(join(dir, 'api', 'src'), { recursive: true })
    mkdirSync(join(dir, 'app', 'src'), { recursive: true })
    writeFileSync(join(dir, 'api', 'package.json'), '{"name":"api"}')
    writeFileSync(join(dir, 'app', 'package.json'), '{"name":"app"}')
    writeFileSync(
      join(dir, 'api', 'src', 'index.ts'),
      [
        'export const cfg = {',
        '  s3Key: process.env.AWS_ACCESS_KEY_ID,',
        '  s3Secret: process.env.AWS_SECRET_ACCESS_KEY,',
        '  s3Bucket: process.env.AWS_S3_BUCKET,',
        '  s3Endpoint: process.env.AWS_S3_ENDPOINT,',
        '  s3Region: process.env.AWS_S3_REGION,',
        '  stripe: process.env.STRIPE_SECRET_KEY,',
        '  mgWebhook: process.env.MAILGUN_WEBHOOK_SIGNING_KEY,',
        '}',
      ].join('\n'),
    )
    writeFileSync(
      join(dir, 'app', 'src', 'index.ts'),
      'export const pub = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY\n',
    )

    server = createServer((req, res) => {
      let body = ''
      req.on('data', (c) => (body += c))
      req.on('end', () => {
        const parsed = body ? JSON.parse(body) : undefined
        requests.push({ method: req.method ?? 'GET', path: req.url ?? '', body: parsed })

        if (req.method === 'PUT' && req.url === '/projects/p_1/env') {
          // Enforce real molecule-dev contract: body MUST carry `envVars` (not `values`).
          if (!parsed?.envVars || typeof parsed.envVars !== 'object') {
            res.writeHead(400, { 'content-type': 'application/json' })
            res.end(JSON.stringify({ error: 'envVars object is required' }))
            return
          }
          res.writeHead(200, { 'content-type': 'application/json' })
          res.end(JSON.stringify({ applied: Object.keys(parsed.envVars).length, restart: 'live' }))
          return
        }

        if (req.method === 'GET' && req.url?.startsWith('/projects/p_1/env/raw')) {
          if (rawForbidden) {
            res.writeHead(403, { 'content-type': 'application/json' })
            res.end(JSON.stringify({ error: 'Admin required' }))
            return
          }
          res.writeHead(200, { 'content-type': 'application/json' })
          res.end(
            JSON.stringify({
              environment: 'prod',
              envVars: {
                STRIPE_SECRET_KEY: 'sk_live_from_raw',
                JWT_PRIVATE_KEY: 'LINE_ONE\nABC\nLINE_THREE\n',
              },
            }),
          )
          return
        }

        if (req.method === 'GET' && req.url?.startsWith('/projects/p_1/env')) {
          res.writeHead(200, { 'content-type': 'application/json' })
          res.end(
            JSON.stringify({
              environment: 'prod',
              envVars: { STRIPE_SECRET_KEY: 'sk********aw' },
            }),
          )
          return
        }

        res.writeHead(404, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ error: 'not found' }))
      })
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const port = (server.address() as { port: number }).port
    process.env.MOLECULE_API_URL = `http://127.0.0.1:${port}`
    process.env.MOLECULE_TOKEN = 'tok_test'
    process.chdir(dir)
  })

  afterEach(async () => {
    process.chdir(prevCwd)
    if (prevApiUrl === undefined) delete process.env.MOLECULE_API_URL
    else process.env.MOLECULE_API_URL = prevApiUrl
    if (prevToken === undefined) delete process.env.MOLECULE_TOKEN
    else process.env.MOLECULE_TOKEN = prevToken
    await new Promise<void>((resolve) => server.close(() => resolve()))
    rmSync(dir, { recursive: true, force: true })
  })

  async function runCmd(
    commandClass: new (argv: string[], config: Config) => { run(): Promise<unknown> },
    argv: string[],
  ): Promise<unknown> {
    const config = await Config.load(MLCL_ROOT)
    return new commandClass(argv, config).run()
  }

  it('env push forwards --scope as environment, uses envVars body, and filters platform/local keys', async () => {
    writeFileSync(
      join(dir, 'api', '.env'),
      [
        'PORT=4000',
        'NODE_ENV=development',
        'DATABASE_URL=postgres://127.0.0.1:5433/app',
        'ENCRYPTION_KEY=' + 'f'.repeat(64),
        'JWT_PRIVATE_KEY=pem',
        'EMPTY_VAR=',
        'STRIPE_SECRET_KEY=sk_live_push',
      ].join('\n') + '\n',
    )

    // --dry-run makes zero network requests
    await runCmd(EnvPush, ['--project', 'p_1', '--scope', 'prod', '--dry-run'])
    expect(requests).toHaveLength(0)

    await runCmd(EnvPush, ['--project', 'p_1', '--scope', 'prod'])
    expect(requests).toHaveLength(1)
    expect(requests[0]).toMatchObject({
      method: 'PUT',
      path: '/projects/p_1/env',
      body: {
        envVars: { STRIPE_SECRET_KEY: 'sk_live_push' },
        environment: 'prod',
      },
    })
  })

  it('env pull reads /env/raw with scope, encodes multiline PEMs, and degrades cleanly on 403', async () => {
    await runCmd(EnvPull, ['--project', 'p_1', '--scope', 'prod'])
    expect(requests[0].path).toBe('/projects/p_1/env/raw?environment=prod')
    const file = loadEnvFile(join(dir, 'api', '.env'))
    expect(file.entries.find((e) => e.key === 'STRIPE_SECRET_KEY')?.value).toBe('sk_live_from_raw')
    expect(file.entries.find((e) => e.key === 'JWT_PRIVATE_KEY')?.value).toBe(
      'LINE_ONE\\nABC\\nLINE_THREE',
    )

    // Non-admin 403 falls back to masked /env and skips masked values rather than throwing
    rawForbidden = true
    requests.length = 0
    await runCmd(EnvPull, ['--project', 'p_1', '--scope', 'prod'])
    expect(requests.map((r) => r.path)).toEqual([
      '/projects/p_1/env/raw?environment=prod',
      '/projects/p_1/env?environment=prod',
    ])
  })

  it('env import maps Heroku JSON locally (routing VITE_* to app/.env), supports --out 0600, and supports direct --push', async () => {
    const legacyPath = join(dir, 'heroku.json')
    writeFileSync(
      legacyPath,
      JSON.stringify({
        DATABASE_URL: 'postgres://old-heroku/db',
        S3_BUCKET_ACCESS_KEY_ID: 'spaces-id',
        S3_BUCKET_SECRET_ACCESS_KEY: 'spaces-secret',
        S3_BUCKET_NAME: 'attachments',
        S3_BUCKET_ENDPOINT: 'nyc3.digitaloceanspaces.com',
        STRIPE_SECRET_KEY: 'sk_live_imported',
        STRIPE_PUBLISHABLE_KEY: 'pk_live_imported',
        JWT_PRIVATE_KEY: 'LINE_ONE\nX\nLINE_THREE\n',
      }),
    )

    // 1. Standalone --out file (0600, does not touch workspace api/.env)
    const outPath = join(dir, 'prod.env')
    const outSummary = (await runCmd(EnvImport, [
      '--from',
      legacyPath,
      '--out',
      outPath,
      '--json',
    ])) as { appliedCount: number; stillMissing: Array<{ key: string }> }
    expect(outSummary.appliedCount).toBe(7)
    expect(outSummary.stillMissing.map((m) => m.key)).toEqual(['MAILGUN_WEBHOOK_SIGNING_KEY'])
    expect(statSync(outPath).mode & 0o777).toBe(0o600)
    expect(JSON.stringify(outSummary)).not.toContain('sk_live_imported')
    expect(JSON.stringify(outSummary)).not.toContain('spaces-secret')
    expect(readFileSync(outPath, 'utf8')).toContain(
      'AWS_S3_ENDPOINT=https://nyc3.digitaloceanspaces.com',
    )
    expect(readFileSync(outPath, 'utf8')).toContain('AWS_S3_REGION=nyc3')

    // 2. Direct --push straight to molecule.dev prod scope (never writes local .env)
    await runCmd(EnvImport, [
      '--from',
      legacyPath,
      '--push',
      '--project',
      'p_1',
      '--scope',
      'prod',
      '--json',
    ])
    expect(requests).toHaveLength(1)
    expect(requests[0].body).toEqual({
      envVars: {
        AWS_ACCESS_KEY_ID: 'spaces-id',
        AWS_SECRET_ACCESS_KEY: 'spaces-secret',
        AWS_S3_BUCKET: 'attachments',
        AWS_S3_ENDPOINT: 'https://nyc3.digitaloceanspaces.com',
        AWS_S3_REGION: 'nyc3',
        STRIPE_SECRET_KEY: 'sk_live_imported',
        VITE_STRIPE_PUBLISHABLE_KEY: 'pk_live_imported',
      },
      environment: 'prod',
    })

    // 3. Local workspace import routes VITE_* to app/.env and server vars to api/.env
    await runCmd(EnvImport, ['--from', legacyPath, '--json'])
    expect(readFileSync(join(dir, 'api', '.env'), 'utf8')).toContain(
      'STRIPE_SECRET_KEY=sk_live_imported',
    )
    expect(readFileSync(join(dir, 'app', '.env'), 'utf8')).toContain(
      'VITE_STRIPE_PUBLISHABLE_KEY=pk_live_imported',
    )
  })
})
