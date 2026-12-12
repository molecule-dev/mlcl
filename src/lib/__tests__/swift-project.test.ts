import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createSwiftProject, SWIFT_REVISION } from '../swift-project.js'

describe('SwiftPM project generator', () => {
  let scratch: string
  let root: string
  let source: string

  beforeEach(async () => {
    scratch = await mkdtemp(join(tmpdir(), 'swift-project-'))
    root = join(scratch, 'example')
    source = join(scratch, 'molecule')
    vi.stubEnv('MLCL_SWIFT_SOURCE', source)
  })

  afterEach(async () => {
    vi.unstubAllEnvs()
    await rm(scratch, { recursive: true, force: true })
  })

  function create(packages: string[] = []): ReturnType<typeof createSwiftProject> {
    return createSwiftProject({ root, name: 'example', fullStack: false, install: false, packages })
  }

  it('pins a complete commit identifier', () => {
    expect(SWIFT_REVISION).toMatch(/^[a-f0-9]{40}$/)
  })

  it('rejects API packages before writing a standalone project', async () => {
    await expect(create(['@molecule/api-resource-user'])).rejects.toThrow('full-stack')
    expect(existsSync(root)).toBe(false)
  })

  it('retains existing app code and cleans up a failed SDK copy', async () => {
    await mkdir(root)
    await writeFile(join(root, 'README.md'), 'existing')
    await expect(create()).rejects.toThrow('ENOENT')
    expect(existsSync(join(root, 'app'))).toBe(false)
    expect(await readFile(join(root, 'README.md'), 'utf8')).toBe('existing')
    await mkdir(join(root, 'app'))
    await writeFile(join(root, 'app/Package.swift'), 'existing')
    await expect(create()).rejects.toThrow('overwrite')
    expect(await readFile(join(root, 'app/Package.swift'), 'utf8')).toBe('existing')
  })

  it('copies just the SDK and its attribution, binds the app and preserves live assertions', async () => {
    const contract =
      'let model = AuthViewModel(baseURL: url, storage: store, mode: mode)\nXCTAssertNil(await model.user)\n'
    await mkdir(join(source, 'swift/Sources'), { recursive: true })
    await mkdir(join(source, 'swift/Tests/MoleculeTests'), { recursive: true })
    await writeFile(join(source, 'swift/Tests/MoleculeTests/AuthLiveTests.swift'), contract)
    for (const path of [
      'swift/Package.swift',
      'swift/parity.json',
      'swift/Sources/Client.swift',
      'swift/.env',
      'LICENSE',
      'NOTICE',
    ]) {
      await writeFile(join(source, path), path)
    }
    const result = await create(['@molecule/app-state-redux'])
    expect(result.packages).toContain('@molecule/app-state-redux')
    expect(result.packages).not.toContain('@molecule/app-state-zustand')
    const vendor = join(root, 'app/Vendor/Molecule')
    expect(await readFile(join(vendor, 'parity.json'), 'utf8')).toBe('swift/parity.json')
    expect(existsSync(join(vendor, '.env'))).toBe(false)
    expect(await readFile(join(vendor, 'NOTICE'), 'utf8')).toBe('NOTICE')
    expect(await readFile(join(vendor, 'Sources/Client.swift'), 'utf8')).toBe(
      'swift/Sources/Client.swift',
    )
    expect(await readFile(join(root, 'app/Tests/AppModelTests/AuthLiveTests.swift'), 'utf8')).toBe(
      'import AppModel\n' + contract.replace('AuthViewModel(', 'Account.model('),
    )
    expect(await readFile(join(root, 'app/Sources/AppModel/Bonds.swift'), 'utf8')).toContain(
      'ReduxStore<String>',
    )
    expect(
      JSON.parse(await readFile(join(root, 'package.json'), 'utf8')).molecule.swift.revision,
    ).toBe('local')
  })
})
