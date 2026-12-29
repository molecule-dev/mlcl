import type { BuildSiteHooks } from './build.js'

/**
 * Identity helper for authoring typed project-level {@link BuildSiteHooks}.
 * Partial hooks passed to `buildSite(overrides, partialHooks)` merge onto {@link siteHooks}
 * via `mergeBuildSiteHooks()` so programmatic, CLI, and dev builds share identical defaults.
 */
export function defineSiteHooks(hooks: BuildSiteHooks = {}): BuildSiteHooks {
  return hooks
}

/**
 * Project-level static build hooks applied automatically by CLI builds (`src/build.ts`),
 * dev server rebuilds (`src/dev.ts`), and programmatic `buildSite()` calls.
 * Customize URLs (`routes`), augment posts (`enrichPosts`), override post rendering
 * (`renderPost`), emit extra generated files (`extraFiles`), watch additional input
 * directories (`watchDirs`), or validate staged output (`validateDist`) without
 * editing `src/build.ts` or `src/dev.ts`.
 *
 * @example
 * ```ts
 * import { existsSync } from 'node:fs'
 * import { join } from 'node:path'
 *
 * import { defineSiteHooks } from './site-hooks.js'
 *
 * export const siteHooks = defineSiteHooks({
 *   enrichPosts: (posts) => posts.map((post) => ({ ...post, title: post.title.trim() })),
 *   renderPost: ({ defaultRender }) => defaultRender(),
 *   extraFiles: ({ posts }) => ({
 *     'manifest.json': JSON.stringify({ count: posts.length }, null, 2) + '\n',
 *   }),
 *   watchDirs: (site) => [join(site.rootDir, 'data')],
 *   validateDist: (stagingDir) => {
 *     if (!existsSync(join(stagingDir, 'index.html'))) {
 *       throw new Error('Missing index.html in staged output')
 *     }
 *   },
 * })
 * ```
 */
export const siteHooks: BuildSiteHooks = defineSiteHooks({})
