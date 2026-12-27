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
 * rewriting `build.ts` or `dev.ts`.
 */
export const siteHooks: BuildSiteHooks = defineSiteHooks({})
