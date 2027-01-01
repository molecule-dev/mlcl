import { DEFAULT_SITE_ROUTES as R0, type PublishedSiteAssets as Pub, type SiteRoutePolicy as R } from '@molecule/api-static-site'
import { escapeHtml as e } from '@molecule/app-markdown-marked'

import type { Post as P } from './content.js'
import { absoluteUrl, type SiteConfig as C, withBase } from './site.js'

export { R0 as DEFAULT_SITE_ROUTES, type Pub as PublishedSiteAssets, type R as SiteRoutePolicy }
type Nav = 'home' | 'tags' | 'about'
type S = string
type Opt = S | undefined
export type PageAssetLinks = Record<'css' | 'js' | 'rss' | 'atom' | 'llms', Opt>
export interface PageShellOptions {
  site: C; title: string; description: string; canonicalPath: string; activeNav?: Nav
  published?: Pub; headStyles?: string; headExtra?: string; bodyEndExtra?: string; body: string
}

export const DEFAULT_SITE_JS = "try{var t=localStorage.getItem('theme');if(t==='dark'||t==='light')document.documentElement.dataset.theme=t;}catch(e){}\n"
const el = (t: S, c: S, x: S): S => `<${t} class="${c}">${x}</${t}>`
const ah = (h: Opt, l: S, c = ''): S => (h ? `<a${c ? ` class="${c}"` : ''} href="${e(h)}">${e(l)}</a>` : '')
const a = (p: S, b: S, l: S, c = ''): S => ah(withBase(p, b), l, c)
const nv = (c: S, l: S, x: S): S => `<nav class="${c}" aria-label="${l}">${x}</nav>`
const tg = (ts: readonly S[], b: S, r: R): S => (ts.length ? el('div', 'tag-list', ts.map((t) => a(r.tagPath(t), b, `#${t}`, 'tag-pill')).join(' ')) : '')
const mt = (p: P, x = ''): S => el('p', 'post-meta', `<time datetime="${e(p.date)}">${e(p.date)}</time><span>${p.readingMinutes} min read</span>${x}`)
const cards = (ps: readonly P[], b: S, r: R): S => ps.map((p) => el('article', 'post-card', `${el('h2', 'post-card-title', a(r.postPath(p.slug), b, p.title))}${mt(p)}${el('p', 'post-excerpt', e(p.description))}${tg(p.tags, b, r)}`)).join('\n')

export const resolvePageAssetLinks = (s: Pick<C, 'basePath'>, p?: Pub): PageAssetLinks => {
  const f = (k: S): Opt => (p ? p.href(k) : withBase(k, s.basePath))
  return { css: f('site.css'), js: f('site.js'), rss: f('rss.xml'), atom: f('atom.xml'), llms: f('llms.txt') }
}

