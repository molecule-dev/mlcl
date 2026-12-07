import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const [checkout, output] = process.argv.slice(2).map((value) => resolve(value))
const registry = JSON.parse(readFileSync(new URL('../registry.json', import.meta.url), 'utf8'))
const pins = new Map()
for (const runtime of Object.values(registry.apiRuntimes)) {
  for (const [name, version] of Object.entries(runtime.versions ?? {})) {
    assert.equal(pins.get(name) ?? version, version, `Conflicting Hono versions for ${name}`)
    pins.set(name, version)
  }
  for (const name of runtime.packages) {
    if (/(?:-hono|-webcrypto|-scrypt|-database-d1|-scheduler-cloudflare)$/.test(name)) {
      pins.set(name, registry.moleculeVersions.overrides[name] ?? registry.moleculeVersions.default)
    }
  }
}

const revision = execFileSync('git', ['rev-parse', 'HEAD'], {
  cwd: checkout,
  encoding: 'utf8',
}).trim()
assert.equal(
  revision,
  process.env.HONO_MOLECULE_REF,
  'Molecule checkout must match the CI source pin',
)
execFileSync('npm', ['run', 'build', '--', `--only=${[...pins.keys()].join(',')}`], {
  cwd: checkout,
  stdio: 'inherit',
})

mkdirSync(output, { recursive: true })
const packages = []
for (const [name, version] of pins) {
  const directory = registry.packages[name].path
  const manifest = JSON.parse(readFileSync(join(checkout, directory, 'package.json'), 'utf8'))
  assert.equal(manifest.name, name)
  assert.equal(
    manifest.version,
    version,
    `Companion source version differs from the scaffold pin for ${name}`,
  )
  const raw = execFileSync(
    'npm',
    ['pack', '--ignore-scripts', '--json', '--pack-destination', output, `./${directory}`],
    { cwd: checkout, encoding: 'utf8' },
  )
  const [{ filename, integrity, shasum, files }] = JSON.parse(raw)
  assert.ok(
    files.some((file) => file.path.startsWith('dist/')),
    `${name} must include compiled files`,
  )
  packages.push({ manifest, filename, integrity, shasum })
}
writeFileSync(join(output, 'packages.json'), `${JSON.stringify({ revision, packages }, null, 2)}\n`)
