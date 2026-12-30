import { execFileSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const MLCL_LOCAL_NODE_MODULES = resolve(import.meta.dirname, '../../../node_modules')
const WORKSPACE_ROOT_NODE_MODULES = resolve(import.meta.dirname, '../../../../node_modules')
const DEFAULT_WORKSPACE_NODE_MODULES = existsSync(
  join(MLCL_LOCAL_NODE_MODULES, '@molecule', 'api-static-site', 'package.json'),
)
  ? MLCL_LOCAL_NODE_MODULES
  : existsSync(join(WORKSPACE_ROOT_NODE_MODULES, '@molecule', 'api-static-site', 'package.json'))
    ? WORKSPACE_ROOT_NODE_MODULES
    : existsSync(MLCL_LOCAL_NODE_MODULES)
      ? MLCL_LOCAL_NODE_MODULES
      : WORKSPACE_ROOT_NODE_MODULES

interface PackageJsonExports {
  name?: string
  exports?: Record<string, string | { import?: string; types?: string; default?: string }>
}

function resolveExportTargets(
  pkgDir: string,
  entry: string | { import?: string; types?: string; default?: string } | undefined,
): { runtimePath: string | null; typesPath: string | null } {
  if (!entry) return { runtimePath: null, typesPath: null }
  if (typeof entry === 'string') {
    return { runtimePath: resolve(pkgDir, entry), typesPath: null }
  }
  const runtimeRel = entry.import ?? entry.default
  const typesRel = entry.types
  return {
    runtimePath: runtimeRel ? resolve(pkgDir, runtimeRel) : null,
    typesPath: typesRel ? resolve(pkgDir, typesRel) : null,
  }
}

/**
 * Validate that a directory contains a complete, built `@molecule/api-static-site` package
 * exporting both `.` and `./dev` with runtime JS and `.d.ts` files present on disk.
 */
export function assertValidStaticSitePackageDir(pkgDir: string, sourceLabel: string): void {
  const pkgJsonPath = join(pkgDir, 'package.json')
  if (!existsSync(pkgJsonPath)) {
    throw new Error(
      `Invalid @molecule/api-static-site candidate (${sourceLabel}): missing package.json at ${pkgJsonPath}.`,
    )
  }
  const pkg = JSON.parse(readFileSync(pkgJsonPath, 'utf8')) as PackageJsonExports
  if (pkg.name !== '@molecule/api-static-site') {
    throw new Error(
      `Invalid @molecule/api-static-site candidate (${sourceLabel}): expected package name "@molecule/api-static-site", found ${JSON.stringify(pkg.name)}.`,
    )
  }
  for (const subpath of ['.', './dev'] as const) {
    const targets = resolveExportTargets(pkgDir, pkg.exports?.[subpath])
    if (!targets.runtimePath || !existsSync(targets.runtimePath)) {
      throw new Error(
        `Invalid @molecule/api-static-site candidate (${sourceLabel}): export "${subpath}" runtime entry is missing (${targets.runtimePath ?? 'undeclared'}).`,
      )
    }
    if (!targets.typesPath || !existsSync(targets.typesPath)) {
      throw new Error(
        `Invalid @molecule/api-static-site candidate (${sourceLabel}): export "${subpath}" types entry is missing (${targets.typesPath ?? 'undeclared'}).`,
      )
    }
  }
}

export interface ResolveStaticSiteOptions {
  tarballPath?: string
  workspaceNodeModules?: string
  allowImportResolve?: boolean
}

/**
 * Resolve the real `@molecule/api-static-site` candidate (explicit tarball via
 * `MLCL_TEST_STATIC_SITE_TARBALL` / `options.tarballPath`, installed module, or workspace package).
 * Fails closed with a clear error when missing or incomplete (never silently falls back to stubs).
 */
export function resolveRealStaticSiteCandidate(
  options: ResolveStaticSiteOptions = {},
): { kind: 'tarball'; path: string } | { kind: 'dir'; path: string } {
  const explicitTarball = (
    options.tarballPath !== undefined
      ? options.tarballPath
      : (process.env.MLCL_TEST_STATIC_SITE_TARBALL ?? '')
  ).trim()
  if (explicitTarball) {
    const absTarball = resolve(explicitTarball)
    if (!existsSync(absTarball) || !statSync(absTarball).isFile()) {
      throw new Error(
        `MLCL_TEST_STATIC_SITE_TARBALL does not point to an existing tarball file: ${absTarball}`,
      )
    }
    return { kind: 'tarball', path: absTarball }
  }

  if (options.allowImportResolve !== false) {
    try {
      const resolvedPkgJson = fileURLToPath(
        import.meta.resolve('@molecule/api-static-site/package.json'),
      )
      const pkgDir = dirname(resolvedPkgJson)
      assertValidStaticSitePackageDir(pkgDir, 'import.meta.resolve')
      return { kind: 'dir', path: pkgDir }
    } catch (_error) {
      // Fall through to workspace node_modules resolution.
    }
  }

  const wsNodeModules = options.workspaceNodeModules ?? DEFAULT_WORKSPACE_NODE_MODULES
  const wsPkgDir = join(wsNodeModules, '@molecule', 'api-static-site')
  if (existsSync(join(wsPkgDir, 'package.json'))) {
    assertValidStaticSitePackageDir(wsPkgDir, wsPkgDir)
    return { kind: 'dir', path: wsPkgDir }
  }

  throw new Error(
    `Real @molecule/api-static-site package could not be resolved (checked ${wsPkgDir}). ` +
      'Build/link the workspace package, pass MLCL_TEST_STATIC_SITE_TARBALL=<path.tgz>, ' +
      'or opt into explicit stub mode with MLCL_TEST_STATIC_STUBS=1.',
  )
}

/**
 * Non-throwing variant of {@link resolveRealStaticSiteCandidate} for test-collection
 * `skipIf` guards when explicit stub mode (`MLCL_TEST_STATIC_STUBS=1`) is enabled.
 */
export function tryResolveRealStaticSiteCandidate(
  options: ResolveStaticSiteOptions = {},
): ReturnType<typeof resolveRealStaticSiteCandidate> | null {
  try {
    return resolveRealStaticSiteCandidate(options)
  } catch (_error) {
    // Expected when no local package or candidate tarball is present in explicit stub mode.
    return null
  }
}

/**
 * Produce a real publishable `.tgz` tarball for `@molecule/api-static-site` via `npm pack`
 * (or return the validated explicit `MLCL_TEST_STATIC_SITE_TARBALL` path when configured).
 */
export function obtainStaticSiteCandidateTarball(
  destDir: string,
  options: ResolveStaticSiteOptions = {},
): string {
  const candidate = resolveRealStaticSiteCandidate(options)
  if (candidate.kind === 'tarball') return candidate.path

  mkdirSync(destDir, { recursive: true })
  const out = execFileSync('npm', ['pack', candidate.path, '--pack-destination', destDir], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const lines = out
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  const tgzName = lines.at(-1)
  if (!tgzName || !tgzName.endsWith('.tgz')) {
    throw new Error(`npm pack did not produce a .tgz archive for ${candidate.path}: ${out}`)
  }
  const tgzPath = join(destDir, tgzName)
  if (!existsSync(tgzPath)) {
    throw new Error(`Packed tarball missing at ${tgzPath}`)
  }
  return tgzPath
}

interface ManifestDeps {
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
  peerDependenciesMeta?: Record<string, { optional?: boolean }>
  optionalDependencies?: Record<string, string>
}

function readManifestDeps(pkgJsonPath: string): ManifestDeps {
  if (!existsSync(pkgJsonPath)) return {}
  return JSON.parse(readFileSync(pkgJsonPath, 'utf8')) as ManifestDeps
}

function collectDeclaredRuntimeDeps(
  manifest: ManifestDeps,
  includeDevDependencies: boolean,
): Array<{ name: string; optional: boolean }> {
  const out: Array<{ name: string; optional: boolean }> = []
  const pushMap = (map: Record<string, string> | undefined, optional: boolean): void => {
    if (!map) return
    for (const name of Object.keys(map)) {
      out.push({ name, optional })
    }
  }
  pushMap(manifest.dependencies, false)
  if (includeDevDependencies) pushMap(manifest.devDependencies, false)
  if (manifest.peerDependencies) {
    for (const name of Object.keys(manifest.peerDependencies)) {
      const isOptional = Boolean(manifest.peerDependenciesMeta?.[name]?.optional)
      out.push({ name, optional: isOptional })
    }
  }
  pushMap(manifest.optionalDependencies, true)
  return out
}

/**
 * Link ONLY the transitive declared dependency closure of the standalone project manifest and
 * the extracted `@molecule/api-static-site` tarball manifest (excluding `@molecule/api-static-site`
 * itself). Never links undeclared workspace packages so any missing runtime dependency in the
 * candidate tarball or project template fails loudly at import or type-check time.
 */
function linkDeclaredDependencyClosure(
  projectNodeModules: string,
  sourceNodeModules: string,
  seedDeps: readonly { name: string; optional: boolean }[],
): void {
  mkdirSync(projectNodeModules, { recursive: true })
  if (!existsSync(sourceNodeModules)) return

  const visited = new Set<string>(['@molecule/api-static-site'])
  const queue: Array<{ name: string; optional: boolean; parentDir?: string }> = [...seedDeps]

  while (queue.length > 0) {
    const item = queue.shift()!
    if (visited.has(item.name)) continue
    visited.add(item.name)

    const segments = item.name.split('/')
    const sourceDir = join(sourceNodeModules, ...segments)
    const nestedSourceDir = item.parentDir
      ? join(item.parentDir, 'node_modules', ...segments)
      : null
    const resolvedSource = existsSync(sourceDir)
      ? sourceDir
      : nestedSourceDir && existsSync(nestedSourceDir)
        ? nestedSourceDir
        : null

    if (!resolvedSource) {
      continue
    }

    const destDir = join(projectNodeModules, ...segments)
    if (!existsSync(destDir)) {
      mkdirSync(dirname(destDir), { recursive: true })
      symlinkSync(resolvedSource, destDir)
    }

    const childManifest = readManifestDeps(join(resolvedSource, 'package.json'))
    for (const child of collectDeclaredRuntimeDeps(childManifest, false)) {
      if (!visited.has(child.name)) {
        queue.push({ ...child, parentDir: resolvedSource })
      }
    }
  }
}

/**
 * Extract a real `@molecule/api-static-site` `.tgz` candidate tarball into a standalone
 * project's `node_modules/@molecule/api-static-site` (never symlinking the workspace package)
 * and link ONLY the declared dependency closure of the tarball and project template so any
 * undeclared workspace dependency fails loudly.
 */
export function installStaticSiteFromTarball(
  projectDir: string,
  tarballPath: string,
  options: { depsNodeModules?: string; includeProjectDeps?: boolean } = {},
): string {
  const absTarball = resolve(tarballPath)
  if (!existsSync(absTarball) || !statSync(absTarball).isFile()) {
    throw new Error(`Static-site candidate tarball not found: ${absTarball}`)
  }

  const projectNodeModules = join(projectDir, 'node_modules')
  const depsNodeModules = options.depsNodeModules ?? DEFAULT_WORKSPACE_NODE_MODULES
  mkdirSync(projectNodeModules, { recursive: true })

  const extractStage = join(projectNodeModules, '.static-site-tarball-stage')
  rmSync(extractStage, { recursive: true, force: true })
  mkdirSync(extractStage, { recursive: true })
  try {
    execFileSync('tar', ['-xzf', absTarball, '-C', extractStage], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
  } catch (error) {
    throw new Error(
      `Failed to extract @molecule/api-static-site tarball ${absTarball}: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    )
  }

  const packedRoot = join(extractStage, 'package')
  assertValidStaticSitePackageDir(packedRoot, absTarball)

  const tarballManifest = readManifestDeps(join(packedRoot, 'package.json'))
  const seedDeps = [...collectDeclaredRuntimeDeps(tarballManifest, false)]
  if (options.includeProjectDeps !== false) {
    const projectManifest = readManifestDeps(join(projectDir, 'package.json'))
    seedDeps.push(...collectDeclaredRuntimeDeps(projectManifest, true))
  }

  const destPkgDir = join(projectNodeModules, '@molecule', 'api-static-site')
  rmSync(destPkgDir, { recursive: true, force: true })
  mkdirSync(dirname(destPkgDir), { recursive: true })
  cpSync(packedRoot, destPkgDir, { recursive: true })
  rmSync(extractStage, { recursive: true, force: true })
  assertValidStaticSitePackageDir(destPkgDir, absTarball)

  linkDeclaredDependencyClosure(projectNodeModules, depsNodeModules, seedDeps)
  return destPkgDir
}

function writeExplicitStubDeps(dir: string): void {
  const molDir = join(dir, 'node_modules', '@molecule')
  mkdirSync(molDir, { recursive: true })
  const writeStub = (
    name: string,
    code: string,
    extraFiles: Record<string, string> = {},
    exportsMap?: Record<string, string>,
  ): void => {
    const pkgDir = join(molDir, name)
    mkdirSync(pkgDir, { recursive: true })
    writeFileSync(
      join(pkgDir, 'package.json'),
      JSON.stringify({
        name: `@molecule/${name}`,
        type: 'module',
        main: './index.mjs',
        ...(exportsMap ? { exports: exportsMap } : {}),
      }),
    )
    writeFileSync(join(pkgDir, 'index.mjs'), code)
    for (const [rel, body] of Object.entries(extraFiles)) {
      writeFileSync(join(pkgDir, rel), body)
    }
  }

  const staticVerifyPkgDir = resolve(
    dirname(fileURLToPath(import.meta.resolve('@molecule/api-static-verify'))),
    '..',
  )
  symlinkSync(staticVerifyPkgDir, join(molDir, 'api-static-verify'))

  writeStub(
    'api-sitemap',
    'export const setProvider = () => {}; export const addUrl = () => {}; export const generate = async () => "<urlset/>"; export const rss = async () => "<rss/>"; export const atom = async () => "<feed/>";\n',
  )
  writeStub(
    'api-sitemap-xml',
    `export const createProvider = () => {
  const urls = []
  return {
    addUrl: (entry) => { urls.push(entry) },
    generate: async () => {
      const xml = '<urlset>' + urls.map((u) => '<url><loc>' + u.loc + '</loc></url>').join('') + '</urlset>'
      urls.length = 0
      return xml
    },
    rss: async () => '<rss/>',
    atom: async () => '<feed/>',
  }
}
export const provider = createProvider()
`,
  )
  writeStub(
    'api-content',
    `let p = null
export const setProvider = (next) => { p = next }
export const readContentDirectory = async (dir, opts) => (p ? p.readDirectory(dir, opts) : [])
`,
  )
  writeStub(
    'api-content-markdown',
    `import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
export const provider = {
  async readDirectory(dir) {
    return readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => {
      const raw = readFileSync(join(dir, f), 'utf8')
      const slug = f.replace(/\\.md$/, '')
      const title = /title:\\s*(.+)/.exec(raw)?.[1]?.trim() ?? slug
      const date = /date:\\s*(.+)/.exec(raw)?.[1]?.trim() ?? '2026-01-01'
      const description = /description:\\s*(.+)/.exec(raw)?.[1]?.trim() ?? ''
      const tagsMatch = /tags:\\s*\\[([^\\]]*)\\]/.exec(raw)?.[1] ?? ''
      const tags = tagsMatch.split(',').map((t) => t.trim()).filter(Boolean)
      const body = raw.replace(/^---[\\s\\S]*?---\\s*/, '')
      return {
        slug,
        title,
        date,
        path: join(dir, f),
        body,
        frontMatter: { title, date, description, tags, draft: false },
      }
    })
  },
}
`,
  )
  writeStub(
    'app-markdown',
    'let p = null; export const setProvider = (next) => { p = next }; export const render = (s) => p ? p.render(s) : `<p>${s}</p>`;\n',
  )
  writeStub(
    'app-markdown-marked',
    `const normBase = (raw) => {
  const t = String(raw ?? '').trim().replace(/^\\/+|\\/+$/g, '')
  if (!t) return ''
  return '/' + t.split('/').map((s) => encodeURIComponent(decodeURIComponent(s))).join('/')
}
const applyBase = (url, base) => {
  if (!base || !url.startsWith('/') || url.startsWith('//')) return url
  const pathOnly = url.split(/[?#]/, 1)[0]
  if (pathOnly === base || pathOnly.startsWith(base + '/')) return url
  return base + url
}
const renderInline = (s, base) => {
  let out = String(s ?? '')
  out = out.replace(/!\\[([^\\]]*)\\]\\(([^)]+)\\)/g, (_m, alt, href) => '<img src="' + applyBase(href.trim(), base) + '" alt="' + alt + '">')
  out = out.replace(/\\[([^\\]]+)\\]\\(([^)]+)\\)/g, (_m, text, href) => '<a href="' + applyBase(href.trim(), base) + '">' + text + '</a>')
  return '<p>' + out + '</p>'
}
export const escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
export const createProvider = (config = {}) => ({
  name: 'marked',
  render: (s, opts = {}) => ({ html: renderInline(s, normBase(opts.basePath !== undefined ? opts.basePath : config.basePath)), toc: [] }),
})
export const provider = createProvider()
export const parseMarkdownBlocks = (s, opts = {}, config = {}) => {
  const html = renderInline(s, normBase(opts.basePath !== undefined ? opts.basePath : config.basePath))
  return {
    html,
    toc: [],
    blocks: [{ id: 'block-0', kind: 'paragraph', markdown: s, text: s, proseText: s, html, pieces: [{ id: 'block-0', kind: 'paragraph', html, text: s, proseText: s }] }],
  }
}
`,
  )
  writeStub(
    'api-static-site',
    `import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { normalizeBasePath, publishStagedBuild, resolveMountedDir, verifyStagedOutput } from '@molecule/api-static-verify'
export { normalizeBasePath, resolveMountedDir, verifyStagedOutput }
export const DEFAULT_SITE_ROUTES = {
  postPath: (slug) => 'posts/' + encodeURIComponent(slug) + '/',
  postMarkdownPath: (slug) => 'posts/' + encodeURIComponent(slug) + '.md',
  tagPath: (tag) => 'tags/' + encodeURIComponent(tag) + '/',
}
export function loadEnvFile(rootDir, targetEnv = process.env) {
  const loaded = {}
  const envPath = join(rootDir, '.env')
  if (!existsSync(envPath)) return loaded
  for (const line of readFileSync(envPath, 'utf8').split(/\\r?\\n/)) {
    const t = line.trim()
    if (!t || t.startsWith('#')) continue
    const eq = t.indexOf('=')
    if (eq <= 0) continue
    const k = t.slice(0, eq).trim()
    let v = t.slice(eq + 1).trim()
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1)
    if (k) { loaded[k] = v; if (targetEnv[k] === undefined) targetEnv[k] = v }
  }
  return loaded
}
export function normalizeSiteUrl(raw) {
  const cleaned = (raw ?? 'https://example.com').trim() || 'https://example.com'
  let parsed
  try { parsed = new URL(cleaned) } catch (e) { throw new Error('Invalid SITE_URL "' + cleaned + '"', { cause: e }) }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error('Invalid SITE_URL "' + cleaned + '"')
  if (parsed.username || parsed.password || parsed.search || parsed.hash) throw new Error('Invalid SITE_URL "' + cleaned + '"')
  if (parsed.pathname !== '/' && parsed.pathname !== '') throw new Error('Invalid SITE_URL "' + cleaned + '"')
  return parsed.origin
}
export function resolveSiteConfig(o = {}) {
  const rootDir = resolve(o.rootDir ?? process.cwd())
  const env = o.env ? { ...o.env } : process.env
  if (o.loadDotEnv !== false) loadEnvFile(rootDir, env)
  return {
    title: o.title ?? env.SITE_TITLE ?? o.defaultTitle ?? 'Static Site',
    description: o.description ?? env.SITE_DESCRIPTION ?? o.defaultDescription ?? 'Static site built with Molecule.',
    siteUrl: normalizeSiteUrl(o.siteUrl ?? env.SITE_URL ?? 'https://example.com'),
    basePath: normalizeBasePath(o.basePath ?? env.BASE_PATH ?? '/'),
    mountBasePath: o.mountBasePath ?? (env.MOUNT_BASE_PATH === '1' || env.MOUNT_BASE_PATH === 'true'),
    postsPerPage: o.postsPerPage ?? 10,
    rootDir,
    postsDir: resolve(rootDir, o.postsDir ?? 'posts'),
    publicDir: resolve(rootDir, o.publicDir ?? 'public'),
    outDir: resolve(rootDir, o.outDir ?? 'dist'),
  }
}
export const withBase = (p, b) => { const nb = normalizeBasePath(b); const c = p.replace(/^\\/+/, ''); return c ? nb + c : nb }
export const absoluteUrl = (p, s, b) => normalizeSiteUrl(s) + withBase(p, b)
export const defineSiteHooks = (h = {}) => h
export function mergeBuildSiteHooks(base = {}, over = {}) {
  const routes = { ...base.routes }
  for (const [k, v] of Object.entries(over.routes ?? {})) if (v !== undefined) routes[k] = v
  const m = { ...base }
  for (const k of ['enrichPosts', 'renderPost', 'extraFiles', 'watchDirs', 'validateDist']) if (over[k] !== undefined) m[k] = over[k]
  if (Object.keys(routes).length > 0) m.routes = routes
  return m
}
export function collectTags(posts) {
  const map = new Map()
  for (const p of posts) for (const t of p.tags) { const l = map.get(t); if (l) l.push(p); else map.set(t, [p]) }
  return new Map([...map.entries()].sort(([a], [b]) => a.localeCompare(b)))
}
export function paginate(items, size) {
  if (!items.length) return [[]]
  const s = Math.max(1, Math.floor(size))
  const out = []
  for (let i = 0; i < items.length; i += s) out.push(items.slice(i, i + s))
  return out
}
const toRel = (p) => decodeURIComponent(p).replace(/^\\/+|\\/+$/g, '')
export async function buildSite(opts = {}) {
  const buildEnv = opts.site?.env ? { ...opts.site.env } : { ...process.env }
  if (opts.env) Object.assign(buildEnv, opts.env)
  if (opts.site?.loadDotEnv !== false) loadEnvFile(resolve(opts.site?.rootDir ?? process.cwd()), buildEnv)
  const site = resolveSiteConfig({ ...opts.site, env: buildEnv, loadDotEnv: false })
  const overlaps = (a, b) => a === b || a.startsWith(b + '/') || b.startsWith(a + '/')
  if (overlaps(site.outDir, site.publicDir)) throw new Error('Unsafe outDir "' + site.outDir + '": output directory must not overlap publicDir "' + site.publicDir + '"')
  if (overlaps(site.outDir, site.postsDir)) throw new Error('Unsafe outDir "' + site.outDir + '": output directory must not overlap postsDir "' + site.postsDir + '"')
  const hooks = mergeBuildSiteHooks(opts.baseHooks, opts.hooks)
  const routes = { ...DEFAULT_SITE_ROUTES, ...hooks.routes }
  const loaded = opts.loadPosts ? await opts.loadPosts(site) : []
  const pre = loaded.filter((p) => p.draft !== true)
  const posts = (hooks.enrichPosts ? await hooks.enrichPosts(pre, site) : pre).filter((p) => p.draft !== true)
  const tags = collectTags(posts)
  const pages = paginate(posts, site.postsPerPage)
  const render = opts.render ?? {}
  const pub = await publishStagedBuild({
    outDir: site.outDir,
    basePath: site.basePath,
    siteUrl: site.siteUrl,
    mountBasePath: site.mountBasePath,
    env: buildEnv,
    build: async (ctx) => {
      await ctx.copyPublicDir(site.publicDir)
      if (opts.defaultSiteJs !== undefined && !ctx.written.has(join(ctx.emitRoot, 'site.js'))) await ctx.writeTextFile('site.js', opts.defaultSiteJs)
      if (render.homePage) for (let i = 0; i < pages.length; i++) await ctx.writeTextFile(i === 0 ? 'index.html' : 'page/' + (i + 1) + '/index.html', await render.homePage(site, pages[i], i + 1, pages.length, routes))
      for (let i = 0; i < posts.length; i++) {
        const post = posts[i]
        const neighbors = { newer: posts[i - 1], older: posts[i + 1] }
        const defaultRender = () => render.postPage(site, post, neighbors, routes)
        const html = hooks.renderPost ? await hooks.renderPost({ site, post, neighbors, routes, defaultRender }) : await defaultRender()
        const rel = toRel(routes.postPath(post.slug))
        await ctx.writeTextFile(rel ? rel + '/index.html' : 'index.html', html)
        if (post.rawMarkdown !== undefined) await ctx.writeTextFile(toRel(routes.postMarkdownPath(post.slug)), post.rawMarkdown)
      }
      if (render.tagsPage) await ctx.writeTextFile('tags/index.html', await render.tagsPage(site, tags, routes))
      if (render.tagPage) for (const [t, list] of tags) await ctx.writeTextFile(toRel(routes.tagPath(t)) + '/index.html', await render.tagPage(site, t, list, routes))
      if (render.aboutPage) await ctx.writeTextFile('about/index.html', await render.aboutPage(site))
      if (render.notFoundPage) await ctx.writeTextFile('404.html', await render.notFoundPage(site))
      await ctx.writeTextFile('sitemap.xml', '<urlset/>')
      await ctx.writeTextFile('rss.xml', '<rss/>')
      await ctx.writeTextFile('atom.xml', '<feed/>')
      await ctx.writeTextFile('llms.txt', '# ' + site.title + '\\n')
      await ctx.writeTextFile('posts.json', JSON.stringify(posts.map((p) => ({ slug: p.slug }))) + '\\n')
      if (hooks.extraFiles) for (const [k, v] of Object.entries(await hooks.extraFiles({ site, posts, tags, routes }))) await ctx.writeFile(k, v)
    },
    validateDist: hooks.validateDist ? (emitRoot, { stagingDir }) => hooks.validateDist(emitRoot, { site, posts, tags, stagingDir, emitRoot }) : undefined,
  })
  return { outDir: pub.outDir, emitRoot: resolveMountedDir(pub.outDir, site.basePath, site.mountBasePath), postCount: posts.length, tagCount: tags.size, fileCount: pub.fileCount }
}
`,
    {
      'dev.mjs': `import { existsSync, watch } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { normalizeBasePath, resolveMountedDir } from '@molecule/api-static-verify'
export function isIgnoredWatchPath(changed, outDirAbs) {
  const n = resolve(changed); const o = resolve(outDirAbs)
  if (n === o || n.startsWith(o + sep)) return true
  return n.split(sep).some((s) => s === '.cache' || s === 'test-results' || s === 'playwright-report' || s === 'node_modules' || s === '.git' || /^\\..*-cache$/.test(s) || /^\\.dist-(?:staging|backup)-/.test(s))
}
export function createStaticPreviewServer(site) {
  const bp = normalizeBasePath(site.basePath)
  const baseNoTrail = bp === '/' ? '' : bp.replace(/\\/$/, '')
  const root = resolveMountedDir(site.outDir, bp, site.mountBasePath)
  const server = createServer(async (req, res) => {
    const raw = req.url ?? '/'; const qi = raw.indexOf('?'); const qs = qi === -1 ? '' : raw.slice(qi)
    const pathname = new URL(raw, 'http://127.0.0.1').pathname
    if (baseNoTrail && pathname === baseNoTrail) { res.writeHead(301, { Location: bp + qs }); res.end(); return }
    if (baseNoTrail && !pathname.startsWith(bp)) { res.writeHead(404); res.end('Not Found'); return }
    const rel = (baseNoTrail ? pathname.slice(bp.length) : pathname).replace(/^\\/+/, '')
    const cand = resolve(root, decodeURIComponent(rel))
    try {
      const st = await stat(cand)
      if (st.isDirectory()) {
        if (rel && !pathname.endsWith('/')) { res.writeHead(301, { Location: pathname + '/' + qs }); res.end(); return }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(await readFile(join(cand, 'index.html'))); return
      }
      const mime = extname(cand) === '.svg' ? 'image/svg+xml' : 'text/html; charset=utf-8'
      res.writeHead(200, { 'Content-Type': mime }); res.end(await readFile(cand)); return
    } catch {
      if (!existsSync(root)) { res.writeHead(503, { 'Retry-After': '1' }); res.end('Rebuilding'); return }
      res.writeHead(404); res.end('Not Found')
    }
  })
  server.closeGracefully = (ms = 250) => new Promise((done) => {
    let fin = false; let t = null; const end = () => { if (!fin) { fin = true; if (t) clearTimeout(t); done() } }
    if (!server.listening) return end()
    server.close(end); server.closeIdleConnections?.()
    t = setTimeout(() => { server.closeAllConnections?.(); end() }, ms); t.unref()
  })
  return server
}
export async function startStaticDevServer(opts) {
  const host = opts.host ?? '127.0.0.1'; const port = opts.port ?? (Number(process.env.PORT ?? 4173) || 4173)
  const watchers = new Set(); let active = null; let timer = null; let closed = false; let closePromise = null; let server = null
  const close = () => {
    if (closePromise) return closePromise
    closed = true; if (timer) clearTimeout(timer)
    for (const w of watchers) try { w.close() } catch {}
    watchers.clear()
    closePromise = Promise.all([server ? server.closeGracefully(250) : Promise.resolve(), active ? active.catch(() => undefined) : Promise.resolve()]).then(() => undefined)
    return closePromise
  }
  const onSig = () => { void close().finally(() => process.exit(0)) }
  if (opts.registerSignalHandlers !== false) { process.on('SIGTERM', onSig); process.on('SIGINT', onSig) }
  if (opts.watch !== false || !existsSync(opts.site.outDir)) {
    const p = Promise.resolve(opts.build()).finally(() => { if (active === p) active = null })
    active = p; await p
  }
  if (closed) throw new Error('closed before listening')
  server = createStaticPreviewServer(opts.site)
  if (opts.watch !== false) {
    for (const d of new Set(opts.watchDirs ?? [opts.site.postsDir, opts.site.publicDir])) {
      if (!existsSync(d)) continue
      const w = watch(d, { recursive: true }, () => {
        if (closed) return
        if (timer) clearTimeout(timer)
        timer = setTimeout(() => { timer = null; if (!closed) { const p = Promise.resolve(opts.build()).finally(() => { if (active === p) active = null }); active = p } }, 80)
      })
      watchers.add(w)
    }
  }
  await new Promise((res, rej) => { server.once('error', rej); server.listen(port, host, res) })
  const bound = server.address().port
  return {
    server, host, port: bound, url: 'http://' + host + ':' + bound + normalizeBasePath(opts.site.basePath), liveReloadUrl: null,
    rebuildNow: async () => { await opts.build() },
    close,
  }
}
`,
    },
    { '.': './index.mjs', './dev': './dev.mjs' },
  )
}

export interface InstallStaticNodeDepsOptions extends ResolveStaticSiteOptions {
  forceStubs?: boolean
}

/**
 * Install dependencies for a generated static-node test project.
 *
 * - When `MLCL_TEST_STATIC_STUBS=1` (or `forceStubs: true`) is explicitly requested AND no
 *   explicit tarball is provided, installs standalone stubs (still delegating to real
 *   `@molecule/api-static-verify`).
 * - Otherwise, REQUIRES resolving the real `@molecule/api-static-site` package (from
 *   `MLCL_TEST_STATIC_SITE_TARBALL`, installed dependency, or workspace `node_modules`) and
 *   fails closed if missing or broken.
 */
export function installStaticNodeTestDeps(
  dir: string,
  options: InstallStaticNodeDepsOptions = {},
): 'real-tarball' | 'real-workspace' | 'stubs' {
  const explicitTarball = (
    options.tarballPath !== undefined
      ? options.tarballPath
      : (process.env.MLCL_TEST_STATIC_SITE_TARBALL ?? '')
  ).trim()
  const allowStubs = options.forceStubs ?? process.env.MLCL_TEST_STATIC_STUBS === '1'
  const wsNodeModules = options.workspaceNodeModules ?? DEFAULT_WORKSPACE_NODE_MODULES

  if (explicitTarball) {
    installStaticSiteFromTarball(dir, explicitTarball, { depsNodeModules: wsNodeModules })
    return 'real-tarball'
  }

  if (allowStubs) {
    writeExplicitStubDeps(dir)
    return 'stubs'
  }

  const candidate = resolveRealStaticSiteCandidate(options)
  if (candidate.kind === 'tarball') {
    installStaticSiteFromTarball(dir, candidate.path, { depsNodeModules: wsNodeModules })
    return 'real-tarball'
  }

  if (existsSync(join(wsNodeModules, '@molecule', 'api-static-site', 'package.json'))) {
    symlinkSync(wsNodeModules, join(dir, 'node_modules'))
    return 'real-workspace'
  }

  const projectNodeModules = join(dir, 'node_modules')
  const candidateManifest = readManifestDeps(join(candidate.path, 'package.json'))
  const projectManifest = readManifestDeps(join(dir, 'package.json'))
  linkDeclaredDependencyClosure(projectNodeModules, wsNodeModules, [
    ...collectDeclaredRuntimeDeps(candidateManifest, false),
    ...collectDeclaredRuntimeDeps(projectManifest, true),
  ])
  const molDir = join(projectNodeModules, '@molecule')
  mkdirSync(molDir, { recursive: true })
  symlinkSync(candidate.path, join(molDir, 'api-static-site'))
  return 'real-workspace'
}
