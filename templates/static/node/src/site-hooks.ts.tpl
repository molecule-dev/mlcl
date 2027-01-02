import {
  type BuildSiteHooks as EngineBuildSiteHooks,
  composeBuildSiteHooks,
  defineSiteHooks as defineEngineSiteHooks,
} from '@molecule/api-static-site'

import type { Post } from './content.js'

export type BuildSiteHooks = EngineBuildSiteHooks<Post>

export function defineSiteHooks(hooks: BuildSiteHooks = {}): BuildSiteHooks {
  return defineEngineSiteHooks<Post>(hooks)
}

export function composeSiteHooks(...layers: Array<BuildSiteHooks | undefined>): BuildSiteHooks {
  return composeBuildSiteHooks<Post>(...layers)
}

export { mergeBuildSiteHooks } from '@molecule/api-static-site'

/**
 * Project-level static site hooks composed with {@link composeSiteHooks}.
 *
 * - Transcripts: root defaults to `join(site.rootDir, 'transcripts')` with relative front-matter
 *   names (`transcripts: ['session.md']` or `'nested/session.md'`).
 * - Links: `published.href(relPath)` resolves emitted files only (`site.css`, `margin-notes.css`,
 *   JSON, Markdown, transcripts); HTML directory routes use `withBase(routes.postPath(slug), site.basePath)`.
 *   Annotated pages expose `page.links.transcripts` (`{ fileName, outputName, href, escapedHref }`).
 * - Drafts: `loadPosts()` omits `draft: true` via `readContentDirectory()`, and `buildSite()`
 *   re-filters `post.draft === true` before and after `enrichPosts()`.
 * - Isolated `env`: pass an explicit `env` map instead of mutating `process.env`.
 * - Asset ownership: emit `margin-notes.css`, conditional `margin-notes.js`, and manifests via
 *   `extraFiles`; assert emitted artifacts in `validateDist` (`@molecule/api-static-verify`
 *   allows `http://localhost:3000` in prose while rejecting localhost deployment URLs; if a
 *   strict `validateDist` policy forbids `localhost` in prose/feeds too, configure
 *   `StaticSiteLocalhostProsePolicy` as `{ mode: 'forbid', rejectError: /Loopback hostname/i }`
 *   in `src/__tests__/build.test.ts`).
 *
 * @example
 * ```ts
 * import { existsSync, readFileSync } from 'node:fs'
 * import { join } from 'node:path'
 *
 * import { withBase } from './site.js'
 * import { composeSiteHooks, defineSiteHooks } from './site-hooks.js'
 *
 * const baseHooks = defineSiteHooks({
 *   enrichPosts: (posts) => posts,
 *   extraFiles: ({ posts }) => ({ 'manifest.json': `${JSON.stringify({ count: posts.length })}\n` }),
 *   watchDirs: (site) => [join(site.rootDir, 'transcripts')],
 * })
 *
 * export const siteHooks = composeSiteHooks(baseHooks, {
 *   routes: { postPath: (slug) => `articles/${slug}/` },
 *   renderPost: async ({ site, post, routes, published, defaultRender }) => {
 *     const pageUrl = withBase(routes.postPath(post.slug), site.basePath)
 *     const manifestUrl = published.href('manifest.json')
 *     return `${await defaultRender()}<!-- ${pageUrl} ${manifestUrl ?? ''} -->`
 *   },
 *   validateDist: (emitRoot) => {
 *     const manifestPath = join(emitRoot, 'manifest.json')
 *     if (!existsSync(manifestPath)) throw new Error('Missing manifest.json')
 *     const parsed = JSON.parse(readFileSync(manifestPath, 'utf8')) as { count?: number }
 *     if (typeof parsed.count !== 'number') throw new Error('Invalid manifest.json')
 *   },
 * })
 * ```
 */
export const siteHooks: BuildSiteHooks = defineSiteHooks()
