import {
  type BuildSiteHooks as EngineBuildSiteHooks,
  composeBuildSiteHooks,
  defineSiteHooks as defineEngineSiteHooks,
} from '@molecule/api-static-site'
{{#feature annotated-summaries}}
import {
  type AnnotatedSiteHooksOptions,
  createAnnotatedSiteHooks,
  type DocumentSectionPolicy,
  resolveAnnotatedPageRender,
} from '@molecule/api-static-site/annotated'
import { escapeHtml } from '@molecule/app-markdown-marked'
{{/feature}}

import type { Post } from './content.js'
{{#feature annotated-summaries}}
import { renderLayout } from './render.js'
{{/feature}}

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
 * - Annotated summaries & cache: keep persistent `cacheFilePath` (default `.cache/summaries.json`)
 *   in `createAnnotatedSiteHooks` across online and keyless (`summarizers: []`) builds; keys
 *   control only `summarizers` (never swap `cache` to `createMemorySummaryCache()` without keys).
 *   Verify roundtrips via `assertAnnotatedSummaryCacheRoundtrip` (`@molecule/api-static-site/testing`).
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
{{#feature annotated-summaries}}
export type ProjectSiteHooksOptions = Pick<
  AnnotatedSiteHooksOptions<Post>,
  | 'cacheFilePath'
  | 'env'
  | 'summarizers'
  | 'offline'
  | 'presentation'
  | 'sectionPolicy'
  | 'getDeclaredTranscripts'
  | 'transcriptsDir'
>

const DEFAULT_PROJECT_SECTION_POLICY: DocumentSectionPolicy = {
  minWords: 10,
  maxWords: 25,
  maxCharacters: 160,
  includeLead: false,
}

function mergeSectionPolicy(override?: DocumentSectionPolicy): DocumentSectionPolicy {
  if (!override) return DEFAULT_PROJECT_SECTION_POLICY
  const next: { -readonly [K in keyof DocumentSectionPolicy]: DocumentSectionPolicy[K] } = {
    ...DEFAULT_PROJECT_SECTION_POLICY,
  }
  for (const key of Object.keys(override) as Array<keyof DocumentSectionPolicy>) {
    const value = override[key]
    if (value !== undefined) {
      ;(next as Record<keyof DocumentSectionPolicy, unknown>)[key] = value
    }
  }
  return next
}

/** Build project-level annotated site hooks with optional cache, provider, policy, transcript, and presentation overrides. */
export function createProjectSiteHooks(options: ProjectSiteHooksOptions = {}): BuildSiteHooks {
  const {
    cacheFilePath,
    env,
    summarizers,
    offline,
    presentation,
    sectionPolicy,
    getDeclaredTranscripts,
    transcriptsDir,
  } = options
  const resolvedSectionPolicy: AnnotatedSiteHooksOptions<Post>['sectionPolicy'] =
    typeof sectionPolicy === 'function'
      ? (post, site) => mergeSectionPolicy(sectionPolicy(post, site))
      : mergeSectionPolicy(sectionPolicy)

  return composeSiteHooks(
    createAnnotatedSiteHooks<Post>({
      ...(cacheFilePath !== undefined ? { cacheFilePath } : {}),
      ...(env !== undefined ? { env } : {}),
      ...(summarizers !== undefined ? { summarizers } : {}),
      ...(offline !== undefined ? { offline } : {}),
      ...(presentation !== undefined ? { presentation } : {}),
      ...(getDeclaredTranscripts !== undefined ? { getDeclaredTranscripts } : {}),
      ...(transcriptsDir !== undefined ? { transcriptsDir } : {}),
      sectionPolicy: resolvedSectionPolicy,
      failurePolicy: 'throw-on-provider-error',
    }),
    {
      renderPost: ({ site, post, routes, published }) => {
        const page = resolveAnnotatedPageRender({ site, post, routes, published })
        return renderLayout({
          site,
          title: post.title,
          description: post.description,
          canonicalPath: routes.postPath(post.slug),
          published,
          headStyles: page.headStyles,
          bodyEndExtra: page.bodyEndExtra,
          body: `<article class="prose"><h1>${escapeHtml(post.title)}</h1>${page.switchesHtml}${page.bodyHtml}</article>`,
        })
      },
    },
  )
}

export const siteHooks: BuildSiteHooks = createProjectSiteHooks()
{{/feature}}
{{^feature annotated-summaries}}
export const siteHooks: BuildSiteHooks = defineSiteHooks()
{{/feature}}
