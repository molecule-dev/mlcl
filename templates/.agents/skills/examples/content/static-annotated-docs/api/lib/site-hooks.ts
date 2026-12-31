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
  createAnnotatedAssetTags,
  createAnnotatedSiteHooks,
  createTranscriptHref,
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
