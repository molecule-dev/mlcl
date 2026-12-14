import { createHash, randomUUID } from 'crypto'
import { appendFileSync, existsSync, readFileSync } from 'fs'
import http from 'http'
import { dirname, join, resolve } from 'path'

import express from 'express'
import { fileURLToPath } from 'url'

import { setupBonds } from './bonds/index.js'

// The molecule.dev IDE sets MOL_API_ERROR_LOG to the file it reads fatal API errors from.
const ERROR_LOG = process.env.MOL_API_ERROR_LOG ?? ''
process.on('uncaughtExceptionMonitor', (err) => {
  const entry = `[${new Date().toISOString()}] Uncaught exception: ${err.stack || err.message}\n`
  if (ERROR_LOG) {
    try {
      appendFileSync(ERROR_LOG, entry)
    } catch (_error) {
      // An unavailable IDE log must not replace the original fatal error.
    }
  }
  console.error(entry)
})

/**
 * Import an optional package by a variable specifier, so a project without it still compiles.
 * Only an absent package returns null; one that is installed but fails to load throws its error,
 * instead of the server starting without it.
 */
async function importIfInstalled<T>(specifier: string): Promise<T | null> {
  let entry: string
  try {
    entry = import.meta.resolve(specifier)
  } catch (error) {
    const absent = `Cannot find package '${specifier}' imported from `
    if (error instanceof Error && error.message.startsWith(absent)) return null
    throw error
  }
  return (await import(entry)) as T
}

/** Parse `PORT` explicitly so `PORT=0` (ephemeral test port) works and invalid values fail fast. */
function resolvePort(raw: string | undefined): number {
  if (raw === undefined || raw.trim() === '') return 4000
  const parsed = Number(raw)
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 65535) {
    throw new Error(`Invalid PORT value: ${raw}`)
  }
  return parsed
}

/** Normalize an origin string by stripping trailing slashes/paths on http(s) URLs. */
function normalizeOrigin(raw: string): string {
  try {
    const parsed = new URL(raw)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.origin
  } catch (_error) {
    // Non-URL custom scheme — keep trimmed string.
  }
  return raw
}

