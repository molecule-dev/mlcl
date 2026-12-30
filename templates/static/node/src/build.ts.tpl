import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  buildSite as buildEngine,
  type BuildSummary,
  mergeBuildSiteHooks,
  verifyStagedOutput,
  type VerifyStagedOutputOptions,
} from '@molecule/api-static-site'

import { loadPosts, type Post } from './content.js'
import * as v from './render.js'
import { resolveSiteConfig, type SiteConfigOverrides } from './site.js'
import { type BuildSiteHooks, siteHooks } from './site-hooks.js'

export {
  type BuildSiteHooks,
  type BuildSummary,
  mergeBuildSiteHooks,
  verifyStagedOutput,
  type VerifyStagedOutputOptions,
}

export async function buildSite(
  overrides: SiteConfigOverrides = {},
  hooks?: BuildSiteHooks,
): Promise<BuildSummary> {
  const site = resolveSiteConfig(overrides)
  return buildEngine<Post>({
    site: { ...site, ...(overrides.env ? { env: overrides.env } : {}), loadDotEnv: false },
    hooks: mergeBuildSiteHooks(siteHooks, hooks),
    loadPosts: (s) => loadPosts(s.postsDir, { basePath: s.basePath }),
    defaultSiteJs: v.DEFAULT_SITE_JS,
    render: {
      homePage: v.renderHomePage,
      postPage: v.renderPostPage,
      tagsPage: v.renderTagsPage,
      tagPage: v.renderTagPage,
      aboutPage: v.renderAboutPage,
      notFoundPage: v.renderNotFoundPage,
    },
  })
}

const isMain =
  process.argv[1] !== undefined &&
  resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1])

if (isMain) {
  buildSite()
    .then((s) =>
      console.log(
        `Built ${s.fileCount} files (${s.postCount} posts, ${s.tagCount} tags) -> ${s.outDir}`,
      ),
    )
    .catch((e: unknown) => {
      console.error(e instanceof Error ? e.message : String(e))
      process.exitCode = 1
    })
}
