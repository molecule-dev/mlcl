import { type ChildProcess, execFile, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

import { afterEach, describe, expect, it } from 'vitest'

const execFileAsync = promisify(execFile)
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')

interface PackumentVersion {
  name: string
  version: string
  _id: string
  dependencies?: Record<string, string>
  dist: {
    shasum: string
    integrity: string
    tarball: string
  }
}

interface Packument {
  _id: string
  name: string
  'dist-tags': { latest: string }
  versions: Record<string, PackumentVersion>
}

interface RunningOverlay {
  port: number
  baseUrl: string
  stop: () => Promise<void>
}

const tempDirs: string[] = []
const runningServers: RunningOverlay[] = []

afterEach(async () => {
  await Promise.all(runningServers.splice(0).map((server) => server.stop()))
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

/** Creates a packed `.tgz` fixture + `manifest.json` entry using real `npm pack`. */
async function packFixturePackage(
  fixtureDir: string,
  packsDir: string,
  manifest: Record<string, unknown>,
): Promise<{
  name: string
  version: string
  filename: string
  shasum: string
  integrity: string
  manifest: Record<string, unknown>
}> {
  const pkgDir = join(fixtureDir, String(manifest.name).replace(/[^a-z0-9-]/gi, '_'))
  await mkdir(pkgDir, { recursive: true })
  await writeFile(join(pkgDir, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`)
  await writeFile(join(pkgDir, 'index.js'), 'export const ok = true\n')

  const { stdout } = await execFileAsync(
    'npm',
    ['pack', '--json', '--pack-destination', packsDir],
    { cwd: pkgDir, encoding: 'utf8' },
  )
  const parsed = JSON.parse(stdout) as { filename: string }[] | { filename: string }
  const info = Array.isArray(parsed) ? parsed[0] : parsed
  const filename = info.filename
  const bytes = await readFile(join(packsDir, filename))

  return {
    name: String(manifest.name),
    version: String(manifest.version),
    filename,
    shasum: createHash('sha1').update(bytes).digest('hex'),
    integrity: `sha512-${createHash('sha512').update(bytes).digest('base64')}`,
    manifest,
  }
}

/** Starts one of the `serve-*-packs.mjs` overlay CLIs and waits for its bound port. */
async function startOverlay(
  scriptRelPath: string,
  packDir: string,
  envOverrides: Record<string, string> = {},
): Promise<RunningOverlay> {
  const child: ChildProcess = spawn(process.execPath, [join(ROOT, scriptRelPath), packDir], {
    env: { ...process.env, ...envOverrides },
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  const port = await new Promise<number>((resolvePort, rejectPort) => {
    let stdout = ''
    let stderr = ''
    const timer = setTimeout(() => {
      rejectPort(new Error(`Overlay timed out waiting for PORT. stderr: ${stderr}`))
    }, 10_000)

    child.stdout?.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf8')
      const match = /^PORT=(\d+)$/m.exec(stdout)
      if (match) {
        clearTimeout(timer)
        resolvePort(Number(match[1]))
      }
    })
    child.stderr?.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8')
    })
    child.once('exit', (code) => {
      clearTimeout(timer)
      rejectPort(new Error(`Overlay exited prematurely (${String(code)}). stderr: ${stderr}`))
    })
  })

  const overlay: RunningOverlay = {
    port,
    baseUrl: `http://127.0.0.1:${port}`,
    stop: async () => {
      if (child.exitCode !== null || child.killed) return
      await new Promise<void>((resolveStop) => {
        child.once('exit', () => resolveStop())
        child.kill('SIGTERM')
      })
    },
  }
  runningServers.push(overlay)
  return overlay
}

describe('local adapter pack overlay servers', () => {
  it.each([
    {
      runtime: 'fastify',
      script: 'scripts/serve-fastify-packs.mjs',
      serverPkg: '@molecule/api-server-default-fastify',
      bondsPkg: '@molecule/api-bonds-default-fastify',
    },
    {
      runtime: 'nestjs',
      script: 'scripts/serve-nestjs-packs.mjs',
      serverPkg: '@molecule/api-server-default-nestjs',
      bondsPkg: '@molecule/api-bonds-default-nestjs',
    },
  ])(
    'aliases registry.json pinned version alongside bumped packed version for $runtime',
    async ({ script, serverPkg, bondsPkg }) => {
      const workDir = await mkdtemp(join(tmpdir(), 'mlcl-pack-overlay-'))
      tempDirs.push(workDir)
      const packsDir = join(workDir, 'packs')
      await mkdir(packsDir, { recursive: true })

      const registry = JSON.parse(await readFile(join(ROOT, 'registry.json'), 'utf8')) as {
        moleculeVersions: { default: string; overrides: Record<string, string> }
      }
      const pinnedServer =
        registry.moleculeVersions.overrides[serverPkg] ?? registry.moleculeVersions.default
      const pinnedBonds =
        registry.moleculeVersions.overrides[bondsPkg] ?? registry.moleculeVersions.default
      const bumpedVersion = pinnedServer === '9.9.0' ? '9.9.1' : '9.9.0'

      const packedServer = await packFixturePackage(workDir, packsDir, {
        name: serverPkg,
        version: bumpedVersion,
        type: 'module',
        main: 'index.js',
      })
      const packedBonds = await packFixturePackage(workDir, packsDir, {
        name: bondsPkg,
        version: bumpedVersion,
        type: 'module',
        main: 'index.js',
        dependencies: {
          [serverPkg]: bumpedVersion,
        },
      })

      await writeFile(
        join(packsDir, 'manifest.json'),
        `${JSON.stringify({ moleculeRevision: 'test', packages: [packedServer, packedBonds] }, null, 2)}\n`,
      )

      const overlay = await startOverlay(script, packsDir)

      const bondsRes = await fetch(`${overlay.baseUrl}/${encodeURIComponent(bondsPkg)}`)
      expect(bondsRes.status).toBe(200)
      const packument = (await bondsRes.json()) as Packument

      expect(packument['dist-tags'].latest).toBe(bumpedVersion)
      expect(Object.keys(packument.versions).sort()).toEqual([pinnedBonds, bumpedVersion].sort())

      const bumpedEntry = packument.versions[bumpedVersion]
      const pinnedEntry = packument.versions[pinnedBonds]
      expect(bumpedEntry._id).toBe(`${bondsPkg}@${bumpedVersion}`)
      expect(bumpedEntry.dependencies?.[serverPkg]).toBe(bumpedVersion)

      expect(pinnedEntry.version).toBe(pinnedBonds)
      expect(pinnedEntry._id).toBe(`${bondsPkg}@${pinnedBonds}`)
      expect(pinnedEntry.dist).toEqual(bumpedEntry.dist)
      expect(pinnedEntry.dependencies?.[serverPkg]).toBe(pinnedServer)

      // Redirects unrelated packages transparently to upstream npm.
      const upstreamRes = await fetch(`${overlay.baseUrl}/left-pad`, { redirect: 'manual' })
      expect(upstreamRes.status).toBe(307)
      expect(upstreamRes.headers.get('location')).toBe('https://registry.npmjs.org/left-pad')

      // Real npm install resolves the registry-pinned 1.0.0 version against the 9.9.0 tarball cleanly.
      const consumerDir = join(workDir, 'consumer')
      await mkdir(consumerDir, { recursive: true })
      await writeFile(
        join(consumerDir, 'package.json'),
        `${JSON.stringify(
          {
            name: 'overlay-consumer',
            version: '1.0.0',
            private: true,
            dependencies: {
              [serverPkg]: pinnedServer,
              [bondsPkg]: pinnedBonds,
            },
          },
          null,
          2,
        )}\n`,
      )

      await execFileAsync(
        'npm',
        ['install', '--no-audit', '--no-fund', `--registry=${overlay.baseUrl}`],
        {
          cwd: consumerDir,
          encoding: 'utf8',
        },
      )
      expect(
        existsSync(join(consumerDir, 'node_modules', ...serverPkg.split('/'), 'index.js')),
      ).toBe(true)
      expect(
        existsSync(join(consumerDir, 'node_modules', ...bondsPkg.split('/'), 'index.js')),
      ).toBe(true)
      // Sibling dependency rewrite prevents installing a duplicate nested copy of the server package.
      expect(
        existsSync(join(consumerDir, 'node_modules', ...bondsPkg.split('/'), 'node_modules')),
      ).toBe(false)
    },
  )

  it('falls back safely when registry.json is missing and avoids duplicate aliases when versions match', async () => {
    const workDir = await mkdtemp(join(tmpdir(), 'mlcl-pack-overlay-fallback-'))
    tempDirs.push(workDir)
    const packsDir = join(workDir, 'packs')
    await mkdir(packsDir, { recursive: true })

    const pkgName = '@molecule/api-server-default-fastify'
    const registry = JSON.parse(await readFile(join(ROOT, 'registry.json'), 'utf8')) as {
      moleculeVersions: { default: string; overrides: Record<string, string> }
    }
    const pinnedVersion =
      registry.moleculeVersions.overrides[pkgName] ?? registry.moleculeVersions.default

    const packed = await packFixturePackage(workDir, packsDir, {
      name: pkgName,
      version: pinnedVersion,
      type: 'module',
      main: 'index.js',
    })
    await writeFile(
      join(packsDir, 'manifest.json'),
      `${JSON.stringify({ moleculeRevision: 'test', packages: [packed] }, null, 2)}\n`,
    )

    // Matching version emits a single entry (no redundant alias).
    const sameOverlay = await startOverlay('scripts/serve-fastify-packs.mjs', packsDir)
    const sameRes = await fetch(`${sameOverlay.baseUrl}/${encodeURIComponent(pkgName)}`)
    const samePackument = (await sameRes.json()) as Packument
    expect(Object.keys(samePackument.versions)).toEqual([pinnedVersion])

    // Missing registry.json falls back cleanly without crashing.
    const missingOverlay = await startOverlay('scripts/serve-nestjs-packs.mjs', packsDir, {
      MLCL_PACK_REGISTRY_PATH: join(workDir, 'does-not-exist.json'),
    })
    const missingRes = await fetch(`${missingOverlay.baseUrl}/${encodeURIComponent(pkgName)}`)
    expect(missingRes.status).toBe(200)
    const missingPackument = (await missingRes.json()) as Packument
    expect(Object.keys(missingPackument.versions)).toEqual([pinnedVersion])
  })
})
