import process from 'node:process'

import {
  defineEventHandler,
  getRequestHeaders,
  getRequestURL,
  readRawBody,
  sendWebResponse,
} from 'h3'

const PROXY_PREFIXES = ['/api', '/health', '/socket.io'] as const

const HOP_BY_HOP_REQUEST_HEADERS = new Set([
  'connection',
  'content-length',
  'host',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
])

const SKIPPED_RESPONSE_HEADERS = new Set([
  'connection',
  'content-encoding',
  'content-length',
  'keep-alive',
  'set-cookie',
  'transfer-encoding',
])

function resolveApiOrigin(): string {
  const raw = process.env.API_ORIGIN || `http://127.0.0.1:${process.env.API_PORT || '4000'}`
  return raw.replace(/\/+$/, '')
}

function shouldProxy(pathname: string): boolean {
  return PROXY_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
}

/**
 * Forward `/api`, `/health`, and `/socket.io` requests to the Molecule API server so
 * `HttpOnly` session cookies work same-origin in both Nuxt dev and Nitro production.
 */
export default defineEventHandler(async (event) => {
  const url = getRequestURL(event)
  if (!shouldProxy(url.pathname)) return

  const targetUrl = new URL(`${url.pathname}${url.search}`, resolveApiOrigin())
  const headers = new Headers()
  for (const [key, value] of Object.entries(getRequestHeaders(event))) {
    if (typeof value === 'string' && !HOP_BY_HOP_REQUEST_HEADERS.has(key.toLowerCase())) {
      headers.set(key, value)
    }
  }
  headers.set('x-forwarded-host', url.host)
  headers.set('x-forwarded-proto', url.protocol.replace(/:$/, ''))

  const method = event.method.toUpperCase()
  const hasBody = method !== 'GET' && method !== 'HEAD'
  const rawBody = hasBody ? await readRawBody(event, false) : undefined
  const body = rawBody && rawBody.byteLength > 0 ? new Uint8Array(rawBody) : undefined

  const upstream = await fetch(targetUrl, {
    method,
    headers,
    body,
    redirect: 'manual',
  })

  const responseHeaders = new Headers()
  upstream.headers.forEach((value, key) => {
    if (!SKIPPED_RESPONSE_HEADERS.has(key.toLowerCase())) {
      responseHeaders.set(key, value)
    }
  })
  for (const cookie of upstream.headers.getSetCookie()) {
    responseHeaders.append('set-cookie', cookie)
  }

  const nullBodyStatus =
    upstream.status === 204 || upstream.status === 205 || upstream.status === 304
  return sendWebResponse(
    event,
    new Response(nullBodyStatus ? null : upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    }),
  )
})
