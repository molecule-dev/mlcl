import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Config } from '@oclif/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { discoverPackages, planCheckSteps } from '../../lib/check.js'
import { copyKotlinWorkspace } from '../../lib/kotlin-workspace.js'
import Create from '../create.js'

describe('mlcl create --framework kotlin', () => {
  let scratch: string
  let root: string
  const read = (file: string): string => readFileSync(join(root, file), 'utf8')
  beforeEach(async () => {
    scratch = await mkdtemp(join(tmpdir(), 'mlcl-kotlin-'))
    root = join(scratch, '3d-viewer')
    const source = join(scratch, 'workspace', 'kotlin')
    vi.stubEnv('MLCL_KOTLIN_SOURCE', source)
    for (const dir of [
      'src/commonMain/kotlin',
      'gradle/wrapper',
      'android/src/androidMain',
      'android/build',
      'android/.gradle',
      'android/.kotlin',
      'build',
      'kotlin-js-store/wasm',
    ]) {
      await mkdir(join(source, dir), { recursive: true })
    }
    for (const name of [
      'build.gradle.kts',
      'settings.gradle.kts',
      '.gitignore',
      '.editorconfig',
      'gradle.properties',
      'gradlew',
      'gradlew.bat',
      'gradle/wrapper/gradle-wrapper.jar',
      'build/old',
      'android/build.gradle.kts',
      'android/src/androidMain/AndroidManifest.xml',
      'android/local.properties',
      'android/.gradle/cache',
      'android/.kotlin/session',
      'android/build/old',
      'kotlin-js-store/wasm/package-lock.json',
      'src/commonMain/kotlin/Bonds.kt',
    ]) {
      await writeFile(join(source, name), name)
    }
  })
  afterEach(async () => {
    vi.unstubAllEnvs()
    await rm(scratch, { recursive: true, force: true })
  })

  async function create(type: string, ...args: string[]): Promise<Record<string, unknown>> {
    const config = await Config.load(join(import.meta.dirname, '../../..'))
    const cmd = new Create(
      [
        root,
        '--type',
        type,
        '--framework',
        'kotlin',
        '--json',
        '--require-inject',
        '--skip-install',
        ...args,
      ],
      config,
    )
    const log = vi.spyOn(cmd, 'log').mockImplementation(() => undefined)
    await cmd.run()
    return JSON.parse(String(log.mock.calls.at(-1)?.[0]))
  }

  it.each(['app', 'full-stack'])(
    'scaffolds a Compose app for %s',
    async (type) => {
      const result = await create(type)
      expect(result).toMatchObject({
        framework: 'kotlin',
        type,
        installSkipped: true,
        injectSkipped: [],
      })
      const manifest = JSON.parse(read('package.json'))
      expect(manifest.molecule).toMatchObject({
        framework: 'kotlin',
        projectType: type,
        revision: 'local',
      })
      expect(manifest.scripts['build:app']).toContain('./gradlew jvmJar wasmJsBrowserDistribution')
      expect(existsSync(join(root, 'app/package.json'))).toBe(false)
      expect(existsSync(join(root, 'app/.env'))).toBe(false)
      expect(read('app/gradle/wrapper/gradle-wrapper.jar')).toBe(
        'gradle/wrapper/gradle-wrapper.jar',
      )
      expect(read('app/kotlin-js-store/wasm/package-lock.json')).toBe(
        'kotlin-js-store/wasm/package-lock.json',
      )
      expect(existsSync(join(root, 'app/build'))).toBe(false)
      expect(read('app/android/src/androidMain/AndroidManifest.xml')).toBe(
        'android/src/androidMain/AndroidManifest.xml',
      )
      for (const name of ['build', '.gradle', '.kotlin', 'local.properties']) {
        expect(existsSync(join(root, 'app/android', name))).toBe(false)
      }
      expect(read('README.md')).toContain(
        './gradlew -p android assembleDebug -PapiBase=https://example.com/api',
      )
      expect(read('AGENTS.md')).toContain('app/src/commonMain/kotlin/Bonds.kt')
      expect(read('README.md')).toContain('app/build/dist/wasmJs/productionExecutable/')
      expect(read('app/webpack.config.d/api.js')).toContain('/api')
      const packages = discoverPackages(root)
      const { steps } = planCheckSteps(packages, { budgetMs: 900000, kotlinUnit: true })
      expect(
        steps.filter((step) => step.dir === join(root, 'app')).map((step) => step.command),
      ).toEqual([
        './gradlew compileKotlinJvm compileKotlinWasmJs',
        './gradlew jvmTest',
        './gradlew jvmJar wasmJsBrowserDistribution',
      ])
      if (type === 'full-stack') {
        expect(manifest.workspaces).toEqual(['api'])
        const api = JSON.parse(read('api/package.json'))
        expect(api.dependencies['@molecule/api-resource-user']).toBeTruthy()
        expect(api.dependencies['@molecule/api-database-sqlite']).toBeTruthy()
        expect(read('api/src/server.ts')).toContain("app.use('/api', router)")
        expect(existsSync(join(root, 'api/.env'))).toBe(true)
      } else {
        expect(existsSync(join(root, 'api'))).toBe(false)
      }
    },
    90000,
  )

  it('accepts a pinned workspace that predates the separate Android build', async () => {
    await rm(join(scratch, 'workspace/kotlin/android'), { recursive: true })
    await copyKotlinWorkspace(join(root, 'app'), 'a'.repeat(40))
    expect(read('app/build.gradle.kts')).toBe('build.gradle.kts')
    expect(existsSync(join(root, 'app/android'))).toBe(false)
  })

  it('checks out the requested revision even after the repository tip has changed', async () => {
    const repo = join(scratch, 'workspace')
    const git = (...args: string[]): string =>
      execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim()
    git('init', '--quiet')
    git('config', 'user.name', 'Scaffold test')
    git('config', 'user.email', 'scaffold@example.invalid')
    git('config', 'commit.gpgsign', 'false')
    git('config', 'uploadpack.allowFilter', 'true')
    await writeFile(join(repo, 'outside.txt'), 'outside the workspace')
    git('add', '-f', 'kotlin', 'outside.txt')
    git('commit', '-m', 'initial')
    const revision = git('rev-parse', 'HEAD')
    await writeFile(join(repo, 'kotlin', 'gradlew'), 'unexpected version')
    git('commit', '-am', 'newer')
    vi.stubEnv('MLCL_KOTLIN_SOURCE', undefined)
    vi.stubEnv('GIT_CONFIG_COUNT', '1')
    vi.stubEnv('GIT_CONFIG_KEY_0', `url.${repo}.insteadOf`)
    vi.stubEnv('GIT_CONFIG_VALUE_0', 'https://github.com/molecule-dev/molecule.git')
    const trace = join(scratch, 'git-packets.log')
    vi.stubEnv('GIT_TRACE_PACKET', trace)
    await copyKotlinWorkspace(join(root, 'app'), revision)
    const packets = readFileSync(trace, 'utf8')
    expect(packets).toContain('filter blob:none')
    expect(packets).toContain('want ' + git('rev-parse', revision + ':kotlin/gradlew'))
    expect(packets).not.toContain('want ' + git('rev-parse', revision + ':outside.txt'))
    expect(read('app/gradlew')).toBe('gradlew')
    expect(existsSync(join(root, 'app', '.git'))).toBe(false)
    expect(existsSync(join(root, 'app', 'build'))).toBe(false)
  })

  it('refuses conflicting templates and backends before creating files', async () => {
    await expect(create('app', '--template', 'blog')).rejects.toThrow(/Kotlin/)
    await expect(create('full-stack', '--backend', 'python')).rejects.toThrow(/Kotlin/)
    expect(existsSync(root)).toBe(false)
  })
})
