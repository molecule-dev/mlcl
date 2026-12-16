/** Compose the standard frontend scaffold with a Python API workspace. */

import { existsSync } from 'node:fs'
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { CLI_COMMAND } from '#cli-command'
import { execa } from 'execa'
import { z } from 'zod'

import { npmInstall } from './npm-install.js'
import { createPythonProject } from './python-project.js'
import {
  CONCURRENTLY_VERSION,
  ensureRootNpmrc,
  ENV_SECRETS_GITIGNORE,
  FULL_STACK_DEV_SCRIPT,
} from './scaffold.js'

const CLI_PATH = fileURLToPath(new URL('../../bin/run.js', import.meta.url))
const frontendResult = z.object({
  packages: z.array(z.string()),
  injectSkipped: z.array(z.string()).optional(),
  pendingSetup: z.array(z.string()).optional(),
})

export interface PythonFullStackOptions {
  root: string
  name: string
  framework: string
  packages: string[]
  install: boolean
  requireInject: boolean
  locales?: string
  theme?: string
  idePreview?: boolean
}

/** Create a mixed workspace and remove its new files if either scaffold fails. */
export async function createPythonFullStack(options: PythonFullStackOptions): Promise<{
  packages: string[]
  pendingSetup: string[]
}> {
  const { root, name, framework, install } = options
  const api = join(root, 'api')
  const app = join(root, 'app')
  const appPackages = options.packages.filter((item) => item.startsWith('@molecule/app-'))
  const apiPackages = options.packages.filter((item) => !appPackages.includes(item))
  const manifestPath = join(root, 'package.json')
  const reserved = ['api', 'app', 'package.json', 'package-lock.json', 'node_modules']
  await mkdir(root, { recursive: true })
  const conflicts = (await readdir(root)).filter((entry) => reserved.includes(entry))
  if (conflicts.length) {
    throw new Error(`The Python full-stack scaffold would overwrite ${conflicts.join(', ')}.`)
  }
  const manifest = {
    name,
    version: '0.0.1',
    private: true,
    workspaces: ['app'],
    scripts: {
      dev: FULL_STACK_DEV_SCRIPT,
      'dev:api': 'cd api && uv run --env-file .env uvicorn app:app --no-access-log',
      'dev:app': 'npm run dev --workspace=app',
      build:
        'cd api && uv run --env-file .env python -c "from app import app" && cd .. && npm run build --workspace=app',
      test: 'cd api && uv run --env-file .env python -m pytest -q tests && cd .. && npm run test --workspace=app',
      'test:e2e': 'npm run test:e2e --workspace=app',
    },
    devDependencies: { concurrently: CONCURRENTLY_VERSION },
    molecule: { projectType: 'full-stack', backend: 'python', framework },
  }
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' })
  const created = [manifestPath, join(root, 'package-lock.json'), join(root, 'node_modules')]
  try {
    const npmrc = join(root, '.npmrc')
    if (!existsSync(npmrc)) {
      await ensureRootNpmrc(root)
      created.push(npmrc)
    }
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
      framework,
      '--no-interactive',
      '--json',
      '--no-verify',
    ]
    if (!install) args.push('--skip-install')
    if (options.requireInject) args.push('--require-inject')
    if (options.locales) args.push('--locales', options.locales)
    if (options.theme) args.push('--theme', options.theme)
    if (options.idePreview) args.push('--ide-preview')
    // Full-stack Python backends enable defaultAppResources (`@molecule/api-resource-user`),
    // so ensure the frontend includes `@molecule/app-auth` to match.
    const frontendPackages = [
      ...(appPackages.includes('@molecule/app-auth') ? [] : ['@molecule/app-auth']),
      ...appPackages,
    ]
    if (frontendPackages.length) args.push('--packages', frontendPackages.join(','))
    const result = await execa(process.execPath, args, { cwd: root, reject: false })
    if (result.failed) throw new Error('The frontend scaffold failed before it could finish.')
    const frontend = frontendResult.parse(JSON.parse(result.stdout))
    if (install && (frontend.pendingSetup?.length || frontend.injectSkipped?.length)) {
      throw new Error('The frontend could not finish installing and wiring the selected packages.')
    }
    if (install) await npmInstall(root, { preferOffline: true, wholeTree: true })
    await mkdir(api)
    created.push(api)
    const python = await createPythonProject(api, `${name}-api`, apiPackages, install, true)
    const ignore = join(root, '.gitignore')
    if (!existsSync(ignore)) {
      await writeFile(
        ignore,
        `node_modules/\n${ENV_SECRETS_GITIGNORE}\n*.log\n.DS_Store\n.mol-*\n`,
        { flag: 'wx' },
      )
      created.push(ignore)
    }
    return {
      packages: [...new Set([...python, ...frontend.packages])].sort(),
      pendingSetup: install
        ? []
        : ['npm install', `${CLI_COMMAND} inject --force -p app`, 'cd api && uv sync'],
    }
  } catch (error) {
    await Promise.all(created.map((path) => rm(path, { force: true, recursive: true })))
    throw error
  }
}
