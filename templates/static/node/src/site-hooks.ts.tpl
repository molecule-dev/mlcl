import type { BuildSiteHooks } from './build.js'

/**
 * Project-level static build hooks consumed by both `src/build.ts` and `src/dev.ts`.
 * Customize URLs (`routes`), augment posts (`enrichPosts`), override post rendering
 * (`renderPost`), emit extra generated files (`extraFiles`), watch additional input
 * directories (`watchDirs`), or validate staged output (`validateDist`) without
 * rewriting `build.ts` or `dev.ts`.
 */
export const siteHooks: BuildSiteHooks = {}
