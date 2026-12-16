/** Assemble the Laravel backend with the existing React application scaffold. */

import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { CLI_COMMAND } from '#cli-command'
import { execa } from 'execa'
import { z } from 'zod'

import { npmInstall } from './npm-install.js'
import { createPhpProject } from './php-project.js'
import { findRegistryPackage } from './registry.js'
import {
  CONCURRENTLY_VERSION,
  ensureRootNpmrc,
  ENV_SECRETS_GITIGNORE,
  FULL_STACK_DEV_SCRIPT,
} from './scaffold.js'

const cli = fileURLToPath(new URL('../../bin/run.js', import.meta.url))
const apiListenAddress = '127.0.0.1:4000'
const viteExport = 'export default defineConfig(config)'
const phpProxy = `// Place the WebSocket listener before the general /api proxy so cookies
// stay on the same origin when Vite forwards the upgrade request.
if (!process.env.VITE_API_URL) {
  const target = \`http://\${process.env.MOLECULE_LISTEN_ADDR || '${apiListenAddress}'}\`
  const realtime = \`ws://\${process.env.MOLECULE_REALTIME_ADDR || '127.0.0.1:4001'}\`
  for (const server of [config.server, config.preview]) {
    if (!server?.proxy) continue
    for (const path of ['/api', '/health', '/socket.io']) {
      const options = server.proxy[path]
      if (options && typeof options !== 'string') options.target = target
    }
    server.proxy = { '/api/realtime': { target: realtime, ws: true }, ...server.proxy }
  }
}
`
const frontendResult = z.object({
  packages: z.array(z.string()),
  injectSkipped: z.array(z.string()).optional(),
  pendingSetup: z.array(z.string()).optional(),
})

export interface PhpFullStackOptions {
  root: string
  name: string
  packages: string[]
  install: boolean
  requireInject: boolean
  locales?: string
  theme?: string
  idePreview?: boolean
}

/** Create a mixed workspace that uses the standard React and Composer entry points. */
export async function createPhpFullStack(options: PhpFullStackOptions): Promise<{
  packages: string[]
  pendingSetup: string[]
}> {
  const { root, name, install } = options
  const api = join(root, 'api')
  const app = join(root, 'app')
  const frontendPackages = new Set([
    '@molecule/app-auth',
    '@molecule/app-settings-panel-react',
    ...options.packages.filter((item) => item.startsWith('@molecule/app-')),
  ])
  const apiPackages = options.packages.filter((item) => !item.startsWith('@molecule/app-'))
  // The full-stack development command launches the realtime listener alongside HTTP.
  if (
    !apiPackages.some(
      (name) => findRegistryPackage(name)?.molecule?.implements === '@molecule/api-realtime',
    )
  ) {
    apiPackages.push('@molecule/api-realtime-ws')
  }
  await mkdir(root, { recursive: true })
  const reserved = ['api', 'app', 'package.json', 'package-lock.json', 'node_modules']
  const conflicts = (await readdir(root)).filter((entry) => reserved.includes(entry))
  if (conflicts.length) throw new Error(`The PHP scaffold would overwrite ${conflicts.join(', ')}.`)
  const manifest = {
    name,
    private: true,
    version: '0.1.0',
    workspaces: ['app'],
    scripts: {
      dev: FULL_STACK_DEV_SCRIPT,
      'dev:api':
        'php api/bin/migrate.php && concurrently -k -n http,realtime npm:dev:http npm:dev:realtime',
      'dev:http': `cd api && php -S ${apiListenAddress} -t public public/index.php`,
      'dev:realtime': 'cd api && php bin/realtime.php',
      'dev:app': 'npm run dev --workspace=app',
      build: 'composer --working-dir=api dump-autoload --optimize && npm run build --workspace=app',
      test: 'composer --working-dir=api check && npm run test --workspace=app',
      'test:e2e': 'npm run test:e2e --workspace=app --',
    },
    devDependencies: { concurrently: CONCURRENTLY_VERSION },
    molecule: { projectType: 'full-stack', backend: 'php', framework: 'react' },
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
    const php = await createPhpProject(api, `${name}-api`, apiPackages, install, apiListenAddress)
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
      '--packages',
      [...frontendPackages].join(','),
    ]
    if (!install) args.push('--skip-install')
    if (options.requireInject) args.push('--require-inject')
    if (options.locales) args.push('--locales', options.locales)
    if (options.theme) args.push('--theme', options.theme)
    if (options.idePreview) args.push('--ide-preview')
    const result = await execa(process.execPath, args, { cwd: root, reject: false })
    if (result.failed) {
      throw new Error(`The React scaffold failed.\n${result.stderr.trim() || result.shortMessage}`)
    }
    const frontend = frontendResult.parse(JSON.parse(result.stdout))
    if (install && (frontend.pendingSetup?.length || frontend.injectSkipped?.length)) {
      throw new Error('The React frontend could not finish wiring the selected packages.')
    }
    const viteConfig = join(app, 'vite.config.ts')
    const viteSource = await readFile(viteConfig, 'utf8')
    if (!viteSource.includes(viteExport)) throw new Error('The React Vite scaffold export changed.')
    await writeFile(viteConfig, viteSource.replace(viteExport, `${phpProxy}\n${viteExport}`))
    if (install) await npmInstall(root, { preferOffline: true, wholeTree: true })
    const ignore = join(root, '.gitignore')
    if (!existsSync(ignore)) {
      await writeFile(ignore, `node_modules/\n${ENV_SECRETS_GITIGNORE}\n`, { flag: 'wx' })
      created.push(ignore)
    }
    return {
      packages: [...new Set([...php, ...frontend.packages])].sort(),
      pendingSetup: install
        ? []
        : [
            'npm install',
            `${CLI_COMMAND} inject --force -p app`,
            'composer --working-dir=api install --no-interaction --prefer-dist',
            'npm ci --prefix api/tests/published --ignore-scripts',
          ],
    }
  } catch (error) {
    await Promise.all(created.map((path) => rm(path, { force: true, recursive: true })))
    throw error
  }
}
