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

interface ResolvedAsset {
  filePath: string
  needsTrailingSlashRedirect: boolean
}

async function resolveAssetPath(outDir: string, relPath: string): Promise<ResolvedAsset | null> {
  const decoded = decodeURIComponent(relPath).replace(/^\/+/, '')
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
    // Missing direct path: try clean-URL index.html fallback below.
  }
  const cleanIndex = resolve(outDir, decoded, 'index.html')
  if (cleanIndex.startsWith(`${root}/`) && existsSync(cleanIndex)) {
    return { filePath: cleanIndex, needsTrailingSlashRedirect: missingSlash }
  }
  return null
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
    resolveAssetPath(serveRoot, relPath)
      .then(async (resolved) => {
        if (resolved) {
          if (resolved.needsTrailingSlashRedirect) {
            res.writeHead(301, { Location: `${urlPath}/${querySuffix}` })
            res.end()
            return
          }
          const body = await readFile(resolved.filePath)
          const mime =
            MIME_TYPES[extname(resolved.filePath).toLowerCase()] ?? 'application/octet-stream'
          res.writeHead(200, { 'Content-Type': mime })
          res.end(body)
          return
        }
        const notFoundPath = join(serveRoot, '404.html')
        if (existsSync(notFoundPath)) {
          const body = await readFile(notFoundPath)
          res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' })
          res.end(body)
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
  if (!noWatch || !existsSync(site.outDir)) {
    await buildSite({}, siteHooks)
  }

  let rebuildTimer: ReturnType<typeof setTimeout> | null = null
  let building = false
  let pendingRebuild = false

  const runSerializedRebuild = async (): Promise<void> => {
    if (building) {
      pendingRebuild = true
      return
    }
    building = true
    try {
      const s = await buildSite({}, siteHooks)
      console.log(`[rebuild] ${s.fileCount} files (${s.postCount} posts)`)
    } catch (err: unknown) {
      console.error('[rebuild failed]', err instanceof Error ? err.message : String(err))
    } finally {
      building = false
      if (pendingRebuild) {
        pendingRebuild = false
        void runSerializedRebuild()
      }
    }
  }

  const scheduleRebuild = (): void => {
    if (rebuildTimer) clearTimeout(rebuildTimer)
    rebuildTimer = setTimeout(() => {
      void runSerializedRebuild()
    }, 120)
  }

  const watchers: FSWatcher[] = []
  if (!noWatch) {
    const outDirAbs = resolve(site.outDir)
    const extraDirs = siteHooks.watchDirs ? siteHooks.watchDirs(site) : []
    for (const dir of [...new Set([site.postsDir, site.publicDir, ...extraDirs])]) {
      if (existsSync(dir)) {
        const watchedRoot = resolve(dir)
        watchers.push(
          watch(dir, { recursive: true }, (_event, filename) => {
            if (filename) {
              const changed = resolve(watchedRoot, String(filename))
              if (
                changed === outDirAbs ||
                changed.startsWith(`${outDirAbs}/`) ||
                /(?:^|\/)\.dist-(?:staging|backup)-/.test(changed)
              ) {
                return
              }
            }
            scheduleRebuild()
          }),
        )
      }
    }
  }

  const port = Number(process.env.PORT ?? 4173) || 4173
  const host = process.env.HOST ?? '127.0.0.1'
  const server = createStaticPreviewServer(site)

  server.listen(port, host, () => {
    console.log(`Serving ${site.outDir} at http://${host}:${port}${site.basePath}`)
  })

  const shutdown = (): void => {
    if (rebuildTimer) clearTimeout(rebuildTimer)
    for (const watcher of watchers) watcher.close()
    server.close(() => {
      process.exit(0)
    })
  }
  process.once('SIGTERM', shutdown)
  process.once('SIGINT', shutdown)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  })
}
