import { escapeHtml } from '@molecule/app-markdown-marked'

import type { Post } from './content.js'
import { absoluteUrl, type SiteConfig, withBase } from './site.js'

/** Shared URL/output-path policy consumed by both `render.ts` and `build.ts`. */
export interface SiteRoutePolicy {
  /** Relative URL path (ending with `/`) for a post page, e.g. `posts/<slug>/` or `blog/<slug>/`. */
  postPath: (slug: string) => string
  /** Relative URL path for a post's raw Markdown copy, e.g. `posts/<slug>.md`. */
  postMarkdownPath: (slug: string) => string
  /** Relative URL path (ending with `/`) for a tag archive page, e.g. `tags/<tag>/`. */
  tagPath: (tag: string) => string
}

export const DEFAULT_SITE_ROUTES: SiteRoutePolicy = {
  postPath: (slug) => `posts/${encodeURIComponent(slug)}/`,
  postMarkdownPath: (slug) => `posts/${encodeURIComponent(slug)}.md`,
  tagPath: (tag) => `tags/${encodeURIComponent(tag)}/`,
}

export interface PageShellOptions {
  site: SiteConfig
  title: string
  description: string
  canonicalPath: string
  activeNav?: 'home' | 'tags' | 'about'
  /** Optional base stylesheets emitted BEFORE `site.css` so site styles override them. */
  headStyles?: string
  /** Optional extra `<head>` markup emitted AFTER `site.css`. */
  headExtra?: string
  bodyEndExtra?: string
  body: string
}

/** Default external theme script emitted to `site.js` when `public/site.js` is absent. */
export const DEFAULT_SITE_JS = `(function(){try{var s=localStorage.getItem('theme');if(s==='dark'||s==='light'){document.documentElement.dataset.theme=s;}}catch(e){}function init(){var btn=document.querySelector('[data-theme-toggle]');if(!btn)return;function current(){var d=document.documentElement.dataset.theme;if(d==='dark'||d==='light')return d;return window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}function sync(){var m=current();btn.setAttribute('aria-pressed',String(m==='dark'));btn.textContent=m==='dark'?'Light':'Dark';}btn.addEventListener('click',function(){var next=current()==='dark'?'light':'dark';document.documentElement.dataset.theme=next;try{localStorage.setItem('theme',next);}catch(e){}sync();});if(window.matchMedia){var mq=window.matchMedia('(prefers-color-scheme: dark)');if(mq.addEventListener)mq.addEventListener('change',sync);}sync();}if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',init,{once:true});}else{init();}})();\n`

/** Render the shared HTML5 document shell for any page on the site. */
export function renderLayout(options: PageShellOptions): string {
  const {
    site,
    title,
    description,
    canonicalPath,
    activeNav,
    headStyles,
    headExtra,
    bodyEndExtra,
    body,
  } = options
  const pageTitle = title === site.title ? site.title : `${title} | ${site.title}`
  const canonical = absoluteUrl(canonicalPath, site.siteUrl, site.basePath)
  const rssHref = withBase('rss.xml', site.basePath)
  const atomHref = withBase('atom.xml', site.basePath)
  const cssHref = withBase('site.css', site.basePath)
  const jsHref = withBase('site.js', site.basePath)
  const homeHref = withBase('', site.basePath)
  const tagsHref = withBase('tags/', site.basePath)
  const aboutHref = withBase('about/', site.basePath)

  const navLink = (href: string, label: string, key: 'home' | 'tags' | 'about'): string =>
    `<a href="${escapeHtml(href)}"${activeNav === key ? ' aria-current="page"' : ''}>${escapeHtml(label)}</a>`

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(pageTitle)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <link rel="canonical" href="${escapeHtml(canonical)}" />
  <link rel="alternate" type="application/rss+xml" title="${escapeHtml(site.title)} RSS" href="${escapeHtml(rssHref)}" />
  <link rel="alternate" type="application/atom+xml" title="${escapeHtml(site.title)} Atom" href="${escapeHtml(atomHref)}" />
  ${headStyles ?? ''}
  <link rel="stylesheet" href="${escapeHtml(cssHref)}" />
  ${headExtra ?? ''}
  <script src="${escapeHtml(jsHref)}" defer></script>
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header">
    <div class="container header-inner">
      <a class="site-brand" href="${escapeHtml(homeHref)}">${escapeHtml(site.title)}</a>
      <nav class="site-nav" aria-label="Primary">
        ${navLink(homeHref, 'Posts', 'home')}
        ${navLink(tagsHref, 'Tags', 'tags')}
        ${navLink(aboutHref, 'About', 'about')}
        <button type="button" class="theme-toggle" data-theme-toggle aria-label="Toggle color theme">Theme</button>
      </nav>
    </div>
  </header>
  <main id="main" class="container main-content">
    ${body}
  </main>
  <footer class="site-footer">
    <div class="container footer-inner">
      <span>${escapeHtml(site.title)}</span>
      <span class="footer-links">
        <a href="${escapeHtml(rssHref)}">RSS</a>
        <a href="${escapeHtml(atomHref)}">Atom</a>
        <a href="${escapeHtml(withBase('llms.txt', site.basePath))}">llms.txt</a>
      </span>
    </div>
  </footer>
  ${bodyEndExtra ?? ''}
</body>
</html>
`
}

function renderTagList(
  tags: readonly string[],
  basePath: string,
  routes: SiteRoutePolicy = DEFAULT_SITE_ROUTES,
): string {
  if (tags.length === 0) return ''
  const links = tags
    .map(
      (tag) =>
        `<a class="tag-pill" href="${escapeHtml(withBase(routes.tagPath(tag), basePath))}">#${escapeHtml(tag)}</a>`,
    )
    .join(' ')
  return `<div class="tag-list">${links}</div>`
}

