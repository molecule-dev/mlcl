/** Go API project detection, package planning, and generated provider wiring. */

import { randomBytes, randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'

import { CLI_COMMAND } from '#cli-command'
import { execa } from 'execa'
import { z } from 'zod'

import { withProjectLock } from './project-lock.js'
import { getRawRegistry } from './registry.js'
import { getTemplatesDir } from './scaffold.js'
import type { GoApiRegistry } from './schema.js'

const STATE_FILE = 'molecule.go.json'
const WIRING_FILE = 'molecule_generated.go'
const GO_MOD = 'go.mod'
const GO_SUM = 'go.sum'
const TEMPLATE_FILES = ['main.go', 'main_test.go']
const IGNORE_ENTRIES = ['.env', '.mlcl-build/', '.mlcl-go-*/', 'go-app.sqlite*', 'node_modules/']
const STATE = z.object({
  version: z.literal(1),
  requested: z.array(z.string()),
  injected: z.array(z.string()),
})
type State = z.infer<typeof STATE>

/** Whether a directory is a generated Go API workspace. */
export function isGoProject(root: string): boolean {
  return existsSync(join(root, STATE_FILE)) && existsSync(join(root, GO_MOD))
}

/** Resolve the Go API from a standalone project or a mixed workspace. */
export function detectGoProject(start: string): string | undefined {
  for (let dir = resolve(start); ; dir = dirname(dir)) {
    if (isGoProject(dir)) return dir
    const api = join(dir, 'api')
    if (isGoProject(api)) return api
    if (dirname(dir) === dir) return undefined
  }
}

function config(): GoApiRegistry {
  const registry = getRawRegistry().goApi
  if (!registry) throw new Error('The active Molecule registry has no Go backend configuration.')
  return registry
}

function resolvePackages(registry: GoApiRegistry, names: string[]): string[] {
  const found = new Set<string>()
  const pending = [...names]
  for (const name of pending) {
    if (found.has(name)) continue
    if (!Object.hasOwn(registry.packages, name)) {
      throw new Error(`${name} is unavailable on the Go backend.`)
    }
    found.add(name)
    pending.push(...(registry.packages[name]?.requires ?? []))
  }
  return [...found].sort()
}

function databasePackage(registry: GoApiRegistry, names: string[]): string {
  const databases = names.filter((name) => registry.packages[name]?.database)
  if (databases.length > 1) {
    throw new Error(`Select one Go database provider. Use ${CLI_COMMAND} swap to change providers.`)
  }
  return databases[0] ?? registry.defaultDatabase
}

function stateText(state: State): string {
  return JSON.stringify(state, null, 2) + '\n'
}

async function template(file: string): Promise<string> {
  return readFile(join(getTemplatesDir(), 'go-api', `${file}.tpl`), 'utf8')
}

async function wiring(registry: GoApiRegistry, packages: string[]): Promise<string> {
  const database = registry.packages[databasePackage(registry, packages)]?.database
  if (!database) throw new Error('The Go registry has no default database provider.')
  const env = JSON.stringify(database.env)
  const fallback =
    database.fallback === undefined
      ? `return nil, errors.New(${JSON.stringify(`Configure ${database.env} before starting the API`)})`
      : `connection = ${JSON.stringify(database.fallback)}`
  const resources = packages
    .map((name) => registry.packages[name]?.resource)
    .filter((name) => name !== undefined)
    .map((name) => `\t\t\tapp.${name},\n`)
    .join('')
  return (await template(WIRING_FILE))
    .replaceAll('{{MODULE}}', registry.module)
    .replace('{{DRIVER_PATH}}', database.path)
    .replaceAll('{{DATABASE_ENV}}', env)
    .replace('{{DATABASE_TEST_ENV}}', JSON.stringify(database.testEnv ?? ''))
    .replace('{{DATABASE_FALLBACK}}', `\t\t${fallback}`)
    .replace('{{RESOURCES}}\n', resources)
}

async function moduleFile(root: string, name: string, registry: GoApiRegistry): Promise<string> {
  const lines = [
    `module ${name}.local/api`,
    '',
    `go ${registry.goVersion}`,
    '',
    'require (',
    '\tgithub.com/joho/godotenv v1.5.1',
    `\t${registry.module} ${registry.version}`,
    ')',
  ]
  const override = process.env.MLCL_GO_RUNTIME_DIR
  if (override) {
    const local = resolve(override)
    const module = await readFile(join(local, GO_MOD), 'utf8')
    if (module.match(/^module\s+(\S+)/m)?.[1] !== registry.module) {
      throw new Error('MLCL_GO_RUNTIME_DIR must point to the Molecule Go module.')
    }
    let path = relative(root, local).replaceAll('\\', '/')
    if (path !== '.' && !path.startsWith('../') && !isAbsolute(path)) path = `./${path}`
    lines.push('', `replace ${registry.module} => ${JSON.stringify(path)}`)
  }
  return lines.join('\n') + '\n'
}

async function runGo(root: string, args: string[]): Promise<void> {
  const result = await execa('go', args, {
    cwd: root,
    env: { GOWORK: 'off' },
    preferLocal: false,
    reject: false,
  })
  if (result.failed) {
    const cause = result.stderr.trim() || result.shortMessage
    throw new Error(`Go ${args.slice(0, 2).join(' ')} failed.\n${cause}`)
  }
}

async function readOptional(file: string): Promise<Buffer | undefined> {
  try {
    return await readFile(file)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    throw error
  }
}

async function replaceFile(path: string, content: Buffer | string, mode = 0o644): Promise<void> {
  const temp = `${path}.${randomUUID()}.tmp`
  try {
    await writeFile(temp, content, { mode, flag: 'wx' })
    await rename(temp, path)
  } finally {
    await rm(temp, { force: true })
  }
}

async function ignoreEnvironment(root: string): Promise<() => Promise<void>> {
  const path = join(root, '.gitignore')
  const previous = await readOptional(path)
  const mode = previous ? (await stat(path)).mode & 0o777 : 0o644
  const existing = previous?.toString() ?? ''
  const suffix = IGNORE_ENTRIES.join('\n') + '\n'
  if (existing.endsWith(suffix)) {
    return async () => {}
  }
  const separator = !existing || existing.endsWith('\n') ? '' : '\n'
  await replaceFile(path, existing + separator + suffix, mode)
  return async () => {
    if (previous) await replaceFile(path, previous, mode)
    else await rm(path, { force: true })
  }
}

/** Scaffold a Go API with an explicit database and compiler-checked provider selection. */
export async function createGoProject(
  root: string,
  name: string,
  requested: string[],
  install: boolean,
): Promise<string[]> {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) {
    throw new Error('Use a lowercase Go project slug that starts with a letter or digit.')
  }
  const registry = config()
  const selected = resolvePackages(registry, [...registry.defaultPackages, ...requested])
  const packages = resolvePackages(registry, [...selected, databasePackage(registry, selected)])
  await mkdir(root, { recursive: true })
  return withProjectLock(root, async () => {
    const state: State = { version: 1, requested: packages, injected: packages }
    const files = new Map([
      [GO_MOD, await moduleFile(root, name, registry)],
      [STATE_FILE, stateText(state)],
      [WIRING_FILE, await wiring(registry, packages)],
      ['.env.example', 'PORT=4000\n# JWT_SECRET must be at least 32 bytes.\nJWT_SECRET=\n'],
      ['.env', `JWT_SECRET=${randomBytes(32).toString('hex')}\n`],
    ])
    for (const file of TEMPLATE_FILES) files.set(file, await template(file))
    const reserved = [...files.keys(), GO_SUM]
    const collisions = reserved.filter((file) => existsSync(join(root, file)))
    if (collisions.length > 0) {
      throw new Error(`The Go scaffold would overwrite ${collisions.join(', ')}.`)
    }
    const created: string[] = []
    const restoreIgnore = await ignoreEnvironment(root)
    try {
      for (const [file, contents] of files) {
        await writeFile(join(root, file), contents, {
          flag: 'wx',
          mode: file === '.env' ? 0o600 : 0o644,
        })
        created.push(file)
      }
      if (install) {
        await saveWiring(root, registry, state, true)
      }
      return packages
    } catch (error) {
      await Promise.all(created.map((file) => rm(join(root, file), { force: true })))
      await restoreIgnore()
      throw error
    }
  })
}

