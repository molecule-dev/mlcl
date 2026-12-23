// @vitest-environment node
/**
 * Regression tests for the canonical API Inspector module (`src/lib/api-inspector.ts`)
 * shared by `mlcl api routes`, `mlcl api request`, MCP `list_api_routes` /
 * `send_api_request`, and molecule-dev's byte-identical mirror.
 *
 * @module
 */

import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import {
  discoverLocalApiRoutes,
  normalizeApiInspectorRequest,
  resolveLocalApiConfig,
  runLocalApiRequest,
} from '../api-inspector.js'

let server: http.Server
let port: number

beforeAll(async () => {
  server = http.createServer((req, res) => {
    const chunks: Buffer[] = []
    req.on('data', (c: Buffer) => chunks.push(c))
    req.on('end', () => {
      const bodyStr = Buffer.concat(chunks).toString('utf8')
      if (req.url === '/openapi.json') {
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(
          JSON.stringify({
            openapi: '3.0.0',
            info: { title: 'Local Demo API', version: '1.2.3' },
            paths: {
              '/health': { get: { summary: 'Health check', tags: ['System'] } },
              '/api/widgets': {
                get: { summary: 'List widgets', tags: ['Widgets'] },
                post: {
                  summary: 'Create widget',
                  tags: ['Widgets'],
                  requestBody: {
                    content: {
                      'application/json': {
                        schema: {
                          type: 'object',
                          properties: { name: { type: 'string' }, count: { type: 'integer' } },
                        },
                      },
                    },
                  },
                },
              },
            },
          }),
        )
        return
      }
      if (req.url?.startsWith('/api/widgets')) {
        res.writeHead(201, { 'content-type': 'application/json', 'x-handled': 'local' })
        res.end(
          JSON.stringify({
            method: req.method,
            url: req.url,
            contentType: req.headers['content-type'],
            auth: req.headers['authorization'],
            body: bodyStr ? JSON.parse(bodyStr) : null,
          }),
        )
        return
      }
      res.writeHead(404, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ error: 'not found' }))
    })
  })
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address()
      port = typeof addr === 'object' && addr ? addr.port : 0
      resolve()
    })
  })
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

