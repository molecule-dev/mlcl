// @vitest-environment node
import { type ChildProcess, spawn } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import http from 'node:http'
import net from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { afterEach, describe, expect, it } from 'vitest'

import { createStaticNodeProject } from '../scaffold.js'

const tempDirs: string[] = []
const liveChildren: ChildProcess[] = []

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'mlcl-static-dev-shutdown-'))
  tempDirs.push(dir)
  return dir
}

function getFreePort(): Promise<number> {
  return new Promise((res, rej) => {
    const srv = net.createServer()
    srv.unref()
    srv.on('error', rej)
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address()
      const port = typeof addr === 'object' && addr ? addr.port : 0
      srv.close((err) => (err ? rej(err) : res(port)))
    })
  })
}

/**
 * Install standalone dependencies matching the real template interface (including real
 * `@molecule/api-static-verify` via `import.meta.resolve` so `publishStagedBuild({ outDir, build })`
 * and `verifyStagedOutput` run unmodified without depending on workspace-level `node_modules`).
 */
function installStandaloneStaticDeps(dir: string): void {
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

  // Always link the real installed @molecule/api-static-verify (direct mlcl devDependency)
  // so atomic staging, verifyStagedOutput, and swap behavior are exercised end-to-end.
  const staticVerifyPkgDir = resolve(
    dirname(fileURLToPath(import.meta.resolve('@molecule/api-static-verify'))),
    '..',
  )
  symlinkSync(staticVerifyPkgDir, join(molDir, 'api-static-verify'))

  // Prefer the real @molecule/api-static-site when installed or workspace-linked; fall back to
  // a standalone stub delegating to real @molecule/api-static-verify in standalone CI.
  let realStaticSiteDir: string | null = null
  if (process.env.MLCL_TEST_STATIC_STUBS !== '1') {
    try {
      realStaticSiteDir = resolve(
        dirname(fileURLToPath(import.meta.resolve('@molecule/api-static-site'))),
        '..',
      )
    } catch (_err) {
      const wsPkg = resolve(
        import.meta.dirname,
        '../../../../node_modules/@molecule/api-static-site',
      )
      if (existsSync(join(wsPkg, 'package.json'))) realStaticSiteDir = wsPkg
    }
  }
  if (realStaticSiteDir) {
    symlinkSync(realStaticSiteDir, join(molDir, 'api-static-site'))
  } else {
    writeStub(
      'api-static-site',
      `import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { normalizeBasePath, publishStagedBuild, resolveMountedDir, verifyStagedOutput } from '@molecule/api-static-verify'
export { normalizeBasePath, resolveMountedDir, verifyStagedOutput }
export const DEFAULT_SITE_ROUTES = {
  postPath: (s) => 'posts/' + encodeURIComponent(s) + '/',
  postMarkdownPath: (s) => 'posts/' + encodeURIComponent(s) + '.md',
  tagPath: (t) => 'tags/' + encodeURIComponent(t) + '/',
}
export const loadEnvFile = () => ({})
export const normalizeSiteUrl = (raw) => new URL((raw ?? 'https://example.com').trim() || 'https://example.com').origin
export function resolveSiteConfig(o = {}) {
  const rootDir = resolve(o.rootDir ?? process.cwd())
  return {
    title: o.title ?? o.defaultTitle ?? 'Static Site',
    description: o.description ?? o.defaultDescription ?? 'Static site.',
    siteUrl: normalizeSiteUrl(o.siteUrl ?? 'https://example.com'),
    basePath: normalizeBasePath(o.basePath ?? '/'),
    mountBasePath: Boolean(o.mountBasePath),
    postsPerPage: o.postsPerPage ?? 10,
    rootDir,
    postsDir: resolve(o.postsDir ?? join(rootDir, 'posts')),
    publicDir: resolve(o.publicDir ?? join(rootDir, 'public')),
    outDir: resolve(o.outDir ?? join(rootDir, 'dist')),
  }
}
export const withBase = (p, b) => { const nb = normalizeBasePath(b); const c = p.replace(/^\\/+/, ''); return c ? nb + c : nb }
export const absoluteUrl = (p, s, b) => normalizeSiteUrl(s) + withBase(p, b)
export const defineSiteHooks = (h = {}) => h
export const mergeBuildSiteHooks = (base = {}, over = {}) => ({ ...base, ...over, routes: { ...base.routes, ...over.routes } })
export function collectTags(posts) {
  const m = new Map()
  for (const p of posts) for (const t of p.tags) { const l = m.get(t); if (l) l.push(p); else m.set(t, [p]) }
  return m
}
export const paginate = (items, n) => (items.length ? [items.slice(0, n)] : [[]])
export async function buildSite(opts = {}) {
  const site = resolveSiteConfig(opts.site)
  const hooks = mergeBuildSiteHooks(opts.baseHooks, opts.hooks)
  const routes = { ...DEFAULT_SITE_ROUTES, ...hooks.routes }
  const loaded = opts.loadPosts ? await opts.loadPosts(site) : []
  const posts = hooks.enrichPosts ? await hooks.enrichPosts(loaded, site) : loaded
  const tags = collectTags(posts)
  const pub = await publishStagedBuild({
    outDir: site.outDir,
    basePath: site.basePath,
    siteUrl: site.siteUrl,
    mountBasePath: site.mountBasePath,
    build: async (ctx) => {
      await ctx.copyPublicDir(site.publicDir)
      if (opts.defaultSiteJs !== undefined && !ctx.written.has(join(ctx.emitRoot, 'site.js'))) await ctx.writeTextFile('site.js', opts.defaultSiteJs)
      if (opts.render?.homePage) await ctx.writeTextFile('index.html', await opts.render.homePage(site, posts, 1, 1, routes))
      for (const post of posts) {
        if (opts.render?.postPage) await ctx.writeTextFile('posts/' + post.slug + '/index.html', await opts.render.postPage(site, post, {}, routes))
        if (post.rawMarkdown !== undefined) await ctx.writeTextFile('posts/' + post.slug + '.md', post.rawMarkdown)
      }
      if (opts.render?.tagsPage) await ctx.writeTextFile('tags/index.html', await opts.render.tagsPage(site, tags, routes))
      if (opts.render?.tagPage) for (const [t, l] of tags) await ctx.writeTextFile('tags/' + t + '/index.html', await opts.render.tagPage(site, t, l, routes))
      if (opts.render?.aboutPage) await ctx.writeTextFile('about/index.html', await opts.render.aboutPage(site))
      if (opts.render?.notFoundPage) await ctx.writeTextFile('404.html', await opts.render.notFoundPage(site))
      for (const [f, c] of [['sitemap.xml', '<urlset/>'], ['rss.xml', '<rss/>'], ['atom.xml', '<feed/>'], ['llms.txt', '# ok\\n'], ['posts.json', '[]\\n']]) await ctx.writeTextFile(f, c)
    },
  })
  return { outDir: pub.outDir, emitRoot: pub.outDir, postCount: posts.length, tagCount: tags.size, fileCount: pub.fileCount }
}
`,
      {
        'dev.mjs': `import { existsSync, watch } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { join, resolve } from 'node:path'
import { normalizeBasePath, resolveMountedDir } from '@molecule/api-static-verify'
export const isIgnoredWatchPath = (c, o) => resolve(c).startsWith(resolve(o))
export function createStaticPreviewServer(site) {
  const root = resolveMountedDir(site.outDir, site.basePath, site.mountBasePath)
  const server = createServer(async (_req, res) => {
    try { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(await readFile(join(root, 'index.html'))) }
    catch { res.writeHead(404); res.end('Not Found') }
  })
  server.closeGracefully = (ms = 250) => new Promise((done) => {
    let fin = false; const end = () => { if (!fin) { fin = true; clearTimeout(t); done() } }
    if (!server.listening) return end()
    server.close(end); server.closeIdleConnections?.()
    const t = setTimeout(() => { server.closeAllConnections?.(); end() }, ms); t.unref()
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
    `export const escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
export const createProvider = () => ({
  name: 'marked',
  render: (s) => ({ html: '<p>' + escapeHtml(String(s ?? '')) + '</p>', toc: [] }),
})
export const provider = createProvider()
export const parseMarkdownBlocks = (s) => {
  const html = '<p>' + escapeHtml(String(s ?? '')) + '</p>'
  return {
    html,
    toc: [],
    blocks: [{ id: 'block-0', kind: 'paragraph', markdown: s, text: s, proseText: s, html, pieces: [{ id: 'block-0', kind: 'paragraph', html, text: s, proseText: s }] }],
  }
}
`,
  )
}

function findTsxBin(): string {
  const candidates = [
    resolve(import.meta.dirname, '../../../node_modules/.bin/tsx'),
    resolve(import.meta.dirname, '../../../../node_modules/.bin/tsx'),
  ]
  const found = candidates.find((p) => existsSync(p))
  if (!found) throw new Error('tsx binary not found in node_modules')
  return found
}

function spawnDevServer(
  dir: string,
  port: number,
  extraArgs: string[] = [],
): {
  child: ChildProcess
  ready: Promise<void>
  exited: Promise<{ code: number | null; signal: NodeJS.Signals | null }>
  output: () => string
} {
  const tsxBin = findTsxBin()
  let logs = ''
  const child = spawn(tsxBin, ['src/dev.ts', ...extraArgs], {
    cwd: dir,
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  liveChildren.push(child)

  let resolveReady!: () => void
  let rejectReady!: (err: Error) => void
  const ready = new Promise<void>((res, rej) => {
    resolveReady = res
    rejectReady = rej
  })

  const onChunk = (chunk: Buffer): void => {
    const text = chunk.toString('utf8')
    logs += text
    if (text.includes(`http://127.0.0.1:${port}`)) {
      resolveReady()
    }
  }
  child.stdout?.on('data', onChunk)
  child.stderr?.on('data', onChunk)

  const exited = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((res) => {
    child.once('exit', (code, signal) => {
      rejectReady(
        new Error(`dev server exited before ready (code=${code}, signal=${signal}): ${logs}`),
      )
      res({ code, signal })
    })
  })

  return { child, ready, exited, output: () => logs }
}

function assertCleanDistTree(dir: string): string {
  const entries = readdirSync(dir)
  expect(
    entries.filter((e) => e.startsWith('.dist-staging-') || e.startsWith('.dist-backup-')),
  ).toEqual([])
  const indexPath = join(dir, 'dist', 'index.html')
  expect(existsSync(indexPath)).toBe(true)
  const html = readFileSync(indexPath, 'utf8')
  expect(html).toContain('<!doctype html>')
  return html
}

afterEach(() => {
  while (liveChildren.length > 0) {
    const child = liveChildren.pop()
    if (child && child.exitCode === null && child.signalCode === null && child.pid) {
      try {
        process.kill(child.pid, 'SIGKILL')
      } catch (_err) {
        // Already exited.
      }
    }
  }
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()
    if (dir) rmSync(dir, { recursive: true, force: true })
  }
})

