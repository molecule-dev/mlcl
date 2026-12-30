import { DEFAULT_SITE_ROUTES, type SiteRoutePolicy } from '@molecule/api-static-site'
import { escapeHtml as esc } from '@molecule/app-markdown-marked'

import type { Post } from './content.js'
import { absoluteUrl, type SiteConfig, withBase } from './site.js'

export { DEFAULT_SITE_ROUTES, type SiteRoutePolicy }

export interface PageShellOptions {
  site: SiteConfig
  title: string
  description: string
  canonicalPath: string
  activeNav?: 'home' | 'tags' | 'about'
  /** Before `site.css`. */
  headStyles?: string
  /** After `site.css`. */
  headExtra?: string
  bodyEndExtra?: string
  body: string
}

export const DEFAULT_SITE_JS =
  "try{var t=localStorage.getItem('theme');if(t==='dark'||t==='light')document.documentElement.dataset.theme=t;}catch(e){}\n"

const R = DEFAULT_SITE_ROUTES
const u = (p: string, b: string): string => esc(withBase(p, b))
const a = (p: string, b: string, label: string, cls = ''): string =>
  `<a${cls ? ` class="${cls}"` : ''} href="${u(p, b)}">${esc(label)}</a>`
const tagsHtml = (tags: readonly string[], b: string, r: SiteRoutePolicy): string =>
  tags.length
    ? `<div class="tag-list">${tags.map((t) => a(r.tagPath(t), b, `#${t}`, 'tag-pill')).join(' ')}</div>`
    : ''
const cardHtml = (p: Post, b: string, r: SiteRoutePolicy): string =>
  `<article class="post-card"><h2 class="post-card-title">${a(r.postPath(p.slug), b, p.title)}</h2><p class="post-meta"><time datetime="${esc(p.date)}">${esc(p.date)}</time><span>${p.readingMinutes} min read</span></p><p class="post-excerpt">${esc(p.description)}</p>${tagsHtml(p.tags, b, r)}</article>`

export function renderLayout(o: PageShellOptions): string {
  const { site: s, title, description, canonicalPath, activeNav, body } = o
  const b = s.basePath
  const pageTitle = title === s.title ? s.title : `${title} | ${s.title}`
  const nav = (p: string, label: string, k: 'home' | 'tags' | 'about'): string =>
    `<a href="${u(p, b)}"${activeNav === k ? ' aria-current="page"' : ''}>${esc(label)}</a>`
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(pageTitle)}</title>
  <meta name="description" content="${esc(description)}" />
  <link rel="canonical" href="${esc(absoluteUrl(canonicalPath, s.siteUrl, b))}" />
  <link rel="alternate" type="application/rss+xml" title="${esc(s.title)} RSS" href="${u('rss.xml', b)}" />
  <link rel="alternate" type="application/atom+xml" title="${esc(s.title)} Atom" href="${u('atom.xml', b)}" />
  <script>(function(){try{var t=localStorage.getItem('theme');if(t==='dark'||t==='light')document.documentElement.dataset.theme=t;}catch(e){}})();</script>
  ${o.headStyles ?? ''}
  <link rel="stylesheet" href="${u('site.css', b)}" />
  ${o.headExtra ?? ''}
  <script src="${u('site.js', b)}" defer></script>
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header"><div class="container header-inner">${a('', b, s.title, 'site-brand')}<nav class="site-nav" aria-label="Primary">${nav('', 'Posts', 'home')}${nav('tags/', 'Tags', 'tags')}${nav('about/', 'About', 'about')}<button type="button" class="theme-toggle" data-theme-toggle aria-label="Toggle color theme">Theme</button></nav></div></header>
  <main id="main" class="container main-content">${body}</main>
  <footer class="site-footer"><div class="container footer-inner"><span>${esc(s.title)}</span><span class="footer-links">${a('rss.xml', b, 'RSS')}${a('atom.xml', b, 'Atom')}${a('llms.txt', b, 'llms.txt')}</span></div></footer>
  ${o.bodyEndExtra ?? ''}
