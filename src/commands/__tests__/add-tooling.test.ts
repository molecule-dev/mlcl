/**
 * `mlcl add` of a tooling package (the shared ESLint config) from a full-stack project root: the
 * package belongs in both workspaces' devDependencies, so the command names the per-folder
 * command instead of picking one workspace. Inside a workspace it is a devDependency without `--dev`.
 *
 * @module
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import * as prompts from '@clack/prompts'
import { Config } from '@oclif/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Add from '../add.js'
import Remove from '../remove.js'

vi.mock('@clack/prompts', async (original) => ({
  ...(await original<typeof prompts>()),
  cancel: vi.fn(),
}))

const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')
const EMPTY = '{"name":"x","dependencies":{}}\n'

describe('mlcl add of a tooling package from a full-stack root', () => {
  let dir: string
  let prevCwd: string

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'mlcl-add-tooling-'))
    prevCwd = process.cwd()
    process.chdir(dir)
    for (const sub of ['', 'api', 'app']) {
      mkdirSync(join(dir, sub), { recursive: true })
      writeFileSync(join(dir, sub, 'package.json'), EMPTY)
    }
  })

  afterEach(async () => {
    process.chdir(prevCwd)
    vi.clearAllMocks()
    await rm(dir, { recursive: true, force: true })
  })

  it('names the per-workspace command and writes nothing', async () => {
    const config = await Config.load(MLCL_ROOT)
    const cmd = new Add(['@molecule/eslint-config', '--no-install'], config)
    vi.spyOn(cmd, 'log').mockImplementation(() => undefined)
    await expect(cmd.run()).rejects.toThrow()
    expect(prompts.cancel).toHaveBeenCalledWith(
      '@molecule/eslint-config is dev tooling for both api/ and app/. Run `npx mlcl add @molecule/eslint-config` from inside each folder; it goes into devDependencies.',
    )
    for (const sub of ['', 'api', 'app'])
      expect(readFileSync(join(dir, sub, 'package.json'), 'utf8')).toBe(EMPTY)
  })

  it('writes it into devDependencies from inside a workspace, without --dev', async () => {
    process.chdir(join(dir, 'app'))
    const config = await Config.load(MLCL_ROOT)
    const cmd = new Add(['@molecule/eslint-config', '--no-install'], config)
    vi.spyOn(cmd, 'log').mockImplementation(() => undefined)
    vi.spyOn(cmd, 'warn').mockImplementation((input) => input)
    await cmd.run()
    const pkg = JSON.parse(readFileSync(join(dir, 'app', 'package.json'), 'utf8'))
    expect(pkg.dependencies).toEqual({})
    expect(pkg.devDependencies).toHaveProperty('@molecule/eslint-config')
  })

  it('counterexample: an app package still goes to app/ by its stack', async () => {
    const config = await Config.load(MLCL_ROOT)
    const cmd = new Add(['@molecule/app-i18n', '--no-install'], config)
    vi.spyOn(cmd, 'log').mockImplementation(() => undefined)
    vi.spyOn(cmd, 'warn').mockImplementation((input) => input)
    await cmd.run()
    expect(prompts.cancel).not.toHaveBeenCalled()
    expect(
      JSON.parse(readFileSync(join(dir, 'app', 'package.json'), 'utf8')).dependencies,
    ).toHaveProperty('@molecule/app-i18n')
    expect(readFileSync(join(dir, 'api', 'package.json'), 'utf8')).toBe(EMPTY)
  })

  it('writes @molecule/api-* packages and their peers into devDependencies on static sites without --dev', async () => {
    const staticDir = join(dir, 'static-app')
    mkdirSync(staticDir, { recursive: true })
    writeFileSync(
      join(staticDir, 'package.json'),
      JSON.stringify({
        name: 'static-app',
        dependencies: { react: '19.3.1' },
        molecule: { projectType: 'static', framework: 'react' },
      }) + '\n',
    )
    process.chdir(staticDir)
    const config = await Config.load(MLCL_ROOT)
    const cmd = new Add(['@molecule/api-ai-summarization-llm', '--no-install'], config)
    vi.spyOn(cmd, 'log').mockImplementation(() => undefined)
    vi.spyOn(cmd, 'warn').mockImplementation((input) => input)
    await cmd.run()
    const pkg = JSON.parse(readFileSync(join(staticDir, 'package.json'), 'utf8'))
    expect(pkg.dependencies).toEqual({ react: '19.3.1' })
    expect(pkg.devDependencies).toHaveProperty('@molecule/api-ai-summarization-llm')
    expect(pkg.devDependencies).toHaveProperty('@molecule/api-ai-summarization')
    expect(pkg.devDependencies).toHaveProperty('@molecule/api-ai')
  })

  it('routes @molecule/api-* into app/ devDependencies when run from a static-site workspace root', async () => {
    const wsRoot = join(dir, 'static-ws')
    mkdirSync(join(wsRoot, 'app'), { recursive: true })
    const rootManifest =
      JSON.stringify({ name: 'static-ws', private: true, workspaces: ['app'] }) + '\n'
    writeFileSync(join(wsRoot, 'package.json'), rootManifest)
    writeFileSync(
      join(wsRoot, 'app', 'package.json'),
      JSON.stringify({
        name: 'static-ws-app',
        dependencies: { react: '19.3.1' },
        molecule: { projectType: 'static', framework: 'react' },
      }) + '\n',
    )
    process.chdir(wsRoot)
    const config = await Config.load(MLCL_ROOT)
    const cmd = new Add(['@molecule/api-ai-summarization-llm', '--no-install'], config)
    vi.spyOn(cmd, 'log').mockImplementation(() => undefined)
    vi.spyOn(cmd, 'warn').mockImplementation((input) => input)
    await cmd.run()
    expect(readFileSync(join(wsRoot, 'package.json'), 'utf8')).toBe(rootManifest)
    const appPkg = JSON.parse(readFileSync(join(wsRoot, 'app', 'package.json'), 'utf8'))
    expect(appPkg.dependencies).toEqual({ react: '19.3.1' })
    expect(appPkg.devDependencies).toHaveProperty('@molecule/api-ai-summarization-llm')
    expect(appPkg.devDependencies).toHaveProperty('@molecule/api-ai')
  })

  it('places mixed static-site batch peers by stack, omits api-secrets-env, and supports remove from workspace root', async () => {
    const wsRoot = join(dir, 'static-mixed')
    mkdirSync(join(wsRoot, 'app'), { recursive: true })
    const rootManifest =
      JSON.stringify({ name: 'static-mixed', private: true, workspaces: ['app'] }) + '\n'
    writeFileSync(join(wsRoot, 'package.json'), rootManifest)
    writeFileSync(
      join(wsRoot, 'app', 'package.json'),
      JSON.stringify({
        name: 'static-mixed-app',
        dependencies: { react: '19.3.1' },
        molecule: { projectType: 'static', framework: 'react' },
      }) + '\n',
    )
    process.chdir(wsRoot)
    const config = await Config.load(MLCL_ROOT)
    const addCmd = new Add(
      [
        '@molecule/api-agent-transcript-autodetect',
        '@molecule/api-ai-deepseek',
        '@molecule/app-margin-notes-html',
        '--inject',
        '--no-install',
      ],
      config,
    )
    const logged: string[] = []
    vi.spyOn(addCmd, 'log').mockImplementation((msg = '') => {
      logged.push(String(msg))
    })
    vi.spyOn(addCmd, 'warn').mockImplementation((input) => input)
    await addCmd.run()
    expect(logged.join('\n')).toContain('@molecule/api-agent-transcript')
    expect(logged.join('\n')).toContain('@molecule/api-ai')
    const appPkg = JSON.parse(readFileSync(join(wsRoot, 'app', 'package.json'), 'utf8'))
    expect(appPkg.dependencies).toHaveProperty('@molecule/app-margin-notes-html')
    expect(appPkg.dependencies).not.toHaveProperty('@molecule/api-agent-transcript')
    expect(appPkg.dependencies).not.toHaveProperty('@molecule/api-secrets')
    expect(appPkg.devDependencies).toHaveProperty('@molecule/api-agent-transcript-autodetect')
    expect(appPkg.devDependencies).toHaveProperty('@molecule/api-agent-transcript')
    expect(appPkg.devDependencies).toHaveProperty('@molecule/api-ai-deepseek')
    expect(appPkg.devDependencies).not.toHaveProperty('@molecule/api-secrets-env')

    const rmCmd = new Remove(['@molecule/api-agent-transcript-autodetect', '--no-install'], config)
    vi.spyOn(rmCmd, 'log').mockImplementation(() => undefined)
    await rmCmd.run()
    const afterRm = JSON.parse(readFileSync(join(wsRoot, 'app', 'package.json'), 'utf8'))
    expect(afterRm.devDependencies).not.toHaveProperty('@molecule/api-agent-transcript-autodetect')
  })

  it('writes @molecule/api-* packages and their peers into dependencies on static-node generators (framework: none)', async () => {
    const nodeStaticDir = join(dir, 'static-node-app')
    mkdirSync(nodeStaticDir, { recursive: true })
    writeFileSync(
      join(nodeStaticDir, 'package.json'),
      JSON.stringify({
        name: 'static-node-app',
        dependencies: {},
        molecule: { projectType: 'static', framework: 'none' },
      }) + '\n',
    )
    process.chdir(nodeStaticDir)
    const config = await Config.load(MLCL_ROOT)
    const cmd = new Add(['@molecule/api-ai-summarization-llm', '--no-install'], config)
    vi.spyOn(cmd, 'log').mockImplementation(() => undefined)
    vi.spyOn(cmd, 'warn').mockImplementation((input) => input)
    await cmd.run()
    const pkg = JSON.parse(readFileSync(join(nodeStaticDir, 'package.json'), 'utf8'))
    expect(pkg.dependencies).toHaveProperty('@molecule/api-ai-summarization-llm')
    expect(pkg.dependencies).toHaveProperty('@molecule/api-ai-summarization')
    expect(pkg.dependencies).toHaveProperty('@molecule/api-ai')
    expect(pkg.dependencies).toHaveProperty('@molecule/api-bond')
    expect(pkg.dependencies).toHaveProperty('@molecule/api-i18n')
    // Framework-free static-node does NOT synthesize unrequested default providers or companion locales.
    expect(pkg.dependencies).not.toHaveProperty('@molecule/api-ai-openai')
    expect(pkg.dependencies).not.toHaveProperty('@molecule/api-secrets-env')
    expect(Object.keys(pkg.dependencies).filter((d) => d.includes('-locales-'))).toEqual([])
    expect(pkg.devDependencies?.['@molecule/api-ai-summarization-llm']).toBeUndefined()
  })
})
