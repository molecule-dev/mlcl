import {
  DEFAULT_SITE_ROUTES,
  type PublishedSiteAssets,
  type SiteRoutePolicy,
} from '@molecule/api-static-site'
import { escapeHtml } from '@molecule/app-markdown-marked'

import type { Post } from './content.js'
import { absoluteUrl, type SiteConfig, withBase } from './site.js'

export { DEFAULT_SITE_ROUTES, type PublishedSiteAssets, type SiteRoutePolicy }

type ActiveNav = 'home' | 'tags' | 'about'

export type PageAssetLinks = Record<'css' | 'js' | 'rss' | 'atom' | 'llms', string | undefined>

export interface PageShellOptions {
  site: SiteConfig
  title: string
  description: string
  canonicalPath: string
  activeNav?: ActiveNav
  published?: PublishedSiteAssets
  headStyles?: string
  headExtra?: string
  bodyEndExtra?: string
  body: string
}

export const DEFAULT_SITE_JS =
  "try{var t=localStorage.getItem('theme');if(t==='dark'||t==='light')document.documentElement.dataset.theme=t;}catch(e){}\n"

const wrapElement = (tag: string, className: string, content: string): string =>
  `<${tag} class="${className}">${content}</${tag}>`

const anchorLink = (href: string | undefined, label: string, className = ''): string =>
  href
    ? `<a${className ? ` class="${className}"` : ''} href="${escapeHtml(href)}">${escapeHtml(label)}</a>`
    : ''

const siteLink = (path: string, basePath: string, label: string, className = ''): string =>
  anchorLink(withBase(path, basePath), label, className)

const navElement = (className: string, ariaLabel: string, content: string): string =>
  `<nav class="${className}" aria-label="${ariaLabel}">${content}</nav>`

const renderTagList = (
  tags: readonly string[],
  basePath: string,
  routes: SiteRoutePolicy,
): string =>
  tags.length > 0
    ? wrapElement(
        'div',
        'tag-list',
        tags.map((tag) => siteLink(routes.tagPath(tag), basePath, `#${tag}`, 'tag-pill')).join(' '),
      )
    : ''

const renderPostMeta = (post: Post, extra = ''): string =>
  wrapElement(
    'p',
    'post-meta',
    `<time datetime="${escapeHtml(post.date)}">${escapeHtml(post.date)}</time><span>${post.readingMinutes} min read</span>${extra}`,
  )

const renderPostCards = (
  posts: readonly Post[],
  basePath: string,
  routes: SiteRoutePolicy,
): string =>
  posts
    .map((post) =>
      wrapElement(
        'article',
        'post-card',
        `${wrapElement('h2', 'post-card-title', siteLink(routes.postPath(post.slug), basePath, post.title))}${renderPostMeta(post)}${wrapElement('p', 'post-excerpt', escapeHtml(post.description))}${renderTagList(post.tags, basePath, routes)}`,
      ),
    )
    .join('\n')

export function resolvePageAssetLinks(
  site: Pick<SiteConfig, 'basePath'>,
  published?: PublishedSiteAssets,
): PageAssetLinks {
  const resolveAsset = (filePath: string): string | undefined =>
    published ? published.href(filePath) : withBase(filePath, site.basePath)
  return {
    css: resolveAsset('site.css'),
    js: resolveAsset('site.js'),
    rss: resolveAsset('rss.xml'),
    atom: resolveAsset('atom.xml'),
    llms: resolveAsset('llms.txt'),
  }
}

