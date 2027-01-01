import { type BuildSiteHooks as H, composeBuildSiteHooks, defineSiteHooks as def } from '@molecule/api-static-site'

import type { Post } from './content.js'

export type BuildSiteHooks = H<Post>
export function defineSiteHooks(h: BuildSiteHooks = {}): BuildSiteHooks { return def<Post>(h) }
export const composeSiteHooks = (...l: (BuildSiteHooks | undefined)[]): BuildSiteHooks => composeBuildSiteHooks<Post>(...l)
export { mergeBuildSiteHooks } from '@molecule/api-static-site'

/**
 * Chain via `composeSiteHooks`; `@molecule/api-static-verify` allows `http://localhost:3000` prose.
 * @example
 * ```ts
 * import { existsSync as ex } from 'node:fs'
 * import { composeSiteHooks, defineSiteHooks } from './site-hooks.js'
 * const b = defineSiteHooks({ enrichPosts: (p) => p, extraFiles: ({ posts: x }) => ({ 'm.json': `${x.length}` }), watchDirs: (s) => [`${s.rootDir}/data`] })
 * export const siteHooks = composeSiteHooks(b, { routes: { postPath: (s) => `a/${s}/` }, renderPost: ({ defaultRender: d }) => d(), validateDist: (d) => { if (!ex(`${d}/index.html`)) throw Error('x') } })
 * ```
 */
export const siteHooks: BuildSiteHooks = defineSiteHooks()