function renderPostCard(
  post: Post,
  basePath: string,
  routes: SiteRoutePolicy = DEFAULT_SITE_ROUTES,
): string {
  const href = withBase(routes.postPath(post.slug), basePath)
  return `<article class="post-card">
    <h2 class="post-card-title"><a href="${escapeHtml(href)}">${escapeHtml(post.title)}</a></h2>
    <p class="post-meta">
      <time datetime="${escapeHtml(post.date)}">${escapeHtml(post.date)}</time>
      <span>${post.readingMinutes} min read</span>
    </p>
    <p class="post-excerpt">${escapeHtml(post.description)}</p>
    ${renderTagList(post.tags, basePath, routes)}
  </article>`
}

/** Render the paginated post listing page (`/` and `/page/<n>/`). */
export function renderHomePage(
  site: SiteConfig,
  posts: readonly Post[],
  pageNumber: number,
  totalPages: number,
  routes: SiteRoutePolicy = DEFAULT_SITE_ROUTES,
): string {
  const canonicalPath = pageNumber === 1 ? '' : `page/${pageNumber}/`
  const listHtml =
    posts.length > 0
      ? `<section class="post-list">${posts.map((p) => renderPostCard(p, site.basePath, routes)).join('\n')}</section>`
      : '<p class="empty-state">No posts published yet.</p>'

  const prevHref =
    pageNumber > 1
      ? withBase(pageNumber === 2 ? '' : `page/${pageNumber - 1}/`, site.basePath)
      : null
  const nextHref =
    pageNumber < totalPages ? withBase(`page/${pageNumber + 1}/`, site.basePath) : null
  const pagination =
    totalPages > 1
      ? `<nav class="pagination" aria-label="Pagination">
          ${prevHref ? `<a href="${escapeHtml(prevHref)}">Newer posts</a>` : '<span class="disabled">Newer posts</span>'}
          <span>Page ${pageNumber} of ${totalPages}</span>
          ${nextHref ? `<a href="${escapeHtml(nextHref)}">Older posts</a>` : '<span class="disabled">Older posts</span>'}
        </nav>`
      : ''

  return renderLayout({
    site,
    title: pageNumber === 1 ? site.title : `Page ${pageNumber}`,
    description: site.description,
    canonicalPath,
    activeNav: 'home',
    body: `<header class="page-intro">
      <h1>${escapeHtml(site.title)}</h1>
      <p>${escapeHtml(site.description)}</p>
    </header>
    ${listHtml}
    ${pagination}`,
  })
}

