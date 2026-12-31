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
 * Project hooks merged by `src/build.ts` (`watchDirs` also read by `src/dev.ts`).
 * Put cross-post/async enrichment (summaries, attribution) in `enrichPosts`, generated outputs in
 * `extraFiles`, and extra inputs in `watchDirs`. `@molecule/api-static-verify` checks staged
 * deployment URLs (`href`/`src`/`canonical`), links, assets, symlinks, and secrets while allowing
 * prose/code mentioning `http://localhost:3000` (avoid blanket `localhost` bans in `validateDist`).
 *
 * @example
 * ```ts
 * import { existsSync } from 'node:fs'
 * import { join } from 'node:path'
 * import { defineSiteHooks } from './site-hooks.js'
 * export const siteHooks = defineSiteHooks({
 *   routes: { postPath: (s) => `articles/${encodeURIComponent(s)}/` },
 *   enrichPosts: async (posts) => Promise.all(posts.map((p) => Promise.resolve({ ...p, title: p.title.trim() }))),
 *   renderPost: ({ defaultRender }) => defaultRender(),
 *   extraFiles: ({ posts }) => ({ 'meta.json': `${JSON.stringify({ n: posts.length })}\n` }),
 *   watchDirs: (s) => [join(s.rootDir, 'data')],
 *   validateDist: (d) => { if (!existsSync(join(d, 'index.html'))) throw new Error('Missing index.html') },
 * })
 * ```
 */
export const siteHooks: BuildSiteHooks = defineSiteHooks({})
