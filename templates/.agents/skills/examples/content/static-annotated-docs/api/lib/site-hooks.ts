import { type BuildSiteHooks, mergeBuildSiteHooks } from '@molecule/api-static-site'
import {
  type AnnotatablePost,
  type AnnotatedSiteHooksOptions,
  createAnnotatedAssetTags,
  createAnnotatedSiteHooks,
  createTranscriptHref,
} from '@molecule/api-static-site/annotated'
import { escapeHtml } from '@molecule/app-margin-notes-html'

export {
  type AnnotatablePost,
  type AnnotatedSiteHooksOptions,
  type BuildSiteHooks,
  createAnnotatedAssetTags,
  createAnnotatedSiteHooks,
  createTranscriptHref,
  mergeBuildSiteHooks,
}

/**
 * Compose package-owned annotated pipeline hooks (`enrichPosts`, `extraFiles`,
 * `watchDirs`) with project-specific hooks (`routes`, `renderPost`, `validateDist`)
 * so `src/content.ts` stays pure and hook layers chain cleanly.
 */
export function composeAnnotatedSiteHooks<TPost extends AnnotatablePost = AnnotatablePost>(
  annotatedOptions: AnnotatedSiteHooksOptions<TPost> = {},
  projectHooks?: BuildSiteHooks<TPost>,
): BuildSiteHooks<TPost> {
  return mergeBuildSiteHooks<TPost>(createAnnotatedSiteHooks<TPost>(annotatedOptions), projectHooks)
}

/**
 * Render safe HTML links to published transcript artifacts under a post
 * directory using `createTranscriptHref` (URL-encoded segment + HTML-escaped
 * attribute value).
 */
export function renderTranscriptLinks(
  site: { readonly basePath: string },
  postPath: string,
  artifacts: readonly { readonly outputName: string }[],
): string {
  if (artifacts.length === 0) return ''
  const items = artifacts.map((artifact) => {
    const href = createTranscriptHref(site.basePath, postPath, artifact.outputName)
    const label = escapeHtml(artifact.outputName)
    return `<li><a href="${href}">${label}</a></li>`
  })
  return `<ul>${items.join('')}</ul>`
}
