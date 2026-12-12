/** Create and maintain the PHP API workspace from a pinned Molecule source tree. */
import { randomBytes, randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { cp, mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'

import { execa } from 'execa'
import { z } from 'zod'

import { withProjectLock } from './project-lock.js'
import { findRegistryPackage } from './registry.js'

const MANIFEST = 'molecule.php.json'
const PHP_RUNTIME = 'b0916415f76a0c686a0897cccfd613a9ca270a3a'
const DATABASE = '@molecule/api-database'
const stateSchema = z
  .object({
    version: z.literal(1),
    runtime: z.union([z.literal('local'), z.string().regex(/^[0-9a-f]{40}$/)]),
    database: z.string(),
    declared: z.array(z.string()),
    injected: z.array(z.string()),
  })
  .strict()
type State = z.infer<typeof stateSchema>

/** Identify the managed API independently of whether Composer has run. */
export function isPhpProject(dir: string): boolean {
  return existsSync(join(dir, MANIFEST)) && existsSync(join(dir, 'composer.json'))
}

/** Locate a PHP API from an API subtree, a sibling React app or the workspace root. */
export function detectPhpProject(start: string): string | undefined {
  for (let dir = resolve(start); ; dir = dirname(dir)) {
    if (isPhpProject(dir)) return dir
    if (isPhpProject(join(dir, 'api'))) return join(dir, 'api')
    if (dirname(dir) === dir) return undefined
  }
}

function normalizePackage(input: string): string {
  const name = input.startsWith('@') ? input : `@molecule/${input}`
  if (findRegistryPackage(name)?.molecule?.stack !== 'api') {
    throw new Error(`${name} is not a registered API package.`)
  }
  return name
}

function contract(name: string): string | undefined {
  return findRegistryPackage(name)?.molecule?.implements
}

// An interface may expose both a singleton and named providers. Only providers
// wired to the same category compete for the same kind of registration.
function namedCategory(name: string): string | undefined {
  // The Laravel registry keys Git hosts by host ID, even for packages without bondWiring.
  if (contract(name) === '@molecule/api-git-provider') return 'git-provider'
  const wiring = findRegistryPackage(name)?.molecule?.bondWiring
  return wiring?.type === 'named' ? wiring.bondCategory : undefined
}

// A CLI update must never allow selecting providers absent from the project's pinned runtime.
async function validateState(root: string, state: State): Promise<void> {
  const catalog = await readFile(join(root, 'config', 'packages.json'), 'utf8')
  const supported = new Set(z.array(z.string()).parse(JSON.parse(catalog)))
  const declared = new Set(state.declared)
  if (
    declared.size !== state.declared.length ||
    new Set(state.injected).size !== state.injected.length
  ) {
    throw new Error('Duplicate PHP package selection.')
  }
  for (const name of declared) {
    if (normalizePackage(name) !== name || !supported.has(name)) {
      throw new Error(`${name} is unavailable on this PHP backend.`)
    }
  }
  const active = new Map<string, string>()
  for (const name of state.injected) {
    if (!declared.has(name)) throw new Error(`${name} is injected but not declared.`)
    const key = contract(name)
    if (!key || namedCategory(name) !== undefined) continue
    if (active.has(key)) throw new Error(`Use swap to replace ${active.get(key)} with ${name}.`)
    active.set(key, name)
  }
  if (active.get(DATABASE) !== state.database) {
    throw new Error('The active PHP database must match the database provider in the manifest.')
  }
}

async function currentState(root: string): Promise<State> {
  const state = stateSchema.parse(JSON.parse(await readFile(join(root, MANIFEST), 'utf8')))
  await validateState(root, state)
  return state
}

/** Verify declared packages, active providers and the installed runtime's capabilities. */
export async function validatePhpProject(root: string): Promise<void> {
  await currentState(root)
}

async function updateState(root: string, change: (state: State) => void): Promise<void> {
  await withProjectLock(root, async () => {
    const state = await currentState(root)
    change(state)
    await validateState(root, state)
    const next = join(root, `${MANIFEST}.${randomUUID()}.tmp`)
    try {
      await writeFile(next, JSON.stringify(state, null, 2) + '\n', { flag: 'wx' })
      await rename(next, join(root, MANIFEST))
    } finally {
      await rm(next, { force: true })
    }
  })
}

/** Providers are bundled with the PHP runtime. Injection activates the declared binding. */
export async function addPhpPackages(
  root: string,
  selected: readonly string[],
  inject: boolean,
): Promise<void> {
  const requested = selected.map(normalizePackage)
  await updateState(root, (state) => {
    state.declared = [...new Set([...state.declared, ...requested])]
    if (inject) state.injected = [...new Set([...state.injected, ...requested])]
  })
}

/** Switch one active implementation, preserving unrelated and declared-only packages. */
export async function swapPhpProvider(
  root: string,
  target: string,
  replace?: string,
): Promise<void> {
  const provider = normalizePackage(target)
  const key = contract(provider)
  if (!key) throw new Error(`${provider} is not a PHP provider.`)
  await updateState(root, (state) => {
    const category = namedCategory(provider)
    const candidates = state.injected.filter(
      (name) => contract(name) === key && namedCategory(name) === category,
    )
    if (replace === undefined && candidates.length > 1) {
      throw new Error(
        `Multiple active providers for ${key}. Specify --replace with one of ${candidates.join(', ')}.`,
      )
    }
    const previous = replace === undefined ? candidates[0] : normalizePackage(replace)
    if (!previous || !candidates.includes(previous)) {
      throw new Error(`No matching active provider for ${key}.`)
    }
    if (previous !== provider && candidates.includes(provider)) {
      throw new Error(`${provider} is already active.`)
    }
    const switchProvider = (name: string): string => (name === previous ? provider : name)
    state.injected = state.injected.map(switchProvider)
    state.declared = [...new Set(state.declared.map(switchProvider))]
    if (key === DATABASE) state.database = provider
  })
}

async function checkoutRuntime(cwd: string): Promise<string> {
  const git = (args: string[]): ReturnType<typeof execa> => execa('git', args, { cwd })
  await git(['init', '--quiet'])
  await git(['remote', 'add', 'origin', 'https://github.com/molecule-dev/molecule.git'])
  await git(['fetch', '--no-tags', '--depth=1', '--filter=blob:none', 'origin', PHP_RUNTIME])
  // Sparse checkout batches missing blobs. A pathspec checkout fetches each file separately.
  await git(['sparse-checkout', 'set', '--no-cone', '/php/'])
  await git(['checkout', '--detach', PHP_RUNTIME])
  return join(cwd, 'php')
}

// Never carry over a developer's .env, vendor credentials, application data or transient caches.
const runtimeFiles = [
  'app',
  'artisan',
  'bin',
  'bootstrap',
  'composer.json',
  'composer.lock',
  'config',
  'data',
  'database',
  'packages',
  'public',
  'resources',
  'routes',
  'src',
  'tests',
  'phpstan.neon',
  'phpstan.neon.dist',
  'phpunit.xml',
  'phpunit.xml.dist',
  'pint.json',
  '.gitignore',
  '.env.example',
]

async function copyRuntime(source: string, dest: string): Promise<void> {
  const entries = await readdir(source)
  for (const name of runtimeFiles) {
    if (!entries.includes(name)) continue
    await cp(join(source, name), join(dest, name), {
      recursive: true,
      filter: (path) =>
        path !== join(source, 'bootstrap', 'cache') &&
        !/^(?:\.env(?!\.example$)|vendor$|node_modules$|.*\.sqlite(?:3)?(?:-|$))/.test(
          basename(path),
        ),
    })
  }
  for (const path of ['composer.json', 'public/index.php', 'config/bonds.php']) {
    if (!existsSync(join(dest, path))) throw new Error(`Incomplete PHP runtime, missing ${path}.`)
  }
}

/** Stage the application and Composer install before publishing any files to the project. */
export async function createPhpProject(
  root: string,
  name: string,
  selected: readonly string[],
  install: boolean,
  listenAddress: '127.0.0.1:3000' | '127.0.0.1:4000' = '127.0.0.1:3000',
): Promise<string[]> {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) throw new Error('Use a lowercase PHP project slug.')
  const names = selected.map(normalizePackage)
  const database =
    names.find((item) => contract(item) === DATABASE) ?? '@molecule/api-database-sqlite'
  const injected = [
    ...new Set([
      database,
      '@molecule/api-resource-user',
      '@molecule/api-resource-device',
      ...names,
    ]),
  ]
  const local = process.env.MOLECULE_PHP_PATH
  const state: State = {
    version: 1,
    runtime: local ? 'local' : PHP_RUNTIME,
    database,
    declared: injected,
    injected,
  }
  await mkdir(root, { recursive: true })
  return withProjectLock(root, async () => {
    const conflicts = (await readdir(root)).filter((file) =>
      [...runtimeFiles, MANIFEST, '.env', 'vendor', 'storage'].includes(file),
    )
    if (conflicts.length)
      throw new Error(`The PHP scaffold would overwrite ${conflicts.join(', ')}.`)
    const stage = await mkdtemp(join(root, '.mlcl-php-'))
    const app = join(stage, 'application')
    const written: string[] = []
    try {
      await mkdir(app)
      await copyRuntime(local ? resolve(local) : await checkoutRuntime(stage), app)
      await validateState(app, state)
      await writeFile(join(app, MANIFEST), JSON.stringify(state, null, 2) + '\n')
      const environment = [
        `APP_NAME=${name}`,
        'APP_ENV=local',
        `APP_URL=http://${listenAddress}`,
        `APP_KEY=base64:${randomBytes(32).toString('base64')}`,
        `JWT_SECRET=${randomBytes(32).toString('hex')}`,
      ]
      await writeFile(join(app, '.env'), environment.join('\n') + '\n', { mode: 0o600, flag: 'wx' })
      await writeFile(
        join(app, '.gitignore'),
        '\n/.env\n/vendor/\n/database/*.sqlite*\n/storage/\n',
        { flag: 'a' },
      )
      if (install) {
        await execa('composer', ['install', '--no-interaction', '--prefer-dist'], { cwd: app })
        // PHPUnit compares the native implementation to published npm packages.
        const published = join(app, 'tests', 'published')
        if (existsSync(join(published, 'package-lock.json'))) {
          await execa('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], {
            cwd: published,
          })
        }
      }
      const files = await readdir(app)
      const existing = await readdir(root)
      for (const file of files) {
        if (existing.includes(file)) throw new Error(`The PHP scaffold would overwrite ${file}.`)
        const destination = join(root, file)
        await rename(join(app, file), destination)
        written.push(destination)
      }
      return injected
    } catch (error) {
      await Promise.all(written.map((path) => rm(path, { recursive: true, force: true })))
      throw error
    } finally {
      await rm(stage, { recursive: true, force: true })
    }
  })
}
