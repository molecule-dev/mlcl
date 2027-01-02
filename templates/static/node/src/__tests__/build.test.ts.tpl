import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

{{#feature annotated-summaries}}
import { createFixtureSummarizer } from '@molecule/api-static-site/annotated'
import {
  assertAnnotatedSummaryCacheRoundtrip,
  createStaticSiteFixtureManager,
  registerStaticSiteConformanceSuite,
  type StaticSiteFixture,
  type StaticSiteFixtureOptions,
  type StaticSiteLocalhostProsePolicy,
  type StaticSitePublicationPolicyCheck,
} from '@molecule/api-static-site/testing'
{{/feature}}
{{^feature annotated-summaries}}
import {
  createStaticSiteFixtureManager,
  registerStaticSiteConformanceSuite,
  type StaticSiteFixture,
  type StaticSiteFixtureOptions,
  type StaticSiteLocalhostProsePolicy,
  type StaticSitePublicationPolicyCheck,
} from '@molecule/api-static-site/testing'
{{/feature}}

import { buildSite } from '../build.js'
import { loadPosts, type Post } from '../content.js'
import { DEFAULT_SITE_ROUTES, type SiteRoutePolicy } from '../render.js'
import { absoluteUrl, normalizeBasePath, withBase } from '../site.js'
{{#feature annotated-summaries}}
import {
  composeSiteHooks,
  createProjectSiteHooks,
  defineSiteHooks,
  siteHooks,
} from '../site-hooks.js'
{{/feature}}
{{^feature annotated-summaries}}
import { composeSiteHooks, defineSiteHooks, siteHooks } from '../site-hooks.js'
{{/feature}}

const DEFAULT_PUBLIC_FILES = { 'site.css': 'body { margin: 0; }\n' } as const

const fixtureManager = createStaticSiteFixtureManager({
  prefix: 'static-node-test-',
  publicFiles: DEFAULT_PUBLIC_FILES,
})

/** Active route policy combining defaults with project `siteHooks.routes`. */
export function effectiveRoutes(): SiteRoutePolicy {
  return { ...DEFAULT_SITE_ROUTES, ...siteHooks.routes }
}

/** Create a temporary static-site fixture removed after each test. */
export function makeFixture(
  posts: Record<string, string>,
  options?: Omit<StaticSiteFixtureOptions, 'prefix'>,
): StaticSiteFixture {
  return fixtureManager.create(posts, options)
}

/** Remove temporary directories created via {@link makeFixture}. */
export function cleanupFixtures(): void {
  fixtureManager.cleanup()
}

/** Set `{ mode: 'forbid', rejectError: /Loopback hostname/i }` if `validateDist` bans localhost prose. */
const localhostProsePolicy: StaticSiteLocalhostProsePolicy = { mode: 'allow' }

/** Extra publication checks; use `assertAnnotatedSummaryCacheRoundtrip` for annotated sites. */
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

describe('published JSON and artifact contracts', () => {
  it('writes typed posts.json, excludes drafts, and emits site.css and post HTML', async () => {
    const siteUrl = 'https://notes.example.com'
    const fixture = makeFixture({
      'published-note.md':
        '---\ntitle: Published Note\ndate: 2026-07-01\ndescription: Verified JSON.\ntags: [guides, notes]\n---\n\nBody.\n',
      'draft-note.md':
        '---\ntitle: Hidden Draft\ndate: 2026-07-02\ndescription: Draft.\ntags: [drafts]\ndraft: true\n---\n\nDraft.\n',
    })
    const summary = await buildSite({
      rootDir: fixture.root,
      postsDir: fixture.postsDir,
      publicDir: fixture.publicDir,
      outDir: fixture.outDir,
      siteUrl,
      basePath: '/',
    })
    const routes = effectiveRoutes()
    const rows = JSON.parse(readFileSync(join(summary.emitRoot, 'posts.json'), 'utf8')) as unknown[]
    expect(Array.isArray(rows)).toBe(true)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      slug: 'published-note',
      title: 'Published Note',
      date: '2026-07-01',
      description: 'Verified JSON.',
      tags: ['guides', 'notes'],
      url: absoluteUrl(routes.postPath('published-note'), siteUrl, '/'),
    })
    const htmlPath = (slug: string): string =>
      join(
        summary.emitRoot,
        ...routes
          .postPath(slug)
          .replace(/^\/+|\/+$/g, '')
          .split('/'),
        'index.html',
      )
    expect(existsSync(join(summary.emitRoot, 'site.css'))).toBe(true)
    expect(existsSync(htmlPath('published-note'))).toBe(true)
    expect(existsSync(htmlPath('draft-note'))).toBe(false)
  })
})
{{#feature annotated-summaries}}

describe('annotated cache roundtrip', () => {
  it('persists summaries across online, warm, mixed, and cold builds', async () => {
    let keylessCalls = 0
    const res = await assertAnnotatedSummaryCacheRoundtrip({
      routes: effectiveRoutes,
      posts: {
        'cache-note.md':
          '---\ntitle: Cache\ndate: 2026-07-03\ndescription: Cache.\ntags: [cache]\n---\n\n## Design\n\nNodes flush write-ahead logs across three zones for durable quorum writes and startup checks.\n',
      },
      mixedExtraPosts: {
        'fresh-note.md':
          '---\ntitle: Fresh\ndate: 2026-07-04\ndescription: Fresh.\ntags: [cache]\n---\n\n## Scope\n\nCompaction thresholds, snapshot shipping, and recovery guarantees across active replicas.\n',
      },
      assertZeroProviderCalls: () => expect(keylessCalls).toBe(0),
      buildAnnotatedSite: async ({ fixture: f, outDir, cacheFilePath, env, online }) => {
        const base = createFixtureSummarizer(['Nodes flush logs across three zones for quorum.'], {
          model: 'fixture-v1',
        })
        const tracked = {
          ...base,
          summarize: async (input: Parameters<typeof base.summarize>[0]) => {
            if (!online) keylessCalls += 1
            return base.summarize(input)
          },
        }
        return buildSite(
          {
            rootDir: f.root,
            postsDir: f.postsDir,
            publicDir: f.publicDir,
            outDir,
            siteUrl: 'https://notes.example.com',
            basePath: '/docs/',
          },
          createProjectSiteHooks({ cacheFilePath, env, summarizers: online ? [tracked] : [] }),
        )
      },
    })
    expect(res.cacheEntryCount).toBeGreaterThanOrEqual(1)
    expect(res.onlineSeed[0]?.availableSummaries).toBe(1)
    expect(res.warmKeyless[0]?.cachedSummaries).toBe(1)
    expect(res.coldKeyless[0]?.availableSummaries).toBe(0)
  })
})
{{/feature}}
