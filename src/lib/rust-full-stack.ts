/** Assemble the Rust backend with the existing React application scaffold. */

import { existsSync } from 'node:fs'
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { CLI_COMMAND } from '#cli-command'
import { execa } from 'execa'
import { z } from 'zod'

import { npmInstall } from './npm-install.js'
import { createRustProject } from './rust-project.js'
import { CONCURRENTLY_VERSION, ensureRootNpmrc, FULL_STACK_DEV_SCRIPT } from './scaffold.js'

const cli = fileURLToPath(new URL('../../bin/run.js', import.meta.url))
const frontendResult = z.object({
  packages: z.array(z.string()),
  injectSkipped: z.array(z.string()).optional(),
  pendingSetup: z.array(z.string()).optional(),
})

export interface RustFullStackOptions {
  root: string
  name: string
  packages: string[]
  install: boolean
  requireInject: boolean
  locales?: string
  theme?: string
  idePreview?: boolean
}

/** Create a mixed workspace that uses the standard React and Cargo entry points. */
export async function createRustFullStack(options: RustFullStackOptions): Promise<{
  packages: string[]
  pendingSetup: string[]
}> {
  const { root, name, install } = options
  const api = join(root, 'api')
  const app = join(root, 'app')
  const frontendPackages = options.packages.filter((item) => item.startsWith('@molecule/app-'))
  const apiPackages = options.packages.filter((item) => !item.startsWith('@molecule/app-'))
  await mkdir(root, { recursive: true })
  const reserved = ['api', 'app', 'package.json', 'package-lock.json', 'node_modules']
  const conflicts = (await readdir(root)).filter((entry) => reserved.includes(entry))
  if (conflicts.length)
    throw new Error(`The Rust scaffold would overwrite ${conflicts.join(', ')}.`)
  const manifest = {
    name,
    private: true,
    version: '0.1.0',
    workspaces: ['app'],
    scripts: {
      dev: FULL_STACK_DEV_SCRIPT,
      'dev:api': 'cd api && cargo run --locked',
      'dev:app': 'npm run dev --workspace=app',
      build: 'cargo build --manifest-path api/Cargo.toml --locked && npm run build --workspace=app',
    },
    devDependencies: { concurrently: CONCURRENTLY_VERSION },
    molecule: { projectType: 'full-stack', backend: 'rust', framework: 'react' },
  }
  const manifestPath = join(root, 'package.json')
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' })
  const created = [manifestPath, join(root, 'package-lock.json'), join(root, 'node_modules')]
  try {
    if (!existsSync(join(root, '.npmrc'))) {
      await ensureRootNpmrc(root)
      created.push(join(root, '.npmrc'))
    }
    // Validate and write backend bindings before installing the React dependency tree.
    await mkdir(api)
    created.push(api)
    const rust = await createRustProject(api, `${name}-api`, apiPackages, install)
    await mkdir(app)
    created.push(app)
    const args = [
      cli,
      'create',
      app,
      '--project-name',
      `${name}-app`,
      '--type',
      'app',
      '--framework',
      'react',
      '--no-interactive',
      '--json',
      '--no-verify',
    ]
    if (!install) args.push('--skip-install')
    if (options.requireInject) args.push('--require-inject')
    if (options.locales) args.push('--locales', options.locales)
    if (options.theme) args.push('--theme', options.theme)
    if (options.idePreview) args.push('--ide-preview')
    if (frontendPackages.length > 0) args.push('--packages', frontendPackages.join(','))
    const result = await execa(process.execPath, args, { cwd: root, reject: false })
    if (result.failed) throw new Error('The React frontend scaffold failed before it could finish.')
    const frontend = frontendResult.parse(JSON.parse(result.stdout))
    if (install && (frontend.pendingSetup?.length || frontend.injectSkipped?.length)) {
      throw new Error('The React frontend could not finish wiring the selected packages.')
    }
    if (install) await npmInstall(root, { preferOffline: true, wholeTree: true })
    const ignore = join(root, '.gitignore')
    if (!existsSync(ignore)) {
      await writeFile(ignore, 'node_modules/\n', { flag: 'wx' })
      created.push(ignore)
    }
    return {
      packages: [...new Set([...rust, ...frontend.packages])].sort(),
      pendingSetup: install
        ? []
        : [
            'npm install',
            `${CLI_COMMAND} inject --force -p app`,
            'cargo generate-lockfile --manifest-path api/Cargo.toml',
          ],
    }
  } catch (error) {
    await Promise.all(created.map((path) => rm(path, { force: true, recursive: true })))
    throw error
  }
}