/** Render an individual post page. */
export function renderPostPage(
  site: SiteConfig,
  post: Post,
  neighbors: { newer?: Post; older?: Post } = {},
  routes: SiteRoutePolicy = DEFAULT_SITE_ROUTES,
): string {
  const tocHtml =
    post.toc.length >= 2
      ? `<nav class="toc" aria-label="Table of contents">
          <strong>Contents</strong>
          <ul>${post.toc
            .map(
              (entry) =>
                `<li class="toc-level-${entry.level}"><a href="#${escapeHtml(entry.id)}">${escapeHtml(entry.text)}</a></li>`,
            )
            .join('')}</ul>
        </nav>`
      : ''

  const pager =
    neighbors.newer || neighbors.older
      ? `<nav class="post-pager" aria-label="Adjacent posts">
          ${
            neighbors.newer
              ? `<a href="${escapeHtml(withBase(routes.postPath(neighbors.newer.slug), site.basePath))}">Newer: ${escapeHtml(neighbors.newer.title)}</a>`
              : '<span></span>'
          }
          ${
            neighbors.older
              ? `<a href="${escapeHtml(withBase(routes.postPath(neighbors.older.slug), site.basePath))}">Older: ${escapeHtml(neighbors.older.title)}</a>`
              : '<span></span>'
          }
        </nav>`
      : ''

  return renderLayout({
    site,
    title: post.title,
    description: post.description,
    canonicalPath: routes.postPath(post.slug),
    activeNav: 'home',
    body: `<article class="prose">
      <header class="post-header">
        <h1>${escapeHtml(post.title)}</h1>
        <p class="post-meta">
          <time datetime="${escapeHtml(post.date)}">${escapeHtml(post.date)}</time>
          <span>${post.readingMinutes} min read</span>
          <a href="${escapeHtml(withBase(routes.postMarkdownPath(post.slug), site.basePath))}">Markdown</a>
        </p>
        ${renderTagList(post.tags, site.basePath, routes)}
      </header>
      ${tocHtml}
      <div class="post-body">${post.html}</div>
    </article>
    ${pager}`,
  })
}

/** Render the tags directory page (`/tags/`). */
export function renderTagsPage(
  site: SiteConfig,
  tags: Map<string, Post[]>,
  routes: SiteRoutePolicy = DEFAULT_SITE_ROUTES,
): string {
  const items = [...tags.entries()]
    .map(
      ([tag, list]) =>
        `<li><a class="tag-pill" href="${escapeHtml(withBase(routes.tagPath(tag), site.basePath))}">#${escapeHtml(tag)} (${list.length})</a></li>`,
    )
    .join('\n')

  return renderLayout({
    site,
    title: 'Tags',
    description: `Browse posts by tag on ${site.title}.`,
    canonicalPath: 'tags/',
    activeNav: 'tags',
    body: `<section>
      <h1>Tags</h1>
      ${items ? `<ul class="tag-index">${items}</ul>` : '<p class="empty-state">No tags yet.</p>'}
    </section>`,
  })
}

/** Render a single tag archive page. */
export function renderTagPage(
  site: SiteConfig,
  tag: string,
  posts: readonly Post[],
  routes: SiteRoutePolicy = DEFAULT_SITE_ROUTES,
): string {
  return renderLayout({
    site,
    title: `Tag: #${tag}`,
    description: `Posts tagged #${tag} on ${site.title}.`,
    canonicalPath: routes.tagPath(tag),
    activeNav: 'tags',
    body: `<section>
      <h1>#${escapeHtml(tag)}</h1>
      <p><a href="${escapeHtml(withBase('tags/', site.basePath))}">All tags</a></p>
      <div class="post-list">${posts.map((p) => renderPostCard(p, site.basePath, routes)).join('\n')}</div>
    </section>`,
  })
}

/** Render the About page (`/about/`). */
export function renderAboutPage(site: SiteConfig): string {
  return renderLayout({
    site,
    title: 'About',
    description: `About ${site.title}.`,
    canonicalPath: 'about/',
    activeNav: 'about',
    body: `<article class="prose">
      <h1>About ${escapeHtml(site.title)}</h1>
      <p>${escapeHtml(site.description)}</p>
    </article>`,
  })
}

/** Render the static 404 page (`/404.html`). */
export function renderNotFoundPage(site: SiteConfig): string {
  return renderLayout({
    site,
    title: 'Page Not Found',
    description: 'The requested page could not be found.',
    canonicalPath: '404.html',
    body: `<section class="prose">
      <h1>Page not found</h1>
      <p>The page you requested does not exist. <a href="${escapeHtml(withBase('', site.basePath))}">Return home</a>.</p>
    </section>`,
  })
}
