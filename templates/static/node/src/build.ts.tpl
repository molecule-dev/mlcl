import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  buildSite as runBuildSite,
  type BuildSiteHooks as EngineBuildSiteHooks,
  type BuildSummary,
  mergeBuildSiteHooks,
} from '@molecule/api-static-site'

import { loadPosts, type Post } from './content.js'
import * as render from './render.js'
import { SITE_DEFAULTS, type SiteConfigOverrides } from './site.js'
import { siteHooks } from './site-hooks.js'

export type BuildSiteHooks = EngineBuildSiteHooks<Post>

export {
  type BuildSummary,
  composeBuildSiteHooks,
  mergeBuildSiteHooks,
  type PublishedSiteAssets,
  verifyStagedOutput,
  type VerifyStagedOutputOptions,
} from '@molecule/api-static-site'

export function buildSite(
  overrides: SiteConfigOverrides = {},
  hooks?: BuildSiteHooks,
): Promise<BuildSummary> {
  return runBuildSite<Post>({
    site: { ...SITE_DEFAULTS, ...overrides },
    hooks: mergeBuildSiteHooks(siteHooks, hooks),
    loadPosts: (site) => loadPosts(site.postsDir, { basePath: site.basePath }),
    defaultSiteJs: render.DEFAULT_SITE_JS,
    render: {
      homePage: render.renderHomePage,
      postPage: render.renderPostPage,
      tagsPage: render.renderTagsPage,
      tagPage: render.renderTagPage,
      aboutPage: render.renderAboutPage,
      notFoundPage: render.renderNotFoundPage,
    },
  })
}

const argv1 = process.argv[1]
const isMain = argv1 !== undefined && resolve(fileURLToPath(import.meta.url)) === resolve(argv1)
if (isMain) {
  buildSite()
    .then((summary) =>
      console.log(
        `Built ${summary.fileCount} files (${summary.postCount} posts, ${summary.tagCount} tags) -> ${summary.outDir}`,
      ),
    )
    .catch((error: unknown) => {
      console.error(error instanceof Error ? error.message : error)
      process.exitCode = 1
    })
}
