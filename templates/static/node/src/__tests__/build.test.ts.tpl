import { randomBytes } from 'node:crypto'

import {
  createStaticSiteFixtureManager,
  registerStaticSiteConformanceSuite,
  type StaticSiteFixture,
  type StaticSiteFixtureOptions,
  type StaticSiteLocalhostProsePolicy,
  type StaticSitePublicationPolicyCheck,
} from '@molecule/api-static-site/testing'
import { afterEach, describe, it } from 'vitest'

import { buildSite } from '../build.js'
import { loadPosts, type Post } from '../content.js'
import { DEFAULT_SITE_ROUTES, type SiteRoutePolicy } from '../render.js'
import { absoluteUrl, normalizeBasePath, withBase } from '../site.js'
import { composeSiteHooks, defineSiteHooks, siteHooks } from '../site-hooks.js'

const DEFAULT_PUBLIC_FILES = {
  'site.css': 'body { margin: 0; }\n',
} as const

const fixtureManager = createStaticSiteFixtureManager({
  prefix: 'static-node-test-',
  publicFiles: DEFAULT_PUBLIC_FILES,
})

/** Active route policy combining engine defaults with any project `siteHooks.routes` overrides. */
export function effectiveRoutes(): SiteRoutePolicy {
  return { ...DEFAULT_SITE_ROUTES, ...siteHooks.routes }
}

/**
 * Create an isolated temporary static-site fixture (`root`, `postsDir`, `publicDir`, `outDir`)
 * automatically removed after each test. Reuse from additional project test files.
 */
export function makeFixture(
  posts: Record<string, string>,
  options?: Omit<StaticSiteFixtureOptions, 'prefix'>,
): StaticSiteFixture {
  return fixtureManager.create(posts, options)
}

/** Remove any temporary directories created via {@link makeFixture}. */
export function cleanupFixtures(): void {
  fixtureManager.cleanup()
}

/**
 * Engine verification allows `http://localhost:3000` in technical prose while rejecting localhost
 * deployment URLs. If your project's `validateDist` intentionally forbids localhost or loopback
 * mentions in prose or feeds, set `{ mode: 'forbid', rejectError: /Loopback hostname/i }`
 * (matching your validator error) so both your strict hook and isolated engine checks run.
 */
const localhostProsePolicy: StaticSiteLocalhostProsePolicy = { mode: 'allow' }

/** Add project-specific publication rules here without weakening core engine safety checks. */
const publicationPolicies: readonly StaticSitePublicationPolicyCheck<Post>[] = []

afterEach(() => {
  cleanupFixtures()
})

registerStaticSiteConformanceSuite(
  { describe, it },
  {
    buildSite,
    loadPosts,
    routes: effectiveRoutes,
    siteHooks,
    defineSiteHooks,
    composeSiteHooks,
    normalizeBasePath,
    withBase,
    absoluteUrl,
    defaultPublicFiles: DEFAULT_PUBLIC_FILES,
    stylesheetPath: 'site.css',
    createTestSecret: () => ['fixture', 'leak', randomBytes(12).toString('hex')].join('-'),
    localhostProsePolicy,
    publicationPolicies,
  },
)
