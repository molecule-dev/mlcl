#!/usr/bin/env node
/**
 * Prerender — turns the client build into a static site, in Node, with no
 * browser. Pass --build to build the client shell and prerender it in one run.
 *
 * 1. Bundles src/entry-server.tsx with Vite's SSR build (the same config and
 *    the same @molecule/* packages as the client bundle) and imports it.
 * 2. For every path `getStaticPaths()` returns, calls `render(path)` and
 *    writes the markup into the client shell (`dist/index.html`): the `#root`
 *    body, `<title>`, the description metas and any extra `<head>` markup the
 *    page asks for. `/` becomes `dist/index.html`; `/about/` becomes
 *    `dist/about/index.html`, so every static host serves it at `/about/`.
 * 3. Writes every file `getStaticFiles()` returns (feeds, sitemap, llms.txt,
 *    JSON, raw markdown) to the same path under `dist/`.
 *
 * The SPA bundle still loads on every page and hydrates the markup; crawlers
 * and the first paint get real HTML. `npm run dev` serves every route through
 * the same entry and the same shell injection (vite-static-site-plugin.ts),
 * so a page hydrates in the preview exactly as it does on the host.
 *
 * BASE_PATH only changes the URLs inside the pages (Vite's `base`); files are
 * always written relative to `dist/`, because a host serves `dist/` at the
 * base path. A page whose markup is empty fails the build: an empty page is
 * never a valid static page.
 */
import { existsSync } from 'node:fs'
import { chmod, mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { build } from 'vite'

import { rootRelativeAssetsPlugin } from '@molecule/app-vite-config-default/assets'

import { injectPage } from './inject-page.mjs'

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DIST = join(appRoot, 'dist')
const SSR_OUT = join(appRoot, 'node_modules', '.cache', 'mol-prerender')
const configFile = join(appRoot, 'vite.config.ts')
const buildClient = process.argv.includes('--build')
const plugins = buildClient ? [rootRelativeAssetsPlugin({ prerender: true })] : []

/** Bundle the server entry with the app's own Vite config and import it. */
async function loadEntry() {
  await build({
    configFile,
    root: appRoot,
    plugins,
    logLevel: buildClient ? 'warn' : 'error',
    build: {
      ssr: join(appRoot, 'src', 'entry-server.tsx'),
      outDir: SSR_OUT,
      emptyOutDir: true,
      copyPublicDir: false,
      minify: false,
      sourcemap: false,
    },
  })
  const file = join(SSR_OUT, 'entry-server.js')
  if (!existsSync(file)) throw new Error(`prerender: the SSR build produced no ${file}`)
  return import(pathToFileURL(file).href)
}

/** `/` → <out>/index.html, `/about/` → <out>/about/index.html, `/x.md` → <out>/x.md. */
function outputFileFor(outDir, sitePath) {
  if (sitePath === '/') return join(outDir, 'index.html')
  const relative = sitePath.replace(/^\/+/, '')
  const candidate = /\.[a-z0-9]+$/i.test(relative)
    ? resolve(outDir, relative)
    : resolve(outDir, relative.replace(/\/+$/, ''), 'index.html')
  if (candidate !== outDir && !candidate.startsWith(`${outDir}${sep}`)) {
    throw new Error(`prerender: refusing to write outside dist/: ${sitePath}`)
  }
  return candidate
}

async function writeOutput(outDir, sitePath, content) {
  const file = outputFileFor(outDir, sitePath)
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, content)
  return file
}

/**
 * Swap a completed staging directory into `dist/` atomically, preserving the
 * previous `dist/` if any step before the swap fails (and restoring it if the
 * rename fails).
 */
async function swapIntoDist(stagingDir) {
  const backupDir = `${DIST}.prev-${process.pid}-${Date.now()}`
  const hadDist = existsSync(DIST)
  if (hadDist) await rename(DIST, backupDir)
  try {
    await rename(stagingDir, DIST)
  } catch (error) {
    if (hadDist && !existsSync(DIST) && existsSync(backupDir)) {
      await rename(backupDir, DIST)
    }
    throw error
  }
  if (hadDist && existsSync(backupDir)) {
    await rm(backupDir, { recursive: true, force: true })
  }
}

