import { existsSync, type FSWatcher, watch } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { buildSite } from './build.js'
import { resolveMountedDir, resolveSiteConfig, type SiteConfig } from './site.js'
import { siteHooks } from './site-hooks.js'

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
}

const TRANSIENT_FS_CODES = new Set(['ENOENT', 'ENOTDIR', 'EBUSY', 'ESTALE'])
const SWAP_RETRY_ATTEMPTS = 6
const SWAP_RETRY_DELAY_MS = 25

function isTransientFsError(error: unknown): boolean {
  const code = (error as NodeJS.ErrnoException | null)?.code
  return typeof code === 'string' && TRANSIENT_FS_CODES.has(code)
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolveTimer) => {
    setTimeout(resolveTimer, ms)
  })
}

/** Returns true when a changed path belongs to build output, staging, caches, or test artifacts. */
export function isIgnoredWatchPath(changed: string, outDirAbs: string): boolean {
  const normalized = resolve(changed)
  if (normalized === outDirAbs || normalized.startsWith(`${outDirAbs}/`)) return true
  const segments = normalized.split('/')
  return segments.some(
    (segment) =>
      segment === '.cache' ||
      segment === 'test-results' ||
      segment === 'playwright-report' ||
      segment === 'node_modules' ||
      segment === '.git' ||
      /^\..*-cache$/.test(segment) ||
      /^\.dist-(?:staging|backup)-/.test(segment),
  )
}

interface ResolvedAsset {
  filePath: string
  needsTrailingSlashRedirect: boolean
}

async function resolveAssetPath(outDir: string, relPath: string): Promise<ResolvedAsset | null> {
  let decoded: string
  try {
    decoded = decodeURIComponent(relPath).replace(/^\/+/, '')
  } catch (_error) {
    return null
  }
  const candidate = resolve(outDir, decoded)
  const root = resolve(outDir)
  if (candidate !== root && !candidate.startsWith(`${root}/`)) return null
  const missingSlash = decoded.length > 0 && !relPath.endsWith('/')
  try {
    const info = await stat(candidate)
    if (info.isFile()) return { filePath: candidate, needsTrailingSlashRedirect: false }
    if (info.isDirectory()) {
      const indexFile = join(candidate, 'index.html')
      if (existsSync(indexFile)) {
        return { filePath: indexFile, needsTrailingSlashRedirect: missingSlash }
      }
    }
  } catch (_error) {
    // Missing direct path or concurrent dist/ swap: try clean-URL index.html fallback below.
  }
  const cleanIndex = resolve(outDir, decoded, 'index.html')
  if (cleanIndex.startsWith(`${root}/`) && existsSync(cleanIndex)) {
    return { filePath: cleanIndex, needsTrailingSlashRedirect: missingSlash }
  }
  return null
}

async function readAssetWithSwapRetry(
  serveRoot: string,
  relPath: string,
): Promise<
  | { kind: 'redirect' }
  | { kind: 'file'; filePath: string; body: Buffer }
  | { kind: 'not-found'; body?: Buffer }
  | { kind: 'rebuilding' }
> {
  for (let attempt = 0; attempt < SWAP_RETRY_ATTEMPTS; attempt++) {
    const resolved = await resolveAssetPath(serveRoot, relPath)
    if (resolved) {
      if (resolved.needsTrailingSlashRedirect) return { kind: 'redirect' }
      try {
        const body = await readFile(resolved.filePath)
        return { kind: 'file', filePath: resolved.filePath, body }
      } catch (error) {
        if (isTransientFsError(error) && attempt + 1 < SWAP_RETRY_ATTEMPTS) {
          await sleep(SWAP_RETRY_DELAY_MS)
          continue
        }
        if (isTransientFsError(error)) return { kind: 'rebuilding' }
        throw error
      }
    }
    if (!existsSync(serveRoot)) {
      if (attempt + 1 < SWAP_RETRY_ATTEMPTS) {
        await sleep(SWAP_RETRY_DELAY_MS)
        continue
      }
      return { kind: 'rebuilding' }
    }
    const notFoundPath = join(serveRoot, '404.html')
    if (existsSync(notFoundPath)) {
      try {
        const body = await readFile(notFoundPath)
        return { kind: 'not-found', body }
      } catch (error) {
        if (isTransientFsError(error) && attempt + 1 < SWAP_RETRY_ATTEMPTS) {
          await sleep(SWAP_RETRY_DELAY_MS)
          continue
        }
        if (isTransientFsError(error)) return { kind: 'rebuilding' }
        throw error
      }
    }
    return { kind: 'not-found' }
  }
  return { kind: 'rebuilding' }
}

