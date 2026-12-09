/** Project detection, package planning and generated ASGI wiring for the Python backend. */

import { createHash, generateKeyPairSync, randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join, relative, resolve } from 'node:path'

import { CLI_COMMAND } from '#cli-command'
import { execa } from 'execa'
import { z } from 'zod'

import { parseEnvKeys, renderEnvSecretLines } from './env-file.js'
import { withProjectLock } from './project-lock.js'
import { getRawRegistry } from './registry.js'
import type { PythonApiRegistry } from './schema.js'
import { generateSecretValues } from './secret-generate.js'

const MANIFEST = 'molecule.python.json'
const GENERATED = 'molecule_generated.py'
const NODE_RUNTIME = '.molecule-python-node'
const HEALTH_TEST = 'tests/test_app.py'
const LEGACY_HEALTH_PROBE = '        assert client.get("/health/ready").json() == {"status": "ok"}'
const HEALTH_PROBE = '        assert client.get("/health/live").status_code == 200'

function generatedHealthTest(probe: string): string {
  return [
    'from fastapi.testclient import TestClient',
    '',
    'from app import app',
    '',
    '',
    'def test_health():',
    '    with TestClient(app) as client:',
    probe,
    '',
  ].join('\n')
}

const STATE = z.object({
  version: z.union([z.literal(1), z.literal(2)]),
  packages: z.array(z.string()),
  injected: z.array(z.string()),
  nodeRuntime: z
    .string()
    .regex(/^[a-f0-9]{16}$/)
    .optional(),
})
type State = z.infer<typeof STATE>

/** Find a generated Python API directory from inside a backend or at a workspace root. */
export function detectPythonProject(start: string): string | undefined {
  for (let dir = resolve(start); ; dir = dirname(dir)) {
    if (isPythonProject(dir)) return dir
    if (isPythonProject(join(dir, 'api'))) return join(dir, 'api')
    if (dirname(dir) === dir) return undefined
  }
}

/** Check for a project marker in one directory. */
export function isPythonProject(dir: string): boolean {
  return existsSync(join(dir, MANIFEST)) && existsSync(join(dir, 'pyproject.toml'))
}

function registry(): PythonApiRegistry {
  const config = getRawRegistry().pythonApi
  if (!config) throw new Error('The active Molecule registry has no Python backend configuration.')
  return config
}

function packageNames(config: PythonApiRegistry, names: string[]): string[] {
  const resolved = new Set<string>()
  const pending = [...names]
  for (const name of pending) {
    if (resolved.has(name)) continue
    if (!Object.hasOwn(config.packages, name))
      throw new Error(`${name} is unavailable on the Python backend.`)
    resolved.add(name)
    const entry = config.packages[name]
    pending.push(...(entry.requires ?? []))
    if (typeof entry.provider?.database === 'string') pending.push(entry.provider.database)
  }
  return [...resolved].sort()
}

function databasePackage(config: PythonApiRegistry, names: string[]): string {
  const databases = names.filter((name) => config.packages[name]?.database)
  if (databases.length > 1)
    throw new Error(
      `Select one Python database provider. Use ${CLI_COMMAND} swap to change providers.`,
    )
  return databases[0] ?? config.defaultDatabase
}

function roleOf(config: PythonApiRegistry, name: string): string | undefined {
  const entry = config.packages[name]
  return entry?.database ? 'database' : entry?.provider?.role
}

function providerKey(config: PythonApiRegistry, name: string): string | undefined {
  const role = roleOf(config, name)
  const providerName = config.packages[name]?.provider?.name
  return providerName ? `${role}:${providerName}` : role
}

function upgradeProviderSelections(config: PythonApiRegistry, state: State): State {
  if (state.version === 2) return state
  // Older projects could list implicit defaults alongside their replacements. Only the
  // replacement had wiring metadata, so keep that provider active when upgrading the manifest.
  const defaults = new Set(Object.values(config.defaultProviders ?? {}))
  const replaced = new Set(
    state.packages.filter((name) => !defaults.has(name)).map((name) => providerKey(config, name)),
  )
  const keep = (name: string): boolean =>
    !defaults.has(name) || !replaced.has(providerKey(config, name))
  return {
    ...state,
    version: 2,
    packages: state.packages.filter(keep),
    injected: state.injected.filter(keep),
  }
}

