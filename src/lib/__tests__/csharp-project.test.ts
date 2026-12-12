import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { expect, it } from 'vitest'

import { changeCSharpProject, detectCSharpProject } from '../csharp-project.js'

it('requires an active replacement and preserves the C# selection on rejected changes', async () => {
  const root = await mkdtemp(join(tmpdir(), 'mlcl-csharp-'))
  try {
    const path = join(root, 'molecule.csharp.json')
    const sqlite = '@molecule/api-database-sqlite'
    const pg = '@molecule/api-database-postgresql'
    const original = JSON.stringify({
      revision: '0'.repeat(40),
      packages: [sqlite],
      injected: [sqlite],
      DatabaseProvider: 'sqlite',
    })
    await writeFile(path, original)
    await writeFile(join(root, 'Api.slnx'), '<Solution/>')
    expect(detectCSharpProject(join(root, 'Molecule.Api'))).toBe(root)
    await expect(changeCSharpProject(root, [pg], true)).rejects.toThrow('swap')
    await expect(changeCSharpProject(root, [sqlite], true, pg)).rejects.toThrow('active')
    await expect(changeCSharpProject(root, ['@molecule/api-does-not-exist'], true)).rejects.toThrow(
      'unavailable',
    )
    expect(await readFile(path, 'utf8')).toBe(original)
    await changeCSharpProject(root, [pg], true, sqlite)
    expect(JSON.parse(await readFile(path, 'utf8'))).toMatchObject({
      packages: [pg],
      injected: [pg],
      DatabaseProvider: 'postgresql',
    })
    await changeCSharpProject(root, [sqlite], true, pg)
    expect(JSON.parse(await readFile(path, 'utf8'))).toEqual(JSON.parse(original))
  } finally {
    await rm(root, { force: true, recursive: true })
  }
})

it('only adds runtime libraries from a catalog matching the scaffold commit', async () => {
  const root = await mkdtemp(join(tmpdir(), 'mlcl-csharp-libs-'))
  try {
    const path = join(root, 'molecule.csharp.json')
    const catalog = join(root, 'molecule.csharp.libraries.json')
    const revision = 'a'.repeat(40)
    const packages = ['@molecule/api-activity', '@molecule/api-slug', '@molecule/api-locales-ai']
    const initial = JSON.stringify({
      revision,
      packages: [],
      injected: [],
      DatabaseProvider: 'sqlite',
    })
    await writeFile(path, initial)
    await writeFile(catalog, JSON.stringify({ revision: 'b'.repeat(40), packages }))
    await expect(changeCSharpProject(root, packages, true)).rejects.toThrow('revision')
    await writeFile(catalog, JSON.stringify({ revision, packages }))
    await expect(
      changeCSharpProject(root, [...packages, '@molecule/api-not-ported'], true),
    ).rejects.toThrow('unavailable')
    expect(await readFile(path, 'utf8')).toBe(initial)
    await changeCSharpProject(root, packages, false)
    expect(JSON.parse(await readFile(path, 'utf8'))).toMatchObject({ packages, injected: [] })
    await changeCSharpProject(root, packages, true)
    expect(JSON.parse(await readFile(path, 'utf8'))).toMatchObject({ packages, injected: packages })
  } finally {
    await rm(root, { force: true, recursive: true })
  }
})

it('rejects swaps into providers absent from the pinned runtime without changing the app', async () => {
  const root = await mkdtemp(join(tmpdir(), 'mlcl-csharp-versions-'))
  try {
    const path = join(root, 'molecule.csharp.json')
    const catalog = join(root, 'molecule.csharp.libraries.json')
    const revision = 'e'.repeat(40)
    const capture = '@molecule/api-sms-capture'
    const twilio = '@molecule/api-sms-twilio'
    const original = JSON.stringify({
      revision,
      packages: [capture],
      injected: [capture],
      DatabaseProvider: 'sqlite',
    })
    await writeFile(path, original)
    await writeFile(catalog, JSON.stringify({ revision, packages: [], providers: [capture] }))
    await expect(changeCSharpProject(root, [twilio], true, capture)).rejects.toThrow(
      'runtime revision',
    )
    expect(await readFile(path, 'utf8')).toBe(original)
    await writeFile(
      catalog,
      JSON.stringify({ revision, packages: [], providers: [capture, twilio] }),
    )
    await changeCSharpProject(root, [twilio], true, capture)
    expect(JSON.parse(await readFile(path, 'utf8'))).toMatchObject({
      packages: [twilio],
      injected: [twilio],
    })
  } finally {
    await rm(root, { force: true, recursive: true })
  }
})
