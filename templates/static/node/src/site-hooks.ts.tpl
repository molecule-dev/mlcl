import { type BuildSiteHooks as EngineHooks, defineSiteHooks as defineEngineHooks, mergeBuildSiteHooks } from '@molecule/api-static-site'

import type { Post } from './content.js'

export type BuildSiteHooks = EngineHooks<Post>
export function defineSiteHooks(h: BuildSiteHooks = {}): BuildSiteHooks { return defineEngineHooks<Post>(h) }
export function composeSiteHooks(...l: ReadonlyArray<BuildSiteHooks | undefined>): BuildSiteHooks {
  return l.reduce<BuildSiteHooks>((a, b) => mergeBuildSiteHooks(a, b), {})
}

/**
 * Merged by `src/build.ts` (`watchDirs` also read by `src/dev.ts`); chain via `composeSiteHooks`.
 * `@molecule/api-static-verify` checks URLs, links, assets, symlinks, and secrets while allowing
 * prose mentioning `http://localhost:3000` (never ban `localhost` in `validateDist`).
 *
 * @example
 * ```ts
 * import { existsSync } from 'node:fs'
 * import { join } from 'node:path'
 * import { composeSiteHooks, defineSiteHooks } from './site-hooks.js'
 * const base = defineSiteHooks({
 *   enrichPosts: async (posts) => Promise.all(posts.map((p) => Promise.resolve({ ...p, title: p.title.trim() }))),
 *   extraFiles: ({ posts }) => ({ 'meta.json': `${JSON.stringify({ n: posts.length })}\n` }),
 *   watchDirs: (s) => [join(s.rootDir, 'data')],
 * })
 * export const siteHooks = composeSiteHooks(base, {
 *   routes: { postPath: (s) => `articles/${encodeURIComponent(s)}/` },
 *   renderPost: ({ defaultRender }) => defaultRender(),
 *   validateDist: (d) => { if (!existsSync(join(d, 'index.html'))) throw new Error('Missing index.html') },
 * })
 * ```
 */
export const siteHooks: BuildSiteHooks = defineSiteHooks({})
