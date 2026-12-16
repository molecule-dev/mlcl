/** Compose the standard React scaffold with an independently buildable Go API workspace. */

import { existsSync } from 'node:fs'
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { CLI_COMMAND } from '#cli-command'
import { execa } from 'execa'
import { z } from 'zod'

import { goPGliteSetup } from './go-pglite.js'
import { createGoProject } from './go-project.js'
import { npmInstall } from './npm-install.js'
import { CONCURRENTLY_VERSION, ensureRootNpmrc, FULL_STACK_DEV_SCRIPT } from './scaffold.js'

const CLI_PATH = fileURLToPath(new URL('../../bin/run.js', import.meta.url))
const FRONTEND_RESULT = z.object({
  packages: z.array(z.string()),
  injectSkipped: z.array(z.string()).optional(),
  pendingSetup: z.array(z.string()).optional(),
})

/** Options shared between Go full-stack and the standard React project generator. */
export interface GoFullStackOptions {
  root: string
  name: string
  packages: string[]
  install: boolean
  requireInject: boolean
  locales?: string
  theme?: string
  idePreview?: boolean
}

/** Generate a React frontend and Go API, with the existing Vite dev proxy and npm launchers. */
export async function createGoFullStack(options: GoFullStackOptions): Promise<{
  packages: string[]
  pendingSetup: string[]
}> {
  const { root, name, install } = options
  const api = join(root, 'api')
  const app = join(root, 'app')
  const appPackages = options.packages.filter((item) => item.startsWith('@molecule/app-'))
  const apiPackages = options.packages.filter((item) => !appPackages.includes(item))
  const manifestPath = join(root, 'package.json')
  const reserved = ['api', 'app', 'package.json', 'package-lock.json', 'node_modules']
  await mkdir(root, { recursive: true })
  const conflicts = (await readdir(root)).filter((entry) => reserved.includes(entry))
  if (conflicts.length > 0) {
    throw new Error(`The Go full-stack scaffold would overwrite ${conflicts.join(', ')}.`)
  }
  const manifest = {
    name,
    version: '0.0.1',
    private: true,
    workspaces: ['app'],
    scripts: {
      dev: FULL_STACK_DEV_SCRIPT,
      'dev:api': 'cd api && go run -buildvcs=false .',
      'dev:app': 'npm run dev --workspace=app',
      build: 'cd api && go build -o .mlcl-build/ ./... && cd .. && npm run build --workspace=app',
      test: 'cd api && go test ./... && cd .. && npm run test --workspace=app',
      'test:e2e': 'npm run test:e2e --workspace=app',
    },
    devDependencies: { concurrently: CONCURRENTLY_VERSION },
    molecule: { projectType: 'full-stack', backend: 'go', framework: 'react' },
  }
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' })
  const created = [manifestPath, join(root, 'package-lock.json'), join(root, 'node_modules')]
  try {
    const npmrc = join(root, '.npmrc')
    if (!existsSync(npmrc)) {
      await ensureRootNpmrc(root)
      created.push(npmrc)
    }
    await mkdir(api)
    created.push(api)
    const backend = await createGoProject(api, `${name}-api`, apiPackages, install)
    await mkdir(app)
    created.push(app)
    const args = [
      CLI_PATH,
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
    const frontendPackages = [
      ...(backend.includes('@molecule/api-resource-user') &&
      !appPackages.includes('@molecule/app-auth')
        ? ['@molecule/app-auth']
        : []),
      ...appPackages,
    ]
    if (frontendPackages.length > 0) args.push('--packages', frontendPackages.join(','))
    const result = await execa(process.execPath, args, { cwd: root, reject: false })
    if (result.failed) {
      throw new Error(`The React scaffold failed.\n${result.stderr.trim() || result.shortMessage}`)
    }
    const frontend = FRONTEND_RESULT.parse(JSON.parse(result.stdout))
    if (install && (frontend.pendingSetup?.length || frontend.injectSkipped?.length)) {
      throw new Error('The React frontend could not finish installing and wiring its packages.')
    }
    if (install) await npmInstall(root, { preferOffline: true, wholeTree: true })
    const ignore = join(root, '.gitignore')
    if (!existsSync(ignore)) {
      await writeFile(ignore, 'node_modules/\n', { flag: 'wx' })
      created.push(ignore)
    }
    return {
      packages: [...new Set([...backend, ...frontend.packages])].sort(),
      pendingSetup: install
        ? []
        : [
            'npm install',
            `${CLI_COMMAND} inject --force -p app`,
            '(cd api && go mod tidy)',
            ...goPGliteSetup(backend, true),
          ],
    }
  } catch (error) {
    await Promise.all(created.map((path) => rm(path, { force: true, recursive: true })))
    throw error
  }
}
