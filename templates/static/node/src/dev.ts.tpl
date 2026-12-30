import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { startStaticDevServer } from '@molecule/api-static-site/dev'

import { buildSite } from './build.js'
import { resolveSiteConfig } from './site.js'
import { siteHooks } from './site-hooks.js'

export { createStaticPreviewServer, isIgnoredWatchPath } from '@molecule/api-static-site/dev'

async function main(): Promise<void> {
  const watch = !process.argv.includes('--no-watch')
  const site = resolveSiteConfig()
  const srv = await startStaticDevServer({
    site,
    host: process.env.HOST ?? '127.0.0.1',
    watch,
    watchDirs: [site.postsDir, site.publicDir, ...(siteHooks.watchDirs?.(site) ?? [])],
    liveReload: watch,
    build: () => buildSite({}, siteHooks),
    onRebuild: (s) => console.log(`[rebuild] ${s.fileCount} files (${s.postCount} posts)`),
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
