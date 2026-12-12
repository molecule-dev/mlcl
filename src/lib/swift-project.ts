/** Compose a native Swift package with the standard Node API generator. */
import { existsSync } from 'node:fs'
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'
import { z } from 'zod'

import { npmInstall } from './npm-install.js'
import { ensureRootNpmrc, ENV_SECRETS_GITIGNORE } from './scaffold.js'
import { swiftPackages, writeSwiftBonds } from './swift-bonds.js'

// SwiftPM cannot resolve a package in a Git repository subdirectory.
export const SWIFT_REVISION = 'f1057a17e90ec38c582de2d24d461a955be43262'
const repository = 'https://github.com/molecule-dev/molecule.git'
const template = fileURLToPath(new URL('../../templates/swift', import.meta.url))
const cli = fileURLToPath(new URL('../../bin/run.js', import.meta.url))

async function copyPackage(app: string, localSource?: string): Promise<void> {
  const checkout = await mkdtemp(join(tmpdir(), 'mlcl-swift-'))
  try {
    if (!localSource) {
      const git = async (...args: string[]): Promise<void> => {
        await execa('git', args, { cwd: checkout })
      }
      await git('init', '--quiet')
      await git('remote', 'add', 'origin', repository)
      await git('config', 'remote.origin.promisor', 'true')
      await git('config', 'remote.origin.partialclonefilter', 'blob:none')
      await git('fetch', '--depth=1', '--filter=blob:none', '--no-tags', 'origin', SWIFT_REVISION)
      // A path-by-path checkout makes a separate request for every missing blob.
      // Sparse checkout batches the selected Swift tree into one transfer.
      await git(
        'sparse-checkout',
        'set',
        '--no-cone',
        '/swift/Package.swift',
        '/swift/parity.json',
        '/swift/Sources',
        '/swift/Tests',
        '/LICENSE',
        '/NOTICE',
      )
      await git('checkout', '--detach', SWIFT_REVISION)
    }
    const root = localSource ?? checkout
    const vendor = join(app, 'Vendor', 'Molecule')
    await mkdir(vendor, { recursive: true })
    for (const file of ['LICENSE', 'NOTICE']) await cp(join(root, file), join(vendor, file))
    for (const file of ['Package.swift', 'parity.json', 'Sources', 'Tests']) {
      await cp(join(root, 'swift', file), join(vendor, file), { recursive: true })
    }
    // Exercise the generated app entry point with the exact lifecycle assertions of the SDK.
    const contract = await readFile(join(vendor, 'Tests/MoleculeTests/AuthLiveTests.swift'), 'utf8')
    const entry = 'AuthViewModel(baseURL: url, storage:'
    if (!contract.includes(entry))
      throw new Error('Unrecognized Swift SDK authentication contract.')
    const appContract = contract.replace(entry, 'Account.model(baseURL: url, storage:')
    await writeFile(
      join(app, 'Tests/AppModelTests/AuthLiveTests.swift'),
      'import AppModel\n' + appContract,
    )
  } finally {
    await rm(checkout, { recursive: true, force: true })
  }
}

async function createApi(root: string, name: string, packages: string[]): Promise<string[]> {
  if (!packages.some((item) => item.startsWith('@molecule/api-database-')))
    packages.push('@molecule/api-database-postgresql')
  if (!packages.includes('@molecule/api-resource-user'))
    packages.push('@molecule/api-resource-user')
  const result = await execa(
    process.execPath,
    [
      cli,
      'create',
      join(root, 'api'),
      '--type',
      'api',
      '--project-name',
      name + '-api',
      '--packages',
      packages.join(','),
      '--no-interactive',
      '--skip-install',
      '--no-verify',
      '--require-inject',
      '--json',
    ],
    { cwd: root },
  )
  return z
    .object({ packages: z.array(z.string()), injectSkipped: z.array(z.string()).length(0) })
    .parse(JSON.parse(result.stdout)).packages
}

/** Generate the Swift workspace without overwriting existing project files. */
export async function createSwiftProject(options: {
  root: string
  name: string
  fullStack: boolean
  packages: string[]
  install: boolean
}): Promise<{ packages: string[]; pendingSetup: string[] }> {
  const { root, name, fullStack, install } = options
  const localSource = process.env.MLCL_SWIFT_SOURCE || undefined
  const frontend = options.packages.filter((item) => item.startsWith('@molecule/app-'))
  const apiPackages = options.packages.filter((item) => !item.startsWith('@molecule/app-'))
  if (!fullStack && apiPackages.length) throw new Error('API packages require --type full-stack.')
  await mkdir(root, { recursive: true })
  const reserved = ['app', 'api', 'package.json', 'package-lock.json', 'node_modules']
  const conflicts = (await readdir(root)).filter((file) => reserved.includes(file))
  if (conflicts.length)
    throw new Error(`The Swift scaffold would overwrite ${conflicts.join(', ')}.`)
  const app = join(root, 'app')
  const created: string[] = []
  try {
    await mkdir(app)
    created.push(app)
    await cp(template, app, { recursive: true })
    await copyPackage(app, localSource)
    const appPackages = swiftPackages(frontend, app)
    await writeSwiftBonds(app, appPackages)
    let backend: string[] = []
    if (fullStack) {
      await mkdir(join(root, 'api'))
      created.push(join(root, 'api'))
      backend = await createApi(root, name, apiPackages)
      if (!existsSync(join(root, '.npmrc'))) {
        await ensureRootNpmrc(root)
        created.push(join(root, '.npmrc'))
      }
    }
    const manifest = {
      name,
      version: '0.0.1',
      private: true,
      ...(fullStack ? { workspaces: ['api'] } : {}),
      scripts: {
        ...(fullStack ? { dev: 'npm run dev --workspace api' } : {}),
        'dev:app': 'swift run --package-path app NativeApp',
        build:
          'swift build --package-path app' + (fullStack ? ' && npm run build --workspace api' : ''),
        test: 'swift test --package-path app' + (fullStack ? ' && npm test --workspace api' : ''),
      },
      molecule: {
        projectType: fullStack ? 'full-stack' : 'app',
        framework: 'swift',
        swift: { repository, revision: localSource ? 'local' : SWIFT_REVISION },
      },
    }
    await writeFile(join(root, 'package.json'), JSON.stringify(manifest, null, 2) + '\n', {
      flag: 'wx',
    })
    created.push(join(root, 'package.json'))
    const ignore = join(root, '.gitignore')
    if (!existsSync(ignore)) {
      await writeFile(
        ignore,
        `node_modules/\n${ENV_SECRETS_GITIGNORE}\n.build/\n.swiftpm/\n*.pem\n*.log\n.DS_Store\n`,
        { flag: 'wx' },
      )
      created.push(ignore)
    }
    if (fullStack && install) {
      created.push(join(root, 'package-lock.json'), join(root, 'node_modules'))
      await npmInstall(root, { wholeTree: true, preferOffline: true })
    }
    return {
      packages: [...appPackages, ...backend],
      pendingSetup: fullStack && !install ? ['npm install'] : [],
    }
  } catch (error) {
    await Promise.all(created.map((path) => rm(path, { force: true, recursive: true })))
    throw error
  }
}