function assertUniqueProviders(config: PythonApiRegistry, names: string[]): void {
  const registrations = new Set<string>()
  for (const name of names) {
    const key = providerKey(config, name)
    if (!key) continue
    if (registrations.has(key))
      throw new Error(
        `Select one Python ${key} provider. Use ${CLI_COMMAND} swap to change providers.`,
      )
    registrations.add(key)
  }
}

function dependency(config: PythonApiRegistry, names: string[]): string {
  const extras = [
    ...new Set(
      names.flatMap((name) => {
        const entry = config.packages[name]
        return [entry?.extra, entry?.database?.extra, entry?.provider?.extra].filter(
          (extra): extra is string => Boolean(extra),
        )
      }),
    ),
  ].sort()
  return `${config.distribution}${extras.length ? `[${extras.join(',')}]` : ''}==${config.version}`
}

function providerArgs(config: { env?: string; default?: string }): string {
  if (!config.env) return ''
  const fallback = config.default === undefined ? '' : `, ${JSON.stringify(config.default)}`
  return `os.getenv(${JSON.stringify(config.env)}${fallback})`
}

function nodeRuntime(
  config: PythonApiRegistry,
  names: string[],
): { id: string; manifest: string } | undefined {
  const pins = new Map<string, string>()
  const selected = [
    config.packages[databasePackage(config, names)].database?.nodeDependencies,
    ...names.map((name) => config.packages[name].nodeDependencies),
    ...names.map((name) => config.packages[name].provider?.nodeDependencies),
  ]
  for (const packages of selected) {
    for (const [name, version] of Object.entries(packages ?? {})) {
      const pinned = pins.get(name)
      if (pinned && pinned !== version) {
        throw new Error(`Python packages require different versions of ${name}.`)
      }
      pins.set(name, version)
    }
  }
  if (!pins.size) return
  const dependencies = Object.fromEntries([...pins].sort(([a], [b]) => a.localeCompare(b)))
  const manifest = `${JSON.stringify({ name: 'molecule-python-runtime', version: '1.0.0', private: true, dependencies }, null, 2)}\n`
  const id = createHash('sha256').update(manifest).digest('hex').slice(0, 16)
  return { id, manifest }
}

