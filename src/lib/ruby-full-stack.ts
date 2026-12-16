/** Assemble the Ruby backend with the existing React application scaffold. */

import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { CLI_COMMAND } from '#cli-command'
import { execa } from 'execa'
import { z } from 'zod'

import { npmInstall } from './npm-install.js'
import { createRubyProject } from './ruby-project.js'
import {
  CONCURRENTLY_VERSION,
  ensureRootNpmrc,
  FULL_STACK_DEV_SCRIPT,
  getTemplatesDir,
} from './scaffold.js'

const cli = fileURLToPath(new URL('../../bin/run.js', import.meta.url))
const apiListenAddress = '127.0.0.1:4000'
const viteExport = 'export default defineConfig(config)'
const rubyProxy = `// Use the IPv4 listener used by the paired Rails API. The browser still calls /api.
if (!process.env.VITE_API_URL) {
  const target = \`http://\${process.env.MOLECULE_LISTEN_ADDR || '${apiListenAddress}'}\`
  for (const proxy of [config.server?.proxy, config.preview?.proxy]) {
    for (const path of ['/api', '/health', '/socket.io']) {
      const options = proxy?.[path]
      if (options && typeof options !== 'string') {
        options.target = target
        if (path === '/api') options.ws = true
      }
    }
  }
}
`
const frontendResult = z.object({
  packages: z.array(z.string()),
  injectSkipped: z.array(z.string()).optional(),
  pendingSetup: z.array(z.string()).optional(),
})

export interface RubyFullStackOptions {
  root: string
  name: string
  packages: string[]
  install: boolean
  requireInject: boolean
  locales?: string
  theme?: string
  idePreview?: boolean
}

/** Create a mixed workspace that uses the standard React and Rails entry points. */
export async function createRubyFullStack(options: RubyFullStackOptions): Promise<{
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
  await mkdir(root, { recursive: true })
  const reserved = ['api', 'app', 'package.json', 'package-lock.json', 'node_modules']
  const conflicts = (await readdir(root)).filter((entry) => reserved.includes(entry))
  if (conflicts.length)
    throw new Error(`The Ruby scaffold would overwrite ${conflicts.join(', ')}.`)
  const manifest = {
    name,
    private: true,
    version: '0.1.0',
    workspaces: ['app'],
    scripts: {
      dev: FULL_STACK_DEV_SCRIPT,
      'dev:api': 'cd api && bundle exec puma -b tcp://127.0.0.1:4000 config.ru',
      'dev:app': 'npm run dev --workspace=app',
      build: '(cd api && bundle check) && npm run build --workspace=app',
      'test:e2e': 'npm run test:e2e --workspace=app --',
    },
    devDependencies: { concurrently: CONCURRENTLY_VERSION },
    molecule: { projectType: 'full-stack', backend: 'ruby', framework: 'react' },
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
    const ruby = await createRubyProject(api, `${name}-api`, apiPackages, install)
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
    if (result.failed) throw new Error('The React frontend scaffold failed before it could finish.')
    const frontend = frontendResult.parse(JSON.parse(result.stdout))
    if (install && (frontend.pendingSetup?.length || frontend.injectSkipped?.length)) {
      throw new Error('The React frontend could not finish wiring the selected packages.')
    }
    const viteConfig = join(app, 'vite.config.ts')
    const viteSource = await readFile(viteConfig, 'utf8')
    if (!viteSource.includes(viteExport)) throw new Error('The React Vite scaffold export changed.')
    await writeFile(viteConfig, viteSource.replace(viteExport, `${rubyProxy}\n${viteExport}`))
    const templates = join(getTemplatesDir(), 'rust/full-stack')
    await mkdir(join(app, 'src', '__tests__'), { recursive: true })
    await mkdir(join(app, 'src', 'test-utils'), { recursive: true })
    await writeFile(
      join(app, 'e2e/ruby-auth.spec.ts'),
      await readFile(join(getTemplatesDir(), 'ruby/full-stack/e2e/ruby-auth.spec.ts.tpl')),
      { flag: 'wx' },
    )
    for (const path of [
      'src/__tests__/Home.test.tsx',
      'src/test-utils/renderApp.tsx',
      'vitest.config.ts',
    ]) {
      await writeFile(join(app, path), await readFile(join(templates, `${path}.tpl`)), {
        flag: 'wx',
      })
    }
    for (const path of ['src/components/Header.tsx', 'src/components/Header.test.tsx']) {
      await writeFile(join(app, path), await readFile(join(templates, `${path}.tpl`)))
    }
    if (install) await npmInstall(root, { preferOffline: true, wholeTree: true })
    const ignore = join(root, '.gitignore')
    if (!existsSync(ignore)) {
      await writeFile(ignore, 'node_modules/\n', { flag: 'wx' })
      created.push(ignore)
    }
    return {
      packages: [...new Set([...ruby, ...frontend.packages])].sort(),
      pendingSetup: install
        ? []
        : ['npm install', `${CLI_COMMAND} inject --force -p app`, 'cd api && bundle install'],
    }
  } catch (error) {
    await Promise.all(created.map((path) => rm(path, { force: true, recursive: true })))
    throw error
  }
}
