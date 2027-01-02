// @vitest-environment node
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import type { Server as HttpServer } from 'node:http'
import { createServer as createNetServer } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import * as prettier from 'prettier'
import ts from 'typescript'
import { afterEach, describe, expect, it } from 'vitest'

import { synthesizeProjectFiles } from '../injector.js'
import { loadRegistry } from '../registry.js'
import { parseRuntimeDescriptor } from '../runtime-plan.js'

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
    const hookEnd = source.indexOf('  const listener = server', hookStart)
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

  it('awaits server listening, marks lifecycle ready, rejects EADDRINUSE, and atomically emits MLCL_RUNTIME_DESCRIPTOR in generated server.ts and server.ts.tpl', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'mlcl-server-listen-'))
    dirs.push(dir)
    const files = await synthesizeProjectFiles(
      [],
      [
        '@molecule/api-database-sqlite',
        '@molecule/api-config-dotenv',
        '@molecule/api-process-lifecycle',
        '@molecule/api-process-lifecycle-express',
      ],
      dir,
      loadRegistry(),
      'express',
    )
    const serverOp = files.find((f) => f.targetPath.endsWith('src/server.ts'))
    expect(serverOp?.content).toBeDefined()
    const source = serverOp!.content!

    // Generated listening boundary and descriptor block must stay 100% Prettier-clean.
    const listenStart = source.indexOf('  const listener = server')
    const listenEnd = source.indexOf('  return server', listenStart)
    expect(listenStart).toBeGreaterThan(-1)
    expect(listenEnd).toBeGreaterThan(listenStart)
    const listenBlock = source.slice(listenStart, listenEnd)
    expect(
      await prettier.check(`async function _check() {\n${listenBlock.trimEnd()}\n}\n`, {
        semi: false,
        singleQuote: true,
        trailingComma: 'all',
        printWidth: 100,
        filepath: join(dir, 'src/server.ts'),
      }),
    ).toBe(true)
    expect(source).toContain('MLCL_RUNTIME_DESCRIPTOR')
    expect(source).toContain('renameSync(descriptorTmp, descriptorPath)')
    expect(source.indexOf('lifecycle.attachServer(listener)')).toBeLessThan(
      source.indexOf('await new Promise<void>((resolveListen, rejectListen)'),
    )
    expect(listenBlock.indexOf("listener.once('error', onError)")).toBeLessThan(
      listenBlock.indexOf('listener.listen(listenPort)'),
    )
    expect(listenBlock.indexOf("listener.once('listening', onListening)")).toBeLessThan(
      listenBlock.indexOf('listener.listen(listenPort)'),
    )

    // Verify server.ts.tpl carries the matching listening boundary and descriptor emission.
    const tplPath = join(
      dirname(fileURLToPath(import.meta.url)),
      '..',
      '..',
      '..',
      'templates',
      'api',
      'server.ts.tpl',
    )
    const tpl = readFileSync(tplPath, 'utf8')
    expect(tpl).toContain('MLCL_RUNTIME_DESCRIPTOR')
    expect(tpl).toContain('renameSync(descriptorTmp, descriptorPath)')
    expect(tpl).toContain('const onError = (error: Error): void => {')
    expect(tpl).toContain('const onListening = (): void => {')
    expect(tpl).toContain('return listener')
    expect(tpl).not.toContain('\u2014')
    expect(
      await prettier.check(tpl, {
        semi: false,
        singleQuote: true,
        trailingComma: 'all',
        printWidth: 100,
        filepath: join(dir, 'src/server.ts'),
      }),
    ).toBe(true)

    // Execute server.ts.tpl's own listening block on PORT=0 to verify descriptor emission.
    const tplListenStart = tpl.indexOf(
      '  await new Promise<void>((resolveListen, rejectListen) => {',
    )
    const tplListenEnd = tpl.indexOf('  return listener', tplListenStart)
    expect(tplListenStart).toBeGreaterThan(-1)
    expect(tplListenEnd).toBeGreaterThan(tplListenStart)
    const tplListenBlock = tpl.slice(tplListenStart, tplListenEnd)
    const tplHarnessTs = [
      'import http from "node:http"',
      'import { renameSync, writeFileSync } from "node:fs"',
      'export async function runTplListenBlock(port: number, events: string[]) {',
      '  const listener = http.createServer((_req, res) => res.end("ok"))',
      '  const lifecycle = { markReady: () => { events.push("markReady") } }',
      tplListenBlock,
      '  return listener',
      '}',
    ].join('\n')
    const { outputText: tplOutputText } = ts.transpileModule(tplHarnessTs, {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    })
    const tplHarnessFile = join(dir, 'tpl-listen-harness.mjs')
    writeFileSync(tplHarnessFile, tplOutputText)
    const { runTplListenBlock } = (await import(pathToFileURL(tplHarnessFile).href)) as {
      runTplListenBlock: (port: number, events: string[]) => Promise<HttpServer>
    }
    const tplDescriptorPath = join(dir, 'tpl-runtime.descriptor.json')
    const prevTplDesc = process.env.MLCL_RUNTIME_DESCRIPTOR
    process.env.MLCL_RUNTIME_DESCRIPTOR = tplDescriptorPath
    let tplBoundServer: HttpServer | undefined
    try {
      const tplEvents: string[] = []
      tplBoundServer = await runTplListenBlock(0, tplEvents)
      expect(tplBoundServer.listening).toBe(true)
      expect(tplEvents).toEqual(['markReady'])
      expect(existsSync(tplDescriptorPath)).toBe(true)
      const tplDesc = parseRuntimeDescriptor(readFileSync(tplDescriptorPath, 'utf8'))
      const tplAddr = tplBoundServer.address()
      const tplExpectedPort = typeof tplAddr === 'object' && tplAddr ? tplAddr.port : -1
      expect(tplExpectedPort).toBeGreaterThan(0)
      expect(tplDesc).toEqual({
        role: 'api',
        pid: process.pid,
        port: tplExpectedPort,
        origin: `http://127.0.0.1:${tplExpectedPort}`,
        readyPath: '/health/ready',
      })
    } finally {
      if (prevTplDesc === undefined) delete process.env.MLCL_RUNTIME_DESCRIPTOR
      else process.env.MLCL_RUNTIME_DESCRIPTOR = prevTplDesc
      if (tplBoundServer) {
        await new Promise<void>((resolve) => tplBoundServer!.close(() => resolve()))
      }
    }

    // Execute the exact listening promise block from generated server.ts on PORT=0 and occupied port.
    const harnessTs = [
      'import http from "node:http"',
      'import { renameSync, writeFileSync } from "node:fs"',
      'export async function runListenBlock(listenPort: number, events: string[]) {',
      '  const server = http.createServer((_req, res) => res.end("ok"))',
      '  const lifecycle = {',
      '    attachServer: () => { events.push("attachServer") },',
      '    markReady: () => { events.push("markReady") },',
      '  }',
      '  const getConfig = (k: string) => process.env[k]',
      '  const logger = { info: () => {} }',
      listenBlock,
      '  return server',
      '}',
    ].join('\n')
    const { outputText } = ts.transpileModule(harnessTs, {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    })
    const harnessFile = join(dir, 'listen-harness.mjs')
    writeFileSync(harnessFile, outputText)
    const { runListenBlock } = (await import(pathToFileURL(harnessFile).href)) as {
      runListenBlock: (listenPort: number, events: string[]) => Promise<HttpServer>
    }

    const descriptorPath = join(dir, 'runtime.descriptor.json')
    const prevDesc = process.env.MLCL_RUNTIME_DESCRIPTOR
    process.env.MLCL_RUNTIME_DESCRIPTOR = descriptorPath
    let boundServer: HttpServer | undefined
    try {
      const events: string[] = []
      boundServer = await runListenBlock(0, events)
      expect(boundServer.listening).toBe(true)
      expect(events).toEqual(['attachServer', 'markReady'])
      expect(existsSync(descriptorPath)).toBe(true)
      const desc = parseRuntimeDescriptor(readFileSync(descriptorPath, 'utf8'))
      const addr = boundServer.address()
      const expectedPort = typeof addr === 'object' && addr ? addr.port : -1
      expect(desc).toEqual({
        role: 'api',
        pid: process.pid,
        port: expectedPort,
        origin: `http://127.0.0.1:${expectedPort}`,
        readyPath: '/health/ready',
      })
    } finally {
      if (prevDesc === undefined) delete process.env.MLCL_RUNTIME_DESCRIPTOR
      else process.env.MLCL_RUNTIME_DESCRIPTOR = prevDesc
      if (boundServer) {
        await new Promise<void>((resolve) => boundServer!.close(() => resolve()))
      }
    }

    // Binding an already-occupied port must reject create() with EADDRINUSE.
    const blocker = createNetServer()
    await new Promise<void>((resolve, reject) => {
      blocker.once('error', reject)
      blocker.listen(0, '127.0.0.1', resolve)
    })
    try {
      const blockerAddr = blocker.address()
      const busyPort = typeof blockerAddr === 'object' && blockerAddr ? blockerAddr.port : 0
      await expect(runListenBlock(busyPort, [])).rejects.toThrow(/EADDRINUSE/)
    } finally {
      await new Promise<void>((resolve) => blocker.close(() => resolve()))
    }
  })

  it('awaits registerResourcePolicies() across production, test, VITEST, and development before devSeed and listen', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'mlcl-resource-policies-'))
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

    const policyStart = source.indexOf('  // Optional resource access policy hook:')
    const devSeedStart = source.indexOf('  // Optional dev-only seed hook:')
    const listenStart = source.indexOf('  const listener = server')
    expect(policyStart).toBeGreaterThan(-1)
    expect(devSeedStart).toBeGreaterThan(policyStart)
    expect(listenStart).toBeGreaterThan(devSeedStart)

    const hooksTs = source.slice(policyStart, listenStart)
    expect(hooksTs).not.toContain('\u2014')
    expect(
      await prettier.check(`async function _check() {\n${hooksTs.trimEnd()}\n}\n`, {
        semi: false,
        singleQuote: true,
        trailingComma: 'all',
        printWidth: 100,
        filepath: join(dir, 'src/server.ts'),
      }),
    ).toBe(true)

    // Verify server.ts.tpl also runs registerResourcePolicies() before devSeed and listen.
    const tplPath = join(
      dirname(fileURLToPath(import.meta.url)),
      '..',
      '..',
      '..',
      'templates',
      'api',
      'server.ts.tpl',
    )
    const tpl = readFileSync(tplPath, 'utf8')
    expect(tpl.indexOf('registerResourcePolicies')).toBeGreaterThan(-1)
    expect(tpl.indexOf('registerResourcePolicies')).toBeLessThan(tpl.indexOf('seedDevData'))
    expect(tpl.indexOf('seedDevData')).toBeLessThan(tpl.indexOf('listener.listen(port)'))

    // Execute the exact emitted policy + devSeed block across production, test, VITEST, and dev.
    const srcDir = join(dir, 'src')
    mkdirSync(srcDir, { recursive: true })
    const fakeServerPath = join(srcDir, 'server.js')
    const logPath = join(dir, 'events.log')
    writeFileSync(
      join(srcDir, 'resource-options.js'),
      `import { appendFileSync } from 'node:fs'\nexport async function registerResourcePolicies() { appendFileSync(${JSON.stringify(logPath)}, 'policy\\n') }\n`,
    )
    writeFileSync(
      join(srcDir, 'devSeed.js'),
      `import { appendFileSync } from 'node:fs'\nexport async function seedDevData() { appendFileSync(${JSON.stringify(logPath)}, 'seed\\n') }\n`,
    )

    const wrapperTs = [
      'export async function runStartupHooks(readConfig: (k: string) => string | undefined, envProcess: { env: Record<string, string | undefined> }, deps: { dirname: typeof import("node:path").dirname; join: typeof import("node:path").join; existsSync: typeof import("node:fs").existsSync; fileURLToPath: typeof import("node:url").fileURLToPath; pathToFileURL: typeof import("node:url").pathToFileURL; serverUrl: string }) {',
      '  const { dirname, join, existsSync, fileURLToPath, pathToFileURL, serverUrl } = deps',
      '  const process = envProcess',
      hooksTs.replace(/import\.meta\.url/g, 'serverUrl'),
      '}',
    ].join('\n')
    const { outputText } = ts.transpileModule(wrapperTs, {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    })
    const runnerPath = join(dir, 'run-startup-hooks.mjs')
    writeFileSync(runnerPath, outputText)
    const { runStartupHooks } = (await import(pathToFileURL(runnerPath).href)) as {
      runStartupHooks: (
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

    for (const [envName, envObj, expected] of [
      ['production', { NODE_ENV: 'production' }, ['policy']],
      ['test', { NODE_ENV: 'test' }, ['policy']],
      ['vitest', { NODE_ENV: 'development', VITEST: 'true' }, ['policy']],
      ['development', { NODE_ENV: 'development' }, ['policy', 'seed']],
    ] as const) {
      writeFileSync(logPath, '')
      await runStartupHooks(
        (k) => (k === 'NODE_ENV' ? envObj.NODE_ENV : undefined),
        { env: { ...envObj } },
        deps,
      )
      const events = readFileSync(logPath, 'utf8').trim().split('\n').filter(Boolean)
      expect(events, envName).toEqual(expected)
    }
  })
})