function generated(config: PythonApiRegistry, names: string[], runtime?: string): string {
  const database = config.packages[databasePackage(config, names)].database
  if (!database) throw new Error('The Python API registry has no default database provider.')
  const resources = names.filter((name) => config.packages[name].resource)
  const imports = new Set([
    `from ${database.module} import ${database.factory}`,
    'from molecule_api.project import from_environment',
  ])
  const providerImports = new Map<string, string>()
  const providers: string[] = []
  const namedProviders = new Map<string, string[]>()
  let usesRuntimePath = false
  const runtimeArgument = (env?: string): string => {
    if (!runtime) return ''
    usesRuntimePath = true
    const local = `str(Path(__file__).parent / ${JSON.stringify(NODE_RUNTIME)} / ${JSON.stringify(runtime)})`
    return `node_packages=${env ? `os.getenv(${JSON.stringify(env)}) or ` : ''}${local}`
  }
  let sharesDatabase = false
  for (const name of names) {
    const provider = config.packages[name].provider
    if (!provider) continue
    let moduleAlias = providerImports.get(provider.module)
    if (!moduleAlias) {
      moduleAlias = provider.name
        ? `_named_provider_${providerImports.size}`
        : `_${provider.role.replaceAll('-', '_')}_provider`
      providerImports.set(provider.module, moduleAlias)
    }
    sharesDatabase ||= Boolean(provider.database)
    const args = [
      provider.database ? '_database' : '',
      providerArgs(provider),
      provider.nodeDependencies ? runtimeArgument(provider.nodePackagesEnv) : '',
    ]
      .filter(Boolean)
      .join(', ')
    const build = `${moduleAlias}.${provider.factory}(${args})`
    if (provider.name) {
      const entries = namedProviders.get(provider.role) ?? []
      entries.push(`            ${JSON.stringify(provider.name)}: ${build},`)
      namedProviders.set(provider.role, entries)
    } else {
      providers.push(`    ${JSON.stringify(provider.role)}: ${build},`)
    }
  }
  const runtimeArg = database.nodeDependencies ? runtimeArgument('PGLITE_NODE_PACKAGES') : ''
  const databaseFactory = `${database.factory}(${[providerArgs(database), runtimeArg].filter(Boolean).join(', ')})`
  return [
    '# Generated by mlcl. Put application code in app.py.',
    'import os',
    ...(usesRuntimePath ? ['from pathlib import Path'] : []),
    '',
    ...[...providerImports].map(([module, alias]) => `import ${module} as ${alias}`).sort(),
    ...[...imports].sort(),
    '',
    ...(sharesDatabase ? [`_database = ${databaseFactory}`, ''] : []),
    'app = from_environment(',
    `    ${sharesDatabase ? '_database' : databaseFactory},`,
    `    ${JSON.stringify(resources)},`,
    '    providers={',
    ...providers.map((provider) => `    ${provider}`),
    '    },',
    ...(namedProviders.size
      ? [
          '    named_providers={',
          ...[...namedProviders].flatMap(([role, entries]) => [
            `        ${JSON.stringify(role)}: {`,
            ...entries,
            '        },',
          ]),
          '    },',
        ]
      : []),
    ')',
    '',
  ].join('\n')
}

/** Preserve roles whose implementations use the active database when swapping it. */
function databaseDependents(
  config: PythonApiRegistry,
  packages: string[],
  current: string,
  replacement: string,
): Map<string, string> {
  const pairs = new Map([[current, replacement]])
  for (const name of packages) {
    const provider = config.packages[name].provider
    if (provider?.database !== current) continue
    const candidates = Object.entries(config.packages).filter(
      ([, entry]) =>
        entry.provider?.role === provider.role &&
        entry.provider.name === provider.name &&
        entry.provider.database === replacement,
    )
    if (candidates.length !== 1) {
      throw new Error(
        `${name} requires ${current}. Swap its provider before changing the database.`,
      )
    }
    pairs.set(name, candidates[0][0])
  }
  return pairs
}

async function uv(root: string, args: string[]): Promise<void> {
  try {
    await execa('uv', args, { cwd: root, timeout: 180_000 })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new Error('The Python backend requires uv on PATH. See https://docs.astral.sh/uv/.', {
        cause: error,
      })
    }
    // uv can echo a package source with embedded credentials. Output stays private.
    // eslint-disable-next-line preserve-caught-error
    throw new Error(`uv ${args[0]} failed. Check Python 3.12 and the configured package source.`)
  }
}

async function atomicWrite(path: string, content: string | Buffer, mode?: number): Promise<void> {
  const temp = `${path}.${randomUUID()}.tmp`
  try {
    await writeFile(temp, content, { flag: 'wx', mode })
    await rename(temp, path)
  } finally {
    await rm(temp, { force: true })
  }
}

async function readOptional(path: string): Promise<Buffer | undefined> {
  try {
    return await readFile(path)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    throw error
  }
}

async function installNodeRuntime(directory: string, signal?: AbortSignal): Promise<void> {
  const flags = ['--ignore-scripts', '--no-audit', '--no-fund', '--legacy-peer-deps']
  try {
    const options = { cwd: directory, timeout: 120_000, cancelSignal: signal }
    const installed = await execa('npm', ['ls', '--depth=0'], { ...options, reject: false })
    if (installed.exitCode === 0) return
    const command = existsSync(join(directory, 'package-lock.json')) ? 'ci' : 'install'
    await execa('npm', [command, ...flags], options)
  } catch (error) {
    if (signal?.aborted) throw signal.reason
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new Error('A selected Python provider requires Node.js and npm on PATH.', {
        cause: error,
      })
    }
    // npm sources can contain credentials. Keep subprocess output private.
    // eslint-disable-next-line preserve-caught-error
    throw new Error('Could not install the selected Python provider runtime with npm.')
  }
}

