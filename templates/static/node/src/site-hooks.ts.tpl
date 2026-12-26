import type { BuildSiteHooks } from './build.js'

/**
 * Project-level static build hooks consumed by both `src/build.ts` and `src/dev.ts`.
 * Add `enrichPosts` (to augment parsed posts before rendering) or `extraFiles`
 * (to emit extra generated outputs such as JSON sidecars) without modifying `build.ts`.
 */
export const siteHooks: BuildSiteHooks = {}
