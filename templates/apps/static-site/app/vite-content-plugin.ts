import { join } from 'node:path'

import type { Plugin, ViteDevServer } from 'vite'

import {
  CONTENT_DIR,
  loadSiteContent,
  type SiteContent,
  toClientContent,
} from './src/content-loader.js'

export {
  type ClientPost,
  type ClientSiteContent,
  CONTENT_DIR,
  createSiteBuilder,
  DEMO_FIELD,
  loadSiteContent,
  type Post,
  type PostHeading,
  type SiteBuildContext,
  type SiteBuilderOptions,
  type SiteContent,
  toClientContent,
} from './src/content-loader.js'

/** The module id the app imports the content from. */
export const VIRTUAL_ID = 'virtual:site-content'
const RESOLVED_ID = String.fromCharCode(0) + VIRTUAL_ID

// Process-scoped build cache keyed by root so prerender's back-to-back client
// and SSR builds share a single content load instead of repeating build work.
const buildCache = new Map<string, Promise<SiteContent>>()

/** Clears the in-process build cache (called on dev file changes and tests). */
export function resetSiteContentCache(root?: string): void {
  if (root) buildCache.delete(root)
  else buildCache.clear()
}

/**
 * Serves `virtual:site-content` from `content/posts`, rebuilding it whenever
 * a post is added, edited or removed while the dev server runs.
 *
 * Prerender and SSR builds receive the full `SiteContent` (including raw
 * markdown for `/<slug>.md`); browser client bundles receive `toClientContent()`
 * so raw sources never bloat client JavaScript.
 */
export function contentPlugin(options?: { env?: Record<string, string | undefined> }): Plugin {
  let root = process.cwd()
  let isBuild = false
  return {
    name: 'molecule-site-content',
    configResolved(config) {
      root = config.root
      isBuild = config.command === 'build'
    },
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : undefined
    },
    async load(id, loadOptions) {
      if (id !== RESOLVED_ID) return undefined
      const loaderOptions = {
        mode: isBuild ? ('build' as const) : ('dev' as const),
        env: options?.env ?? process.env,
      }
      let contentPromise: Promise<SiteContent>
      if (isBuild) {
        contentPromise = buildCache.get(root) ?? loadSiteContent(root, loaderOptions)
        buildCache.set(root, contentPromise)
      } else {
        contentPromise = loadSiteContent(root, loaderOptions)
      }
      const content = await contentPromise
      const payload = loadOptions?.ssr ? content : toClientContent(content)
      return `export default ${JSON.stringify(payload)}`
    },
    configureServer(server: ViteDevServer) {
      const dir = join(root, CONTENT_DIR)
      server.watcher.add(dir)
      const onChange = (file: string): void => {
        if (!file.startsWith(dir)) return
        resetSiteContentCache(root)
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID)
        if (mod) server.moduleGraph.invalidateModule(mod)
        server.hot.send({ type: 'full-reload', path: '*' })
      }
      server.watcher.on('add', onChange)
      server.watcher.on('change', onChange)
      server.watcher.on('unlink', onChange)
    },
  }
}
