/**
 * Where the site lives — the two values every URL is built from.
 *
 * BASE_PATH: Vite's `base`, set at build time with the BASE_PATH env var
 * (`BASE_PATH=/my-repo npm run build` for a GitHub Pages project site). Vite
 * exposes it as `import.meta.env.BASE_URL`, always with a leading and a
 * trailing slash (`/` or `/my-repo/`). Route `<Link>`s get it from the
 * router's basename; every other href — feeds, JSON, raw markdown, images in
 * `public/` — must go through `withBase()`. A hardcoded `/feed.xml` breaks the
 * moment the site is served from a sub-path.
 *
 * SITE_URL: the public origin, for the absolute URLs feeds and sitemaps need.
 * Set SITE_URL (or VITE_SITE_URL) at build time, or VITE_SITE_URL in `.env`
 * (`VITE_SITE_URL=https://example.com`); vite.config.ts copies SITE_URL across.
 */

export const BASE_PATH: string = import.meta.env.BASE_URL || '/'

/**
 * The router's basename: the base path WITH its trailing slash. react-router
 * strips a base's trailing slash when it reads a location, but writes a link
 * to `/` as the basename verbatim — so `/blog` (no slash) makes the brand
 * link point at `/blog`, a URL no static host serves, while `/blog/` makes
 * it `/blog/`, the page the build writes.
 */
export const ROUTER_BASENAME: string = BASE_PATH

export const SITE_URL: string = String(import.meta.env.VITE_SITE_URL || 'https://example.com')
  .trim()
  .replace(/\/+$/, '')

/**
 * A site-relative path (`/feed.xml`, `/about/`) as an href under the base path.
 *
 * @param path - Site-relative path; a leading slash is optional.
 * @returns The href to put in the page.
 */
export function withBase(path: string): string {
  return BASE_PATH + path.replace(/^\/+/, '')
}

/**
 * The absolute URL of a site-relative path, for feeds, sitemaps and metas.
 *
 * @param path - Site-relative path; a leading slash is optional.
 * @returns `SITE_URL` + base path + the path.
 */
export function absoluteUrl(path: string): string {
  return SITE_URL + withBase(path)
}

/**
 * Strip `basename` (with or without trailing slash) from a browser `pathname`
 * so route lookup sees a router-relative path such as `/` or `/about/`.
 */
export function stripBasename(pathname: string, basename: string): string {
  const base = basename.replace(/\/+$/, '')
  if (!base) return pathname || '/'
  if (pathname === base) return '/'
  if (pathname.startsWith(`${base}/`)) return pathname.slice(base.length) || '/'
  return pathname || '/'
}