async function stageNodeRuntime(
  root: string,
  runtime: ReturnType<typeof nodeRuntime>,
  install: boolean,
): Promise<void> {
  if (!runtime) return
  const directory = join(root, NODE_RUNTIME, runtime.id)
  await mkdir(directory, { recursive: true })
  const manifest = join(directory, 'package.json')
  const previous = await readOptional(manifest)
  if (previous && previous.toString() !== runtime.manifest) {
    throw new Error('The managed Python runtime package.json has been edited.')
  }
  if (!previous) await atomicWrite(manifest, runtime.manifest)
  const ignore = join(directory, '.gitignore')
  if (!(await readOptional(ignore))) await atomicWrite(ignore, 'node_modules/\n')
  if (install) await installNodeRuntime(directory)
}

/** Restore a generated, pinned Node runtime before running Python project checks. */
export async function preparePythonRuntime(root: string, signal?: AbortSignal): Promise<void> {
  const readState = async (): Promise<State> =>
    STATE.parse(JSON.parse(await readFile(join(root, MANIFEST), 'utf8')))
  if (!(await readState()).nodeRuntime) return
  await withProjectLock(root, async () => {
    const { nodeRuntime: runtime } = await readState()
    if (!runtime) return
    const directory = join(root, NODE_RUNTIME, runtime)
    if (!existsSync(join(directory, 'package.json'))) {
      throw new Error(
        `The generated Python runtime package.json is missing. Restore it or rerun ${CLI_COMMAND} inject.`,
      )
    }
    await installNodeRuntime(directory, signal)
  })
}

async function ensureGeneratedKeys(
  root: string,
  names: string[],
  generatedBy: string,
): Promise<void> {
  const { packages, pythonApi } = getRawRegistry()
  const candidates = names.flatMap((name) =>
    [...(packages[name]?.secrets ?? []), ...(pythonApi?.packages[name]?.secrets ?? [])].filter(
      (secret) => secret.generate === 'random-hex-32',
    ),
  )
  if (!candidates.length) return

  const path = join(root, '.env')
  const existing = (await readOptional(path))?.toString() ?? ''
  const defined = parseEnvKeys(existing)
  const unique = new Map(candidates.map((secret) => [secret.name, secret]))
  const needed = [...unique.values()].filter((secret) => !defined.has(secret.name))
  if (!needed.length) return

  const values = generateSecretValues(needed)
  const additions = needed.map((secret) =>
    renderEnvSecretLines(secret, values.get(secret.name) ?? '', {
      generated: true,
      generatedBy,
    }).join('\n'),
  )
  const head = existing && !existing.endsWith('\n') ? `${existing}\n` : existing
  const separator = head && !head.endsWith('\n\n') ? '\n' : ''
  await atomicWrite(path, `${head}${separator}${additions.join('\n\n')}\n`, 0o600)
}

async function saveState(root: string, state: State, config: PythonApiRegistry): Promise<void> {
  await atomicWrite(join(root, GENERATED), generated(config, state.injected, state.nodeRuntime))
  await atomicWrite(join(root, MANIFEST), `${JSON.stringify(state, null, 2)}\n`)
}

function projectToml(
  root: string,
  name: string,
  config: PythonApiRegistry,
  names: string[],
): string {
  const source = process.env.MLCL_PYTHON_SOURCE
  const uvSource = source
    ? `${config.distribution} = { path = ${JSON.stringify(relative(root, resolve(source)) || '.')}, editable = true }`
    : managedSource(config)
  return [
    '[project]',
    `name = ${JSON.stringify(name)}`,
    'version = "0.1.0"',
    'requires-python = ">=3.12"',
    `dependencies = ${JSON.stringify([dependency(config, names)])}`,
    '',
    '[dependency-groups]',
    `dev = ${JSON.stringify(config.tools)}`,
    '',
    '[tool.uv.sources]',
    uvSource,
    '',
  ].join('\n')
}

