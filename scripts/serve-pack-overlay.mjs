/**
 * Shared local npm registry overlay server for pre-publish adapter tarballs.
 *
 * Serves locally packed `.tgz` packages from `<pack-dir>/manifest.json` and
 * redirects all other package requests transparently to upstream npm.
 *
 * When `molecule` bumps a package version (for example `1.0.0` -> `1.1.0`)
 * before `mlcl/registry.json` updates its pin, the overlay aliases the pinned
 * version from `../registry.json` to the packed tarball (and rewrites exact
 * sibling pins inside the aliased entry) so `npm install` never fails with
 * `ETARGET` during the release window.
 */
import console from 'node:console'
import { createReadStream, existsSync, readFileSync } from 'node:fs'
import http from 'node:http'
import { dirname, join, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const DEFAULT_REGISTRY_PATH = join(dirname(fileURLToPath(import.meta.url)), '..', 'registry.json')

/**
 * Loads `moleculeVersions` from `registry.json`, falling back safely when the
 * file is missing or unreadable.
 *
 * @param registryPath - Absolute path to `registry.json`.
 * @returns Default version and per-package override pins.
 */
export function loadPinnedVersions(registryPath = DEFAULT_REGISTRY_PATH) {
  if (!registryPath || !existsSync(registryPath)) {
    return { defaultVersion: undefined, overrides: {} }
  }
  try {
    const parsed = JSON.parse(readFileSync(registryPath, 'utf8'))
    const versions = parsed?.moleculeVersions
    const defaultVersion =
      typeof versions?.default === 'string' && versions.default ? versions.default : undefined
    const rawOverrides = versions?.overrides
    const overrides =
      rawOverrides && typeof rawOverrides === 'object' && !Array.isArray(rawOverrides)
        ? rawOverrides
        : {}
    return { defaultVersion, overrides }
  } catch (_error) {
    // Missing or malformed registry.json must not prevent serving packed versions.
    return { defaultVersion: undefined, overrides: {} }
  }
}

/**
 * Resolves the version pinned in `registry.json` for a package name.
 *
 * @param name - Package name.
 * @param pinnedVersions - Output of `loadPinnedVersions`.
 * @returns Pinned version string, or `undefined` if none is configured.
 */
export function resolvePinnedVersion(name, pinnedVersions) {
  const override = pinnedVersions?.overrides?.[name]
  if (typeof override === 'string' && override) return override
  const fallback = pinnedVersions?.defaultVersion
  return typeof fallback === 'string' && fallback ? fallback : undefined
}

/**
 * Rewrites dependency ranges targeting sibling packed packages so an aliased
 * pinned version resolves sibling packages to their pinned versions instead of
 * pulling duplicate copies.
 *
 * @param deps - Original dependency map from the packed manifest.
 * @param byName - Map of packed package name -> pack index entry.
 * @param pinnedVersions - Output of `loadPinnedVersions`.
 * @returns Rewritten dependency map, or `undefined` when `deps` is absent.
 */
function rewriteSiblingDeps(deps, byName, pinnedVersions) {
  if (!deps || typeof deps !== 'object') return undefined
  const rewritten = {}
  for (const [depName, range] of Object.entries(deps)) {
    const sibling = byName.get(depName)
    const siblingPinned = sibling ? resolvePinnedVersion(depName, pinnedVersions) : undefined
    if (sibling && siblingPinned && siblingPinned !== sibling.version) {
      if (range === sibling.version) {
        rewritten[depName] = siblingPinned
        continue
      }
      if (range === `^${sibling.version}`) {
        rewritten[depName] = `^${siblingPinned}`
        continue
      }
      if (range === `~${sibling.version}`) {
        rewritten[depName] = `~${siblingPinned}`
        continue
      }
    }
    rewritten[depName] = range
  }
  return rewritten
}

/**
 * Builds the npm packument JSON object for one locally packed package,
 * exposing `packed.version` and (when different) an alias for the version
 * pinned in `registry.json`.
 *
 * @param packed - One package record from `manifest.json`.
 * @param baseUrl - Base HTTP URL of this overlay server (no trailing slash).
 * @param byName - Map of packed package name -> pack index entry.
 * @param pinnedVersions - Output of `loadPinnedVersions`.
 * @returns Packument object suitable for npm registry responses.
 */
export function buildPackument(packed, baseUrl, byName, pinnedVersions) {
  const dist = {
    shasum: packed.shasum,
    integrity: packed.integrity,
    tarball: `${baseUrl}/tarballs/${encodeURIComponent(packed.filename)}`,
  }
  const primaryEntry = {
    ...packed.manifest,
    version: packed.version,
    _id: `${packed.name}@${packed.version}`,
    dist,
  }
  const versions = { [packed.version]: primaryEntry }

  const pinnedVersion = resolvePinnedVersion(packed.name, pinnedVersions)
  if (pinnedVersion && pinnedVersion !== packed.version) {
    const aliasedDependencies = rewriteSiblingDeps(
      packed.manifest?.dependencies,
      byName,
      pinnedVersions,
    )
    const aliasedPeerDependencies = rewriteSiblingDeps(
      packed.manifest?.peerDependencies,
      byName,
      pinnedVersions,
    )
    const aliasedOptionalDependencies = rewriteSiblingDeps(
      packed.manifest?.optionalDependencies,
      byName,
      pinnedVersions,
    )
    versions[pinnedVersion] = {
      ...packed.manifest,
      ...(aliasedDependencies ? { dependencies: aliasedDependencies } : {}),
      ...(aliasedPeerDependencies ? { peerDependencies: aliasedPeerDependencies } : {}),
      ...(aliasedOptionalDependencies ? { optionalDependencies: aliasedOptionalDependencies } : {}),
      version: pinnedVersion,
      _id: `${packed.name}@${pinnedVersion}`,
      dist,
    }
  }

  return {
    _id: packed.name,
    name: packed.name,
    'dist-tags': { latest: packed.version },
    versions,
  }
}

/**
 * Creates an HTTP server serving packed tarballs and packuments from `packDir`,
 * redirecting all other requests to `upstream`.
 *
 * @param options - Overlay server configuration.
 * @param options.packDir - Directory holding `manifest.json` and `.tgz` files.
 * @param options.upstream - Upstream npm registry URL.
 * @param options.registryPath - Path to `registry.json` for pinned-version aliasing.
 * @returns Unbound Node HTTP server instance.
 */
export function createPackOverlayServer({
  packDir,
  upstream = 'https://registry.npmjs.org',
  registryPath = DEFAULT_REGISTRY_PATH,
}) {
  const resolvedPackDir = resolve(packDir)
  const manifestPath = join(resolvedPackDir, 'manifest.json')
  const index = JSON.parse(readFileSync(manifestPath, 'utf8'))
  const byName = new Map(index.packages.map((entry) => [entry.name, entry]))
  const byFilename = new Map(index.packages.map((entry) => [entry.filename, entry]))
  const pinnedVersions = loadPinnedVersions(registryPath)
  const cleanUpstream = upstream.replace(/\/+$/, '')

  const server = http.createServer((req, res) => {
    const url = req.url ?? '/'
    const pathname = url.split('?')[0]

    if (pathname.startsWith('/tarballs/')) {
      const filename = decodeURIComponent(pathname.slice('/tarballs/'.length))
      if (!byFilename.has(filename)) {
        res.writeHead(404, { 'content-type': 'application/json' })
        res.end('{"error":"Not found"}')
        return
      }
      res.writeHead(200, { 'content-type': 'application/octet-stream' })
      createReadStream(join(resolvedPackDir, filename)).pipe(res)
      return
    }

    const decodedName = decodeURIComponent(pathname.replace(/^\/+/, ''))
    const packed = byName.get(decodedName)
    if (packed) {
      const address = server.address()
      const port = typeof address === 'object' && address ? address.port : 0
      const baseUrl = `http://127.0.0.1:${port}`
      const packument = buildPackument(packed, baseUrl, byName, pinnedVersions)
      const body = JSON.stringify(packument)
      res.writeHead(200, {
        'content-type': 'application/json',
        'content-length': String(Buffer.byteLength(body)),
      })
      res.end(body)
      return
    }

    // Transparently redirect all published packages to upstream npm.
    res.writeHead(307, { location: `${cleanUpstream}${url}` })
    res.end()
  })

  return server
}

/**
 * CLI entrypoint for `serve-fastify-packs.mjs` and `serve-nestjs-packs.mjs`.
 *
 * @param options - CLI wrapper options.
 * @param options.scriptName - Script path displayed in usage errors.
 * @param options.upstreamEnvVar - Environment variable overriding the upstream registry URL.
 */
export function runPackOverlayCli({ scriptName, upstreamEnvVar }) {
  const upstream = process.env[upstreamEnvVar] || 'https://registry.npmjs.org'
  const packDir = resolve(process.argv[2] ?? '')
  const manifestPath = join(packDir, 'manifest.json')
  if (!packDir || !existsSync(manifestPath)) {
    console.error(`Usage: node ${scriptName} <pack-dir>`)
    process.exit(2)
  }

  const registryPath = process.env.MLCL_PACK_REGISTRY_PATH || DEFAULT_REGISTRY_PATH
  const server = createPackOverlayServer({ packDir, upstream, registryPath })
  server.listen(0, '127.0.0.1', () => {
    const address = server.address()
    const port = typeof address === 'object' && address ? address.port : 0
    process.stdout.write(`PORT=${port}\n`)
  })

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => {
      server.close(() => process.exit(0))
    })
  }
}
