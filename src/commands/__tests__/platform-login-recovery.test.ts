// @vitest-environment node
import type * as ChildProcesses from 'node:child_process'
import { ChildProcess } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Config } from '@oclif/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Deploy from '../deploy/index.js'
import ProjectCreate from '../project/create.js'
import ProjectList from '../project/list.js'
import Sync from '../sync.js'

// Keep the real HTTP client and oclif command. Replace only the OS opener.
const opener = vi.hoisted(() => vi.fn())
vi.mock('node:child_process', async (original) => {
  const actual = await original<typeof ChildProcesses>()
  return {
    ...actual,
    spawn: (...args: Parameters<typeof actual.spawn>) =>
      ['open', 'xdg-open', 'rundll32.exe'].includes(args[0])
        ? opener(...args)
        : actual.spawn(...args),
  }
})

const root = join(import.meta.dirname, '../../..')
const sdk = join(root, 'mcp/node_modules/@modelcontextprotocol/sdk/dist/esm')
let server: Server
let dir: string
let credentials: string
let config: Config
let calls: string[]
let challenges: number
let approved: boolean
let opError: number | undefined
let verificationError: number | undefined
let rejectAfterDeploy: boolean
let pollError: number | undefined
let restoreTty: () => void

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'platform-login-'))
  credentials = join(dir, 'credentials.json')
  calls = []
  challenges = 0
  approved = true
  rejectAfterDeploy = false
  opError = verificationError = pollError = undefined
  const child = new ChildProcess()
  vi.spyOn(child, 'unref').mockImplementation(() => {})
  opener.mockReturnValue(child)
  const input = Object.getOwnPropertyDescriptor(process.stdin, 'isTTY')
  const output = Object.getOwnPropertyDescriptor(process.stderr, 'isTTY')
  const restore = (
    stream: NodeJS.ReadStream | NodeJS.WriteStream,
    prop?: PropertyDescriptor,
  ): void => {
    if (prop) Object.defineProperty(stream, 'isTTY', prop)
    else Reflect.deleteProperty(stream, 'isTTY')
  }
  restoreTty = () => {
    restore(process.stdin, input)
    restore(process.stderr, output)
  }
  Object.defineProperty(process.stdin, 'isTTY', { value: true, configurable: true })
  Object.defineProperty(process.stderr, 'isTTY', { value: true, configurable: true })
  vi.stubEnv('CI', '')
  vi.stubEnv('DO_NOT_TRACK', '1')
  vi.stubEnv('MOLECULE_TOKEN', '')
  vi.stubEnv('MOLECULE_API_KEY', '')
  vi.stubEnv('MLCL_CREDENTIALS_FILE', credentials)
  vi.stubEnv('MOLECULE_SITE_URL', 'https://approval.example')
  vi.stubEnv('MOLECULE_MCP_CLI', join(root, 'bin/run.js'))
  server = createServer((req, res) => {
    const path = req.url ?? ''
    calls.push(path)
    const send = (status: number, body: unknown): void => {
      res.writeHead(status, { 'content-type': 'application/json' })
      res.end(JSON.stringify(body))
    }
    if (path === '/cli/device-code') {
      challenges++
      return send(201, {
        deviceCode: `device-${challenges}`,
        userCode: 'ABCD-EFGH',
        verificationUrl: '/cli',
        interval: 0.01,
      })
    }
    if (path === '/cli/device-token') {
      if (pollError) return send(pollError, { error: 'poll failure' })
      return approved
        ? send(200, { token: 'valid-session' })
        : send(400, { error: 'authorization_pending' })
    }
    if (path === '/users/me' && verificationError)
      return send(verificationError, { error: 'verify failed' })
    if (req.headers.authorization !== 'Bearer valid-session')
      return send(401, { error: 'Unauthorized' })
    if (path === '/users/me')
      return send(200, { props: { id: 'alice', email: 'alice@example.com' } })
    if (opError) return send(opError, { error: 'Operation refused' })
    if (path === '/projects' && req.method === 'POST') return send(201, { id: 'p1', name: 'Blog' })
    if (path === '/projects') return send(200, [{ id: 'p1', name: 'Blog' }])
    if (path === '/projects/p1/deployments') {
      if (rejectAfterDeploy) {
        verificationError = 401
        opError = 401
      }
      return send(201, { data: { id: 'd1', status: 'pending' } })
    }
    if (path === '/projects/p1/deployments/d1')
      return send(200, { data: { id: 'd1', status: 'ready' } })
    return send(404, { error: 'unknown route' })
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  vi.stubEnv('MOLECULE_API_URL', `http://127.0.0.1:${(server.address() as { port: number }).port}`)
  config = await Config.load(root)
})

