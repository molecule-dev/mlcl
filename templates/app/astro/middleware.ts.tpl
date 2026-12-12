import process from 'node:process'

import { defineMiddleware } from 'astro:middleware'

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
 * `HttpOnly` session cookies work same-origin in both SSR preview and production.
 */
export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname, search } = context.url
  if (!shouldProxy(pathname)) return next()

  const targetUrl = new URL(`${pathname}${search}`, resolveApiOrigin())
  const headers = new Headers()
  context.request.headers.forEach((value, key) => {
    if (!HOP_BY_HOP_REQUEST_HEADERS.has(key.toLowerCase())) {
      headers.set(key, value)
    }
  })
  headers.set('x-forwarded-host', context.url.host)
  headers.set('x-forwarded-proto', context.url.protocol.replace(/:$/, ''))

  const method = context.request.method.toUpperCase()
  const hasBody = method !== 'GET' && method !== 'HEAD'
  const body = hasBody ? await context.request.arrayBuffer() : undefined

  const upstream = await fetch(targetUrl, {
    method,
    headers,
    body: body && body.byteLength > 0 ? body : undefined,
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

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  })
})