/** Create the local static preview HTTP server with canonical trailing-slash redirects. */
export function createStaticPreviewServer(site: SiteConfig): Server {
  const baseNoTrail = site.basePath === '/' ? '' : site.basePath.replace(/\/$/, '')
  const serveRoot = resolveMountedDir(site.outDir, site.basePath, site.mountBasePath)

  return createServer((req: IncomingMessage, res: ServerResponse) => {
    const rawUrl = req.url ?? '/'
    const queryIdx = rawUrl.indexOf('?')
    const querySuffix = queryIdx === -1 ? '' : rawUrl.slice(queryIdx)
    let urlPath = queryIdx === -1 ? rawUrl : rawUrl.slice(0, queryIdx)
    try {
      urlPath = new URL(rawUrl, 'http://127.0.0.1').pathname
    } catch (_error) {
      // Keep raw pathname fallback when req.url is not parseable as a URL path.
    }
    if (baseNoTrail && urlPath === baseNoTrail) {
      res.writeHead(301, { Location: `${site.basePath}${querySuffix}` })
      res.end()
      return
    }
    if (baseNoTrail && !urlPath.startsWith(site.basePath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('Not Found')
      return
    }
    const relPath = baseNoTrail ? urlPath.slice(site.basePath.length) : urlPath
    readAssetWithSwapRetry(serveRoot, relPath)
      .then((outcome) => {
        if (outcome.kind === 'redirect') {
          res.writeHead(301, { Location: `${urlPath}/${querySuffix}` })
          res.end()
          return
        }
        if (outcome.kind === 'file') {
          const mime =
            MIME_TYPES[extname(outcome.filePath).toLowerCase()] ?? 'application/octet-stream'
          res.writeHead(200, { 'Content-Type': mime })
          res.end(outcome.body)
          return
        }
        if (outcome.kind === 'rebuilding') {
          res.writeHead(503, {
            'Content-Type': 'text/plain; charset=utf-8',
            'Retry-After': '1',
          })
          res.end('Site build in progress; please retry.')
          return
        }
        if (outcome.body) {
          res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' })
          res.end(outcome.body)
          return
        }
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
        res.end('Not Found')
      })
      .catch((error: unknown) => {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' })
        res.end(error instanceof Error ? error.message : 'Internal Server Error')
      })
  })
}

async function main(): Promise<void> {
  const noWatch = process.argv.includes('--no-watch')
  const site = resolveSiteConfig()

  let shuttingDown = false
  let rebuildTimer: ReturnType<typeof setTimeout> | null = null
  let building = false
  let pendingRebuild = false
  let activeBuildPromise: Promise<unknown> | null = null
  let server: Server | null = null
  let serverStarted = false
  const watchers = new Set<FSWatcher>()

  const trackBuild = <T>(promise: Promise<T>): Promise<T> => {
    const tracked = promise.finally(() => {
      if (activeBuildPromise === tracked) {
        activeBuildPromise = null
      }
    })
    activeBuildPromise = tracked
    return tracked
  }

  const closeServerGracefully = (activeServer: Server): Promise<void> =>
    new Promise((resolveClose) => {
      let finished = false
      const finish = (): void => {
        if (finished) return
        finished = true
        clearTimeout(forceCloseTimer)
        resolveClose()
      }
      activeServer.close(() => {
        finish()
      })
      activeServer.closeIdleConnections?.()
      const forceCloseTimer = setTimeout(() => {
        activeServer.closeAllConnections?.()
        finish()
      }, 250)
      forceCloseTimer.unref()
    })

  const BUILD_SHUTDOWN_DRAIN_MS = 6_000

  const waitForActiveBuild = async (): Promise<void> => {
    const inFlight = activeBuildPromise
    if (!inFlight) return
    // Let an in-flight build/staging publication settle or roll back cleanly
    // before exiting, bounded by a 6s build-drain deadline (aligned with preview supervision).
    let deadlineTimer: ReturnType<typeof setTimeout> | null = null
    await Promise.race([
      inFlight.catch(() => undefined),
      new Promise<void>((resolveDeadline) => {
        deadlineTimer = setTimeout(resolveDeadline, BUILD_SHUTDOWN_DRAIN_MS)
        deadlineTimer.unref()
      }),
    ])
    if (deadlineTimer) clearTimeout(deadlineTimer)
  }

  const shutdown = (): void => {
    if (shuttingDown) return
    shuttingDown = true
    pendingRebuild = false
    if (rebuildTimer) {
      clearTimeout(rebuildTimer)
      rebuildTimer = null
    }
    for (const watcher of watchers) {
      try {
        watcher.close()
      } catch (_closeErr) {
        // Ignore close errors during shutdown.
      }
    }
    watchers.clear()

    const activeServer = server
    const serverClosed =
      activeServer && serverStarted ? closeServerGracefully(activeServer) : Promise.resolve()

    void Promise.all([serverClosed, waitForActiveBuild()]).finally(() => {
      process.exit(0)
    })
  }

  // Register idempotent shutdown handlers before the initial build starts so signals
  // arriving during buildSite() or with open keep-alive sockets always drain cleanly.
  process.on('SIGTERM', shutdown)
  process.on('SIGINT', shutdown)

  if (!noWatch || !existsSync(site.outDir)) {
    await trackBuild(buildSite({}, siteHooks))
  }
  if (shuttingDown) return

  const runSerializedRebuild = async (): Promise<void> => {
    if (shuttingDown) return
    if (building) {
      pendingRebuild = true
      return
    }
    building = true
    try {
      const s = await trackBuild(buildSite({}, siteHooks))
      if (!shuttingDown) {
        console.log(`[rebuild] ${s.fileCount} files (${s.postCount} posts)`)
      }
    } catch (err: unknown) {
      if (!shuttingDown) {
        console.error('[rebuild failed]', err instanceof Error ? err.message : String(err))
      }
    } finally {
      building = false
      if (pendingRebuild && !shuttingDown) {
        pendingRebuild = false
        void runSerializedRebuild()
      }
    }
  }

  const scheduleRebuild = (): void => {
    if (shuttingDown) return
    if (rebuildTimer) clearTimeout(rebuildTimer)
    rebuildTimer = setTimeout(() => {
      rebuildTimer = null
      if (shuttingDown) return
      void runSerializedRebuild()
    }, 120)
  }

  const attachDirectoryWatcher = (dir: string, outDirAbs: string): void => {
    if (shuttingDown || !existsSync(dir)) return
    const watchedRoot = resolve(dir)
    try {
      const watcher = watch(dir, { recursive: true }, (_event, filename) => {
        if (shuttingDown) return
        if (filename) {
          const changed = resolve(watchedRoot, String(filename))
          if (isIgnoredWatchPath(changed, outDirAbs)) {
            return
          }
        }
        scheduleRebuild()
      })
      watcher.on('error', (error: NodeJS.ErrnoException) => {
        // Watched directory disappeared or was atomically replaced: detach safely instead of crashing.
        watchers.delete(watcher)
        try {
          watcher.close()
        } catch (_closeErr) {
          // Ignore close failures on already-invalidated descriptors.
        }
        if (!shuttingDown && !isTransientFsError(error)) {
          console.warn(`[watch] ${dir}: ${error.message}`)
        }
      })
      watchers.add(watcher)
    } catch (error: unknown) {
      if (!shuttingDown && !isTransientFsError(error)) {
        console.warn(`[watch] skipped ${dir}: ${error instanceof Error ? error.message : String(error)}`)
      }
    }
  }

  if (!noWatch) {
    const outDirAbs = resolve(site.outDir)
    const extraDirs = siteHooks.watchDirs ? siteHooks.watchDirs(site) : []
    for (const dir of [...new Set([site.postsDir, site.publicDir, ...extraDirs])]) {
      attachDirectoryWatcher(dir, outDirAbs)
    }
  }

  if (shuttingDown) return

  const port = Number(process.env.PORT ?? 4173) || 4173
  const host = process.env.HOST ?? '127.0.0.1'
  server = createStaticPreviewServer(site)
  serverStarted = true

  server.listen(port, host, () => {
    if (shuttingDown) return
    console.log(`Serving ${site.outDir} at http://${host}:${port}${site.basePath}`)
  })
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  })
}