function managedSource(config: PythonApiRegistry): string {
  const { git, rev, subdirectory } = config.source
  return `${config.distribution} = { git = ${JSON.stringify(git)}, rev = ${JSON.stringify(rev)}, subdirectory = ${JSON.stringify(subdirectory)} }`
}

function refreshManagedSource(contents: string, config: PythonApiRegistry): string {
  const desired = managedSource(config)
  const revAssignment = `rev = ${JSON.stringify(config.source.rev)}`
  const revPosition = desired.indexOf(revAssignment)
  const prefix = desired.slice(0, revPosition + 'rev = "'.length)
  const suffix = desired.slice(revPosition + revAssignment.length - 1)
  let inSources = false
  return contents
    .split(/(\r?\n)/)
    .map((line) => {
      if (line.trimStart().startsWith('[')) inSources = line.trim() === '[tool.uv.sources]'
      if (!inSources || !line.startsWith(prefix) || !line.endsWith(suffix)) return line
      return /^[a-f0-9]{40}$/i.test(line.slice(prefix.length, -suffix.length)) ? desired : line
    })
    .join('')
}

/** Generate ignored, per-project development credentials and a startup smoke test. */
export async function createPythonProject(
  root: string,
  name: string,
  requested: string[],
  install: boolean,
  forApp = false,
): Promise<string[]> {
  const config = registry()
  const defaults = forApp ? (config.defaultAppResources ?? []) : []
  const specified = packageNames(config, [...requested, ...defaults])
  const packages = packageNames(config, [...specified, databasePackage(config, specified)])
  assertUniqueProviders(config, packages)
  await mkdir(root, { recursive: true })
  await withProjectLock(root, async () => {
    const files = ['pyproject.toml', 'app.py', GENERATED, MANIFEST, 'tests', '.env']
    const existing = (await readdir(root)).filter((file) => files.includes(file))
    if (existing.length)
      throw new Error(`Python scaffold would overwrite existing files: ${existing.join(', ')}.`)
    const keys = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      publicKeyEncoding: { type: 'spki', format: 'pem' },
    })
    const ignore = join(root, '.gitignore')
    const existingIgnore = (await readOptional(ignore))?.toString() ?? ''
    await atomicWrite(
      ignore,
      `${existingIgnore.trimEnd()}\n.env*\n!.env.example\n*.log\n.DS_Store\n.mol-*\n.venv/\n__pycache__/\ndata/\n`.trimStart(),
    )
    await writeFile(
      join(root, '.env'),
      [
        `JWT_PRIVATE_KEY=${JSON.stringify(keys.privateKey)}`,
        `JWT_PUBLIC_KEY=${JSON.stringify(keys.publicKey)}`,
        ...(forApp ? ['UVICORN_PORT=4000'] : []),
        '',
      ].join('\n'),
      { mode: 0o600, flag: 'wx' },
    )
    await writeFile(join(root, 'pyproject.toml'), projectToml(root, name, config, packages), {
      flag: 'wx',
    })
    await writeFile(
      join(root, 'app.py'),
      'from molecule_generated import app\n\n__all__ = ["app"]\n',
      {
        flag: 'wx',
      },
    )
    await mkdir(join(root, 'tests'))
    await writeFile(join(root, HEALTH_TEST), generatedHealthTest(HEALTH_PROBE), { flag: 'wx' })
    const runtime = nodeRuntime(config, packages)
    await stageNodeRuntime(root, runtime, install)
    await saveState(
      root,
      { version: 2, packages, injected: packages, nodeRuntime: runtime?.id },
      config,
    )
    await ensureGeneratedKeys(root, packages, `${CLI_COMMAND} create`)
    if (install) await uv(root, ['sync'])
  })
  return packages
}