/**
 * Collects configured secret values from the build environment so the staged
 * output verifier can refuse to publish a build that leaked a credential.
 */
function configuredSecretValues() {
  const SECRET_KEY_RE = /(?:^|_)(?:API_KEY|SECRET|SECRET_KEY|ACCESS_TOKEN|PRIVATE_KEY)$/i
  const values = []
  for (const [key, raw] of Object.entries(process.env)) {
    if (!SECRET_KEY_RE.test(key)) continue
    const val = (raw ?? '').trim()
    if (val.length >= 16) values.push({ key, val })
  }
  return values
}

/**
 * Verifies the staged output before swapping it into `dist/`:
 * - Every HTML page carries non-empty `#root` markup and no unreplaced `%BASE_URL%`.
 * - No emitted text file leaks a configured secret environment value.
 */
async function verifyStagedOutput(outDir) {
  const secrets = configuredSecretValues()
  const TEXT_EXT_RE =
    /\.(?:html|js|mjs|cjs|css|json|jsonl|ndjson|xml|txt|md|svg|yaml|yml|csv|tsv|log)$/i
  async function walk(dir) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name)
      if (entry.isDirectory()) {
        await walk(full)
        continue
      }
      if (!entry.isFile() || !TEXT_EXT_RE.test(entry.name)) continue
      const content = await readFile(full, 'utf8')
      if (entry.name.endsWith('.html')) {
        if (content.includes('%BASE_URL%')) {
          throw new Error(`prerender verify: unreplaced %BASE_URL% in ${full}`)
        }
        if (/<div id="root">\s*<\/div>/.test(content)) {
          throw new Error(`prerender verify: empty #root in ${full}`)
        }
      }
      for (const { key, val } of secrets) {
        if (content.includes(val)) {
          throw new Error(`prerender verify: configured secret ${key} leaked into ${full}`)
        }
      }
    }
  }
  await walk(outDir)
}

async function main() {
  // Stage into a sibling temp directory when --build runs so a malformed post
  // or render failure never destroys an existing working dist/.
  const staging = buildClient ? await mkdtemp(join(appRoot, '.dist-staging-')) : null
  if (staging) await chmod(staging, 0o755)
  const outDir = staging ?? DIST
  try {
    if (buildClient) {
      await build({
        root: appRoot,
        configFile,
        plugins,
        logLevel: 'warn',
        build: { outDir, emptyOutDir: true },
      })
    }
    const shellPath = join(outDir, 'index.html')
    if (!existsSync(shellPath)) {
      throw new Error(`prerender: ${shellPath} is missing — run \`vite build\` first`)
    }
    const shell = await readFile(shellPath, 'utf8')
    const entry = await loadEntry()

    const paths = await entry.getStaticPaths()
    if (!Array.isArray(paths) || paths.length === 0) {
      throw new Error('prerender: getStaticPaths() returned no routes')
    }
    const seen = new Set()
    for (const sitePath of paths) {
      if (seen.has(sitePath)) throw new Error(`prerender: route listed twice: ${sitePath}`)
      seen.add(sitePath)
      const page = await entry.render(sitePath)
      if (!page || typeof page.html !== 'string' || !page.html.trim()) {
        throw new Error(`prerender: ${sitePath} rendered no markup`)
      }
      await writeOutput(outDir, sitePath, injectPage(shell, page))
    }

    const files = await entry.getStaticFiles()
    for (const file of files) {
      if (seen.has(file.path)) throw new Error(`prerender: ${file.path} is both a route and a file`)
      seen.add(file.path)
      await writeOutput(outDir, file.path, file.content)
    }

    await verifyStagedOutput(outDir)
    if (staging) await swapIntoDist(staging)
    console.log(`prerender: ${paths.length} page(s) + ${files.length} file(s) → ${DIST}`)
  } catch (error) {
    if (staging && existsSync(staging)) {
      await rm(staging, { recursive: true, force: true })
    }
    throw error
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