export function renderLayout(o: PageShellOptions): string {
  const s = o.site, b = s.basePath, l = resolvePageAssetLinks(s, o.published)
  const n = (p: S, t: S, k: Nav): S => `<a href="${e(withBase(p, b))}"${o.activeNav === k ? ' aria-current="page"' : ''}>${t}</a>`
  const f = (h: Opt, k: S): S => (h ? `<link rel="alternate" type="application/${k.toLowerCase()}+xml" title="${e(s.title)} ${k}" href="${e(h)}" />\n` : '')
  const w = (k: S, x: S): S => el(k, `site-${k}`, el('div', `container ${k}-inner`, x))
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${e(o.title === s.title ? s.title : `${o.title} | ${s.title}`)}</title><meta name="description" content="${e(o.description)}" />
<link rel="canonical" href="${e(absoluteUrl(o.canonicalPath, s.siteUrl, b))}" />
${f(l.rss, 'RSS')}${f(l.atom, 'Atom')}${o.headStyles ?? ''}
${l.css ? `<link rel="stylesheet" href="${e(l.css)}" />\n` : ''}${o.headExtra ?? ''}
${l.js ? `<script src="${e(l.js)}" defer></script>\n` : ''}</head>
<body><a class="skip-link" href="#main">Skip to content</a>
${w('header', `${a('', b, s.title, 'site-brand')}${nv('site-nav', 'Primary', `${n('', 'Posts', 'home')}${n('tags/', 'Tags', 'tags')}${n('about/', 'About', 'about')}<button type="button" class="theme-toggle" data-theme-toggle aria-label="Toggle color theme">Theme</button>`)}`)}
<main id="main" class="container main-content">${o.body}</main>
${w('footer', `<span>${e(s.title)}</span>${el('span', 'footer-links', `${ah(l.rss, 'RSS')}${ah(l.atom, 'Atom')}${ah(l.llms, 'llms.txt')}`)}`)}
${o.bodyEndExtra ?? ''}</body></html>\n`
}

const sh = (s: C, t: S, d: S, c: S, b: S, a?: Nav, u?: Pub): S => renderLayout({ site: s, title: t, description: d, canonicalPath: c, activeNav: a, published: u, body: b })

export const renderHomePage = (s: C, ps: readonly P[], p: number, n: number, r = R0, u?: Pub): string => {
  const b = s.basePath, k = (y: boolean, h: S, t: S): S => (y ? a(h, b, t) : el('span', 'disabled', t))
  const l = ps.length ? el('section', 'post-list', cards(ps, b, r)) : el('p', 'empty-state', 'No posts published yet.')
  const pg = n > 1 ? nv('pagination', 'Pagination', `${k(p > 1, p === 2 ? '' : `page/${p - 1}/`, 'Newer posts')}<span>Page ${p} of ${n}</span>${k(p < n, `page/${p + 1}/`, 'Older posts')}`) : ''
  return sh(s, p === 1 ? s.title : `Page ${p}`, s.description, p === 1 ? '' : `page/${p}/`, `${el('header', 'page-intro', `<h1>${e(s.title)}</h1><p>${e(s.description)}</p>`)}${l}${pg}`, 'home', u)
}

export const renderPostPage = (s: C, p: P, n: { newer?: P; older?: P } = {}, r = R0, u?: Pub): string => {
  const b = s.basePath, l = (k: S, x?: P): S => (x ? a(r.postPath(x.slug), b, `${k}: ${x.title}`) : '<span></span>')
  const t = p.toc.length > 1 ? nv('toc', 'Table of contents', `<strong>Contents</strong><ul>${p.toc.map((x) => `<li class="toc-level-${x.level}"><a href="#${e(x.id)}">${e(x.text)}</a></li>`).join('')}</ul>`) : ''
  const pg = n.newer || n.older ? nv('post-pager', 'Adjacent posts', `${l('Newer', n.newer)}${l('Older', n.older)}`) : ''
  const md = r.postMarkdownPath(p.slug)
  return sh(s, p.title, p.description, r.postPath(p.slug), `${el('article', 'prose', `${el('header', 'post-header', `<h1>${e(p.title)}</h1>${mt(p, ah(u ? u.href(md) : withBase(md, b), 'Markdown'))}${tg(p.tags, b, r)}`)}${t}${el('div', 'post-body', p.html)}`)}${pg}`, 'home', u)
}

export const renderTagsPage = (s: C, ts: ReadonlyMap<string, P[]>, r = R0, u?: Pub): string => {
  const li = [...ts].map(([t, l]) => `<li>${a(r.tagPath(t), s.basePath, `#${t} (${l.length})`, 'tag-pill')}</li>`).join('\n')
  return sh(s, 'Tags', `Browse tags on ${s.title}.`, 'tags/', `<section><h1>Tags</h1>${li ? el('ul', 'tag-index', li) : el('p', 'empty-state', 'No tags yet.')}</section>`, 'tags', u)
}
export const renderTagPage = (s: C, t: string, ps: readonly P[], r = R0, u?: Pub): string => sh(s, `Tag: #${t}`, `Posts tagged #${t}.`, r.tagPath(t), `<section><h1>#${e(t)}</h1><p>${a('tags/', s.basePath, 'All tags')}</p>${el('div', 'post-list', cards(ps, s.basePath, r))}</section>`, 'tags', u)
export const renderAboutPage = (s: C, u?: Pub): string => sh(s, 'About', `About ${s.title}.`, 'about/', el('article', 'prose', `<h1>About ${e(s.title)}</h1><p>${e(s.description)}</p>`), 'about', u)
export const renderNotFoundPage = (s: C, u?: Pub): string => sh(s, 'Page Not Found', 'Page not found.', '404.html', el('section', 'prose', `<h1>Page not found</h1><p>The page you requested does not exist. ${a('', s.basePath, 'Return home')}.</p>`), undefined, u)
