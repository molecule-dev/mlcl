import { createHash, randomUUID } from 'node:crypto'
import { appendFileSync, existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import express from 'express'

import { setupBonds } from './bonds/index.js'

const ERROR_LOG = process.env.MOL_API_ERROR_LOG ?? ''
process.on('uncaughtExceptionMonitor', (err) => {
  const entry = `[${new Date().toISOString()}] Uncaught exception: ${err.stack || err.message}\n`
  if (ERROR_LOG) {
    try {
      appendFileSync(ERROR_LOG, entry)
    } catch (_error) {
      // Preserve the original fatal error if the log path is unavailable.
    }
  }
  console.error(entry)
})

/** Import an optional package when installed; rethrow load failures for installed packages. */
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

function resolvePort(raw: string | undefined): number {
  if (raw === undefined || raw.trim() === '') return 4000
  const parsed = Number(raw)
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 65535) {
    throw new Error(`Invalid PORT value: ${raw}`)
  }
  return parsed
}

function normalizeOrigin(raw: string): string {
  try {
    const parsed = new URL(raw)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.origin
  } catch (_error) {
    // Keep non-URL custom schemes unchanged.
  }
  return raw
}

export const create = async (
  port: number = resolvePort(process.env.PORT),
): Promise<http.Server> => {
  await setupBonds()

  // Import router after setupBonds so handlers see bonded providers.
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
          // Allow same-origin HTTPS requests forwarded over HTTP behind a TLS-terminating proxy.
          const sameOriginBehindTlsProxy =
            secFetchSite === 'same-origin' &&
            parsedOrigin.protocol === 'https:' &&
            req.protocol === 'http' &&
            parsedOrigin.origin === new URL(`https://${host}`).origin
          crossOrigin =
            parsedOrigin.origin !== expectedOrigin && !sameOriginBehindTlsProxy && !isAllowedOrigin
        } catch (_error) {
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
          /^application\/json(?:\s*;|$)/.test(contentType) ||
          Boolean(req.headers['x-requested-with'])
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

  // Optional lifecycle: /health/live, /health/ready, and SIGTERM/SIGINT graceful drain
  // (configure LB_HEALTHCHECK_INTERVAL_MS / LB_HEALTHCHECK_TIMEOUT_MS for rolling deploys).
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
        if (req.path.toLowerCase().endsWith('.map') || decodedPath.toLowerCase().endsWith('.map')) {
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

  // Catch unhandled route errors after all routes are mounted.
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
          // Preserve request error response if log path is unavailable.
        }
      }
      console.error(entry)
      if (!res.headersSent) {
        res.status(500).json({ error: 'Internal Server Error' })
      }
    },
  )

  const listener = http.createServer(app)
  lifecycle?.attachServer(listener)

  const realtime = await importIfInstalled<{
    hasProvider(): boolean
    getProvider(): { attachHttpServer?: (server: unknown) => void }
  }>('@molecule/api-realtime')
  if (realtime?.hasProvider()) realtime.getProvider().attachHttpServer?.(listener)

  // Optional resource access policy hook: register policies before dev seeding and listen.
  const serverDir = dirname(fileURLToPath(import.meta.url))
  const resourceOptionsPath = ['resource-options.js', 'resource-options.ts']
    .map((file) => join(serverDir, file))
    .find((file) => existsSync(file))
  if (resourceOptionsPath) {
    const resourceOptionsMod = (await import(pathToFileURL(resourceOptionsPath).href)) as {
      registerResourcePolicies?: () => Promise<void> | void
    }
    if (typeof resourceOptionsMod.registerResourcePolicies === 'function') {
      await resourceOptionsMod.registerResourcePolicies()
    }
  }

  // Optional dev-only seed hook: replace src/devSeed.ts exporting seedDevData().
  // Never runs in production, under NODE_ENV=test, or inside Vitest workers.
  if (
    process.env.NODE_ENV !== 'production' &&
    process.env.NODE_ENV !== 'test' &&
    !process.env.VITEST
  ) {
    const devSeedPath = ['devSeed.js', 'devSeed.ts']
      .map((file) => join(serverDir, file))
      .find((file) => existsSync(file))
    if (devSeedPath) {
      const devSeedMod = (await import(pathToFileURL(devSeedPath).href)) as {
        seedDevData?: () => Promise<void> | void
      }
      if (typeof devSeedMod.seedDevData === 'function') {
        await devSeedMod.seedDevData()
      }
    }
  }

  await new Promise<void>((resolveListen, rejectListen) => {
    const onError = (error: Error): void => {
      listener.off('listening', onListening)
      rejectListen(error)
    }
    const onListening = (): void => {
      listener.off('error', onError)
      const address = listener.address()
      const actualPort = typeof address === 'object' && address ? address.port : port
      lifecycle?.markReady()
      const descriptorPath = process.env.MLCL_RUNTIME_DESCRIPTOR?.trim()
      if (descriptorPath) {
        const descriptorTmp = `${descriptorPath}.${process.pid}.tmp`
        writeFileSync(
          descriptorTmp,
          JSON.stringify({
            role: 'api',
            pid: process.pid,
            port: actualPort,
            origin: `http://127.0.0.1:${actualPort}`,
            readyPath: '/health/ready',
          }),
        )
        renameSync(descriptorTmp, descriptorPath)
      }
      console.log(`Server running on port ${actualPort}`)
      resolveListen()
    }
    listener.once('error', onError)
    listener.once('listening', onListening)
    listener.listen(port)
  })

  return listener
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  create()
}
