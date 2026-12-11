import { existsSync } from 'node:fs'
import { lstat, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import { execa } from 'execa'

import { prepareGoWorkerFiles } from './go-worker-files.js'

export const GO_PGLITE_PACKAGE = '@molecule/api-database-pglite'
const runtimeDirectory = 'pglite-runtime'
const manifests = ['package.json', 'package-lock.json'] as const

export function goPGliteEnvironment(int8AsStringEnv?: string): string[] {
  return [
    '',
    '# The API starts the local PGlite engine. Set a private directory for persistent data.',
    'PGLITE_DATA_DIR=',
    '# Optional override for the directory containing the installed Node packages.',
    'PGLITE_NODE_DIR=',
    '# Enable the bundled pgvector extension with PGLITE_PGVECTOR=true.',
    'PGLITE_PGVECTOR=',
    '# Optional comma-separated PGlite extensions such as pg_uuidv7,pg_textsearch.',
    'PGLITE_EXTENSIONS=',
    ...(int8AsStringEnv
      ? ['# Return bigint values as decimal text for JavaScript consumers.', `${int8AsStringEnv}=`]
      : []),
  ]
}

export function goPGliteSetup(packages: readonly string[], fullStack = false): string[] {
  return packages.includes(GO_PGLITE_PACKAGE)
    ? [`npm ci --prefix ${fullStack ? 'api/' : ''}${runtimeDirectory} --ignore-scripts`]
    : []
}

export async function goPGliteWiring(
  template: (name: string) => Promise<string>,
  int8AsStringEnv?: string,
): Promise<string> {
  const checkBigInt = int8AsStringEnv
    ? `\tint8AsString, err := envBool(${JSON.stringify(int8AsStringEnv)})\n\tif err != nil {\n\t\treturn nil, err\n\t}\n`
    : ''
  return (await template('database_pglite.go'))
    .replaceAll('{{PGLITE_RUNTIME_DIRECTORY}}', JSON.stringify(runtimeDirectory))
    .replace('{{PGLITE_BIGINT_SETUP}}\n', checkBigInt)
    .replace('{{PGLITE_BIGINT_CONFIG}}', int8AsStringEnv ? ', Int8AsString: int8AsString' : '')
}

export async function prepareGoPGliteWorker(
  root: string,
  database: string,
  install: boolean,
  template: (name: string) => Promise<string>,
): Promise<() => Promise<void>> {
  if (database !== GO_PGLITE_PACKAGE) return async () => {}
  const source = await Promise.all(
    manifests.map(async (file) => [file, await template(`pglite_runtime_${file}`)] as const),
  )
  const restore = await prepareGoWorkerFiles(root, runtimeDirectory, 'PGlite runtime', source)
  const worker = join(root, runtimeDirectory)
  const modules = join(worker, 'node_modules')
  let installed = false
  const rollback = async (): Promise<void> => {
    try {
      if (installed) await rm(modules, { recursive: true, force: true })
    } finally {
      await restore()
    }
  }
  try {
    if (!install) return rollback
    const pinned = JSON.parse(source[0][1]).dependencies as Record<string, string>
    if (existsSync(modules)) {
      if (!(await lstat(modules)).isDirectory()) {
        throw new Error('The PGlite runtime requires a regular node_modules directory.')
      }
      for (const [packageName, version] of Object.entries(pinned)) {
        const manifest = JSON.parse(
          await readFile(join(modules, packageName, 'package.json'), 'utf8'),
        )
        if (manifest.version !== version) {
          throw new Error(`The PGlite runtime requires ${packageName}@${version}.`)
        }
      }
      return rollback
    }
    const stage = await mkdtemp(join(worker, '.mlcl-go-'))
    try {
      await Promise.all(source.map(([name, contents]) => writeFile(join(stage, name), contents)))
      const result = await execa('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], {
        cwd: stage,
        reject: false,
        timeout: 180_000,
      })
      if (result.failed) throw new Error('Could not install the pinned PGlite runtime.')
      await rename(join(stage, 'node_modules'), modules)
      installed = true
    } finally {
      await rm(stage, { recursive: true, force: true })
    }
    return rollback
  } catch (error) {
    await rollback()
    throw error
  }
}