export const create = async (port: number = resolvePort(process.env.PORT)) => {
  await setupBonds()

  // Router is imported after bonds — handler maps need providers registered first.
  const { router } = await import('./App/router.js')

  const app = express()
  const trustProxy = process.env.TRUST_PROXY?.trim()
  if (trustProxy && trustProxy.toLowerCase() !== 'false' && trustProxy !== '0') {
    app.set(
      'trust proxy',
      trustProxy.toLowerCase() === 'true'
        ? 1
        : /^\d+$/.test(trustProxy)
          ? Number(trustProxy)
          : trustProxy,
    )
  }
  app.disable('x-powered-by')
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")
    if (process.env.NODE_ENV === 'production' && (req.secure || req.protocol === 'https')) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
    }
    if (req.headers.cookie || req.headers.authorization) {
      res.setHeader('Cache-Control', 'private, no-store')
    }
    const isWrite = req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS'
    if (isWrite && req.headers.cookie && !req.headers.authorization) {
      const origin = req.headers.origin
      const host = req.headers.host
      const secFetchSite = req.headers['sec-fetch-site']
      const allowed = [
        process.env.APP_ORIGIN,
        process.env.SITE_ORIGIN,
        process.env.CORS_ORIGIN,
        process.env.APP_URL,
      ]
        .filter(Boolean)
        .join(',')
        .split(',')
        .map((entry) => entry.trim())
        .filter(Boolean)
        .map(normalizeOrigin)
      const normalizedOrigin =
        typeof origin === 'string' && origin.length > 0 ? normalizeOrigin(origin) : ''
      const isAllowedOrigin = normalizedOrigin.length > 0 && allowed.includes(normalizedOrigin)
      let crossOrigin =
        (secFetchSite === 'cross-site' || secFetchSite === 'same-site') && !isAllowedOrigin
      if (!crossOrigin && typeof origin === 'string' && origin && host) {
        try {
          const parsedOrigin = new URL(origin)
          const expectedOrigin = `${req.protocol}://${host}`
          // Behind a TLS-terminating reverse proxy (e.g. dev preview proxy with
          // changeOrigin: false and TRUST_PROXY unset), Express sees req.protocol === 'http'
          // while the browser sends Origin: https://<host> and Sec-Fetch-Site: same-origin.
          // Sec-Fetch-Site is a browser-enforced forbidden header that cross-site and
          // sibling-subdomain requests cannot forge to 'same-origin'.
          const sameOriginBehindTlsProxy =
            secFetchSite === 'same-origin' &&
            parsedOrigin.protocol === 'https:' &&
            req.protocol === 'http' &&
            parsedOrigin.origin === new URL(`https://${host}`).origin
          crossOrigin =
            parsedOrigin.origin !== expectedOrigin && !sameOriginBehindTlsProxy && !isAllowedOrigin
        } catch (_error) {
          // Malformed Origin header is treated as cross-origin.
          crossOrigin = true
        }
      } else if (
        !crossOrigin &&
        !secFetchSite &&
        !origin &&
        process.env.NODE_ENV === 'production'
      ) {
        const contentType = String(req.headers['content-type'] ?? '')
          .trim()
          .toLowerCase()
        const isNonSimple =
          /^application\/json(?:\s*;|$)/.test(contentType) || Boolean(req.headers['x-requested-with'])
        if (!isNonSimple) crossOrigin = true
      }
      if (crossOrigin) {
        res.status(403).json({ error: 'Cross-site request blocked.' })
        return
      }
    }
    next()
  })
  app.use((req, res, next) => {
    const incoming = req.headers['x-request-id']
    const rawRequestId = typeof incoming === 'string' ? incoming.trim() : ''
    const requestId = /^[A-Za-z0-9._-]{1,128}$/.test(rawRequestId) ? rawRequestId : randomUUID()
    res.setHeader('X-Request-Id', requestId)
    if (process.env.NODE_ENV === 'test') {
      next()
      return
    }
    const startedAt = Date.now()
    res.on('finish', () => {
      if (req.path === '/health/live') return
      console.log(
        JSON.stringify({
          event: 'http_request',
          requestId,
          method: req.method,
          path: req.path,
          status: res.statusCode,
          durationMs: Date.now() - startedAt,
        }),
      )
    })
    next()
  })
  // Mount the process lifecycle before any route: in-flight request tracking,
  // GET /health/live + GET /health/ready, and SIGTERM/SIGINT graceful shutdown
  // (drain bound SHUTDOWN_TIMEOUT_MS, default 25 s; hooks run in order; exit 0).
  //
  // ZERO-DOWNTIME ROLLING DEPLOYS — declare the load balancer's check cadence:
  // set LB_HEALTHCHECK_INTERVAL_MS and LB_HEALTHCHECK_TIMEOUT_MS in the deploy
  // environment (Fly does not expose [http_service.checks] to the process, so
  // this is the only way the app can know it). The package then derives the
  // shutdown flip window as 3 x interval + timeout + 2 s: readiness answers 503
  // from the first SIGTERM instant, the listener stays open that long so the
  // proxy can observe the failed checks and re-route, then idle keep-alive
  // sockets are dropped and in-flight requests finish. INVARIANT: the flip
  // window must be at least 2 x interval + timeout, or the proxy is still
  // routing here when the listener closes and a rolling restart drops
  // requests. A window that violates it logs one warning at boot.
  // A project scaffolded before this package was installed skips the lifecycle wiring.
  type LifecycleHandle = {
    markReady(): void
    attachServer(server: unknown): void
  }
  const lifecyclePackage = await importIfInstalled<{
    installExpressLifecycle(options: { app: express.Express }): LifecycleHandle
  }>('@molecule/api-process-lifecycle-express')
  const lifecycle = lifecyclePackage?.installExpressLifecycle({ app }) ?? null
  app.use(express.json())
  app.use('/api', router)
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found.' })
  })

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() })
  })

  const serveStatic =
    process.env.SERVE_STATIC !== '0' &&
    process.env.NODE_ENV !== 'test' &&
    (process.env.NODE_ENV === 'production' ||
      process.env.SERVE_STATIC === '1' ||
      import.meta.url.includes('/dist/'))
  if (serveStatic) {
    const appDist = resolve(dirname(fileURLToPath(import.meta.url)), '../../app/dist')
    if (existsSync(join(appDist, 'index.html'))) {
      const indexHtml = readFileSync(join(appDist, 'index.html'), 'utf8')
      const styleHashes = [...indexHtml.matchAll(/<style(?:\s[^>]*)?>([\s\S]*?)<\/style>/gi)].map(
        ([, css = '']) => `'sha256-${createHash('sha256').update(css).digest('base64')}'`,
      )
      const scriptHashes = [
        ...indexHtml.matchAll(/<script(?![^>]*\bsrc\s*=)(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi),
      ]
        .filter(([, js = '']) => js.trim().length > 0)
        .map(([, js = '']) => `'sha256-${createHash('sha256').update(js).digest('base64')}'`)
      const styleSrc = styleHashes.length > 0 ? `'self' ${styleHashes.join(' ')}` : "'self'"
      const scriptSrc = scriptHashes.length > 0 ? `'self' ${scriptHashes.join(' ')}` : "'self'"
      const spaCsp =
        `default-src 'self'; script-src ${scriptSrc}; style-src ${styleSrc}; style-src-attr 'unsafe-inline'; ` +
        `img-src 'self' data: https:; base-uri 'self'; form-action 'self'; ` +
        `object-src 'none'; frame-ancestors 'none'`
      app.use((req, res, next) => {
        if (!req.path.startsWith('/api') && !req.path.startsWith('/health')) {
          res.setHeader('Content-Security-Policy', spaCsp)
        }
        next()
      })
      app.use((req, res, next) => {
        let decodedPath = req.path
        try {
          decodedPath = decodeURIComponent(req.path)
        } catch (_error) {
          // Malformed percent-encoding falls through to the raw path check.
        }
        if (
          req.path.toLowerCase().endsWith('.map') ||
          decodedPath.toLowerCase().endsWith('.map')
        ) {
          res.status(404).end()
          return
        }
        next()
      })
      app.use(express.static(appDist))
      app.use((req, res, next) => {
        if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/health')) {
          next()
          return
        }
        res.sendFile(join(appDist, 'index.html'))
      })
    }
  }

  // Log 5XX responses so the IDE's auto-verification can detect them.
  // Must be registered after routes so it only catches unhandled errors.
  app.use(
    (err: Error, req: express.Request, res: express.Response, _next: express.NextFunction) => {
      const errStatus =
        err && typeof err === 'object' && 'status' in err && typeof err.status === 'number'
          ? err.status
          : undefined
      if (errStatus === 400 || errStatus === 401 || errStatus === 413) {
        if (!res.headersSent) {
          const message =
            errStatus === 413
              ? 'Payload Too Large'
              : errStatus === 401
                ? 'Unauthorized'
                : 'Bad Request'
          res.status(errStatus).json({ error: message })
        }
        return
      }
      const entry = `[${new Date().toISOString()}] ${req.method} ${req.path} 500: ${err.stack || err.message}\n`
      if (ERROR_LOG) {
        try {
          appendFileSync(ERROR_LOG, entry)
        } catch (_error) {
          // An unavailable IDE log must not replace the original request error.
        }
      }
      console.error(entry)
      if (!res.headersSent) {
        res.status(500).json({ error: 'Internal Server Error' })
      }
    },
  )

  const listener = http.createServer(app)
  // Signal handlers are installed before any request is served, so a SIGTERM
  // arriving during boot still drains instead of killing the process mid-boot.
  lifecycle?.attachServer(listener)

  // A realtime provider bonded with deferAttach (the socketio/ws/sse bond
  // stubs) binds no port of its own, so it is attached to this server before it
  // listens: realtime shares the API port (/socket.io, /sse) instead of a
  // standalone port a container or proxy may not expose.
  const realtime = await importIfInstalled<{
    hasProvider(): boolean
    getProvider(): { attachHttpServer?: (server: unknown) => void }
  }>('@molecule/api-realtime')
  if (realtime?.hasProvider()) realtime.getProvider().attachHttpServer?.(listener)

  listener.listen(port, () => {
    // Boot is complete and the port is owned: /health/ready answers 200 from here.
    lifecycle?.markReady()
    console.log(`Server running on port ${port}`)
  })

  return app
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // Fatal boot rejections propagate to uncaughtExceptionMonitor above (logs + MOL_API_ERROR_LOG + nonzero exit).
  create()
}
