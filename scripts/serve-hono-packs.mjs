import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createReadStream, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'

const [directory, runtime] = process.argv.slice(2)
const { revision, packages } = JSON.parse(readFileSync(join(directory, 'packages.json'), 'utf8'))
assert.equal(
  revision,
  process.env.HONO_MOLECULE_REF,
  'Hono package artifact does not match the source pin',
)
const byName = new Map(packages.map((pkg) => [pkg.manifest.name, pkg]))
const byTarball = new Map(packages.map((pkg) => [pkg.filename, pkg]))
const upstream = 'https://registry.npmjs.org'
const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, upstream)
    const pathname = decodeURIComponent(url.pathname)
    const tarball = pathname.startsWith('/tarballs/') && byTarball.get(pathname.slice(10))
    if (tarball) {
      response.writeHead(200, { 'content-type': 'application/octet-stream' })
      createReadStream(join(directory, tarball.filename)).pipe(response)
      return
    }
    const pkg = byName.get(pathname.slice(1))
    if (!pkg) {
      response.writeHead(307, { location: `${upstream}${request.url}` }).end()
      return
    }
    // Keep older published versions available for packages outside the Hono profiles.
    const published = await fetch(`${upstream}${url.pathname}`, {
      headers: { accept: 'application/vnd.npm.install-v1+json' },
      signal: AbortSignal.timeout(15_000),
    })
    const metadata =
      published.status === 404
        ? { name: pkg.manifest.name, 'dist-tags': { latest: pkg.manifest.version }, versions: {} }
        : await published.json()
    assert.ok(metadata.versions, `Unable to load public metadata for ${pkg.manifest.name}`)
    metadata.versions[pkg.manifest.version] = {
      ...pkg.manifest,
      dist: {
        tarball: `${registry}/tarballs/${pkg.filename}`,
        integrity: pkg.integrity,
        shasum: pkg.shasum,
      },
    }
    response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(metadata))
  } catch (_error) {
    // npm may retry a registry failure. Keep the upstream request details out of its logs.
    response.writeHead(502).end()
  }
})

await new Promise((ready) => server.listen(0, '127.0.0.1', ready))
const registry = `http://127.0.0.1:${server.address().port}`
const inherited = [
  'PATH',
  'HOME',
  'USERPROFILE',
  'TMPDIR',
  'CI',
  'RUNNER_TEMP',
  'DENO_DIR',
  'XDG_CONFIG_HOME',
  'PLAYWRIGHT_BROWSERS_PATH',
  'NODE_EXTRA_CA_CERTS',
  'NODE_USE_ENV_PROXY',
  'HTTP_PROXY',
  'HTTPS_PROXY',
  'NO_PROXY',
  'http_proxy',
  'https_proxy',
  'no_proxy',
  'npm_config_cache',
  'npm_config_prefer_offline',
  'HONO_MOLECULE_REF',
  'HONO_BROWSER_TMPDIR',
  'HONO_BROWSER_RECEIPT',
  'HONO_POSTGRES_CONTAINER',
]
const env = Object.fromEntries(
  inherited.map((key) => [key, process.env[key]]).filter(([, value]) => value !== undefined),
)
const run = spawn('bash', ['scripts/test-hono-browser.sh', runtime], {
  stdio: 'inherit',
  env: { ...env, npm_config_registry: registry, npm_config_audit: 'false' },
})
run.once('exit', (code) => {
  process.exitCode = code ?? 1
  server.close()
})
