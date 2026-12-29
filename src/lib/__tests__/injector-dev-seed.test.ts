// @vitest-environment node
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import * as prettier from 'prettier'
import ts from 'typescript'
import { afterEach, describe, expect, it } from 'vitest'

import { synthesizeProjectFiles } from '../injector.js'
import { loadRegistry } from '../registry.js'

const dirs: string[] = []

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
})

describe('generated server.ts optional dev-only seed hook', () => {
  it('emits a Prettier-clean devSeed.ts hook gated on non-production and non-test runtimes and runs it only in dev', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'mlcl-dev-seed-'))
    dirs.push(dir)
    const files = await synthesizeProjectFiles(
      [],
      ['@molecule/api-database-sqlite', '@molecule/api-config-dotenv'],
      dir,
      loadRegistry(),
      'express',
    )
    const serverOp = files.find((f) => f.targetPath.endsWith('src/server.ts'))
    expect(serverOp?.content).toBeDefined()
    const source = serverOp!.content!

    expect(source).toContain("!== 'production'")
    expect(source).toContain("!== 'test'")
    expect(source).toContain('!process.env.VITEST')
    expect(source).toContain("'devSeed.ts'")
    expect(source).toContain('seedDevData')

    // Extract the actual emitted devSeed block from server.ts and execute it directly
    // against real devSeed.js on disk under production, test, VITEST, and development envs.
    const hookStart = source.indexOf('  // Optional dev-only seed hook:')
    const hookEnd = source.indexOf('  const listener = server.listen(', hookStart)
    expect(hookStart).toBeGreaterThan(-1)
    expect(hookEnd).toBeGreaterThan(hookStart)
    const hookTs = source.slice(hookStart, hookEnd)
    expect(hookTs).not.toContain('\u2014')

    const formatted = await prettier.check(`async function _check() {\n${hookTs.trimEnd()}\n}\n`, {
      semi: false,
      singleQuote: true,
      trailingComma: 'all',
      printWidth: 100,
      filepath: join(dir, 'src/server.ts'),
    })
    expect(formatted).toBe(true)

    const srcDir = join(dir, 'src')
    mkdirSync(srcDir, { recursive: true })
    const fakeServerPath = join(srcDir, 'server.js')
    const marker = join(dir, 'seeded.txt')
    writeFileSync(
      join(srcDir, 'devSeed.js'),
      `import { writeFileSync } from 'node:fs'\nexport async function seedDevData() { writeFileSync(${JSON.stringify(marker)}, 'ok') }\n`,
    )

    const wrapperTs = [
      'export async function runGeneratedHook(readConfig: (k: string) => string | undefined, envProcess: { env: Record<string, string | undefined> }, deps: { dirname: typeof import("node:path").dirname; join: typeof import("node:path").join; existsSync: typeof import("node:fs").existsSync; fileURLToPath: typeof import("node:url").fileURLToPath; pathToFileURL: typeof import("node:url").pathToFileURL; serverUrl: string }) {',
      '  const { dirname, join, existsSync, fileURLToPath, pathToFileURL, serverUrl } = deps',
      '  const process = envProcess',
      hookTs.replace(/import\.meta\.url/g, 'serverUrl'),
      '}',
    ].join('\n')
    const { outputText } = ts.transpileModule(wrapperTs, {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    })
    const runnerPath = join(dir, 'run-hook.mjs')
    writeFileSync(runnerPath, outputText)
    const { runGeneratedHook } = (await import(pathToFileURL(runnerPath).href)) as {
      runGeneratedHook: (
        readConfig: (k: string) => string | undefined,
        envProcess: { env: Record<string, string | undefined> },
        deps: Record<string, unknown>,
      ) => Promise<void>
    }
    const pathMod = await import('node:path')
    const fsMod = await import('node:fs')
    const urlMod = await import('node:url')
    const deps = {
      dirname: pathMod.dirname,
      join: pathMod.join,
      existsSync: fsMod.existsSync,
      fileURLToPath: urlMod.fileURLToPath,
      pathToFileURL: urlMod.pathToFileURL,
      serverUrl: pathToFileURL(fakeServerPath).href,
    }

    await runGeneratedHook(
      (k) => (k === 'NODE_ENV' ? 'production' : undefined),
      { env: { NODE_ENV: 'production' } },
      deps,
    )
    expect(existsSync(marker)).toBe(false)

    await runGeneratedHook(
      (k) => (k === 'NODE_ENV' ? 'test' : undefined),
      { env: { NODE_ENV: 'test' } },
      deps,
    )
    expect(existsSync(marker)).toBe(false)

    await runGeneratedHook(
      (k) => (k === 'NODE_ENV' ? 'development' : undefined),
      { env: { NODE_ENV: 'development', VITEST: 'true' } },
      deps,
    )
    expect(existsSync(marker)).toBe(false)

    await runGeneratedHook(
      (k) => (k === 'NODE_ENV' ? 'development' : undefined),
      { env: { NODE_ENV: 'development' } },
      deps,
    )
    expect(existsSync(marker)).toBe(true)
  })
})
