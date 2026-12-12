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