async function saveWiring(
  root: string,
  registry: GoApiRegistry,
  state: State,
  install: boolean,
): Promise<void> {
  const managed = await wiring(registry, state.injected)
  const updates = new Map<string, Buffer | string>()
  if (install) {
    // Validate the new Go source and dependency graph without exposing them in the project
    // until the compiler accepts the whole change, including the owner's application code.
    const stage = await mkdtemp(join(root, '.mlcl-go-'))
    try {
      const source = join(stage, WIRING_FILE)
      const mod = join(stage, GO_MOD)
      const sum = join(stage, GO_SUM)
      const overlay = join(stage, 'overlay.json')
      await writeFile(source, managed)
      await writeFile(mod, await readFile(join(root, GO_MOD)))
      const previousSum = await readOptional(join(root, GO_SUM))
      if (previousSum) await writeFile(sum, previousSum)
      await writeFile(overlay, JSON.stringify({ Replace: { [join(root, WIRING_FILE)]: source } }))
      const flags = [`-modfile=${mod}`, `-overlay=${overlay}`]
      await runGo(root, ['mod', 'tidy', ...flags])
      await runGo(root, ['build', ...flags, '-buildvcs=false', '-o', stage + '/', './...'])
      updates.set(GO_MOD, await readFile(mod))
      const newSum = await readOptional(sum)
      if (newSum) updates.set(GO_SUM, newSum)
    } finally {
      await rm(stage, { recursive: true, force: true })
    }
  }
  updates.set(WIRING_FILE, managed)
  updates.set(STATE_FILE, stateText(state))
  const backups = new Map<string, Buffer | undefined>()
  try {
    for (const [file, content] of updates) {
      const path = join(root, file)
      const previous = await readOptional(path)
      if (previous?.equals(Buffer.from(content))) continue
      backups.set(path, previous)
      await replaceFile(path, content)
    }
  } catch (error) {
    for (const [path, content] of backups) {
      if (content) await replaceFile(path, content)
      else await rm(path, { force: true })
    }
    throw error
  }
}

