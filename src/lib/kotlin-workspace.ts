import { existsSync } from 'node:fs'
import { chmod, cp, mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'

import { execa } from 'execa'

const optional = ['kotlin-js-store', 'webpack.config.d', 'android']
const excluded = new Set([
  'build',
  '.gradle',
  '.kotlin',
  'local.properties',
  '.git',
  '.idea',
  'node_modules',
])
const repository = 'https://github.com/molecule-dev/molecule.git'

/**
 * Check out only the pinned Compose workspace. Git verifies all blobs against
 * the commit object before checkout. Keep the Git metadata in a temporary
 * directory so the generated project has no nested repository.
 */
async function checkout(dir: string, revision: string): Promise<string> {
  if (!/^[0-9a-f]{40}$/.test(revision)) throw new Error('Invalid Kotlin workspace revision')
  const git = async (...args: string[]): Promise<void> => {
    await execa('git', args, { cwd: dir, timeout: 240_000 })
  }
  await git('init', '--quiet')
  await git('remote', 'add', 'origin', repository)
  await git('fetch', '--depth=1', '--filter=blob:none', '--no-tags', 'origin', revision)
  // A pathspec checkout can fetch missing blobs individually. A sparse
  // worktree checkout lets Git prefetch all Kotlin blobs in one pack.
  await git('sparse-checkout', 'set', '--no-cone', '/kotlin/')
  await git('checkout', '--detach', revision)
  return join(dir, 'kotlin')
}

/** Copy only the files needed to build, test and run the standalone app. */
export async function copyKotlinWorkspace(app: string, revision: string): Promise<void> {
  const temp = await mkdtemp(join(tmpdir(), 'mlcl-compose-'))
  try {
    const source = process.env.MLCL_KOTLIN_SOURCE || (await checkout(temp, revision))
    await mkdir(app, { recursive: true })
    for (const name of [
      'build.gradle.kts',
      'settings.gradle.kts',
      'gradle.properties',
      'gradlew',
      'gradlew.bat',
      'gradle',
      'src',
      '.gitignore',
      '.editorconfig',
      ...optional,
    ]) {
      const input = join(source, name)
      if (optional.includes(name) && !existsSync(input)) continue
      await cp(input, join(app, name), {
        recursive: true,
        filter: (path) => !excluded.has(basename(path)),
      })
    }
    await chmod(join(app, 'gradlew'), 0o755)
  } finally {
    await rm(temp, { recursive: true, force: true })
  }
}
