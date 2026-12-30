import {
  type BuildSiteHooks as EngineHooks,
  defineSiteHooks as defineEngineHooks,
} from '@molecule/api-static-site'

import type { Post } from './content.js'

export type BuildSiteHooks = EngineHooks<Post>

export function defineSiteHooks(hooks: BuildSiteHooks = {}): BuildSiteHooks {
  return defineEngineHooks<Post>(hooks)
}

/**
 * Project hooks merged by `src/build.ts` and `src/dev.ts`.
 *
 * @example
 * ```ts
 * import { existsSync } from 'node:fs'
 * import { join } from 'node:path'
 * import { defineSiteHooks } from './site-hooks.js'
 *
 * export const siteHooks = defineSiteHooks({
 *   enrichPosts: (posts) => posts.map((p) => ({ ...p, title: p.title.trim() })),
 *   renderPost: ({ defaultRender }) => defaultRender(),
 *   extraFiles: ({ posts }) => ({ 'manifest.json': `${JSON.stringify({ count: posts.length })}\n` }),
 *   watchDirs: (s) => [join(s.rootDir, 'data')],
 *   validateDist: (d) => {
 *     if (!existsSync(join(d, 'index.html'))) throw new Error('Missing index.html')
 *   },
 * })
 * ```
 */
export const siteHooks: BuildSiteHooks = defineSiteHooks({})
