import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { startStaticDevServer } from '@molecule/api-static-site/dev'

import { buildSite } from './build.js'
import { resolveSiteConfig } from './site.js'
import { siteHooks } from './site-hooks.js'

export { createStaticPreviewServer, isIgnoredWatchPath } from '@molecule/api-static-site/dev'

function resolveBuildEntry(srcDir: string): string {
  const tsEntry = join(srcDir, 'build.ts')
  return existsSync(tsEntry) ? tsEntry : join(srcDir, 'build.js')
}

async function main(): Promise<void> {
  const watch = !process.argv.includes('--no-watch')
  const site = resolveSiteConfig()
  const srcDir = dirname(fileURLToPath(import.meta.url))
  const srv = await startStaticDevServer({
    site,
    host: process.env.HOST ?? '127.0.0.1',
    watch,
    watchDirs: [site.postsDir, site.publicDir, ...(siteHooks.watchDirs?.(site) ?? [])],
    codeWatchDirs: [srcDir],
    buildEntry: resolveBuildEntry(srcDir),
    liveReload: watch,
    build: () => buildSite(),
    onRebuild: (s) => {
      if (s && typeof s === 'object' && 'fileCount' in s && 'postCount' in s) {
        console.log(`[rebuild] ${s.fileCount} files (${s.postCount} posts)`)
      } else if (s && typeof s === 'object' && 'output' in s && typeof s.output === 'string' && s.output) {
        console.log(`[rebuild] ${s.output}`)
      } else {
        console.log('[rebuild] completed')
      }
    },
    onRebuildError: (e) => console.error('[rebuild failed]', e instanceof Error ? e.message : e),
  })
  console.log(`Serving ${site.outDir} at ${srv.url}`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : String(e))
    process.exitCode = 1
  })
}