</body>
</html>
`
}

const shell = (
  site: SiteConfig,
  title: string,
  description: string,
  canonicalPath: string,
  body: string,
  activeNav?: 'home' | 'tags' | 'about',
): string => renderLayout({ site, title, description, canonicalPath, activeNav, body })

export function renderHomePage(
  s: SiteConfig,
  posts: readonly Post[],
  page: number,
  total: number,
  r = R,
): string {
  const b = s.basePath
  const list = posts.length
    ? `<section class="post-list">${posts.map((p) => cardHtml(p, b, r)).join('\n')}</section>`
    : '<p class="empty-state">No posts published yet.</p>'
  const btn = (ok: boolean, p: string, lbl: string): string =>
    ok ? a(p, b, lbl) : `<span class="disabled">${lbl}</span>`
  const pager =
    total > 1
      ? `<nav class="pagination" aria-label="Pagination">${btn(page > 1, page === 2 ? '' : `page/${page - 1}/`, 'Newer posts')}<span>Page ${page} of ${total}</span>${btn(page < total, `page/${page + 1}/`, 'Older posts')}</nav>`
      : ''
  const body = `<header class="page-intro"><h1>${esc(s.title)}</h1><p>${esc(s.description)}</p></header>${list}${pager}`
  return shell(
    s,
    page === 1 ? s.title : `Page ${page}`,
    s.description,
    page === 1 ? '' : `page/${page}/`,
    body,
    'home',
  )
}

export function renderPostPage(
  s: SiteConfig,
  post: Post,
  adj: { newer?: Post; older?: Post } = {},
  r = R,
): string {
  const b = s.basePath
  const toc =
    post.toc.length >= 2
      ? `<nav class="toc" aria-label="Table of contents"><strong>Contents</strong><ul>${post.toc.map((e) => `<li class="toc-level-${e.level}"><a href="#${esc(e.id)}">${esc(e.text)}</a></li>`).join('')}</ul></nav>`
      : ''
  const linkAdj = (p: Post | undefined, lbl: string): string =>
    p ? a(r.postPath(p.slug), b, `${lbl}: ${p.title}`) : '<span></span>'
  const pager =
    adj.newer || adj.older
      ? `<nav class="post-pager" aria-label="Adjacent posts">${linkAdj(adj.newer, 'Newer')}${linkAdj(adj.older, 'Older')}</nav>`
      : ''
  const body = `<article class="prose"><header class="post-header"><h1>${esc(post.title)}</h1><p class="post-meta"><time datetime="${esc(post.date)}">${esc(post.date)}</time><span>${post.readingMinutes} min read</span>${a(r.postMarkdownPath(post.slug), b, 'Markdown')}</p>${tagsHtml(post.tags, b, r)}</header>${toc}<div class="post-body">${post.html}</div></article>${pager}`
  return shell(s, post.title, post.description, r.postPath(post.slug), body, 'home')
}

export function renderTagsPage(s: SiteConfig, tags: ReadonlyMap<string, Post[]>, r = R): string {
  const items = [...tags.entries()]
    .map(([t, l]) => `<li>${a(r.tagPath(t), s.basePath, `#${t} (${l.length})`, 'tag-pill')}</li>`)
    .join('\n')
  const body = `<section><h1>Tags</h1>${items ? `<ul class="tag-index">${items}</ul>` : '<p class="empty-state">No tags yet.</p>'}</section>`
  return shell(s, 'Tags', `Browse tags on ${s.title}.`, 'tags/', body, 'tags')
}

export function renderTagPage(s: SiteConfig, tag: string, posts: readonly Post[], r = R): string {
  const b = s.basePath
  const body = `<section><h1>#${esc(tag)}</h1><p>${a('tags/', b, 'All tags')}</p><div class="post-list">${posts.map((p) => cardHtml(p, b, r)).join('\n')}</div></section>`
  return shell(s, `Tag: #${tag}`, `Posts tagged #${tag}.`, r.tagPath(tag), body, 'tags')
}

export function renderAboutPage(s: SiteConfig): string {
  const body = `<article class="prose"><h1>About ${esc(s.title)}</h1><p>${esc(s.description)}</p></article>`
  return shell(s, 'About', `About ${s.title}.`, 'about/', body, 'about')
}

export function renderNotFoundPage(s: SiteConfig): string {
  const body = `<section class="prose"><h1>Page not found</h1><p>The page you requested does not exist. ${a('', s.basePath, 'Return home')}.</p></section>`
  return shell(s, 'Page Not Found', 'Page not found.', '404.html', body)
}