describe('api-inspector (canonical mlcl module)', () => {
  it('validates method, loopback-only path, port bounds, query merging, and JSON body defaults', () => {
    expect(normalizeApiInspectorRequest({ path: 'http://169.254.169.254/latest' })).toMatchObject({
      code: 'path',
    })
    expect(normalizeApiInspectorRequest({ path: '//evil.com/leak' })).toMatchObject({
      code: 'path',
    })
    expect(normalizeApiInspectorRequest({ method: 'TRACE', path: '/health' })).toMatchObject({
      code: 'method',
    })
    expect(normalizeApiInspectorRequest({ path: '/health', port: 80 })).toMatchObject({
      code: 'port',
    })

    const ok = normalizeApiInspectorRequest(
      {
        method: 'post',
        path: 'api/widgets?existing=1',
        query: { limit: 25 },
        headers: { 'X-Custom': 'val\r\ninjected' },
        body: { name: 'Bolt' },
      },
      4000,
    )
    expect('request' in ok).toBe(true)
    if ('request' in ok) {
      expect(ok.request.method).toBe('POST')
      expect(ok.request.path).toBe('/api/widgets?existing=1&limit=25')
      expect(ok.request.headers['Content-Type']).toBe('application/json')
      expect(ok.request.headers['X-Custom']).toBe('valinjected')
      expect(ok.request.body).toContain('"Bolt"')
    }
  })

  it('discovers OpenAPI routes from a running local loopback server and executes requests', async () => {
    const discovered = await discoverLocalApiRoutes({ port })
    expect(discovered.source).toBe('openapi')
    expect(discovered.title).toBe('Local Demo API')
    expect(discovered.endpoints).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ method: 'GET', path: '/health' }),
        expect.objectContaining({ method: 'POST', path: '/api/widgets' }),
      ]),
    )

    const res = await runLocalApiRequest({
      method: 'POST',
      path: '/api/widgets',
      query: { dryRun: 'false' },
      headers: { Authorization: 'Bearer local-test-token' },
      body: { name: 'Sprocket' },
      port,
    })
    expect(res.ok).toBe(true)
    expect(res.status).toBe(201)
    expect(res.headers['x-handled']).toBe('local')
    const echoed = JSON.parse(res.body) as {
      method: string
      url: string
      contentType: string
      auth: string
      body: { name: string }
    }
    expect(echoed).toEqual({
      method: 'POST',
      url: '/api/widgets?dryRun=false',
      contentType: 'application/json',
      auth: 'Bearer local-test-token',
      body: { name: 'Sprocket' },
    })
  })

  it('falls back to scanning local source files and respects molecule.json apiPort/healthPath', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'mlcl-api-inspector-'))
    try {
      writeFileSync(
        join(dir, 'molecule.json'),
        JSON.stringify({ apiPort: 4123, healthPath: '/status' }),
      )
      mkdirSync(join(dir, 'api', 'src'), { recursive: true })
      writeFileSync(
        join(dir, 'api', 'src', 'server.ts'),
        `app.use('/api', router)\napp.get('/status', handler)\n`,
      )
      writeFileSync(
        join(dir, 'api', 'src', 'orders.ts'),
        `router.get('/orders', list)\nrouter.post('/orders', create)\n`,
      )

      expect(resolveLocalApiConfig(dir)).toEqual({ apiPort: 4123, healthPath: '/status' })

      // Probe an unused port so OpenAPI fails fast and falls back to source scanning.
      const discovered = await discoverLocalApiRoutes({ dir, port: 59_991 })
      expect(discovered.source).toBe('routes')
      expect(discovered.endpoints).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ method: 'GET', path: '/status' }),
          expect.objectContaining({ method: 'GET', path: '/api/orders' }),
          expect.objectContaining({ method: 'POST', path: '/api/orders' }),
        ]),
      )
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('resolves multi-level Express sub-router mounts so router.post("/") never shows as bare "/api"', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'mlcl-api-mounts-'))
    try {
      mkdirSync(join(dir, 'api', 'src', 'App'), { recursive: true })
      mkdirSync(join(dir, 'api', 'src', 'handlers'), { recursive: true })
      writeFileSync(
        join(dir, 'api', 'src', 'server.ts'),
        `import { router } from './App/router.js'\napp.use('/api', router)\napp.get('/health', ok)\n`,
      )
      writeFileSync(
        join(dir, 'api', 'src', 'App', 'router.ts'),
        `import handlersRouter from '../handlers/index.js'\nimport billingRouter from '../handlers/billing.js'\nrouter.use(handlersRouter)\nrouter.use('/billing', billingRouter)\n`,
      )
      writeFileSync(
        join(dir, 'api', 'src', 'handlers', 'index.ts'),
        `import todos from './todos.js'\nrouter.use('/todos', todos)\n`,
      )
      writeFileSync(
        join(dir, 'api', 'src', 'handlers', 'todos.ts'),
        `router.get('/', list)\nrouter.post('/', create)\nrouter.post('/reorder', reorder)\nrouter.patch('/:id', update)\n`,
      )
      writeFileSync(
        join(dir, 'api', 'src', 'handlers', 'billing.ts'),
        `router.get('/status', status)\n`,
      )

      const discovered = await discoverLocalApiRoutes({ dir, port: 59_992 })
      const keys = discovered.endpoints.map((e) => `${e.method} ${e.path}`)
      expect(keys).toEqual(
        expect.arrayContaining([
          'GET /health',
          'GET /api/todos',
          'POST /api/todos',
          'POST /api/todos/reorder',
          'PATCH /api/todos/:id',
          'GET /api/billing/status',
        ]),
      )
      // Never emit a bogus bare `/api` route for a mounted sub-router's `/` handler.
      expect(keys).not.toContain('POST /api')
      expect(keys).not.toContain('GET /api')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('stays byte-identical to molecule-dev/api/src/ai/api-inspector.ts when checked out beside mlcl', () => {
    const mlclPath = join(import.meta.dirname, '..', 'api-inspector.ts')
    const mdevPath = join(
      import.meta.dirname,
      '..',
      '..',
      '..',
      '..',
      'molecule-dev',
      'api',
      'src',
      'ai',
      'api-inspector.ts',
    )
    if (!existsSync(mdevPath)) return
    expect(readFileSync(mdevPath, 'utf8')).toBe(readFileSync(mlclPath, 'utf8'))
  })
})