afterEach(async () => {
  restoreTty()
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  opener.mockClear()
  server.closeAllConnections()
  await new Promise<void>((resolve) => server.close(() => resolve()))
  rmSync(dir, { recursive: true, force: true })
})

describe('terminal platform login', () => {
  it('can preview a local sync without prompting and stops a batch when its session is rejected', async () => {
    writeFileSync(join(dir, 'a.txt'), 'a')
    writeFileSync(join(dir, 'b.txt'), 'b')
    const args = [dir, '--project', 'p1', '--dest', '.', '--concurrency', '1']
    await new Sync([...args, '--dry-run'], config).run()
    expect(calls).toEqual([])
    vi.stubEnv('MOLECULE_TOKEN', 'revoked')
    await expect(new Sync(args, config).run()).rejects.toThrow('MOLECULE_TOKEN was rejected')
    expect(calls.filter((p) => p.includes('/files/'))).toHaveLength(1)
  })
  it('renews a saved session before using the guest-capable project creation route', async () => {
    writeFileSync(credentials, '{"token":"revoked"}')
    await expect(new ProjectCreate(['Blog'], config).run()).resolves.toMatchObject({ id: 'p1' })
    expect(calls[0]).toBe('/users/me')
    expect(calls.filter((p) => p === '/projects')).toHaveLength(1)
  })
  it.each(['missing', 'malformed', 'revoked'])(
    'approves and completes a deploy with %s credentials',
    async (initial) => {
      if (initial !== 'missing')
        writeFileSync(credentials, initial === 'revoked' ? '{"token":"old"}' : '{}')
      const stderr = vi.spyOn(process.stderr, 'write').mockImplementation(() => true)
      const command = new Deploy(['-p', 'p1'], config)
      vi.spyOn(command, 'log').mockImplementation(() => {})
      await command.run()
      expect(challenges).toBe(1)
      expect(opener.mock.calls[0]?.[1]).toContain('https://approval.example/cli')
      expect(stderr.mock.calls.map(([line]) => line).join('')).toContain('ABCD-EFGH')
      expect(calls.at(-1)).toBe('/projects/p1/deployments')
      expect(calls.filter((p) => p === '/projects/p1/deployments')).toHaveLength(
        initial === 'revoked' ? 2 : 1,
      )
      expect(JSON.parse(readFileSync(credentials, 'utf8')).email).toBe('alice@example.com')
      if (process.platform !== 'win32') expect(statSync(credentials).mode & 0o777).toBe(0o600)
    },
  )

  it('fails promptly in CI even with a terminal, and honors an invalid env override', async () => {
    vi.stubEnv('CI', 'true')
    const run = (): ReturnType<ProjectList['run']> => new ProjectList([], config).run()
    await expect(run()).rejects.toThrow('MOLECULE_TOKEN')
    expect(calls).toEqual([])
    writeFileSync(credentials, '{"token":"valid-session"}')
    vi.stubEnv('MOLECULE_TOKEN', 'revoked')
    await expect(run()).rejects.toThrow('MOLECULE_TOKEN was rejected')
    expect(challenges).toBe(0)
    expect(JSON.parse(readFileSync(credentials, 'utf8')).token).toBe('valid-session')
  })

  it.each([401, 403, 503])(
    'preserves an operation-specific %i with a valid session',
    async (status) => {
      vi.stubEnv('MOLECULE_TOKEN', 'valid-session')
      opError = status
      await expect(new ProjectList([], config).run()).rejects.toThrow('Operation refused')
      expect(challenges).toBe(0)
    },
  )

  it('stops polling immediately when approval ends', async () => {
    pollError = 404
    await expect(new ProjectList([], config).run()).rejects.toThrow(/new code/)
    expect(calls).toEqual(['/cli/device-code', '/cli/device-token'])
    expect(existsSync(credentials)).toBe(false)
  })
})