/** Change selected Go resources or the database while preserving user-owned project files. */
export async function changeGoProject(
  root: string,
  names: string[],
  operation: 'add' | 'swap',
  options: { inject?: boolean; install: boolean; replace?: string },
): Promise<void> {
  await withProjectLock(root, async () => {
    const registry = config()
    const state = STATE.parse(JSON.parse(await readFile(join(root, STATE_FILE), 'utf8')))
    let requested = state.requested
    let injected = state.injected
    if (operation === 'swap') {
      const [next] = names
      const current = databasePackage(registry, injected)
      if (!next || !registry.packages[next]?.database) {
        throw new Error('Select a supported Go database provider to swap in.')
      }
      if (options.replace && options.replace !== current) {
        throw new Error(`The active Go database is ${current}.`)
      }
      requested = resolvePackages(registry, [...requested.filter((name) => name !== current), next])
      injected = resolvePackages(registry, [...injected.filter((name) => name !== current), next])
    } else {
      requested = resolvePackages(registry, [...requested, ...names])
      databasePackage(registry, requested)
      if (options.inject) injected = requested
    }
    databasePackage(registry, injected)
    if (operation === 'add' && !options.inject) {
      if (stateText(state) !== stateText({ ...state, requested })) {
        await replaceFile(join(root, STATE_FILE), stateText({ ...state, requested }))
      }
      return
    }
    await saveWiring(root, registry, { version: 1, requested, injected }, options.install)
  })
}
