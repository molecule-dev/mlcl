import { execFileSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import ts from 'typescript'
import { afterEach, describe, expect, it } from 'vitest'

import { compactScaffoldResult } from '../../../mcp/src/scaffold-args.js'
import { runStaticQualityChecks } from '../check-quality.js'
import { createApiProject, createAppProject } from '../scaffold.js'
import { RegistryEntry } from '../schema.js'

const tempDirs: string[] = []

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('API scaffold testServer helper and lazy component bond metadata', () => {
  it('scaffolds api/src/test-utils/testServer.ts with @molecule/api-testing for Node Express APIs', async () => {
    const dir = makeTempDir('mlcl-api-test-utils-')
    await createApiProject(dir, 'blog-api')

    const helperPath = join(dir, 'src', 'test-utils', 'testServer.ts')
    expect(existsSync(helperPath)).toBe(true)
    const helperSource = readFileSync(helperPath, 'utf8')
    expect(helperSource).toContain("from '@molecule/api-testing'")
    expect(helperSource).toContain('export async function startTestApi')
    expect(helperSource).toContain('closeDefaultPool')
    expect(helperSource).toContain("import type { TestHttpClient } from '@molecule/api-testing'")
    expect(helperSource).toContain('cookie jar')
    expect(helperSource).toContain('api.createClient()')
    expect(helperSource).not.toContain('\u2014')

    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
      devDependencies?: Record<string, string>
    }
    expect(pkg.devDependencies?.['@molecule/api-testing']).toMatch(/^\d+\.\d+\.\d+/)
  })

  it('exposes api/src/test-utils/testServer.ts in compactScaffoldResult alreadyWired (not editMap) and guidance', async () => {
    const root = makeTempDir('mlcl-fullstack-editmap-')
    await createApiProject(join(root, 'api'), 'blog-api')

    const out = JSON.parse(
      compactScaffoldResult(
        JSON.stringify({
          ok: true,
          path: root,
          packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
        }),
      ),
    ) as {
      editMap?: { api?: string[] }
      alreadyWired?: Record<string, string>
      editPoints?: { api?: string }
    }

    expect(out.editMap?.api).not.toContain('api/src/test-utils/testServer.ts')
    expect(out.alreadyWired?.['api/src/test-utils/testServer.ts']).toContain('startTestApi')
    expect(out.editPoints?.api).toContain('startTestApi')
    expect(out.editPoints?.api).toContain('../test-utils/testServer.js')
    expect(out.editPoints?.api).toContain('TestResponse<T>{status,ok,body,headers,text,setCookies}')
    expect(out.editPoints?.api).not.toContain('closeDefaultPool()')
    expect(out.editPoints?.api).not.toContain('srv=await create(0)')
  })

  it('does not scaffold Node Express testServer.ts on non-Node runtimes like cloudflare', async () => {
    const dir = makeTempDir('mlcl-cf-api-')
    await createApiProject(dir, 'cf-api', 'express', {}, [], 'cloudflare')

    expect(existsSync(join(dir, 'src', 'test-utils', 'testServer.ts'))).toBe(false)
    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
      devDependencies?: Record<string, string>
    }
    expect(pkg.devDependencies?.['@molecule/api-testing']).toBeUndefined()
  })

  it('validates appBondSetup.reExportSubpath and componentOnly in the registry schema', () => {
    const parsed = RegistryEntry.parse({
      type: 'provider',
      category: 'markdown',
      label: 'react-markdown',
      description: 'Lazy markdown provider',
      stack: 'app',
      path: 'packages/app/bonds/markdown/react-markdown',
      implements: '@molecule/app-markdown',
      appBondSetup: {
        exportName: 'MarkdownContent',
        reExport: true,
        reExportSubpath: '/lazy',
        componentOnly: true,
      },
    })
    expect(parsed.appBondSetup).toEqual({
      exportName: 'MarkdownContent',
      reExport: true,
      reExportSubpath: '/lazy',
      componentOnly: true,
    })
  })

  it('prevents starter testServer.ts from vacuously satisfying DELETE, PATCH, and restart gates', async () => {
    const root = makeTempDir('mlcl-check-quality-starter-')
    const apiDir = join(root, 'api')
    await createApiProject(apiDir, 'notes-api')
    writeFileSync(
      join(apiDir, 'package.json'),
      JSON.stringify({
        name: 'notes-api',
        scripts: { test: 'vitest run' },
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
        },
        devDependencies: { vitest: '4.0.0' },
      }),
    )
    mkdirSync(join(apiDir, 'src', 'handlers'), { recursive: true })
    mkdirSync(join(apiDir, 'src', 'types'), { recursive: true })
    mkdirSync(join(apiDir, 'src', '__tests__'), { recursive: true })
    writeFileSync(
      join(apiDir, 'src', 'types', 'contracts.ts'),
      'export interface Note { id: string }\n',
    )
    writeFileSync(
      join(apiDir, 'src', 'handlers', 'notes.ts'),
      "import { Router } from 'express'\nconst r = Router()\nr.get('/', (_req, res) => res.json([]))\nr.patch('/:id', (_req, res) => res.json({}))\nr.delete('/:id', (_req, res) => res.status(204).end())\nexport default r\n",
    )

    const testPath = join(apiDir, 'src', '__tests__', 'notes.test.ts')
    writeFileSync(
      testPath,
      [
        "import { describe, it, expect, beforeEach, afterEach } from 'vitest'",
        "import type { Note } from '../types/contracts.js'",
        "import { startTestApi } from '../test-utils/testServer.js'",
        "describe('notes', () => {",
        '  let api: Awaited<ReturnType<typeof startTestApi>>',
        '  beforeEach(async () => { api = await startTestApi() })',
        '  afterEach(async () => { await api.cleanup() })',
        "  it('lists', async () => {",
        "    const x: Note = { id: '1' }; void x",
        "    const badLogin = await api.post('/api/users/log-in', {})",
        "    const unauth = await api.get('/api/notes')",
        '    expect(badLogin.status).toBe(400); expect(unauth.status).toBe(401); expect(badLogin.status).toBe(403)',
        '  })',
        "  it('a', () => expect(1).toBe(1))",
        "  it('b', () => expect(1).toBe(1))",
        "  it('c', () => expect(1).toBe(1))",
        '})',
      ].join('\n'),
    )
    const bad = runStaticQualityChecks(root, apiDir)
    expect(bad.errors.some((e) => e.includes('DELETE endpoints'))).toBe(true)
    expect(bad.errors.some((e) => e.includes('PUT/PATCH update endpoints'))).toBe(true)
    expect(bad.errors.some((e) => e.includes('without verifying restart persistence'))).toBe(true)

    writeFileSync(
      testPath,
      [
        "import { describe, it, expect, beforeEach, afterEach } from 'vitest'",
        "import type { Note } from '../types/contracts.js'",
        "import { startTestApi } from '../test-utils/testServer.js'",
        "describe('notes', () => {",
        '  let api: Awaited<ReturnType<typeof startTestApi>>',
        '  beforeEach(async () => { api = await startTestApi() })',
        '  afterEach(async () => { await api.cleanup() })',
        "  it('mutates and restarts', async () => {",
        "    const x: Note = { id: '1' }; void x",
        "    const badLogin = await api.post('/api/users/log-in', {})",
        "    const unauth = await api.get('/api/notes')",
        "    const patched = await api.patch('/api/notes/1', {})",
        "    await api.delete('/api/notes/1')",
        '    await api.restart()',
        '    expect(badLogin.status).toBe(400); expect(unauth.status).toBe(401); expect(patched.status).toBe(403)',
        '  })',
        "  it('a', () => expect(1).toBe(1))",
        "  it('b', () => expect(1).toBe(1))",
        "  it('c', () => expect(1).toBe(1))",
        '})',
      ].join('\n'),
    )
    const good = runStaticQualityChecks(root, apiDir)
    expect(good.errors.some((e) => e.includes('DELETE endpoints'))).toBe(false)
    expect(good.errors.some((e) => e.includes('PUT/PATCH update endpoints'))).toBe(false)
    expect(good.errors.some((e) => e.includes('restart persistence'))).toBe(false)
    expect(good.errors.some((e) => e.includes('closeDefaultPool'))).toBe(false)
  })

  it('scaffolds clean custom theme.css header without invalid ellipsis CSS declarations', async () => {
    const dir = makeTempDir('mlcl-custom-theme-css-')
    await createAppProject(dir, 'blog-web', 'react')
    const themeCss = readFileSync(join(dir, 'src', 'theme.css'), 'utf8')
    // No ellipsis (`…` or `...`) inside illustrative CSS blocks that could cause CssSyntaxError.
    expect(themeCss).not.toMatch(/\{[^}]*(?:…|\.\.\.)[^}]*\}/)
    // Uncommenting the illustrative CSS blocks produces valid CSS custom-property rules.
    const rules = themeCss.match(/(?::root|\[data-mol-mode='dark'\])\s*\{[^}]+\}/g) ?? []
    expect(rules.length).toBeGreaterThanOrEqual(2)
    for (const rule of rules) {
      expect(rule).toMatch(/--color-primary:\s*#[0-9a-fA-F]{6};/)
    }
  })

  it('aligns AGENTS.md.tpl API test instructions with startTestApi() and captured-credential revocation', () => {
    const agentsTpl = readFileSync(
      join(import.meta.dirname, '../../../templates/shared/AGENTS.md.tpl'),
      'utf8',
    )
    const testServerTpl = readFileSync(
      join(import.meta.dirname, '../../../templates/api/test-utils/testServer.ts.tpl'),
      'utf8',
    )
    expect(agentsTpl).toContain('startTestApi')
    expect(agentsTpl).toContain('../test-utils/testServer.js')
    expect(agentsTpl).toContain('renderRoute')
    expect(agentsTpl).toContain('../test-utils/renderApp.js')
    expect(agentsTpl).not.toContain('mount `router` (`../App/router.js`)')
    expect(testServerTpl).toContain('assertLogoutRevokes')
    expect(testServerTpl).toContain('api.createClient()')
  })

  it('generated testServer.ts restores env and cleans tempDir on failed startup and enforces real server-side revocation in assertLogoutRevokes', async () => {
    const linkTestingPkg = (targetDir: string): void => {
      const workspaceTestingPkg = resolve(
        import.meta.dirname,
        '../../../../node_modules/@molecule/api-testing',
      )
      const localMolDir = join(targetDir, 'node_modules', '@molecule')
      mkdirSync(localMolDir, { recursive: true })
      if (existsSync(workspaceTestingPkg)) {
        symlinkSync(workspaceTestingPkg, join(localMolDir, 'api-testing'))
      } else {
        const stubDir = join(localMolDir, 'api-testing')
        mkdirSync(stubDir, { recursive: true })
        writeFileSync(
          join(stubDir, 'package.json'),
          JSON.stringify({ name: '@molecule/api-testing', type: 'module', main: './index.mjs' }),
        )
        writeFileSync(
          join(stubDir, 'index.mjs'),
          `export async function createTestApp(server, opts = {}) {
  if (!server.listening) {
    await new Promise((res, rej) => { server.once('error', rej); server.listen(0, '127.0.0.1', () => res()) })
  }
  const baseUrl = 'http://127.0.0.1:' + server.address().port
  const makeClient = (clientOpts = {}) => {
    const track = clientOpts.cookies ?? true
    const headersBase = clientOpts.headers ?? {}
    const jar = new Map()
    const request = async (method, path, reqOpts = {}) => {
      const headers = new Headers(headersBase)
      for (const [k, v] of Object.entries(reqOpts.headers ?? {})) headers.set(k, v)
      if (track && jar.size > 0 && !headers.has('cookie')) {
        headers.set('cookie', [...jar.entries()].map(([k, v]) => k + '=' + v).join('; '))
      }
      const body = reqOpts.body !== undefined ? JSON.stringify(reqOpts.body) : undefined
      if (body !== undefined && !headers.has('content-type')) headers.set('content-type', 'application/json')
      const res = await fetch(baseUrl + path, { method, headers, body, redirect: 'manual' })
      const setCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : []
      if (track) {
        for (const h of setCookies) {
          const [pair, ...attrs] = h.split(';').map((s) => s.trim())
          const eq = pair.indexOf('=')
          if (eq <= 0) continue
          const name = pair.slice(0, eq), val = pair.slice(eq + 1)
          const expired = attrs.some((a) => /^max-age\\s*=\\s*0$/i.test(a))
          if (expired) jar.delete(name); else jar.set(name, val)
        }
      }
      const text = await res.text()
      let parsed
      try { parsed = text ? JSON.parse(text) : undefined } catch {}
      return { status: res.status, ok: res.ok, headers: res.headers, text, body: parsed, setCookies }
    }
    return {
      baseUrl, request,
      get: (p, o) => request('GET', p, o),
      post: (p, b, o) => request('POST', p, { ...o, body: b }),
      put: (p, b, o) => request('PUT', p, { ...o, body: b }),
      patch: (p, b, o) => request('PATCH', p, { ...o, body: b }),
      delete: (p, o) => request('DELETE', p, o),
      getCookies: () => Object.fromEntries(jar.entries()),
      clearCookies: () => jar.clear(),
    }
  }
  const root = makeClient(opts)
  return {
    ...root, server,
    createClient: (co = {}) => makeClient({ headers: { ...(opts.headers ?? {}), ...(co.headers ?? {}) }, cookies: co.cookies ?? (opts.cookies ?? true) }),
    close: () => new Promise((res, rej) => server.listening ? server.close((e) => e ? rej(e) : res()) : res()),
  }
}
`,
        )
      }
    }

    // 1. Failed startup restores env vars and deletes temp dir.
    const failDir = makeTempDir('mlcl-test-server-fail-')
    await createApiProject(failDir, 'fail-api')
    linkTestingPkg(failDir)
    const failHelperPath = join(failDir, 'src', 'test-utils', 'testServer.ts')
    const helperSrc = readFileSync(failHelperPath, 'utf8')
    expect(helperSrc).toContain('assertLogoutRevokes')
    expect(helperSrc).toContain('TestResponse<T>')
    expect(helperSrc).not.toContain('as typeof db')
    expect(helperSrc).toContain('type DbModule =')

    const prevSqlite = process.env.SQLITE_PATH
    const prevNodeEnv = process.env.NODE_ENV
    const prevPriv = process.env.JWT_PRIVATE_KEY
    const prevPub = process.env.JWT_PUBLIC_KEY
    process.env.SQLITE_PATH = '/sentinel/original.db'
    process.env.NODE_ENV = 'development'

    let capturedDbPath: string | undefined
    writeFileSync(
      join(failDir, 'src', 'server.ts'),
      [
        'export async function create() {',
        '  ;(globalThis as Record<string, unknown>).__mlclFailedStartDbPath = process.env.SQLITE_PATH',
        "  throw new Error('startup-exploded')",
        '}',
      ].join('\n'),
    )
    try {
      const modFail = (await import(pathToFileURL(failHelperPath).href)) as {
        startTestApi: () => Promise<unknown>
      }
      await expect(modFail.startTestApi()).rejects.toThrow('startup-exploded')
      capturedDbPath = (globalThis as Record<string, unknown>).__mlclFailedStartDbPath as
        string | undefined
      expect(capturedDbPath).toBeTruthy()
      expect(existsSync(capturedDbPath!)).toBe(false)
      expect(existsSync(join(capturedDbPath!, '..'))).toBe(false)
      expect(process.env.SQLITE_PATH).toBe('/sentinel/original.db')
      expect(process.env.NODE_ENV).toBe('development')
    } finally {
      delete (globalThis as Record<string, unknown>).__mlclFailedStartDbPath
      if (prevSqlite === undefined) delete process.env.SQLITE_PATH
      else process.env.SQLITE_PATH = prevSqlite
      if (prevNodeEnv === undefined) delete process.env.NODE_ENV
      else process.env.NODE_ENV = prevNodeEnv
      if (prevPriv === undefined) delete process.env.JWT_PRIVATE_KEY
      else process.env.JWT_PRIVATE_KEY = prevPriv
      if (prevPub === undefined) delete process.env.JWT_PUBLIC_KEY
      else process.env.JWT_PUBLIC_KEY = prevPub
    }

    // 2. Decisive regression: assertLogoutRevokes passes when server revokes and FAILS when
    //    server only clears client cookie without revoking the token/session server-side.
    const okDir = makeTempDir('mlcl-test-server-revoke-')
    await createApiProject(okDir, 'revoke-api')
    linkTestingPkg(okDir)
    const okHelperPath = join(okDir, 'src', 'test-utils', 'testServer.ts')

    const revokingFlagKey = '__mlclServerRevokesOnLogout'
    const serverSrc = [
      "import { createServer } from 'node:http'",
      'export async function create() {',
      '  const activeTokens = new Set<string>()',
      '  let counter = 0',
      '  return createServer((req, res) => {',
      '    const url = req.url ?? "/"',
      '    const method = req.method ?? "GET"',
      '    const readToken = (): string | undefined => {',
      '      const auth = req.headers.authorization',
      '      if (auth?.startsWith("Bearer ")) return auth.slice(7)',
      '      const cookie = req.headers.cookie ?? ""',
      '      const m = /(?:^|;\\s*)sid=([^;]+)/.exec(cookie)',
      '      return m?.[1]',
      '    }',
      '    if (method === "POST" && url === "/api/users") {',
      '      const tok = `tok-${++counter}`',
      '      activeTokens.add(tok)',
      '      res.writeHead(201, { "content-type": "application/json", "set-cookie": `sid=${tok}; Path=/; HttpOnly` })',
      '      res.end(JSON.stringify({ user: { id: "u1", email: "a@b.com" }, accessToken: tok }))',
      '      return',
      '    }',
      '    if (method === "GET" && url === "/api/users/me") {',
      '      const tok = readToken()',
      '      if (!tok || !activeTokens.has(tok)) {',
      '        res.writeHead(401, { "content-type": "application/json" })',
      '        res.end(JSON.stringify({ error: "unauthorized" }))',
      '        return',
      '      }',
      '      res.writeHead(200, { "content-type": "application/json" })',
      '      res.end(JSON.stringify({ user: { id: "u1" } }))',
      '      return',
      '    }',
      '    if (method === "POST" && url === "/api/users/logout") {',
      '      const tok = readToken()',
      `      const shouldRevoke = (globalThis as Record<string, unknown>)[${JSON.stringify(revokingFlagKey)}] !== false`,
      '      if (shouldRevoke && tok) activeTokens.delete(tok)',
      '      // Always clear client cookie even when server revocation is disabled.',
      '      res.writeHead(200, { "content-type": "application/json", "set-cookie": "sid=; Path=/; Max-Age=0" })',
      '      res.end(JSON.stringify({ ok: true }))',
      '      return',
      '    }',
      '    res.writeHead(404); res.end()',
      '  })',
      '}',
    ].join('\n')
    writeFileSync(join(okDir, 'src', 'server.ts'), serverSrc)

    const modOk = (await import(pathToFileURL(okHelperPath).href)) as {
      startTestApi: () => Promise<{
        signupUser: (input: { email: string; password: string }) => Promise<{
          accessToken?: string
        }>
        assertLogoutRevokes: (tokenOrOptions?: string) => Promise<{
          before: { status: number }
          logout: { status: number }
          after: { status: number }
        }>
        getCookies: () => Record<string, string>
        cleanup: () => Promise<void>
      }>
    }

    // 2a. Server revokes -> both bearer and cookie-capture modes PASS.
    ;(globalThis as Record<string, unknown>)[revokingFlagKey] = true
    const apiGood = await modOk.startTestApi()
    try {
      const { accessToken } = await apiGood.signupUser({
        email: 'ok@example.com',
        password: 'Password123!',
      })
      const bearerRes = await apiGood.assertLogoutRevokes(accessToken)
      expect(bearerRes.before.status).toBe(200)
      expect(bearerRes.logout.status).toBe(200)
      expect(bearerRes.after.status).toBe(401)

      await apiGood.signupUser({ email: 'cookie@example.com', password: 'Password123!' })
      const cookieRes = await apiGood.assertLogoutRevokes()
      expect(cookieRes.before.status).toBe(200)
      expect(cookieRes.after.status).toBe(401)
    } finally {
      await apiGood.cleanup()
    }

    // 2b. Server clears client cookie WITHOUT revoking server-side -> MUST FAIL in both modes.
    ;(globalThis as Record<string, unknown>)[revokingFlagKey] = false
    const apiBroken = await modOk.startTestApi()
    try {
      const { accessToken } = await apiBroken.signupUser({
        email: 'broken@example.com',
        password: 'Password123!',
      })
      await expect(apiBroken.assertLogoutRevokes(accessToken)).rejects.toThrow(
        /expected revoked credential on \/api\/users\/me to return 401 after logout, got 200/,
      )
      // Cookie jar was cleared by logout, yet captured cookie replay still exposes missing revocation!
      await apiBroken.signupUser({ email: 'broken-cookie@example.com', password: 'Password123!' })
      await expect(apiBroken.assertLogoutRevokes()).rejects.toThrow(
        /expected revoked credential on \/api\/users\/me to return 401 after logout, got 200/,
      )
      expect(apiBroken.getCookies()).toEqual({})
    } finally {
      delete (globalThis as Record<string, unknown>)[revokingFlagKey]
      await apiBroken.cleanup()
    }
  })

  it('Wave 26: isolates in-memory rate-limit state across repeated startTestApi() calls, restart(), and resetRateLimits() while keeping real enforcement within each test and preserving custom providers', async () => {
    const dir = makeTempDir('mlcl-test-server-ratelimit-')
    await createApiProject(dir, 'ratelimit-api')

    const localMolDir = join(dir, 'node_modules', '@molecule')
    mkdirSync(localMolDir, { recursive: true })
    const workspaceMolRoot = resolve(import.meta.dirname, '../../../../node_modules/@molecule')
    const writeStub = (pkg: string, entry: string, code: string): void => {
      const stubDir = join(localMolDir, pkg)
      mkdirSync(stubDir, { recursive: true })
      writeFileSync(
        join(stubDir, 'package.json'),
        JSON.stringify({ name: `@molecule/${pkg}`, type: 'module', main: `./${entry}` }),
      )
      writeFileSync(join(stubDir, entry), code)
    }

    const testingTarget = join(workspaceMolRoot, 'api-testing')
    if (existsSync(testingTarget)) {
      symlinkSync(testingTarget, join(localMolDir, 'api-testing'))
    } else {
      writeStub(
        'api-testing',
        'index.mjs',
        `export async function createTestApp(server, opts = {}) {
  if (!server.listening) {
    await new Promise((res, rej) => { server.once('error', rej); server.listen(0, '127.0.0.1', () => res()) })
  }
  const baseUrl = 'http://127.0.0.1:' + server.address().port
  const makeClient = (clientOpts = {}) => {
    const headersBase = clientOpts.headers ?? {}
    const request = async (method, path, reqOpts = {}) => {
      const headers = new Headers(headersBase)
      for (const [k, v] of Object.entries(reqOpts.headers ?? {})) headers.set(k, v)
      const body = reqOpts.body !== undefined ? JSON.stringify(reqOpts.body) : undefined
      if (body !== undefined && !headers.has('content-type')) headers.set('content-type', 'application/json')
      const res = await fetch(baseUrl + path, { method, headers, body, redirect: 'manual' })
      const text = await res.text()
      let parsed
      try { parsed = text ? JSON.parse(text) : undefined } catch {}
      return { status: res.status, ok: res.ok, headers: res.headers, text, body: parsed, setCookies: [] }
    }
    return {
      baseUrl, request,
      get: (p, o) => request('GET', p, o),
      post: (p, b, o) => request('POST', p, { ...o, body: b }),
      put: (p, b, o) => request('PUT', p, { ...o, body: b }),
      patch: (p, b, o) => request('PATCH', p, { ...o, body: b }),
      delete: (p, o) => request('DELETE', p, o),
      getCookies: () => ({}),
      clearCookies: () => {},
    }
  }
  const root = makeClient(opts)
  return {
    ...root, server,
    createClient: (co = {}) => makeClient({ headers: { ...(opts.headers ?? {}), ...(co.headers ?? {}) } }),
    close: () => new Promise((res, rej) => server.listening ? server.close((e) => e ? rej(e) : res()) : res()),
  }
}
`,
      )
    }

    // Always symlink the exact real @molecule/api-rate-limit package that Vitest resolves from mlcl
    // so both Vitest static imports (server.ts, test) and native dynamic import(rateLimitPkg)
    // inside testServer.ts share the single real bond registry in standalone CI and workspace runs.
    let rateLimitDir = dirname(fileURLToPath(import.meta.resolve('@molecule/api-rate-limit')))
    while (!existsSync(join(rateLimitDir, 'package.json'))) {
      const parent = dirname(rateLimitDir)
      if (parent === rateLimitDir) break
      rateLimitDir = parent
    }
    expect(existsSync(join(rateLimitDir, 'package.json'))).toBe(true)
    symlinkSync(rateLimitDir, join(localMolDir, 'api-rate-limit'))

    const rateLimitMemoryTarget = join(workspaceMolRoot, 'api-rate-limit-memory')
    if (existsSync(rateLimitMemoryTarget)) {
      symlinkSync(rateLimitMemoryTarget, join(localMolDir, 'api-rate-limit-memory'))
    } else {
      writeStub(
        'api-rate-limit-memory',
        'index.mjs',
        `export function createProvider() {
  const counts = new Map()
  return {
    async check(key, opts = {}) {
      const max = opts.max ?? 100
      const used = counts.get(key) ?? 0
      return { allowed: used < max, remaining: Math.max(0, max - used), total: max, resetAt: new Date(Date.now() + 60000) }
    },
    async consume(key, cost = 1, opts = {}) {
      const max = opts.max ?? 100
      const next = (counts.get(key) ?? 0) + cost
      if (next > max) return { allowed: false, remaining: 0, total: max, resetAt: new Date(Date.now() + 60000) }
      counts.set(key, next)
      return { allowed: true, remaining: Math.max(0, max - next), total: max, resetAt: new Date(Date.now() + 60000) }
    },
    async reset(key) { counts.delete(key) },
    async getRemaining(key, opts = {}) { return Math.max(0, (opts.max ?? 100) - (counts.get(key) ?? 0)) },
    async refund(key, cost = 1) { counts.set(key, Math.max(0, (counts.get(key) ?? 0) - cost)) },
    configure() {},
    destroy() { counts.clear() },
  }
}
const SINGLETON_KEY = '__mlclStubRateLimitMemorySingleton'
export const provider = (globalThis[SINGLETON_KEY] ??= createProvider())
`,
      )
    }

    // Simulated API server that mirrors setupRateLimitMemory() (bonding the shared singleton)
    // and enforces max: 2 auth attempts per IP/email via @molecule/api-rate-limit.
    writeFileSync(
      join(dir, 'src', 'server.ts'),
      [
        "import { createServer } from 'node:http'",
        "import { consume, hasProvider, setProvider } from '@molecule/api-rate-limit'",
        "import { provider as memorySingleton } from '@molecule/api-rate-limit-memory'",
        'export async function create() {',
        '  if (!(globalThis as Record<string, unknown>).__mlclSkipMemoryBond) {',
        '    setProvider(memorySingleton)',
        '  }',
        '  return createServer(async (req, res) => {',
        '    if (req.method === "POST" && req.url === "/api/users") {',
        '      const limited = hasProvider()',
        '        ? await consume("auth:auth:ip:127.0.0.1", 1, { windowMs: 60_000, max: 2 })',
        '        : { allowed: true, remaining: 2, total: 2, resetAt: new Date() }',
        '      if (!limited.allowed) {',
        '        res.writeHead(429, { "content-type": "application/json" })',
        '        res.end(JSON.stringify({ error: "Too many attempts" }))',
        '        return',
        '      }',
        '      res.writeHead(201, { "content-type": "application/json" })',
        '      res.end(JSON.stringify({ user: { id: "u1", email: "a@b.com" }, accessToken: "tok" }))',
        '      return',
        '    }',
        '    res.writeHead(404); res.end()',
        '  })',
        '}',
      ].join('\n'),
    )

    const helperPath = join(dir, 'src', 'test-utils', 'testServer.ts')
    const helperSrc = readFileSync(helperPath, 'utf8')
    expect(helperSrc).not.toContain('\u2014')
    expect(helperSrc).toContain('isolateMemoryRateLimitProvider')
    expect(helperSrc).toContain('resetRateLimits')

    const mod = (await import(pathToFileURL(helperPath).href)) as {
      startTestApi: () => Promise<{
        signupUser: (input: { email: string; password: string }) => Promise<{
          response: { status: number }
        }>
        restart: () => Promise<unknown>
        resetRateLimits: () => Promise<void>
        cleanup: () => Promise<void>
      }>
    }

    // 1. Within one server instance, rate limiting IS genuinely enforced (3rd call hits 429).
    const first = await mod.startTestApi()
    try {
      expect(
        (await first.signupUser({ email: 'a@test.dev', password: 'Password123!' })).response.status,
      ).toBe(201)
      expect(
        (await first.signupUser({ email: 'a@test.dev', password: 'Password123!' })).response.status,
      ).toBe(201)
      expect(
        (await first.signupUser({ email: 'a@test.dev', password: 'Password123!' })).response.status,
      ).toBe(429)

      // 2. resetRateLimits() resets buckets mid-test cleanly.
      await first.resetRateLimits()
      expect(
        (await first.signupUser({ email: 'a@test.dev', password: 'Password123!' })).response.status,
      ).toBe(201)
      expect(
        (await first.signupUser({ email: 'a@test.dev', password: 'Password123!' })).response.status,
      ).toBe(201)
      expect(
        (await first.signupUser({ email: 'a@test.dev', password: 'Password123!' })).response.status,
      ).toBe(429)

      // 3. restart() also gets fresh in-memory rate-limit buckets against the same dbPath.
      await first.restart()
      expect(
        (await first.signupUser({ email: 'a@test.dev', password: 'Password123!' })).response.status,
      ).toBe(201)
      expect(
        (await first.signupUser({ email: 'a@test.dev', password: 'Password123!' })).response.status,
      ).toBe(201)
      expect(
        (await first.signupUser({ email: 'a@test.dev', password: 'Password123!' })).response.status,
      ).toBe(429)
    } finally {
      await first.cleanup()
    }

    // 4. Subsequent startTestApi() (next test) starts with completely fresh rate-limit buckets -> NO spurious 429!
    const second = await mod.startTestApi()
    try {
      expect(
        (await second.signupUser({ email: 'a@test.dev', password: 'Password123!' })).response
          .status,
      ).toBe(201)
      expect(
        (await second.signupUser({ email: 'a@test.dev', password: 'Password123!' })).response
          .status,
      ).toBe(201)
    } finally {
      await second.cleanup()
    }

    // 5. Custom non-memory provider is preserved untouched by startTestApi().
    const rateLimitMod = await import('@molecule/api-rate-limit')
    let customConsumes = 0
    const customProvider = {
      check: async () => ({ allowed: true, remaining: 5, total: 5, resetAt: new Date() }),
      consume: async () => {
        customConsumes += 1
        return { allowed: true, remaining: 4, total: 5, resetAt: new Date() }
      },
      reset: async () => undefined,
      getRemaining: async () => 5,
      refund: async () => undefined,
      configure: () => undefined,
    }
    ;(globalThis as Record<string, unknown>).__mlclSkipMemoryBond = true
    rateLimitMod.setProvider(customProvider)
    const customApi = await mod.startTestApi()
    try {
      expect(
        (await customApi.signupUser({ email: 'c@test.dev', password: 'Password123!' })).response
          .status,
      ).toBe(201)
      expect(customConsumes).toBe(1)
      expect(rateLimitMod.getProvider()).toBe(customProvider)
    } finally {
      delete (globalThis as Record<string, unknown>).__mlclSkipMemoryBond
      delete (globalThis as Record<string, unknown>).__mlclStubRateLimitMemorySingleton
      await customApi.cleanup()
    }
  })

  it('Wave 26/29e: smoke.spec.ts.tpl documents expectHttpResponse() for deliberate unauthorized actions without speculative signed-out-load 401s or em-dashes', () => {
    const smokeTpl = readFileSync(
      join(import.meta.dirname, '../../../templates/app/shared/e2e/smoke.spec.ts.tpl'),
      'utf8',
    )
    expect(smokeTpl).not.toContain('\u2014')
    expect(smokeTpl).not.toContain('signed-out-load')
    expect(smokeTpl).toContain('@molecule/app-e2e-fixtures-default')
    expect(smokeTpl).toContain('expectHttpResponse')
    expect(smokeTpl).toContain("method: 'GET'")
    expect(smokeTpl).toContain("path: '/api/users/me'")
    expect(smokeTpl).toContain('status: 401')
    expect(smokeTpl).toContain('phase:')
    expect(smokeTpl).toContain('count: 1')
    expect(smokeTpl).toContain('zero 401 responses')
  })

  it('Wave 29d: invalidates stale clients created before api.restart() with an actionable error and serves fresh clients without silently transferring auth', async () => {
    const dir = makeTempDir('mlcl-test-server-restart-lifetime-')
    await createApiProject(dir, 'restart-lifetime-api')

    const localMolDir = join(dir, 'node_modules', '@molecule')
    mkdirSync(localMolDir, { recursive: true })
    const workspaceTestingPkg = resolve(
      import.meta.dirname,
      '../../../../node_modules/@molecule/api-testing',
    )
    if (existsSync(workspaceTestingPkg)) {
      symlinkSync(workspaceTestingPkg, join(localMolDir, 'api-testing'))
    } else {
      const stubDir = join(localMolDir, 'api-testing')
      mkdirSync(stubDir, { recursive: true })
      writeFileSync(
        join(stubDir, 'package.json'),
        JSON.stringify({ name: '@molecule/api-testing', type: 'module', main: './index.mjs' }),
      )
      writeFileSync(
        join(stubDir, 'index.mjs'),
        `export async function createTestApp(server, opts = {}) {
  if (!server.listening) {
    await new Promise((res, rej) => { server.once('error', rej); server.listen(0, '127.0.0.1', () => res()) })
  }
  const baseUrl = 'http://127.0.0.1:' + server.address().port
  const makeClient = (clientOpts = {}) => {
    const track = clientOpts.cookies ?? true
    const headersBase = clientOpts.headers ?? {}
    const jar = new Map()
    const request = async (method, path, reqOpts = {}) => {
      const headers = new Headers(headersBase)
      for (const [k, v] of Object.entries(reqOpts.headers ?? {})) headers.set(k, v)
      if (track && jar.size > 0 && !headers.has('cookie')) {
        headers.set('cookie', [...jar.entries()].map(([k, v]) => k + '=' + v).join('; '))
      }
      const body = reqOpts.body !== undefined ? JSON.stringify(reqOpts.body) : undefined
      if (body !== undefined && !headers.has('content-type')) headers.set('content-type', 'application/json')
      const res = await fetch(baseUrl + path, { method, headers, body, redirect: 'manual' })
      const setCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : []
      if (track) {
        for (const h of setCookies) {
          const [pair] = h.split(';').map((s) => s.trim())
          const eq = pair.indexOf('=')
          if (eq > 0) jar.set(pair.slice(0, eq), pair.slice(eq + 1))
        }
      }
      const text = await res.text()
      let parsed
      try { parsed = text ? JSON.parse(text) : undefined } catch {}
      return { status: res.status, ok: res.ok, headers: res.headers, text, body: parsed, setCookies }
    }
    return {
      baseUrl, request,
      get: (p, o) => request('GET', p, o),
      post: (p, b, o) => request('POST', p, { ...o, body: b }),
      put: (p, b, o) => request('PUT', p, { ...o, body: b }),
      patch: (p, b, o) => request('PATCH', p, { ...o, body: b }),
      delete: (p, o) => request('DELETE', p, o),
      getCookies: () => Object.fromEntries(jar.entries()),
      clearCookies: () => jar.clear(),
    }
  }
  const root = makeClient(opts)
  return {
    ...root, server,
    createClient: (co = {}) => makeClient({ headers: { ...(opts.headers ?? {}), ...(co.headers ?? {}) }, cookies: co.cookies ?? (opts.cookies ?? true) }),
    close: () => new Promise((res, rej) => server.listening ? server.close((e) => e ? rej(e) : res()) : res()),
  }
}
`,
      )
    }

    writeFileSync(
      join(dir, 'src', 'server.ts'),
      [
        "import { createServer } from 'node:http'",
        'let bootCount = 0',
        'export async function create() {',
        '  const boot = ++bootCount',
        '  return createServer((req, res) => {',
        '    const url = req.url ?? "/"',
        '    const method = req.method ?? "GET"',
        '    if (method === "POST" && url === "/api/users") {',
        '      res.writeHead(201, { "content-type": "application/json", "set-cookie": "sid=tok-1; Path=/; HttpOnly" })',
        '      res.end(JSON.stringify({ user: { id: "u1", email: "a@b.com" }, accessToken: "tok-1" }))',
        '      return',
        '    }',
        '    if (method === "GET" && url === "/api/users/me") {',
        '      const hasAuth = req.headers.authorization === "Bearer tok-1" || (req.headers.cookie ?? "").includes("sid=tok-1")',
        '      res.writeHead(hasAuth ? 200 : 401, { "content-type": "application/json" })',
        '      res.end(JSON.stringify({ boot, authenticated: hasAuth }))',
        '      return',
        '    }',
        '    res.writeHead(200, { "content-type": "application/json" })',
        '    res.end(JSON.stringify({ boot }))',
        '  })',
        '}',
      ].join('\n'),
    )

    const helperPath = join(dir, 'src', 'test-utils', 'testServer.ts')
    const helperSrc = readFileSync(helperPath, 'utf8')
    expect(helperSrc).not.toContain('\u2014')

    type ClientLike = {
      baseUrl: string
      get: (
        path: string,
      ) => Promise<{ status: number; body?: { boot?: number; authenticated?: boolean } }>
      post: (path: string, body?: unknown) => Promise<{ status: number }>
      put: (path: string, body?: unknown) => Promise<{ status: number }>
      patch: (path: string, body?: unknown) => Promise<{ status: number }>
      delete: (path: string) => Promise<{ status: number }>
      request: (method: string, path: string) => Promise<{ status: number }>
      getCookies: () => Record<string, string>
    }
    const mod = (await import(pathToFileURL(helperPath).href)) as {
      startTestApi: () => Promise<{
        baseUrl: string
        createClient: (opts?: { headers?: Record<string, string> }) => ClientLike
        client: (opts?: { headers?: Record<string, string> }) => ClientLike
        signupUser: (
          input: { email: string; password: string },
          client?: ClientLike,
        ) => Promise<{ accessToken?: string }>
        restart: () => Promise<{
          createClient: (opts?: { headers?: Record<string, string> }) => ClientLike
        }>
        cleanup: () => Promise<void>
      }>
    }

    const api = await mod.startTestApi()
    let freshAfterRestart: ClientLike | undefined
    try {
      const oldCreateClient = api.createClient()
      const oldClientAlias = api.client()
      const { accessToken } = await api.signupUser(
        { email: 'author@example.com', password: 'Password123!' },
        oldCreateClient,
      )
      expect(accessToken).toBe('tok-1')
      expect(oldCreateClient.getCookies().sid).toBe('tok-1')
      expect((await oldCreateClient.get('/api/users/me')).status).toBe(200)
      expect((await oldClientAlias.get('/api/ping')).body?.boot).toBe(1)

      const oldBaseUrl = api.baseUrl
      const restartedApp = await api.restart()
      expect(api.baseUrl).not.toBe(oldBaseUrl)

      // Stale clients created before restart MUST throw an explicit actionable error across every HTTP verb.
      const expectedErr =
        /Test client was created before api\.restart\(\); call api\.client\(\) to create a fresh client for the restarted server/
      await expect(oldCreateClient.get('/api/users/me')).rejects.toThrow(expectedErr)
      await expect(oldCreateClient.post('/api/items', {})).rejects.toThrow(expectedErr)
      await expect(oldCreateClient.put('/api/items/1', {})).rejects.toThrow(expectedErr)
      await expect(oldCreateClient.patch('/api/items/1', {})).rejects.toThrow(expectedErr)
      await expect(oldCreateClient.delete('/api/items/1')).rejects.toThrow(expectedErr)
      await expect(oldCreateClient.request('GET', '/api/ping')).rejects.toThrow(expectedErr)
      await expect(oldClientAlias.get('/api/ping')).rejects.toThrow(expectedErr)

      // Fresh client after restart succeeds against the new port with ZERO silently transferred auth!
      freshAfterRestart = api.client()
      expect(freshAfterRestart.getCookies()).toEqual({})
      const unauthMe = await freshAfterRestart.get('/api/users/me')
      expect(unauthMe.status).toBe(401)
      expect(unauthMe.body?.boot).toBe(2)

      // Explicit auth header on fresh client (and restartedApp.createClient()) works cleanly.
      const authedFresh = api.createClient({
        headers: { Authorization: `Bearer ${accessToken}` },
      })
      const authedRes = await authedFresh.get('/api/users/me')
      expect(authedRes.status).toBe(200)
      expect(authedRes.body?.boot).toBe(2)

      const fromRestarted = restartedApp.createClient()
      const pingRes = await fromRestarted.get('/api/ping')
      expect(pingRes.status).toBe(200)
      expect(pingRes.body?.boot).toBe(2)

      // A second restart invalidates clients created from restartedApp too.
      await api.restart()
      await expect(fromRestarted.get('/api/ping')).rejects.toThrow(expectedErr)
      await expect(freshAfterRestart.get('/api/ping')).rejects.toThrow(expectedErr)
      freshAfterRestart = api.client()
      expect((await freshAfterRestart.get('/api/ping')).body?.boot).toBe(3)
    } finally {
      await api.cleanup()
    }

    // After cleanup(), clients fail explicitly rather than hitting a dead socket.
    await expect(freshAfterRestart!.get('/api/ping')).rejects.toThrow(
      /Test client cannot be used after api\.cleanup\(\)/,
    )
  })

  it('Wave 37E: testServer closes both SQLite and bonded PostgreSQL pools without early return and supports optional StartTestApiOptions with DATABASE_URL/env restoration', async () => {
    const dir = makeTempDir('mlcl-test-server-coexist-')
    await createApiProject(dir, 'coexist-api')

    const helperPath = join(dir, 'src', 'test-utils', 'testServer.ts')
    const helperSrc = readFileSync(helperPath, 'utf8')
    expect(helperSrc).not.toContain('\u2014')
    expect(helperSrc).toContain('export interface StartTestApiOptions')
    expect(helperSrc).toContain('export async function startTestApi(options?: StartTestApiOptions)')
    expect(helperSrc).toContain('DATABASE_URL: process.env.DATABASE_URL')
    expect(helperSrc).toContain('@molecule/api-database-sqlite')
    expect(helperSrc).toContain('@molecule/api-database-postgresql')
    expect(helperSrc).toContain('@molecule/api-database')
    // Must not early-return immediately after sqlite.closeDefaultPool().
    expect(helperSrc).not.toMatch(/await\s+sqlite\.closeDefaultPool\(\)\s*\n\s*return\b/)

    // Transpile the generated testServer.ts to ESM JS inside the isolated temp project so Node
    // resolves @molecule/api-database* purely from dir/node_modules (independent of workspace root).
    const compiledHelper = ts.transpileModule(helperSrc, {
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText
    writeFileSync(join(dir, 'src', 'test-utils', 'testServer.js'), compiledHelper)

    const localMolDir = join(dir, 'node_modules', '@molecule')
    mkdirSync(localMolDir, { recursive: true })
    const writeStub = (pkg: string, entry: string, code: string): void => {
      const stubDir = join(localMolDir, pkg)
      mkdirSync(stubDir, { recursive: true })
      writeFileSync(
        join(stubDir, 'package.json'),
        JSON.stringify({ name: `@molecule/${pkg}`, type: 'module', main: `./${entry}` }),
      )
      writeFileSync(join(stubDir, entry), code)
    }

    writeStub(
      'api-testing',
      'index.mjs',
      `export async function createTestApp(server) {
  if (!server.listening) {
    await new Promise((res, rej) => { server.once('error', rej); server.listen(0, '127.0.0.1', () => res()) })
  }
  const baseUrl = 'http://127.0.0.1:' + server.address().port
  const makeClient = () => ({
    baseUrl,
    async request(method, path) {
      const res = await fetch(baseUrl + path, { method })
      const text = await res.text()
      let body
      try { body = text ? JSON.parse(text) : undefined } catch {}
      return { status: res.status, ok: res.ok, headers: res.headers, text, body, setCookies: [] }
    },
    get(p) { return this.request('GET', p) },
    post(p) { return this.request('POST', p) },
    put(p) { return this.request('PUT', p) },
    patch(p) { return this.request('PATCH', p) },
    delete(p) { return this.request('DELETE', p) },
    getCookies: () => ({}),
    clearCookies: () => {},
  })
  const root = makeClient()
  return {
    ...root,
    server,
    createClient: () => makeClient(),
    close: () => new Promise((res, rej) => server.listening ? server.close((e) => e ? rej(e) : res()) : res()),
  }
}
`,
    )

    writeStub(
      'api-database-sqlite',
      'index.mjs',
      `const state = () => globalThis.__mlclW37CoexistPools
export const pool = {
  async end() {
    state().sqliteProxyEndCalls += 1
    throw new Error('sqlite lazy proxy end() should not be re-invoked after closeDefaultPool()')
  },
}
export async function closeDefaultPool() {
  state().sqliteCloseCalls += 1
}
`,
    )
    writeStub(
      'api-database-postgresql',
      'index.mjs',
      `const state = () => globalThis.__mlclW37CoexistPools
export const pool = {
  async end() {
    throw new Error('pg lazy proxy end() should not be re-invoked after closeDefaultPool()')
  },
}
export async function closeDefaultPool() {
  state().pgCloseCalls += 1
}
`,
    )
    writeStub(
      'api-database',
      'index.mjs',
      `import { pool as sqlitePool } from '@molecule/api-database-sqlite'
const state = () => globalThis.__mlclW37CoexistPools
const customBondedPool = {
  async end() {
    state().bondedEndCalls += 1
    if (state().throwAlreadyClosedOnBondedEnd) {
      throw new Error('Called end on pool more than once')
    }
  },
}
export function hasPool() {
  return true
}
export function getPool() {
  return state().activePoolKind === 'sqlite-proxy' ? sqlitePool : customBondedPool
}
`,
    )

    writeFileSync(
      join(dir, 'src', 'server.js'),
      [
        "import { createServer } from 'node:http'",
        'export async function create() {',
        '  if (globalThis.__mlclW37FailBoot) throw new Error("boot-exploded")',
        '  return createServer((_req, res) => {',
        '    res.writeHead(200, { "content-type": "application/json" })',
        '    res.end(JSON.stringify({',
        '      databaseUrl: process.env.DATABASE_URL ?? null,',
        '      sqlitePath: process.env.SQLITE_PATH ?? null,',
        '      customFlag: process.env.W37_CUSTOM_FLAG ?? null,',
        '      unsetVar: process.env.W37_UNSET_ME ?? null,',
        '      nodeEnv: process.env.NODE_ENV ?? null,',
        '    }))',
        '  })',
        '}',
      ].join('\n'),
    )

    const runnerPath = join(dir, 'verify-coexist.mjs')
    writeFileSync(
      runnerPath,
      `import { startTestApi } from './src/test-utils/testServer.js'

const state = (globalThis.__mlclW37CoexistPools = {
  sqliteCloseCalls: 0,
  sqliteProxyEndCalls: 0,
  pgCloseCalls: 0,
  bondedEndCalls: 0,
  throwAlreadyClosedOnBondedEnd: false,
  activePoolKind: 'custom-pg',
})

process.env.DATABASE_URL = 'postgresql://orig@localhost:5432/orig'
delete process.env.SQLITE_PATH
process.env.NODE_ENV = 'development'
delete process.env.W37_CUSTOM_FLAG
process.env.W37_UNSET_ME = 'keep-me'

const results = {}

// 1. Coexistence with databaseUrl + custom env overrides + already-closed pool tolerance.
const pgApi = await startTestApi({
  databaseUrl: 'postgresql://test@127.0.0.1:5432/coexist',
  env: { W37_CUSTOM_FLAG: 'on', W37_UNSET_ME: undefined },
})
try {
  results.pgEnv = (await pgApi.get('/env')).body
  results.afterBootCounts = { ...state }
  state.throwAlreadyClosedOnBondedEnd = true
  await pgApi.restart()
  results.afterRestartCounts = { ...state }
} finally {
  await pgApi.cleanup()
}
results.afterCleanupCounts = { ...state }
results.restoredAfterPg = {
  databaseUrl: process.env.DATABASE_URL ?? null,
  sqlitePath: process.env.SQLITE_PATH ?? null,
  nodeEnv: process.env.NODE_ENV ?? null,
  customFlag: process.env.W37_CUSTOM_FLAG ?? null,
  unsetVar: process.env.W37_UNSET_ME ?? null,
}

// 2. Explicit SQLITE_PATH alongside databaseUrl is honored and restored.
const dualApi = await startTestApi({
  databaseUrl: 'postgresql://test@127.0.0.1:5432/dual',
  env: { SQLITE_PATH: '/explicit/dual.db' },
})
try {
  results.dualEnv = (await dualApi.get('/env')).body
} finally {
  await dualApi.cleanup()
}
results.restoredAfterDual = {
  databaseUrl: process.env.DATABASE_URL ?? null,
  sqlitePath: process.env.SQLITE_PATH ?? null,
}

// 3. Zero-arg startTestApi() preserves isolated temp SQLITE_PATH and skips re-opening sqlite lazy proxy.
state.activePoolKind = 'sqlite-proxy'
state.throwAlreadyClosedOnBondedEnd = false
const sqliteApi = await startTestApi()
try {
  results.sqliteDbPath = sqliteApi.dbPath
  results.sqliteEnv = (await sqliteApi.get('/env')).body
} finally {
  await sqliteApi.cleanup()
}
results.sqliteProxyEndCalls = state.sqliteProxyEndCalls
results.restoredAfterSqlite = {
  databaseUrl: process.env.DATABASE_URL ?? null,
  sqlitePath: process.env.SQLITE_PATH ?? null,
}

// 4. Failed startup with databaseUrl/env still restores DATABASE_URL and custom env cleanly.
globalThis.__mlclW37FailBoot = true
let bootFailed = false
try {
  await startTestApi({
    databaseUrl: 'postgresql://fail@127.0.0.1:5432/fail',
    env: { W37_CUSTOM_FLAG: 'fail-flag', W37_UNSET_ME: undefined },
  })
} catch (err) {
  bootFailed = err instanceof Error && err.message === 'boot-exploded'
} finally {
  globalThis.__mlclW37FailBoot = false
}
results.bootFailed = bootFailed
results.restoredAfterBootFail = {
  databaseUrl: process.env.DATABASE_URL ?? null,
  sqlitePath: process.env.SQLITE_PATH ?? null,
  nodeEnv: process.env.NODE_ENV ?? null,
  customFlag: process.env.W37_CUSTOM_FLAG ?? null,
  unsetVar: process.env.W37_UNSET_ME ?? null,
}

console.log(JSON.stringify(results))
`,
    )

    const raw = execFileSync(process.execPath, [runnerPath], {
      cwd: dir,
      encoding: 'utf8',
      timeout: 30_000,
    })
    const results = JSON.parse(raw.trim()) as {
      pgEnv: Record<string, string | null>
      afterBootCounts: Record<string, number>
      afterRestartCounts: Record<string, number>
      afterCleanupCounts: Record<string, number>
      restoredAfterPg: Record<string, string | null>
      dualEnv: Record<string, string | null>
      restoredAfterDual: Record<string, string | null>
      sqliteDbPath: string
      sqliteEnv: Record<string, string | null>
      sqliteProxyEndCalls: number
      restoredAfterSqlite: Record<string, string | null>
      bootFailed: boolean
      restoredAfterBootFail: Record<string, string | null>
    }

    expect(results.pgEnv).toEqual({
      databaseUrl: 'postgresql://test@127.0.0.1:5432/coexist',
      sqlitePath: null,
      customFlag: 'on',
      unsetVar: null,
      nodeEnv: 'test',
    })
    expect(results.afterBootCounts.sqliteCloseCalls).toBe(1)
    expect(results.afterBootCounts.pgCloseCalls).toBe(1)
    expect(results.afterBootCounts.bondedEndCalls).toBe(1)
    expect(results.afterBootCounts.sqliteProxyEndCalls).toBe(0)
    expect(results.afterRestartCounts.sqliteCloseCalls).toBe(2)
    expect(results.afterRestartCounts.pgCloseCalls).toBe(2)
    expect(results.afterRestartCounts.bondedEndCalls).toBe(2)
    expect(results.afterCleanupCounts.sqliteCloseCalls).toBe(3)
    expect(results.afterCleanupCounts.pgCloseCalls).toBe(3)
    expect(results.afterCleanupCounts.bondedEndCalls).toBe(3)
    expect(results.restoredAfterPg).toEqual({
      databaseUrl: 'postgresql://orig@localhost:5432/orig',
      sqlitePath: null,
      nodeEnv: 'development',
      customFlag: null,
      unsetVar: 'keep-me',
    })
    expect(results.dualEnv.databaseUrl).toBe('postgresql://test@127.0.0.1:5432/dual')
    expect(results.dualEnv.sqlitePath).toBe('/explicit/dual.db')
    expect(results.restoredAfterDual).toEqual({
      databaseUrl: 'postgresql://orig@localhost:5432/orig',
      sqlitePath: null,
    })
    expect(results.sqliteEnv.sqlitePath).toBe(results.sqliteDbPath)
    expect(results.sqliteEnv.databaseUrl).toBe('postgresql://orig@localhost:5432/orig')
    expect(results.sqliteProxyEndCalls).toBe(0)
    expect(results.restoredAfterSqlite).toEqual({
      databaseUrl: 'postgresql://orig@localhost:5432/orig',
      sqlitePath: null,
    })
    expect(results.bootFailed).toBe(true)
    expect(results.restoredAfterBootFail).toEqual({
      databaseUrl: 'postgresql://orig@localhost:5432/orig',
      sqlitePath: null,
      nodeEnv: 'development',
      customFlag: null,
      unsetVar: 'keep-me',
    })
  })

  it('Wave 37 Phase 5: fails closed when databaseUrl targets a SQLite-only app or bonds sqlite.pool, and serializes/rejects overlapping startTestApi() ownership', async () => {
    const setupIsolatedProject = async (
      name: string,
      opts: { withPostgresStub: boolean },
    ): Promise<string> => {
      const dir = makeTempDir(`mlcl-test-server-p5-${name}-`)
      await createApiProject(dir, `${name}-api`)
      const helperSrc = readFileSync(join(dir, 'src', 'test-utils', 'testServer.ts'), 'utf8')
      expect(helperSrc).not.toContain('\u2014')
      const compiledHelper = ts.transpileModule(helperSrc, {
        compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
      }).outputText
      writeFileSync(join(dir, 'src', 'test-utils', 'testServer.js'), compiledHelper)

      const localMolDir = join(dir, 'node_modules', '@molecule')
      mkdirSync(localMolDir, { recursive: true })
      const writeStub = (pkg: string, entry: string, code: string): void => {
        const stubDir = join(localMolDir, pkg)
        mkdirSync(stubDir, { recursive: true })
        writeFileSync(
          join(stubDir, 'package.json'),
          JSON.stringify({ name: `@molecule/${pkg}`, type: 'module', main: `./${entry}` }),
        )
        writeFileSync(join(stubDir, entry), code)
      }

      writeStub(
        'api-testing',
        'index.mjs',
        `export async function createTestApp(server) {
  if (!server.listening) {
    await new Promise((res, rej) => { server.once('error', rej); server.listen(0, '127.0.0.1', () => res()) })
  }
  const baseUrl = 'http://127.0.0.1:' + server.address().port
  const makeClient = () => ({
    baseUrl,
    async request(method, path) {
      const res = await fetch(baseUrl + path, { method })
      const text = await res.text()
      let body
      try { body = text ? JSON.parse(text) : undefined } catch {}
      return { status: res.status, ok: res.ok, headers: res.headers, text, body, setCookies: [] }
    },
    get(p) { return this.request('GET', p) },
    post(p) { return this.request('POST', p) },
    put(p) { return this.request('PUT', p) },
    patch(p) { return this.request('PATCH', p) },
    delete(p) { return this.request('DELETE', p) },
    getCookies: () => ({}),
    clearCookies: () => {},
  })
  const root = makeClient()
  return {
    ...root,
    server,
    createClient: () => makeClient(),
    close: () => new Promise((res, rej) => server.listening ? server.close((e) => e ? rej(e) : res()) : res()),
  }
}
`,
      )

      writeStub(
        'api-database-sqlite',
        'index.mjs',
        `export const pool = { async end() {} }
export const defaultPoolCreated = () => Boolean(globalThis.__mlclSqliteDefaultOpened)
export async function closeDefaultPool() {
  globalThis.__mlclSqliteDefaultOpened = false
}
`,
      )

      if (opts.withPostgresStub) {
        writeStub(
          'api-database-postgresql',
          'index.mjs',
          `export const pool = { async end() {} }
export async function closeDefaultPool() {}
`,
        )
      }

      writeStub(
        'api-database',
        'index.mjs',
        `import { pool as sqlitePool } from '@molecule/api-database-sqlite'
const customPool = { async end() {} }
export const hasPool = () => Boolean(globalThis.__mlclBondedKind)
export const getPool = () => globalThis.__mlclBondedKind === 'sqlite' ? sqlitePool : customPool
`,
      )

      writeFileSync(
        join(dir, 'src', 'server.js'),
        [
          "import { createServer } from 'node:http'",
          'export async function create() {',
          '  globalThis.__mlclCreateCalls = (globalThis.__mlclCreateCalls ?? 0) + 1',
          '  if (globalThis.__mlclBootDelayMs) {',
          '    await new Promise((r) => setTimeout(r, globalThis.__mlclBootDelayMs))',
          '  }',
          '  if (globalThis.__mlclBondSqliteOnBoot) {',
          "    globalThis.__mlclBondedKind = 'sqlite'",
          '    globalThis.__mlclSqliteDefaultOpened = true',
          '  }',
          '  return createServer((_req, res) => {',
          '    res.writeHead(200, { "content-type": "application/json" })',
          '    res.end(JSON.stringify({ tag: process.env.W37_CONCURRENT_TAG ?? null, sqlitePath: process.env.SQLITE_PATH ?? null }))',
          '  })',
          '}',
        ].join('\n'),
      )

      return dir
    }

    // 1. SQLite-only project MUST fail closed BEFORE create(0) runs when databaseUrl is supplied
    //    (so ./data/app.db is never opened), and release ownership cleanly for subsequent starts.
    const sqliteOnlyDir = await setupIsolatedProject('sqlite-only', { withPostgresStub: false })
    const sqliteRunner = join(sqliteOnlyDir, 'verify-sqlite-only.mjs')
    writeFileSync(
      sqliteRunner,
      `import { startTestApi } from './src/test-utils/testServer.js'

const out = {}
globalThis.__mlclCreateCalls = 0
process.env.DATABASE_URL = 'postgresql://orig@localhost:5432/orig'
delete process.env.SQLITE_PATH

try {
  await startTestApi({ databaseUrl: 'postgresql://127.0.0.1:5432/wrong-provider' })
  out.sqliteOnlyRejected = false
} catch (err) {
  out.sqliteOnlyRejected = true
  out.sqliteOnlyError = err instanceof Error ? err.message : String(err)
}
out.createCallsAfterReject = globalThis.__mlclCreateCalls
out.restoredDatabaseUrl = process.env.DATABASE_URL

// Subsequent zero-arg startTestApi() must succeed after the fail-closed rejection released ownership.
const okApi = await startTestApi()
try {
  out.afterRejectSqlitePath = (await okApi.get('/')).body.sqlitePath
} finally {
  await okApi.cleanup()
}

// Overlapping concurrent startTestApi() calls: second call fails closed without clobbering env.
globalThis.__mlclBootDelayMs = 40
const [firstSettled, secondSettled] = await Promise.allSettled([
  startTestApi({ env: { W37_CONCURRENT_TAG: 'owner-1' } }),
  startTestApi({ env: { W37_CONCURRENT_TAG: 'intruder-2' } }),
])
out.firstOk = firstSettled.status === 'fulfilled'
out.secondRejected = secondSettled.status === 'rejected'
out.secondError = secondSettled.status === 'rejected' ? String(secondSettled.reason?.message ?? secondSettled.reason) : null
if (firstSettled.status === 'fulfilled') {
  const active = firstSettled.value
  out.activeTagBeforeCleanup = (await active.get('/')).body.tag
  // Calling startTestApi() while cleanup() is in-flight waits cleanly for cleanup and succeeds.
  const cleanupPromise = active.cleanup()
  globalThis.__mlclBootDelayMs = 0
  const nextApi = await startTestApi({ env: { W37_CONCURRENT_TAG: 'after-cleanup' } })
  await cleanupPromise
  try {
    out.tagAfterInflightCleanup = (await nextApi.get('/')).body.tag
  } finally {
    await nextApi.cleanup()
  }
}

console.log(JSON.stringify(out))
`,
    )
    const sqliteOut = JSON.parse(
      execFileSync(process.execPath, [sqliteRunner], {
        cwd: sqliteOnlyDir,
        encoding: 'utf8',
        timeout: 30_000,
      }).trim(),
    ) as {
      sqliteOnlyRejected: boolean
      sqliteOnlyError: string
      createCallsAfterReject: number
      restoredDatabaseUrl: string
      afterRejectSqlitePath: string
      firstOk: boolean
      secondRejected: boolean
      secondError: string
      activeTagBeforeCleanup: string
      tagAfterInflightCleanup: string
    }
    expect(sqliteOut.sqliteOnlyRejected).toBe(true)
    expect(sqliteOut.sqliteOnlyError).toContain('@molecule/api-database-sqlite')
    expect(sqliteOut.sqliteOnlyError).toContain('./data/app.db')
    expect(sqliteOut.createCallsAfterReject).toBe(0)
    expect(sqliteOut.restoredDatabaseUrl).toBe('postgresql://orig@localhost:5432/orig')
    expect(sqliteOut.afterRejectSqlitePath).toContain('test.db')
    expect(sqliteOut.firstOk).toBe(true)
    expect(sqliteOut.secondRejected).toBe(true)
    expect(sqliteOut.secondError).toContain('TestApiHandle is active')
    expect(sqliteOut.activeTagBeforeCleanup).toBe('owner-1')
    expect(sqliteOut.tagAfterInflightCleanup).toBe('after-cleanup')

    // 2. Coexistence project (both sqlite and postgresql installed) where create(0) still bonds
    //    sqlite.pool despite options.databaseUrl MUST fail closed post-boot and clean up cleanly.
    const coexistBadDir = await setupIsolatedProject('coexist-bad', { withPostgresStub: true })
    const coexistRunner = join(coexistBadDir, 'verify-coexist-bad.mjs')
    writeFileSync(
      coexistRunner,
      `import { startTestApi } from './src/test-utils/testServer.js'

globalThis.__mlclBondSqliteOnBoot = true
const out = {}
try {
  await startTestApi({ databaseUrl: 'postgresql://127.0.0.1:5432/should-use-pg' })
  out.rejected = false
} catch (err) {
  out.rejected = true
  out.error = err instanceof Error ? err.message : String(err)
}
out.sqliteClosedAfterReject = globalThis.__mlclSqliteDefaultOpened === false
// Ownership was released so a normal SQLite startTestApi() now succeeds.
globalThis.__mlclBondSqliteOnBoot = false
const recovered = await startTestApi()
await recovered.cleanup()
out.recoveredOk = true
console.log(JSON.stringify(out))
`,
    )
    const coexistOut = JSON.parse(
      execFileSync(process.execPath, [coexistRunner], {
        cwd: coexistBadDir,
        encoding: 'utf8',
        timeout: 30_000,
      }).trim(),
    ) as {
      rejected: boolean
      error: string
      sqliteClosedAfterReject: boolean
      recoveredOk: boolean
    }
    expect(coexistOut.rejected).toBe(true)
    expect(coexistOut.error).toContain('bonded @molecule/api-database-sqlite')
    expect(coexistOut.sqliteClosedAfterReject).toBe(true)
    expect(coexistOut.recoveredOk).toBe(true)
  })
})