describe('agent platform login', () => {
  interface ToolResult {
    isError?: boolean
    content: Array<{ text: string }>
  }
  type CallTool = (name: string, args?: Record<string, unknown>) => Promise<ToolResult>
  async function connect(): Promise<{ call: CallTool; close: () => Promise<void> }> {
    const { moleculeServer } = await import('../../../mcp/src/server.js')
    const { Client } = await import(join(sdk, 'client/index.js'))
    const { InMemoryTransport } = await import(join(sdk, 'inMemory.js'))
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair()
    await moleculeServer.connect(serverSide)
    const client = new Client({ name: 'login-test', version: '1' })
    await client.connect(clientSide)
    const call: CallTool = (name, args = {}) => client.callTool({ name, arguments: args })
    return { call, close: () => client.close() }
  }

  it('shares one approval across a CLI-backed tool, native tools and the shell', async () => {
    const { call, close } = await connect()
    try {
      approved = false
      expect(JSON.parse((await call('whoami')).content[0].text).loggedIn).toBe(false)
      expect(calls).toEqual([])
      const deploy = await call('deploy_project', { project_id: 'p1' })
      expect(deploy.isError).toBe(true)
      const challenge = JSON.parse(deploy.content[0].text)
      expect(challenge).toMatchObject({
        status: 'login_required',
        code: 'ABCD-EFGH',
        url: 'https://approval.example/cli',
      })
      for (const name of ['list_projects', 'list_devices', 'login']) {
        expect(JSON.parse((await call(name)).content[0].text).deviceCode).toBe(challenge.deviceCode)
      }
      expect(challenges).toBe(1)
      const poll = (): Promise<ToolResult> =>
        call('login_poll', { deviceCode: challenge.deviceCode })
      expect(JSON.parse((await poll()).content[0].text)).toEqual({ status: 'pending' })
      approved = true
      const beforePoll = calls.length
      for (const result of await Promise.all([poll(), poll()])) {
        expect(JSON.parse(result.content[0].text)).toEqual({
          status: 'logged_in',
          email: 'alice@example.com',
        })
      }
      expect(calls.slice(beforePoll)).toEqual(['/cli/device-token', '/users/me'])
      expect(JSON.parse((await call('list_projects')).content[0].text)[0].id).toBe('p1')
      expect(await new ProjectList([], config).run()).toMatchObject([{ id: 'p1' }])
      expect(calls).not.toContain('/projects/p1/deployments')
      expect((await call('deploy_project', { project_id: 'p1' })).content[0].text).toContain('Live')
      expect(calls.filter((p) => p === '/projects/p1/deployments')).toHaveLength(1)
      await call('logout')
      expect(existsSync(credentials)).toBe(false)
    } finally {
      await close()
    }
  })

  it('directs the agent to monitor a deploy that started before the session expired', async () => {
    writeFileSync(credentials, '{"token":"valid-session"}')
    rejectAfterDeploy = true
    const { call, close } = await connect()
    try {
      const result = await call('deploy_project', { project_id: 'p1' })
      expect(result.isError).toBe(true)
      expect(JSON.parse(result.content[0].text).next).toContain('already started')
      expect(calls.filter((p) => p === '/projects/p1/deployments')).toHaveLength(1)
      await call('logout')
    } finally {
      await close()
    }
  })

  it('recovers a revoked session and refuses to store an unverified approval', async () => {
    writeFileSync(credentials, '{"token":"revoked"}')
    const { call, close } = await connect()
    try {
      const challenge = JSON.parse((await call('list_projects')).content[0].text)
      expect(challenge.status).toBe('login_required')
      const domain = await call('domain_list', { project_id: 'p1' })
      expect(JSON.parse(domain.content[0].text).deviceCode).toBe(challenge.deviceCode)
      pollError = 503
      const poll = (): Promise<ToolResult> =>
        call('login_poll', { deviceCode: challenge.deviceCode })
      expect((await poll()).isError).toBe(true)
      pollError = undefined
      verificationError = 401
      expect((await poll()).isError).toBe(true)
      expect(JSON.parse(readFileSync(credentials, 'utf8')).token).toBe('revoked')
      vi.stubEnv('MOLECULE_TOKEN', 'revoked-env')
      expect((await call('list_projects')).content[0].text).toContain('MOLECULE_TOKEN was rejected')
      expect(challenges).toBe(1)
    } finally {
      await close()
    }
  })

  it('keeps project service keys and local dry runs independent of browser login', async () => {
    const { call, close } = await connect()
    try {
      vi.stubEnv('MOLECULE_API_KEY', 'invalid-project-key')
      const keyError = await call('geocode', { address: 'Tallinn', directory: dir })
      expect(keyError.content[0].text).toContain('create_api_key')
      const transcript = join(dir, 'session.jsonl')
      writeFileSync(transcript, '{}\n')
      const dry = await call('import_transcripts', {
        project_id: 'p1',
        files: [transcript],
        dry_run: true,
      })
      expect(dry.content[0].text).toContain('would-send')
      expect(challenges).toBe(0)
    } finally {
      await close()
    }
  })
})
