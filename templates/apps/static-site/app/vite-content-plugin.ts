import { join } from 'node:path'

import type { Plugin, ViteDevServer } from 'vite'

import { CONTENT_DIR, loadSiteContent, toClientContent } from './src/content-loader.js'

export {
  CONTENT_DIR,
  DEMO_FIELD,
  loadSiteContent,
  type Post,
  type PostHeading,
  type SiteContent,
  toClientContent,
} from './src/content-loader.js'

/** The module id the app imports the content from. */
export const VIRTUAL_ID = 'virtual:site-content'
const RESOLVED_ID = String.fromCharCode(0) + VIRTUAL_ID

/**
 * Serves `virtual:site-content` from `content/posts`, rebuilding it whenever
 * a post is added, edited or removed while the dev server runs.
 *
 * Prerender and SSR builds receive the full `SiteContent` (including raw
 * markdown for `/<slug>.md`); browser client bundles receive `toClientContent()`
 * so raw sources never bloat client JavaScript.
 */
export function contentPlugin(): Plugin {
  let root = process.cwd()
  return {
    name: 'molecule-site-content',
    configResolved(config) {
      root = config.root
    },
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : undefined
    },
    async load(id, options) {
      if (id !== RESOLVED_ID) return undefined
      const content = await loadSiteContent(root)
      const payload = options?.ssr ? content : toClientContent(content)
      return `export default ${JSON.stringify(payload)}`
    },
    configureServer(server: ViteDevServer) {
      const dir = join(root, CONTENT_DIR)
      server.watcher.add(dir)
      const onChange = (file: string): void => {
        if (!file.startsWith(dir)) return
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