/** Reconfigure the installed packages and the generated module in one project lock. */
export async function changePythonProject(
  root: string,
  names: string[],
  operation: 'add' | 'inject' | 'swap',
  options: { inject?: boolean; install?: boolean; replace?: string } = {},
): Promise<void> {
  const config = registry()
  await withProjectLock(root, async () => {
    const before = STATE.parse(JSON.parse(await readFile(join(root, MANIFEST), 'utf8')))
    const state = upgradeProviderSelections(config, before)
    const requested = packageNames(config, names)
    let packages = state.packages
    let injected = state.injected
    if (operation === 'swap') {
      const role = roleOf(config, names[0])
      const key = providerKey(config, names[0])
      const explicit = packages.find((name) => providerKey(config, name) === key)
      const implicit = role && key === role ? config.defaultProviders?.[role] : undefined
      const current = options.replace ?? explicit ?? implicit
      if (
        names.length !== 1 ||
        !role ||
        !current ||
        (!packages.includes(current) && (explicit || current !== implicit)) ||
        roleOf(config, current) !== role ||
        Boolean(config.packages[current].provider?.name) !==
          Boolean(config.packages[names[0]].provider?.name)
      ) {
        throw new Error(
          'Select a supported Python provider and its currently installed replacement target.',
        )
      }
      const replacements =
        role === 'database'
          ? databaseDependents(config, packages, current, names[0])
          : new Map([[current, names[0]]])
      packages = [...packages.map((name) => replacements.get(name) ?? name), ...requested]
      injected = [...injected.map((name) => replacements.get(name) ?? name), ...requested]
    } else if (operation === 'add') {
      packages = [...packages, ...requested]
      if (options.inject) injected = [...injected, ...requested]
    } else {
      if (requested.some((name) => !packages.includes(name)))
        throw new Error(`Install Python packages with ${CLI_COMMAND} add first.`)
      injected = [...injected, ...(requested.length ? requested : packages)]
    }
    packages = packageNames(config, packages)
    injected = packageNames(config, injected)
    assertUniqueProviders(config, packages)
    const snapshots = await Promise.all(
      ['pyproject.toml', 'uv.lock', GENERATED, MANIFEST].map(async (name) => {
        const path = join(root, name)
        return { path, previous: await readOptional(path) }
      }),
    )
    const healthTest = join(root, HEALTH_TEST)
    let replacedHealthTest: Buffer | undefined
    try {
      const projectFile = snapshots[0]
      const currentToml = projectFile.previous?.toString()
      if (!currentToml) throw new Error('The Python project needs a pyproject.toml file.')
      const updatedToml = refreshManagedSource(currentToml, config)
      const sourceChanged = updatedToml !== currentToml
      if (sourceChanged) await atomicWrite(projectFile.path, updatedToml)
      if (sourceChanged || dependency(config, state.packages) !== dependency(config, packages)) {
        await uv(root, [
          'add',
          dependency(config, packages),
          ...(options.install === false ? ['--no-sync'] : []),
        ])
      } else if (operation === 'add' && options.install !== false) {
        await uv(root, ['sync'])
      }
      if (injected.some((name) => roleOf(config, name) === 'process-lifecycle')) {
        const previous = await readOptional(healthTest)
        if (previous?.toString() === generatedHealthTest(LEGACY_HEALTH_PROBE)) {
          await atomicWrite(healthTest, generatedHealthTest(HEALTH_PROBE))
          replacedHealthTest = previous
        }
      }
      const runtime = nodeRuntime(config, injected)
      await stageNodeRuntime(root, runtime, options.install !== false)
      await saveState(root, { version: 2, packages, injected, nodeRuntime: runtime?.id }, config)
      if (operation !== 'add' || options.inject) {
        await ensureGeneratedKeys(root, injected, `${CLI_COMMAND} ${operation}`)
      }
    } catch (error) {
      if (replacedHealthTest) await atomicWrite(healthTest, replacedHealthTest)
      for (const { path, previous } of snapshots) {
        if (previous) await atomicWrite(path, previous)
        else await rm(path, { force: true })
      }
      throw error
    }
  })
}
