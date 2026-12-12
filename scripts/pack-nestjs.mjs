#!/usr/bin/env node
/**
 * Packs the five NestJS adapter packages from a Molecule checkout into `.tgz`
 * tarballs and writes a `manifest.json` index for `serve-nestjs-packs.mjs`.
 *
 * Usage:
 *   node scripts/pack-nestjs.mjs --molecule=/path/to/molecule --out=/path/to/packs
 */
import { execFileSync } from 'node:child_process'
import console from 'node:console'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const NESTJS_PACKAGE_DIRS = [
  'packages/api/bonds/middleware/body-parser-nestjs',
  'packages/api/bonds/middleware/cookie-parser-nestjs',
  'packages/api/bonds/middleware/cors-nestjs',
  'packages/api/infrastructure/server-default-nestjs',
  'packages/api/infrastructure/bonds-default-nestjs',
]

const argv = process.argv.slice(2)
const flag = (name) => argv.find((arg) => arg.startsWith(`${name}=`))?.slice(name.length + 1)

const moleculeDir = resolve(
  flag('--molecule') ?? process.env.NESTJS_MOLECULE_DIR ?? join(ROOT, '..', 'molecule'),
)
const outDir = resolve(flag('--out') ?? join(ROOT, '.nestjs-packs'))
mkdirSync(outDir, { recursive: true })

let moleculeRevision = 'unknown'
try {
  moleculeRevision = execFileSync('git', ['rev-parse', 'HEAD'], {
    cwd: moleculeDir,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim()
} catch (_error) {
  // Exported trees without .git still pack cleanly.
}

const packages = []
for (const relDir of NESTJS_PACKAGE_DIRS) {
  const pkgDir = join(moleculeDir, relDir)
  const manifestPath = join(pkgDir, 'package.json')
  if (!existsSync(manifestPath)) {
    throw new Error(`Missing NestJS package manifest: ${manifestPath}`)
  }
  const distEntry = join(pkgDir, 'dist', 'index.js')
  if (!existsSync(distEntry)) {
    throw new Error(
      `NestJS package is not built (${distEntry} missing). Build the 5 NestJS packages in ${moleculeDir} first.`,
    )
  }

  const packOutput = execFileSync('npm', ['pack', '--json', '--pack-destination', outDir], {
    cwd: pkgDir,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const parsed = JSON.parse(packOutput)
  const info = Array.isArray(parsed) ? parsed[0] : parsed
  const filename = info?.filename
  if (typeof filename !== 'string' || !filename) {
    throw new Error(`npm pack did not report a tarball filename for ${relDir}`)
  }

  const tarballPath = join(outDir, filename)
  const bytes = readFileSync(tarballPath)
  const shasum = createHash('sha1').update(bytes).digest('hex')
  const integrity = `sha512-${createHash('sha512').update(bytes).digest('base64')}`
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))

  packages.push({
    name: manifest.name,
    version: manifest.version,
    filename,
    shasum,
    integrity,
    manifest,
  })
}

const index = { moleculeRevision, packages }
writeFileSync(join(outDir, 'manifest.json'), `${JSON.stringify(index, null, 2)}\n`)
console.log(JSON.stringify(index, null, 2))
