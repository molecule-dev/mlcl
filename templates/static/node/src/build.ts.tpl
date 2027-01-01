import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { buildSite as run, type BuildSiteHooks as H, type BuildSummary, mergeBuildSiteHooks } from '@molecule/api-static-site'

import { loadPosts, type Post } from './content.js'
import * as v from './render.js'
import { SITE_DEFAULTS, type SiteConfigOverrides } from './site.js'
import { siteHooks } from './site-hooks.js'

export type BuildSiteHooks = H<Post>
export { type BuildSummary, composeBuildSiteHooks, mergeBuildSiteHooks, type PublishedSiteAssets, verifyStagedOutput, type VerifyStagedOutputOptions } from '@molecule/api-static-site'

export const buildSite = (o: SiteConfigOverrides = {}, hooks?: BuildSiteHooks): Promise<BuildSummary> =>
  run<Post>({
    site: { ...SITE_DEFAULTS, ...o }, hooks: mergeBuildSiteHooks(siteHooks, hooks),
    loadPosts: (s) => loadPosts(s.postsDir, { basePath: s.basePath }), defaultSiteJs: v.DEFAULT_SITE_JS,
    render: { homePage: v.renderHomePage, postPage: v.renderPostPage, tagsPage: v.renderTagsPage, tagPage: v.renderTagPage, aboutPage: v.renderAboutPage, notFoundPage: v.renderNotFoundPage },
  })

const argv1 = process.argv[1]
const isMain = argv1 !== undefined && resolve(fileURLToPath(import.meta.url)) === resolve(argv1)
if (isMain) {
  buildSite()
    .then((s) => console.log(`Built ${s.fileCount} files (${s.postCount} posts, ${s.tagCount} tags) -> ${s.outDir}`))
    .catch((e: unknown) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1 })
}
