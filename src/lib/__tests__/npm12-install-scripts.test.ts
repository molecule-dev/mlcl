import { once } from 'node:events'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'

import { execa } from 'execa'
import { afterEach, expect, it, vi } from 'vitest'

import { writeInstallScriptEntries } from '../install-scripts.js'
import { npmInstall } from '../npm-install.js'
import { singlePackResult } from '../npm-pack-json.js'

const npmVersion = '12.2.3'
const marker = 'install-script-ran'
const install = `node -e "require('node:fs').writeFileSync('${marker}', 'yes')"`
const version = '1.0.0'

vi.mock('../registry.js', () => ({
  loadInstallScriptDecisions: () => ({
    'mlcl-fixture-direct': { run: true },
    '@mlcl-fixture/approved': { run: true },
    'mlcl-fixture-refused': { run: false },
  }),
}))

afterEach(() => vi.unstubAllEnvs())

/** Serve npm registry metadata and packed test packages over loopback. */
async function fixtureRegistry(root: string): Promise<{ registry: string; close: () => void }> {
  const routes = new Map<string, string | Buffer>()
  const server = createServer((request, response) => {
    const body = routes.get(decodeURIComponent(request.url ?? ''))
    if (body === undefined) {
      response.writeHead(404).end()
      return
    }
    response.setHeader(
      'Content-Type',
      typeof body === 'string' ? 'application/json' : 'application/octet-stream',
    )
    response.end(body)
  })
  const listening = once(server, 'listening')
  server.listen(0, '127.0.0.1')
  try {
    await listening
    const address = server.address()
    if (!address || typeof address === 'string')
      throw new Error('Fixture registry needs a TCP port')
    const registry = `http://127.0.0.1:${address.port}`
    const packages = {
      'mlcl-fixture-direct': {
        dependencies: {
          'transitive-approved': `npm:@mlcl-fixture/approved@${version}`,
          'transitive-refused': `npm:mlcl-fixture-refused@${version}`,
        },
      },
      '@mlcl-fixture/approved': {},
      'mlcl-fixture-refused': {},
    }

    for (const [name, extra] of Object.entries(packages)) {
      const directory = join(root, 'packages', name)
      mkdirSync(directory, { recursive: true })
      const manifest = { name, version, scripts: { install }, ...extra }
      writeFileSync(join(directory, 'package.json'), JSON.stringify(manifest))
      const packed = await execa('npm', ['pack', '--json', '--ignore-scripts'], { cwd: directory })
      const { filename } = singlePackResult(packed.stdout)
      const tarball = `/${name}/-/${name.split('/').at(-1)}-${version}.tgz`
      routes.set(tarball, readFileSync(join(directory, filename)))
      routes.set(
        `/${name}`,
        JSON.stringify({
          name,
          'dist-tags': { latest: version },
          versions: { [version]: { ...manifest, dist: { tarball: registry + tarball } } },
        }),
      )
    }
    return { registry, close: () => server.close() }
  } catch (error) {
    server.close()
    throw error
  }
}

it(
  'keeps npm 12 install decisions for direct and aliased transitive dependencies',
  { timeout: 90_000 },
  async ({ skip }) => {
    const root = mkdtempSync(join(tmpdir(), 'mlcl-npm12-policy-'))
    let close: (() => void) | undefined
    try {
      const prefix = join(root, 'npm')
      const bootstrap = await execa(
        'npm',
        [
          'install',
          '--prefix',
          prefix,
          '--ignore-scripts',
          '--no-audit',
          '--no-fund',
          '--prefer-offline',
          '--fetch-retries=0',
          '--fetch-timeout=15000',
          `npm@${npmVersion}`,
        ],
        { cwd: root, reject: false },
      )
      if (
        bootstrap.failed &&
        /\b(?:ENOTCACHED|ENOTFOUND|EAI_AGAIN|ENETUNREACH|ECONNREFUSED|ETIMEDOUT)\b/.test(
          bootstrap.stderr,
        )
      ) {
        skip(`npm@${npmVersion} is unavailable from the cache while the registry is unreachable`)
      }
      expect(bootstrap.exitCode, bootstrap.stderr).toBe(0)
      vi.stubEnv(
        'PATH',
        `${join(prefix, 'node_modules', '.bin')}${delimiter}${process.env.PATH ?? ''}`,
      )
      expect((await execa('npm', ['--version'], { cwd: root })).stdout).toBe(npmVersion)

      const fixture = await fixtureRegistry(root)
      close = fixture.close
      vi.stubEnv('npm_config_registry', fixture.registry)
      vi.stubEnv('npm_config_cache', join(root, 'cache'))
      vi.stubEnv('npm_config_offline', undefined)
      vi.stubEnv('npm_config_strict_allow_scripts', 'true')

      const app = join(root, 'app')
      mkdirSync(app)
      const manifest = {
        name: 'mlcl-npm12-policy-fixture',
        dependencies: { 'mlcl-fixture-direct': version },
      }
      const manifestPath = join(app, 'package.json')
      writeFileSync(manifestPath, JSON.stringify(manifest))
      const markerExists = (name: string): boolean =>
        existsSync(join(app, 'node_modules', name, marker))
      const expectMarkers = (): void => {
        expect(markerExists('mlcl-fixture-direct')).toBe(true)
        expect(markerExists('transitive-approved')).toBe(true)
        expect(markerExists('transitive-refused')).toBe(false)
      }

      await npmInstall(app, { wholeTree: true })
      expectMarkers()

      // npm ci must run the same policy after mlcl trims decisions from the root manifest.
      const ci = ['ci', '--no-audit', '--no-fund']
      await execa('npm', ci, { cwd: app })
      expectMarkers()

      // A prior install left the aliased package on disk with its script skipped.
      const existingPolicy = { [`mlcl-fixture-direct@${version}`]: true }
      writeFileSync(manifestPath, JSON.stringify({ ...manifest, allowScripts: existingPolicy }))
      rmSync(join(app, 'node_modules', 'transitive-approved', marker))
      await npmInstall(app, { wholeTree: true })
      expectMarkers()

      // The read-from-lock route used for creates with --skip-install needs those same identities.
      writeFileSync(manifestPath, JSON.stringify({ ...manifest, allowScripts: existingPolicy }))
      writeInstallScriptEntries(app)
      expect(JSON.parse(readFileSync(manifestPath, 'utf8')).allowScripts).toEqual({
        ...existingPolicy,
        '@mlcl-fixture/approved': true,
        'mlcl-fixture-refused': false,
      })
      await execa('npm', ci, { cwd: app })
      expectMarkers()
    } finally {
      close?.()
      rmSync(root, { recursive: true, force: true })
    }
  },
)