export function renderLayout(options: PageShellOptions): string {
  const { site } = options
  const { basePath } = site
  const assets = resolvePageAssetLinks(site, options.published)
  const navLink = (path: string, label: string, navKey: ActiveNav): string =>
    `<a href="${escapeHtml(withBase(path, basePath))}"${options.activeNav === navKey ? ' aria-current="page"' : ''}>${label}</a>`
  const feedLink = (href: string | undefined, feedLabel: string): string =>
    href
      ? `<link rel="alternate" type="application/${feedLabel.toLowerCase()}+xml" title="${escapeHtml(site.title)} ${feedLabel}" href="${escapeHtml(href)}" />\n`
      : ''
  const renderBand = (tag: 'header' | 'footer', content: string): string =>
    wrapElement(tag, `site-${tag}`, wrapElement('div', `container ${tag}-inner`, content))
  const pageTitle = options.title === site.title ? site.title : `${options.title} | ${site.title}`
  const canonicalUrl = absoluteUrl(options.canonicalPath, site.siteUrl, basePath)
  const stylesheetTag = assets.css
    ? `<link rel="stylesheet" href="${escapeHtml(assets.css)}" />\n`
    : ''
  const scriptTag = assets.js ? `<script src="${escapeHtml(assets.js)}" defer></script>\n` : ''
  const headerLinks = `${navLink('', 'Posts', 'home')}${navLink('tags/', 'Tags', 'tags')}${navLink('about/', 'About', 'about')}<button type="button" class="theme-toggle" data-theme-toggle aria-label="Toggle color theme">Theme</button>`
  const footerLinks = `${anchorLink(assets.rss, 'RSS')}${anchorLink(assets.atom, 'Atom')}${anchorLink(assets.llms, 'llms.txt')}`

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(pageTitle)}</title><meta name="description" content="${escapeHtml(options.description)}" />
<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
${feedLink(assets.rss, 'RSS')}${feedLink(assets.atom, 'Atom')}${options.headStyles ?? ''}
${stylesheetTag}${options.headExtra ?? ''}
${scriptTag}</head>
<body><a class="skip-link" href="#main">Skip to content</a>
${renderBand('header', `${siteLink('', basePath, site.title, 'site-brand')}${navElement('site-nav', 'Primary', headerLinks)}`)}
<main id="main" class="container main-content">${options.body}</main>
${renderBand('footer', `<span>${escapeHtml(site.title)}</span>${wrapElement('span', 'footer-links', footerLinks)}`)}
${options.bodyEndExtra ?? ''}</body></html>\n`
}

const renderShell = (
  site: SiteConfig,
  title: string,
  description: string,
  canonicalPath: string,
  body: string,
  activeNav?: ActiveNav,
  published?: PublishedSiteAssets,
): string => renderLayout({ site, title, description, canonicalPath, activeNav, published, body })

export function renderHomePage(
  site: SiteConfig,
  posts: readonly Post[],
  pageNumber: number,
  totalPages: number,
  routes: SiteRoutePolicy = DEFAULT_SITE_ROUTES,
  published?: PublishedSiteAssets,
): string {
  const { basePath } = site
  const pagerLink = (enabled: boolean, path: string, label: string): string =>
    enabled ? siteLink(path, basePath, label) : wrapElement('span', 'disabled', label)
  const listSection = posts.length
    ? wrapElement('section', 'post-list', renderPostCards(posts, basePath, routes))
    : wrapElement('p', 'empty-state', 'No posts published yet.')
  const pagination =
    totalPages > 1
      ? navElement(
          'pagination',
          'Pagination',
          `${pagerLink(pageNumber > 1, pageNumber === 2 ? '' : `page/${pageNumber - 1}/`, 'Newer posts')}<span>Page ${pageNumber} of ${totalPages}</span>${pagerLink(pageNumber < totalPages, `page/${pageNumber + 1}/`, 'Older posts')}`,
        )
      : ''
  const intro = wrapElement(
    'header',
    'page-intro',
    `<h1>${escapeHtml(site.title)}</h1><p>${escapeHtml(site.description)}</p>`,
  )
  return renderShell(
    site,
    pageNumber === 1 ? site.title : `Page ${pageNumber}`,
    site.description,
    pageNumber === 1 ? '' : `page/${pageNumber}/`,
    `${intro}${listSection}${pagination}`,
    'home',
    published,
  )
}

export function renderPostPage(
  site: SiteConfig,
  post: Post,
  neighbors: { newer?: Post; older?: Post } = {},
  routes: SiteRoutePolicy = DEFAULT_SITE_ROUTES,
  published?: PublishedSiteAssets,
): string {
  const { basePath } = site
  const neighborLink = (direction: string, adjacent?: Post): string =>
    adjacent
      ? siteLink(routes.postPath(adjacent.slug), basePath, `${direction}: ${adjacent.title}`)
      : '<span></span>'
  const tocNav =
    post.toc.length > 1
      ? navElement(
          'toc',
          'Table of contents',
          `<strong>Contents</strong><ul>${post.toc
            .map(
              (entry) =>
                `<li class="toc-level-${entry.level}"><a href="#${escapeHtml(entry.id)}">${escapeHtml(entry.text)}</a></li>`,
            )
            .join('')}</ul>`,
        )
      : ''
  const postPager =
    neighbors.newer || neighbors.older
      ? navElement(
          'post-pager',
          'Adjacent posts',
          `${neighborLink('Newer', neighbors.newer)}${neighborLink('Older', neighbors.older)}`,
        )
      : ''
  const markdownPath = routes.postMarkdownPath(post.slug)
  const markdownHref = published ? published.href(markdownPath) : withBase(markdownPath, basePath)
  const postHeader = wrapElement(
    'header',
    'post-header',
    `<h1>${escapeHtml(post.title)}</h1>${renderPostMeta(post, anchorLink(markdownHref, 'Markdown'))}${renderTagList(post.tags, basePath, routes)}`,
  )
  return renderShell(
    site,
    post.title,
    post.description,
    routes.postPath(post.slug),
    `${wrapElement('article', 'prose', `${postHeader}${tocNav}${wrapElement('div', 'post-body', post.html)}`)}${postPager}`,
    'home',
    published,
  )
}

export function renderTagsPage(
  site: SiteConfig,
  tags: ReadonlyMap<string, Post[]>,
  routes: SiteRoutePolicy = DEFAULT_SITE_ROUTES,
  published?: PublishedSiteAssets,
): string {
  const items = [...tags]
    .map(
      ([tag, tagPosts]) =>
        `<li>${siteLink(routes.tagPath(tag), site.basePath, `#${tag} (${tagPosts.length})`, 'tag-pill')}</li>`,
    )
    .join('\n')
  const tagIndex = items
    ? wrapElement('ul', 'tag-index', items)
    : wrapElement('p', 'empty-state', 'No tags yet.')
  return renderShell(
    site,
    'Tags',
    `Browse tags on ${site.title}.`,
    'tags/',
    `<section><h1>Tags</h1>${tagIndex}</section>`,
    'tags',
    published,
  )
}

export function renderTagPage(
  site: SiteConfig,
  tag: string,
  posts: readonly Post[],
  routes: SiteRoutePolicy = DEFAULT_SITE_ROUTES,
  published?: PublishedSiteAssets,
): string {
  return renderShell(
    site,
    `Tag: #${tag}`,
    `Posts tagged #${tag}.`,
    routes.tagPath(tag),
    `<section><h1>#${escapeHtml(tag)}</h1><p>${siteLink('tags/', site.basePath, 'All tags')}</p>${wrapElement('div', 'post-list', renderPostCards(posts, site.basePath, routes))}</section>`,
    'tags',
    published,
  )
}

export function renderAboutPage(site: SiteConfig, published?: PublishedSiteAssets): string {
  return renderShell(
    site,
    'About',
    `About ${site.title}.`,
    'about/',
    wrapElement(
      'article',
      'prose',
      `<h1>About ${escapeHtml(site.title)}</h1><p>${escapeHtml(site.description)}</p>`,
    ),
    'about',
    published,
  )
}

export function renderNotFoundPage(site: SiteConfig, published?: PublishedSiteAssets): string {
  return renderShell(
    site,
    'Page Not Found',
    'Page not found.',
    '404.html',
    wrapElement(
      'section',
      'prose',
      `<h1>Page not found</h1><p>The page you requested does not exist. ${siteLink('', site.basePath, 'Return home')}.</p>`,
    ),
    undefined,
    published,
  )
}
