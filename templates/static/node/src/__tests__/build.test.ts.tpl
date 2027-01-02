import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

{{#feature annotated-summaries}}
import { createFixtureSummarizer } from '@molecule/api-static-site/annotated'
import {
  type AnnotatedCacheRoundtripBuildContext,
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

const PUBLIC = { 'site.css': 'body { margin: 0; }\n' } as const
const SITE_URL = 'https://notes.example.com'
const fixtures = createStaticSiteFixtureManager({ prefix: 'static-node-', publicFiles: PUBLIC })

export function effectiveRoutes(): SiteRoutePolicy {
  return { ...DEFAULT_SITE_ROUTES, ...siteHooks.routes }
}

export function makeFixture(
  posts: Record<string, string>,
  options?: Omit<StaticSiteFixtureOptions, 'prefix'>,
): StaticSiteFixture {
  return fixtures.create(posts, options)
}

export function cleanupFixtures(): void {
  fixtures.cleanup()
}

/** Set `{ mode: 'forbid', rejectError: /Loopback hostname/i }` if `validateDist` bans localhost prose. */
const localhostProsePolicy: StaticSiteLocalhostProsePolicy = { mode: 'allow' }
/** Extra checks; use `assertAnnotatedSummaryCacheRoundtrip` for annotated sites. */
const publicationPolicies: readonly StaticSitePublicationPolicyCheck<Post>[] = []

const postHtml = (emitRoot: string, slug: string) =>
  join(emitRoot, effectiveRoutes().postPath(slug), 'index.html')

const md = (title: string, body: string, extra = '') =>
  `---\ntitle: ${title}\ndate: 2026-07-01\ndescription: ${title}.\ntags: [guides]${extra}\n---\n\n${body}\n`

const siteOpts = (f: StaticSiteFixture, outDir = f.outDir, basePath = '/') => ({
  rootDir: f.root,
  postsDir: f.postsDir,
  publicDir: f.publicDir,
  outDir,
  siteUrl: SITE_URL,
  basePath,
})

afterEach(() => cleanupFixtures())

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
    defaultPublicFiles: PUBLIC,
    stylesheetPath: 'site.css',
    createTestSecret: () => ['fix', randomBytes(12).toString('hex')].join('-'),
    localhostProsePolicy,
    publicationPolicies,
  },
)

describe('published JSON and artifact contracts', () => {
  it('writes posts.json, skips drafts, emits CSS and HTML', async () => {
    const f = makeFixture({
      'note.md': md('Note', 'Body.'),
      'draft.md': md('Draft', 'Draft.', '\ndraft: true'),
    })
    const { emitRoot } = await buildSite(siteOpts(f))
    const rows = JSON.parse(readFileSync(join(emitRoot, 'posts.json'), 'utf8')) as unknown[]
    expect(rows).toEqual([
      expect.objectContaining({
        slug: 'note',
        title: 'Note',
        date: '2026-07-01',
        tags: ['guides'],
        url: absoluteUrl(effectiveRoutes().postPath('note'), SITE_URL, '/'),
      }),
    ])
    expect(existsSync(join(emitRoot, 'site.css'))).toBe(true)
    expect(existsSync(postHtml(emitRoot, 'note'))).toBe(true)
    expect(existsSync(postHtml(emitRoot, 'draft'))).toBe(false)
  })
})
{{#feature annotated-summaries}}

describe('annotated cache roundtrip', () => {
  it('persists summaries and policy; fails without cache', async () => {
    const ai = 'Nodes flush logs across three isolated zones for durable quorum writes.'
    const shared = {
      routes: effectiveRoutes,
      posts: {
        'cached.md': md(
          'Cached',
          `Lead prose with eleven short words stays excluded under default policy.\n\n### Design\n\n${ai}`,
          '\ntranscripts: [s.md]',
        ),
      },
      extraFiles: {
        'transcripts/s.md': `# Codex conversation\nModel: fixture-v1\n\n## User\nExplain.\n\n## Assistant\n${ai}\n`,
      },
    }
    const sum = createFixtureSummarizer(['Nodes flush logs across zones.'], { model: 'fixture-v1' })
    const makeBuild =
      (drop = false) =>
      async (ctx: AnnotatedCacheRoundtripBuildContext) => {
        const cache =
          !ctx.online && drop ? join(ctx.fixture.root, 'missing.json') : ctx.cacheFilePath
        const summary = await buildSite(
          siteOpts(ctx.fixture, ctx.outDir, '/docs/'),
          createProjectSiteHooks({
            cacheFilePath: cache,
            env: ctx.env,
            summarizers: ctx.online ? [sum] : [],
            sectionPolicy: { headingLevel: [2, 3] },
            presentation: {
              kinds: [
                { id: 'summary', label: 'Summaries', defaultOn: true },
                { id: 'provenance', label: 'Provenance', defaultOn: false, panel: 'tap' },
              ],
            },
          }),
        )
        expect(readFileSync(postHtml(summary.emitRoot, 'cached'), 'utf8')).toContain(
          'data-mn-tap-kinds="provenance"',
        )
        return summary
      }
    const res = await assertAnnotatedSummaryCacheRoundtrip({
      ...shared,
      mixedExtraPosts: {
        'fresh.md': md(
          'Fresh',
          '## Scope\n\nCompaction thresholds, snapshots, and recovery checks across all active replicas.',
        ),
      },
      expectProvenanceInColdKeyless: true,
      assertZeroProviderCalls: () => expect(sum.calls).toHaveLength(1),
      buildAnnotatedSite: makeBuild(),
    })
    expect(res.warmKeyless[0]?.cachedSummaries).toBe(1)
    expect(res.coldKeyless[0]?.provenanceNoteCount).toBeGreaterThan(0)
    sum.reset()
    await expect(
      assertAnnotatedSummaryCacheRoundtrip({ ...shared, buildAnnotatedSite: makeBuild(true) }),
    ).rejects.toThrow(/warm-keyless.*recover/i)
  })
})
{{/feature}}
