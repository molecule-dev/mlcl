/**
 * Regression & integration tests for the 4 new platform primitives wired into `mlcl`:
 *   1. Multi-environment deployments, domains, env scopes, vault scopes, db ops, logs
 *   2. Per-environment proxy routes (`mlcl proxy list|set|rm`) + linkable backends
 *   3. PostgreSQL custom-format dump import (`mlcl db import`) with local PGDMP check
 *   4. One-off production/staging jobs (`mlcl run`) with incremental output + exitCode
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Command, Config } from '@oclif/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  addDomain,
  cancelProductionJob,
  createBackup,
  createDeployment,
  deleteVaultSecret,
  getDatabaseInfo,
  getDatabaseTables,
  getLogs,
  getProductionJob,
  importDatabaseDump,
  listDeployments,
  listEnvironments,
  listLinkableBackends,
  listProductionJobs,
  listProxyRoutes,
  listVault,
  type ProxyRouteRule,
  putProxyRoutes,
  queryDatabase,
  setVaultSecret,
  startProductionJob,
  streamLogs,
} from '../../lib/platform.js'
import DbBackupCmd from '../db/backup.js'
import DbImportCmd from '../db/import.js'
import DbInfoCmd from '../db/info.js'
import DbQueryCmd from '../db/query.js'
import DbTablesCmd from '../db/tables.js'
import DeployCmd from '../deploy/index.js'
import DeployListCmd from '../deploy/list.js'
import DomainAddCmd from '../domain/add.js'
import DomainListCmd from '../domain/list.js'
import EnvPullCmd from '../env/pull.js'
import EnvPushCmd from '../env/push.js'
import ProxyListCmd from '../proxy/list.js'
import ProxyRmCmd from '../proxy/rm.js'
import ProxySetCmd from '../proxy/set.js'
import RunCmd from '../run/index.js'
import VaultRmCmd from '../vault/rm.js'
import VaultSetCmd from '../vault/set.js'

const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')

interface RecordedReq {
  method: string
  path: string
  body?: unknown
}

describe('mlcl platform primitives (environments, proxy routes, jobs, db import)', () => {
  let server: Server
  let dir: string
  let prevCwd: string
  let prevApiUrl: string | undefined
  let prevToken: string | undefined
  const requests: RecordedReq[] = []
  const logs: string[] = []
  const stdoutChunks: string[] = []
  let proxyRoutesByEnv: Record<string, ProxyRouteRule[]> = {}
  let jobPollCount = 0
  let jobFinalStatus: 'succeeded' | 'failed' = 'succeeded'
  let jobFinalExitCode: number | null = 0

  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), 'mlcl-primitives-'))
    prevCwd = process.cwd()
    prevApiUrl = process.env.MOLECULE_API_URL
    prevToken = process.env.MOLECULE_TOKEN
    requests.length = 0
    logs.length = 0
    stdoutChunks.length = 0
    proxyRoutesByEnv = {}
    jobPollCount = 0
    jobFinalStatus = 'succeeded'
    jobFinalExitCode = 0
    process.exitCode = undefined
    RunCmd.pollIntervalMs = 5

    vi.spyOn(Command.prototype, 'log').mockImplementation((msg?: string) => {
      logs.push(String(msg ?? ''))
    })

    server = createServer((req, res) => {
      let rawBody = ''
      req.on('data', (chunk) => (rawBody += chunk))
      req.on('end', () => {
        const body = rawBody ? JSON.parse(rawBody) : undefined
        const url = req.url ?? ''
        requests.push({ method: req.method ?? 'GET', path: url, body })

        // Logs SSE stream
        if (req.method === 'GET' && url.startsWith('/projects/p_1/logs/stream')) {
          res.writeHead(200, { 'content-type': 'text/event-stream' })
          res.end(
            `data: ${JSON.stringify({ timestamp: '2026-01-01T00:00:00Z', level: 'info', message: 'hello' })}\n\n`,
          )
          return
        }

        res.setHeader('content-type', 'application/json')

        if (req.method === 'GET' && url === '/projects/p_1/environments') {
          res.end(
            JSON.stringify({
              data: [
                { environment: 'prod', status: 'live', url: 'https://app.apps.mlcl.dev' },
                {
                  environment: 'staging',
                  status: 'live',
                  url: 'https://app-staging.apps.mlcl.dev',
                },
              ],
            }),
          )
          return
        }

        if (req.method === 'POST' && url === '/projects/p_1/deployments') {
          res.end(
            JSON.stringify({
              data: {
                id: 'dep_1',
                status: 'pending',
                environment: body?.environment ?? 'prod',
                url: null,
              },
            }),
          )
          return
        }

        if (req.method === 'GET' && url.startsWith('/projects/p_1/deployments')) {
          res.end(
            JSON.stringify({
              data: [
                {
                  id: 'dep_1',
                  environment: 'staging',
                  status: 'ready',
                  url: 'https://app-staging.apps.mlcl.dev',
                },
              ],
            }),
          )
          return
        }

        if (req.method === 'POST' && url === '/projects/p_1/domains') {
          res.writeHead(201)
          res.end(
            JSON.stringify({
              domain: {
                id: 'dom_1',
                domain: body?.domain,
                environment: body?.environment ?? 'prod',
                status: 'pending',
              },
            }),
          )
          return
        }

        if (req.method === 'GET' && url === '/projects/p_1/domains') {
          res.end(
            JSON.stringify({
              domains: [
                {
                  id: 'dom_1',
                  domain: 'staging.example.com',
                  environment: 'staging',
                  status: 'verified',
                },
              ],
            }),
          )
          return
        }

        if (req.method === 'GET' && url.startsWith('/projects/p_1/vault')) {
          res.end(JSON.stringify({ secrets: [{ key: 'API_KEY', environment: 'staging' }] }))
          return
        }

        if (
          (req.method === 'PUT' || req.method === 'DELETE') &&
          url.startsWith('/projects/p_1/vault/')
        ) {
          res.end(JSON.stringify({ ok: true }))
          return
        }

        if (req.method === 'PUT' && url === '/projects/p_1/env') {
          res.end(JSON.stringify({ applied: 1 }))
          return
        }

        if (req.method === 'GET' && url.startsWith('/projects/p_1/env/raw')) {
          res.end(JSON.stringify({ environment: 'staging', envVars: { FOO: 'bar' } }))
          return
        }

        if (req.method === 'GET' && url.startsWith('/projects/p_1/database/tables')) {
          res.end(
            JSON.stringify({
              tables: [{ name: 'users', columns: [{ name: 'id', type: 'uuid' }] }],
            }),
          )
          return
        }

        if (req.method === 'POST' && url === '/projects/p_1/database/query') {
          res.end(JSON.stringify({ rows: [{ count: 3 }] }))
          return
        }

        if (req.method === 'POST' && url === '/projects/p_1/database/backups') {
          res.writeHead(201)
          res.end(JSON.stringify({ data: { id: 'bak_1', status: 'complete' } }))
          return
        }

        if (req.method === 'POST' && url === '/projects/p_1/database/import') {
          res.end(
            JSON.stringify({
              data: {
                imported: true,
                env: body?.env ?? 'prod',
                sizeBytes: Buffer.from(body?.dumpBase64 ?? '', 'base64').length,
              },
            }),
          )
          return
        }

        if (req.method === 'GET' && url.startsWith('/projects/p_1/database')) {
          res.end(
            JSON.stringify({
              env: 'staging',
              host: 'db.internal',
              port: 5432,
              database: 'p_1_staging',
              user: 'app',
            }),
          )
          return
        }

        if (req.method === 'GET' && url.startsWith('/projects/p_1/logs')) {
          res.end(
            JSON.stringify({
              logs: [{ timestamp: '2026-01-01T00:00:00Z', level: 'info', message: 'ok' }],
            }),
          )
          return
        }

        if (req.method === 'GET' && url.startsWith('/projects/p_1/proxy-routes')) {
          const parsedUrl = new URL(url, 'http://127.0.0.1')
          const env = parsedUrl.searchParams.get('environment') ?? 'all'
          const routes = proxyRoutesByEnv[env] ?? []
          const resolved = [...(proxyRoutesByEnv.all ?? []), ...(env === 'all' ? [] : routes)].map(
            (r) => ({
              pathPrefix: r.pathPrefix,
              target: r.target ?? `https://${r.targetProjectId}.apps.mlcl.dev`,
              stripPrefix: Boolean(r.stripPrefix),
              rewriteCookies: r.rewriteCookies !== false,
            }),
          )
          res.end(JSON.stringify({ environment: env, routes, resolved, scopes: proxyRoutesByEnv }))
          return
        }

        if (req.method === 'PUT' && url === '/projects/p_1/proxy-routes') {
          const env = (body?.environment as string) ?? 'all'
          proxyRoutesByEnv[env] = (body?.routes as ProxyRouteRule[]) ?? []
          res.end(
            JSON.stringify({
              ok: true,
              environment: env,
              routes: proxyRoutesByEnv[env],
              resolved: [],
              scopes: proxyRoutesByEnv,
            }),
          )
          return
        }

        if (req.method === 'GET' && url === '/projects/p_1/linkable-backends') {
          res.end(
            JSON.stringify({
              backends: [
                {
                  id: 'be_1',
                  name: 'Core API',
                  slug: 'core-api',
                  projectType: 'api',
                  environments: [
                    {
                      environment: 'prod',
                      url: 'https://core-api.apps.mlcl.dev',
                      status: 'live',
                      customDomains: [],
                    },
                  ],
                },
              ],
            }),
          )
          return
        }

        if (req.method === 'POST' && url === '/projects/p_1/jobs') {
          res.writeHead(201)
          res.end(
            JSON.stringify({
              job: {
                id: 'job_1',
                projectId: 'p_1',
                environment: body?.environment ?? 'prod',
                command: body?.command,
                cwd: body?.cwd ?? null,
                status: 'running',
                exitCode: null,
              },
            }),
          )
          return
        }

        if (req.method === 'GET' && url.startsWith('/projects/p_1/jobs/job_1')) {
          jobPollCount++
          if (jobPollCount === 1) {
            res.end(
              JSON.stringify({
                job: {
                  id: 'job_1',
                  projectId: 'p_1',
                  environment: 'staging',
                  command: 'echo hi',
                  status: 'running',
                  exitCode: null,
                },
                output: 'step 1\n',
              }),
            )
            return
          }
          res.end(
            JSON.stringify({
              job: {
                id: 'job_1',
                projectId: 'p_1',
                environment: 'staging',
                command: 'echo hi',
                status: jobFinalStatus,
                exitCode: jobFinalExitCode,
              },
              output: 'step 1\nstep 2\n',
            }),
          )
          return
        }

        if (req.method === 'POST' && url === '/projects/p_1/jobs/job_1/cancel') {
          res.end(
            JSON.stringify({
              job: {
                id: 'job_1',
                projectId: 'p_1',
                environment: 'staging',
                command: 'echo hi',
                status: 'cancelled',
                exitCode: null,
              },
            }),
          )
          return
        }

        if (req.method === 'GET' && url.startsWith('/projects/p_1/jobs')) {
          res.end(
            JSON.stringify({
              jobs: [
                {
                  id: 'job_1',
                  projectId: 'p_1',
                  environment: 'staging',
                  command: 'npm run migrate',
                  status: 'succeeded',
                  exitCode: 0,
                },
              ],
            }),
          )
          return
        }

        res.writeHead(404)
        res.end(JSON.stringify({ error: `Unhandled ${req.method} ${url}` }))
      })
    })

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const port = (server.address() as { port: number }).port
    process.env.MOLECULE_API_URL = `http://127.0.0.1:${port}`
    process.env.MOLECULE_TOKEN = 'tok_test'
    process.chdir(dir)
  })

  afterEach(async () => {
    vi.restoreAllMocks()
    process.exitCode = undefined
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

  it('platform.ts client functions wire environments, proxy routes, linkable backends, jobs, logs, and db import', async () => {
    const envs = await listEnvironments('p_1', 'tok')
    expect(envs.map((e) => e.environment)).toEqual(['prod', 'staging'])

    await createDeployment('p_1', 'tok', { hosting: 'machine', environment: 'staging' })
    expect(requests.at(-1)).toMatchObject({
      method: 'POST',
      path: '/projects/p_1/deployments',
      body: { hosting: 'machine', environment: 'staging' },
    })

    await listDeployments('p_1', 'tok', { environment: 'staging' })
    expect(requests.at(-1)?.path).toBe('/projects/p_1/deployments?environment=staging')

    const dom = await addDomain('p_1', 'staging.example.com', 'tok', { environment: 'staging' })
    expect(dom.environment).toBe('staging')
    expect(requests.at(-1)?.body).toEqual({
      domain: 'staging.example.com',
      environment: 'staging',
    })

    await listVault('p_1', 'tok', { environment: 'staging' })
    expect(requests.at(-1)?.path).toBe('/projects/p_1/vault?environment=staging')

    await setVaultSecret('p_1', 'STRIPE_KEY', 'sk_test', 'tok', { environment: 'staging' })
    expect(requests.at(-1)?.body).toEqual({ value: 'sk_test', environment: 'staging' })

    await deleteVaultSecret('p_1', 'STRIPE_KEY', 'tok', { environment: 'staging' })
    expect(requests.at(-1)?.path).toBe('/projects/p_1/vault/STRIPE_KEY?environment=staging')

    await getDatabaseInfo('p_1', 'tok', { env: 'staging' })
    expect(requests.at(-1)?.path).toBe('/projects/p_1/database?env=staging')

    await getDatabaseTables('p_1', 'tok', { env: 'staging' })
    expect(requests.at(-1)?.path).toBe('/projects/p_1/database/tables?env=staging')

    await queryDatabase('p_1', 'SELECT 1', 'tok', { env: 'staging' })
    expect(requests.at(-1)?.body).toEqual({ sql: 'SELECT 1', env: 'staging' })

    const backup = await createBackup('p_1', 'tok', { env: 'staging' })
    expect(backup.id).toBe('bak_1')
    expect(requests.at(-1)?.body).toEqual({ env: 'staging' })

    await getLogs('p_1', 50, 'tok', { env: 'staging' })
    expect(requests.at(-1)?.path).toBe('/projects/p_1/logs?tail=50&env=staging')

    const streamed: string[] = []
    await streamLogs('p_1', (line) => streamed.push(line.message), 'tok', { env: 'staging' })
    expect(streamed).toEqual(['hello'])
    expect(requests.at(-1)?.path).toBe('/projects/p_1/logs/stream?env=staging')

    await putProxyRoutes(
      'p_1',
      'staging',
      [{ pathPrefix: '/api', target: 'https://api.example.com' }],
      'tok',
    )
    const listedProxy = await listProxyRoutes('p_1', 'staging', 'tok')
    expect(listedProxy.routes).toHaveLength(1)

    const backends = await listLinkableBackends('p_1', 'tok')
    expect(backends[0]?.id).toBe('be_1')

    const job = await startProductionJob(
      'p_1',
      { command: 'npm run migrate', environment: 'staging', cwd: 'api' },
      'tok',
    )
    expect(job.id).toBe('job_1')

    const jobs = await listProductionJobs('p_1', 'staging', 'tok')
    expect(jobs).toHaveLength(1)
    expect(requests.at(-1)?.path).toBe('/projects/p_1/jobs?environment=staging')

    const detail = await getProductionJob('p_1', 'job_1', 'tok')
    expect(detail.output).toContain('step 1')

    const cancelled = await cancelProductionJob('p_1', 'job_1', 'tok')
    expect(cancelled.status).toBe('cancelled')

    const imp = await importDatabaseDump(
      'p_1',
      { env: 'staging', confirm: true, dumpBase64: Buffer.from('PGDMPdata').toString('base64') },
      'tok',
    )
    expect(imp).toEqual({ imported: true, env: 'staging', sizeBytes: 9 })
  })

  it('deploy, deploy list, domain, db, vault, and env commands accept staging and custom environments', async () => {
    await runCmd(DeployCmd, ['--project', 'p_1', '--env', 'staging'])
    expect(requests.at(-1)?.body).toEqual({ environment: 'staging' })

    await expect(runCmd(DeployCmd, ['--project', 'p_1', '--env', 'dev'])).rejects.toThrow(
      /Invalid deploy environment/,
    )

    logs.length = 0
    await runCmd(DeployListCmd, ['--project', 'p_1', '--env', 'staging'])
    expect(requests.at(-1)?.path).toBe('/projects/p_1/deployments?environment=staging')
    expect(logs.join('\n')).toContain('staging')

    await runCmd(DomainAddCmd, ['--project', 'p_1', '--env', 'staging', 'staging.example.com'])
    expect(requests.at(-1)?.body).toEqual({
      domain: 'staging.example.com',
      environment: 'staging',
    })

    logs.length = 0
    await runCmd(DomainListCmd, ['--project', 'p_1'])
    expect(logs.join('\n')).toContain('staging.example.com')
    expect(logs.join('\n')).toContain('staging')

    await runCmd(DbInfoCmd, ['--project', 'p_1', '--env', 'staging'])
    expect(requests.at(-1)?.path).toBe('/projects/p_1/database?env=staging')

    await runCmd(DbTablesCmd, ['--project', 'p_1', '--env', 'staging'])
    expect(requests.at(-1)?.path).toBe('/projects/p_1/database/tables?env=staging')

    await runCmd(DbQueryCmd, ['--project', 'p_1', '--env', 'staging', 'SELECT 1'])
    expect(requests.at(-1)?.body).toEqual({ sql: 'SELECT 1', env: 'staging' })

    await runCmd(DbBackupCmd, ['--project', 'p_1', '--env', 'staging'])
    expect(requests.at(-1)?.body).toEqual({ env: 'staging' })

    await runCmd(VaultSetCmd, ['--project', 'p_1', '--scope', 'qa-1', 'MY_SECRET', 'val123'])
    expect(requests.at(-1)?.body).toEqual({ value: 'val123', environment: 'qa-1' })

    await runCmd(VaultRmCmd, ['--project', 'p_1', '--scope', 'qa-1', 'MY_SECRET'])
    expect(requests.at(-1)?.path).toBe('/projects/p_1/vault/MY_SECRET?environment=qa-1')

    writeFileSync(join(dir, '.env'), 'FOO=staging_val\n')
    await runCmd(EnvPushCmd, ['--project', 'p_1', '--scope', 'qa-1'])
    expect(requests.at(-1)?.body).toEqual({ envVars: { FOO: 'staging_val' }, environment: 'qa-1' })

    await runCmd(EnvPullCmd, ['--project', 'p_1', '--scope', 'staging'])
    expect(requests.at(-1)?.path).toBe('/projects/p_1/env/raw?environment=staging')

    await expect(runCmd(EnvPullCmd, ['--project', 'p_1', '--scope', 'BAD_SCOPE'])).rejects.toThrow(
      /Invalid environment scope/,
    )
  })

  it('mlcl run streams incremental output and preserves exitCode on failure', async () => {
    const writeSpy = vi
      .spyOn(process.stdout, 'write')
      .mockImplementation((chunk: string | Uint8Array) => {
        stdoutChunks.push(typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8'))
        return true
      })

    await runCmd(RunCmd, [
      '--project',
      'p_1',
      '--env',
      'staging',
      '--cwd',
      'api',
      '--',
      'echo',
      'hi',
    ])
    expect(requests[0]).toMatchObject({
      method: 'POST',
      path: '/projects/p_1/jobs',
      body: { command: 'echo hi', environment: 'staging', cwd: 'api' },
    })
    expect(stdoutChunks.join('')).toBe('step 1\nstep 2\n')
    expect(process.exitCode).toBeUndefined()

    // Non-zero exit sets process.exitCode = job.exitCode ?? 1
    jobPollCount = 0
    stdoutChunks.length = 0
    jobFinalStatus = 'failed'
    jobFinalExitCode = 2
    await runCmd(RunCmd, ['--project', 'p_1', '--env', 'prod', '--', 'false'])
    expect(process.exitCode).toBe(2)

    writeSpy.mockRestore()
  })

  it('mlcl proxy set / list / rm upserts, lists, and deletes routes cleanly', async () => {
    await runCmd(ProxySetCmd, [
      '--project',
      'p_1',
      '--env',
      'staging',
      '--prefix',
      '/api/',
      '--target',
      'https://api.example.com',
      '--strip-prefix',
      '--no-rewrite-cookies',
    ])
    expect(proxyRoutesByEnv.staging).toEqual([
      {
        pathPrefix: '/api',
        target: 'https://api.example.com',
        stripPrefix: true,
        rewriteCookies: false,
      },
    ])

    // Upsert same prefix with linked project target replaces old rule
    await runCmd(ProxySetCmd, [
      '--project',
      'p_1',
      '--env',
      'staging',
      '--prefix',
      '/api',
      '--target-project',
      'be_1',
      '--target-env',
      'staging',
    ])
    expect(proxyRoutesByEnv.staging).toEqual([
      {
        pathPrefix: '/api',
        targetProjectId: 'be_1',
        targetEnvironment: 'staging',
        stripPrefix: false,
        rewriteCookies: true,
      },
    ])

    logs.length = 0
    await runCmd(ProxyListCmd, ['--project', 'p_1', '--env', 'staging'])
    expect(logs.join('\n')).toContain('/api')
    expect(logs.join('\n')).toContain('project:be_1 (staging)')

    await runCmd(ProxyRmCmd, ['--project', 'p_1', '--env', 'staging', '--prefix', '/api'])
    expect(proxyRoutesByEnv.staging).toEqual([])

    await expect(
      runCmd(ProxyRmCmd, ['--project', 'p_1', '--env', 'staging', '--prefix', '/missing']),
    ).rejects.toThrow(/No proxy route found/)
  })

  it('mlcl db import verifies PGDMP header locally before uploading and uploads with --yes', async () => {
    const badPath = join(dir, 'plain.sql')
    writeFileSync(badPath, 'SELECT 1;\n')
    await expect(
      runCmd(DbImportCmd, ['--project', 'p_1', '--env', 'staging', '--yes', badPath]),
    ).rejects.toThrow(/PGDMP/)
    expect(requests).toHaveLength(0)

    const goodPath = join(dir, 'backup.dump')
    const payload = Buffer.concat([Buffer.from('PGDMP'), Buffer.from([1, 2, 3, 4])])
    writeFileSync(goodPath, payload)
    await runCmd(DbImportCmd, ['--project', 'p_1', '--env', 'staging', '--yes', goodPath])
    expect(requests).toHaveLength(1)
    expect(requests[0]).toMatchObject({
      method: 'POST',
      path: '/projects/p_1/database/import',
      body: {
        env: 'staging',
        confirm: true,
        dumpBase64: payload.toString('base64'),
      },
    })
  })
})