describe('static/node dev.ts hardened shutdown (standalone CI compatible)', () => {
  it('exits cleanly with code 0 in <1.5s on SIGTERM while holding an open HTTP keep-alive connection', async () => {
    const dir = makeTempDir()
    await createStaticNodeProject(dir, 'shutdown-keepalive')
    installStandaloneStaticDeps(dir)

    const devSrc = readFileSync(join(dir, 'src', 'dev.ts'), 'utf8')
    expect(devSrc).not.toContain('\u2014')
    expect(devSrc).toContain("from '@molecule/api-static-site/dev'")
    expect(devSrc).toContain('startStaticDevServer')
    expect(devSrc).not.toContain('registerSignalHandlers: false')

    const port = await getFreePort()
    const { child, ready, exited } = spawnDevServer(dir, port)
    await ready

    // Hold a real HTTP/1.1 keep-alive connection open in the agent socket pool.
    const agent = new http.Agent({ keepAlive: true, maxSockets: 1 })
    try {
      const status = await new Promise<number>((res, rej) => {
        const req = http.get(
          {
            host: '127.0.0.1',
            port,
            path: '/',
            agent,
            headers: { Connection: 'keep-alive' },
          },
          (resp) => {
            resp.resume()
            resp.on('end', () => res(resp.statusCode ?? 0))
          },
        )
        req.on('error', rej)
      })
      expect(status).toBe(200)

      const t0 = Date.now()
      child.kill('SIGTERM')
      const result = await exited
      const elapsedMs = Date.now() - t0

      expect(result.code).toBe(0)
      expect(result.signal).toBeNull()
      expect(elapsedMs).toBeLessThan(1_500)
      assertCleanDistTree(dir)
    } finally {
      agent.destroy()
    }
  }, 15_000)

  it('bounds shutdown via 250ms closeAllConnections fallback when a slow active HTTP socket stays open, and handles repeated SIGTERM idempotently', async () => {
    const dir = makeTempDir()
    await createStaticNodeProject(dir, 'shutdown-active-socket')
    installStandaloneStaticDeps(dir)

    const port = await getFreePort()
    const { child, ready, exited } = spawnDevServer(dir, port)
    await ready

    // Open a raw TCP socket and send partial HTTP headers so the connection is active (non-idle).
    const socket = net.createConnection({ host: '127.0.0.1', port })
    await new Promise<void>((res, rej) => {
      socket.once('connect', () => {
        socket.write('GET / HTTP/1.1\r\nHost: 127.0.0.1\r\n')
        res()
      })
      socket.once('error', rej)
    })

    try {
      const t0 = Date.now()
      child.kill('SIGTERM')
      // Send a second SIGTERM immediately to prove shutdown is idempotent.
      setTimeout(() => {
        if (child.exitCode === null && child.signalCode === null) {
          child.kill('SIGTERM')
        }
      }, 20)
      const result = await exited
      const elapsedMs = Date.now() - t0

      expect(result.code).toBe(0)
      expect(result.signal).toBeNull()
      expect(elapsedMs).toBeLessThan(1_500)
      assertCleanDistTree(dir)
    } finally {
      socket.destroy()
    }
  }, 15_000)

  it('waits for an in-flight initial buildSite() staging publication to finish cleanly before exiting 0 on SIGTERM', async () => {
    const dir = makeTempDir()
    await createStaticNodeProject(dir, 'shutdown-mid-initial-build')
    installStandaloneStaticDeps(dir)

    writeFileSync(
      join(dir, 'src', 'site-hooks.ts'),
      [
        "import type { BuildSiteHooks } from './build.js'",
        'export function defineSiteHooks(hooks: BuildSiteHooks = {}): BuildSiteHooks { return hooks }',
        'export const siteHooks: BuildSiteHooks = defineSiteHooks({',
        '  async enrichPosts(posts) {',
        "    process.stdout.write('[initial-hook-entered]\\n')",
        '    await new Promise((r) => setTimeout(r, 350))',
        '    return posts',
        '  },',
        '})',
      ].join('\n') + '\n',
    )

    const port = await getFreePort()
    const tsxBin = findTsxBin()
    const child = spawn(tsxBin, ['src/dev.ts'], {
      cwd: dir,
      env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    liveChildren.push(child)

    let logs = ''
    let sigSentAt = 0
    const exited = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((res) => {
      child.once('exit', (code, signal) => res({ code, signal }))
    })
    child.stderr?.on('data', (chunk: Buffer) => {
      logs += chunk.toString('utf8')
    })
    await new Promise<void>((res, rej) => {
      const timer = setTimeout(
        () => rej(new Error(`timed out waiting for [initial-hook-entered]: ${logs}`)),
        8_000,
      )
      child.stdout?.on('data', (chunk: Buffer) => {
        const text = chunk.toString('utf8')
        logs += text
        if (text.includes('[initial-hook-entered]')) {
          clearTimeout(timer)
          sigSentAt = Date.now()
          child.kill('SIGTERM')
          res()
        }
      })
    })

    const result = await exited
    const elapsedMs = Date.now() - sigSentAt
    expect(result.code).toBe(0)
    expect(result.signal).toBeNull()
    expect(elapsedMs).toBeLessThan(1_500)
    // Build publication settled cleanly into dist/index.html with zero leftover staging/backup dirs.
    assertCleanDistTree(dir)
  }, 15_000)

  it('waits for an in-flight watch rebuild staging swap beyond the 250ms HTTP close timer so dist/ is never torn on SIGTERM', async () => {
    const dir = makeTempDir()
    await createStaticNodeProject(dir, 'shutdown-mid-rebuild')
    installStandaloneStaticDeps(dir)

    writeFileSync(
      join(dir, 'src', 'site-hooks.ts'),
      [
        "import type { BuildSiteHooks } from './build.js'",
        'let buildPass = 0',
        'export function defineSiteHooks(hooks: BuildSiteHooks = {}): BuildSiteHooks { return hooks }',
        'export const siteHooks: BuildSiteHooks = defineSiteHooks({',
        '  async enrichPosts(posts) {',
        '    buildPass++',
        '    if (buildPass >= 2) {',
        "      process.stdout.write('[rebuild-hook-entered]\\n')",
        '      await new Promise((r) => setTimeout(r, 400))',
        '    }',
        '    return posts',
        '  },',
        '})',
      ].join('\n') + '\n',
    )

    const port = await getFreePort()
    const { child, ready, exited, output } = spawnDevServer(dir, port)
    await ready

    // Hold a keep-alive HTTP socket open while triggering a watch rebuild.
    const agent = new http.Agent({ keepAlive: true, maxSockets: 1 })
    try {
      await new Promise<void>((res, rej) => {
        const req = http.get(
          { host: '127.0.0.1', port, path: '/', agent, headers: { Connection: 'keep-alive' } },
          (resp) => {
            resp.resume()
            resp.on('end', () => res())
          },
        )
        req.on('error', rej)
      })

      let sigSentAt = 0
      const rebuildEntered = new Promise<void>((res, rej) => {
        const timer = setTimeout(
          () => rej(new Error(`timed out waiting for [rebuild-hook-entered]: ${output()}`)),
          8_000,
        )
        const onData = (chunk: Buffer): void => {
          if (chunk.toString('utf8').includes('[rebuild-hook-entered]')) {
            clearTimeout(timer)
            child.stdout?.off('data', onData)
            sigSentAt = Date.now()
            child.kill('SIGTERM')
            res()
          }
        }
        child.stdout?.on('data', onData)
      })

      writeFileSync(
        join(dir, 'posts', 'welcome.md'),
        [
          '---',
          'title: Updated During Shutdown',
          'date: 2026-06-02',
          'description: Verifies atomic swap finishes cleanly on SIGTERM',
          'tags: [notes]',
          '---',
          '',
          'Fresh content published before exit.',
        ].join('\n') + '\n',
      )

      await rebuildEntered
      const result = await exited
      const elapsedMs = Date.now() - sigSentAt

      expect(result.code).toBe(0)
      expect(result.signal).toBeNull()
      expect(elapsedMs).toBeLessThan(1_500)
      // The 400ms rebuild finished publishing cleanly after the 250ms HTTP drain timer, leaving valid dist/.
      const html = assertCleanDistTree(dir)
      expect(html).toContain('Updated During Shutdown')
    } finally {
      agent.destroy()
    }
  }, 15_000)
})
