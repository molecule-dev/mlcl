/**
 * Regression tests for the scaffolded API's cookie-CSRF origin middleware in
 * both `mlcl/templates/api/server.ts.tpl` and `mlcl/src/lib/injector.ts`.
 *
 * Behind a TLS-terminating reverse proxy (such as the IDE preview proxy, where
 * Vite forwards `Host: <hash>.mlcl.dev` with `changeOrigin: false` and Express
 * has `TRUST_PROXY` unset so `req.protocol === 'http'`), legitimate same-origin
 * writes carry `Origin: https://<host>` + `Sec-Fetch-Site: same-origin` and
 * must succeed — while cross-site, same-site, mismatched-host, HTTP-downgrade,
 * missing-Sec-Fetch-Site, and malformed-Origin writes must still be 403-blocked.
 */

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const SERVER_TPL_PATH = fileURLToPath(
  new URL('../../../templates/api/server.ts.tpl', import.meta.url),
)
const INJECTOR_PATH = fileURLToPath(new URL('../injector.ts', import.meta.url))

interface FakeReq {
  method: string
  protocol: 'http' | 'https'
  headers: Record<string, string | undefined>
}

interface CsrfOutcome {
  allowed: boolean
  status?: number
  body?: unknown
}

/**
 * Extract and compile the exact CSRF check block from `server.ts.tpl` so the
 * test runs the real shipped middleware logic, never a re-implementation.
 */
function compileServerTemplateCsrfCheck(): (
  req: FakeReq,
  env?: Record<string, string | undefined>,
) => CsrfOutcome {
  const src = readFileSync(SERVER_TPL_PATH, 'utf8')
  const start = src.indexOf('const isWrite = req.method')
  const end = src.indexOf('\n    next()', start)
  if (start === -1 || end === -1) {
    throw new Error('Could not locate CSRF check block in templates/api/server.ts.tpl')
  }
  const block = src.slice(start, end)
  const fn = new Function(
    'req',
    'res',
    'process',
    'normalizeOrigin',
    `${block}\nreturn 'NEXT'`,
  ) as (
    req: FakeReq,
    res: { status: (code: number) => { json: (body: unknown) => void } },
    proc: { env: Record<string, string | undefined> },
    normalizeOrigin: (v: string) => string,
  ) => unknown

  const normalizeOrigin = (value: string): string => {
    try {
      return new URL(value).origin
    } catch (_error) {
      // Non-URL origin string — normalize trailing slash and case for allowlist comparison.
      return value.replace(/\/+$/, '').toLowerCase()
    }
  }

  return (req, env = {}) => {
    let status: number | undefined
    let body: unknown
    const res = {
      status(code: number) {
        status = code
        return {
          json(payload: unknown) {
            body = payload
          },
        }
      },
    }
    const result = fn(req, res, { env }, normalizeOrigin)
    if (result === 'NEXT') return { allowed: true }
    return { allowed: false, status, body }
  }
}

describe('scaffold API CSRF origin check (server.ts.tpl + injector.ts)', () => {
  const runCsrf = compileServerTemplateCsrfCheck()

  it('keeps injector.ts in sync with server.ts.tpl for the TLS-proxy same-origin rule', () => {
    const injectorSrc = readFileSync(INJECTOR_PATH, 'utf8')
    expect(injectorSrc).toContain('sameOriginBehindTlsProxy')
    expect(injectorSrc).toContain("secFetchSite === 'same-origin'")
    expect(injectorSrc).toContain("parsedOrigin.protocol === 'https:'")
    expect(injectorSrc).toContain('new URL(\\`https://\\${host}\\`).origin')
  })

  it('allows same-origin HTTPS cookie writes behind an HTTP TLS-terminating proxy (IDE preview)', () => {
    const out = runCsrf({
      method: 'POST',
      protocol: 'http',
      headers: {
        cookie: 'session=abc',
        host: 'abc123.mlcl.dev',
        origin: 'https://abc123.mlcl.dev',
        'sec-fetch-site': 'same-origin',
      },
    })
    expect(out).toEqual({ allowed: true })
  })

  it('allows same-origin HTTPS behind proxy when Host carries explicit :443', () => {
    const out = runCsrf({
      method: 'PATCH',
      protocol: 'http',
      headers: {
        cookie: 'session=abc',
        host: 'abc123.mlcl.dev:443',
        origin: 'https://abc123.mlcl.dev',
        'sec-fetch-site': 'same-origin',
      },
    })
    expect(out).toEqual({ allowed: true })
  })

  it('blocks cross-site cookie writes', () => {
    const out = runCsrf({
      method: 'POST',
      protocol: 'http',
      headers: {
        cookie: 'session=abc',
        host: 'abc123.mlcl.dev',
        origin: 'https://evil.example',
        'sec-fetch-site': 'cross-site',
      },
    })
    expect(out).toEqual({
      allowed: false,
      status: 403,
      body: { error: 'Cross-site request blocked.' },
    })
  })

  it('blocks sibling-subdomain (same-site) cookie writes', () => {
    const out = runCsrf({
      method: 'DELETE',
      protocol: 'http',
      headers: {
        cookie: 'session=abc',
        host: 'abc123.mlcl.dev',
        origin: 'https://other.mlcl.dev',
        'sec-fetch-site': 'same-site',
      },
    })
    expect(out.allowed).toBe(false)
    expect(out.status).toBe(403)
  })

  it('blocks forged Sec-Fetch-Site: same-origin when Origin host differs from Host', () => {
    const out = runCsrf({
      method: 'POST',
      protocol: 'http',
      headers: {
        cookie: 'session=abc',
        host: 'abc123.mlcl.dev',
        origin: 'https://evil.example',
        'sec-fetch-site': 'same-origin',
      },
    })
    expect(out.allowed).toBe(false)
    expect(out.status).toBe(403)
  })

  it('blocks HTTP Origin against an HTTPS server (no downgrade bypass)', () => {
    const out = runCsrf({
      method: 'POST',
      protocol: 'https',
      headers: {
        cookie: 'session=abc',
        host: 'abc123.mlcl.dev',
        origin: 'http://abc123.mlcl.dev',
        'sec-fetch-site': 'same-origin',
      },
    })
    expect(out.allowed).toBe(false)
    expect(out.status).toBe(403)
  })

  it('blocks scheme mismatch when Sec-Fetch-Site is absent and Origin is not allowlisted', () => {
    const out = runCsrf({
      method: 'POST',
      protocol: 'http',
      headers: {
        cookie: 'session=abc',
        host: 'abc123.mlcl.dev',
        origin: 'https://abc123.mlcl.dev',
      },
    })
    expect(out.allowed).toBe(false)
    expect(out.status).toBe(403)
  })

  it('blocks malformed Origin headers', () => {
    const out = runCsrf({
      method: 'POST',
      protocol: 'http',
      headers: {
        cookie: 'session=abc',
        host: 'abc123.mlcl.dev',
        origin: 'not-a-valid-origin',
        'sec-fetch-site': 'same-origin',
      },
    })
    expect(out.allowed).toBe(false)
    expect(out.status).toBe(403)
  })
})
