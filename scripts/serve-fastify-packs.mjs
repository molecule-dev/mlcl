#!/usr/bin/env node
/**
 * Serves locally packed Fastify adapter tarballs as an npm registry overlay,
 * redirecting all other package requests transparently to https://registry.npmjs.org.
 *
 * Prints `PORT=<port>` to stdout once bound on 127.0.0.1.
 *
 * Usage:
 *   node scripts/serve-fastify-packs.mjs /path/to/packs
 */
import console from 'node:console'
import { createReadStream, existsSync, readFileSync } from 'node:fs'
import http from 'node:http'
import { join, resolve } from 'node:path'
import process from 'node:process'

const UPSTREAM = (process.env.FASTIFY_UPSTREAM_REGISTRY || 'https://registry.npmjs.org').replace(
  /\/+$/,
  '',
)
const packDir = resolve(process.argv[2] ?? '')
const manifestPath = join(packDir, 'manifest.json')
if (!packDir || !existsSync(manifestPath)) {
  console.error('Usage: node scripts/serve-fastify-packs.mjs <pack-dir>')
  process.exit(2)
}

const index = JSON.parse(readFileSync(manifestPath, 'utf8'))
const byName = new Map(index.packages.map((entry) => [entry.name, entry]))
const byFilename = new Map(index.packages.map((entry) => [entry.filename, entry]))

let baseUrl = ''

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
    createReadStream(join(packDir, filename)).pipe(res)
    return
  }

  const decodedName = decodeURIComponent(pathname.replace(/^\/+/, ''))
  const packed = byName.get(decodedName)
  if (packed) {
    const versionEntry = {
      ...packed.manifest,
      _id: `${packed.name}@${packed.version}`,
      dist: {
        shasum: packed.shasum,
        integrity: packed.integrity,
        tarball: `${baseUrl}/tarballs/${encodeURIComponent(packed.filename)}`,
      },
    }
    const packument = {
      _id: packed.name,
      name: packed.name,
      'dist-tags': { latest: packed.version },
      versions: { [packed.version]: versionEntry },
    }
    const body = JSON.stringify(packument)
    res.writeHead(200, {
      'content-type': 'application/json',
      'content-length': String(Buffer.byteLength(body)),
    })
    res.end(body)
    return
  }

  // Transparently redirect all published packages to upstream npm.
  res.writeHead(307, { location: `${UPSTREAM}${url}` })
  res.end()
})

server.listen(0, '127.0.0.1', () => {
  const address = server.address()
  const port = typeof address === 'object' && address ? address.port : 0
  baseUrl = `http://127.0.0.1:${port}`
  process.stdout.write(`PORT=${port}\n`)
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0))
  })
}
