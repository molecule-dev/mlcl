import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Config } from '@oclif/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { platformFetch } from '../../lib/platform.js'
import ProjectExport from '../project/export.js'

vi.mock('../../lib/platform.js', () => ({ platformFetch: vi.fn() }))
vi.mock('../../shared/project-flag.js', async (original) => ({
  ...(await original<object>()),
  requireAuth: vi.fn(),
}))

// The mlcl package root (src/commands/__tests__ → three levels up), whose package.json carries the oclif manifest.
const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')

const BUNDLE = new TextEncoder().encode('not really a tarball')

let home: string
let cwd: string

/** A streamed bundle whose response names `disposition` as the file. */
function bundle(disposition: string | null): Response {
  const headers = new Headers()
  if (disposition !== null) headers.set('content-disposition', disposition)
  return new Response(BUNDLE, { status: 200, headers })
}

interface ExportOutcome {
  /** The thrown message, or null when the command finished. */
  error: string | null
  /** Everything the command printed. */
  said: string
  /** Files left in the working directory, sorted. */
  inWork: string[]
  /** Entries left one directory above it, sorted. */
  inHome: string[]
}

/** What the command wrote under its working directory, and what it said or threw. */
async function exportProject(argv: string[], response: Response): Promise<ExportOutcome> {
  vi.mocked(platformFetch).mockResolvedValue(response)
  const config = await Config.load({ root: MLCL_ROOT })
  const command = new ProjectExport(argv, config)
  const log = vi.fn()
  command.log = log
  const error = await command.run().then(
    () => null,
    (thrown: Error) => thrown.message,
  )
  return {
    error,
    said: log.mock.calls.flat().join('\n'),
    inWork: readdirSync(cwd).sort(),
    inHome: readdirSync(home).sort(),
  }
}

beforeEach(async () => {
  vi.resetAllMocks()
  home = mkdtempSync(join(tmpdir(), 'mlcl-export-test-'))
  cwd = join(home, 'work')
  mkdirSync(cwd)
  process.chdir(cwd)
})

afterEach(async () => {
  process.chdir(tmpdir())
  await rmSync(home, { recursive: true, force: true })
  vi.restoreAllMocks()
})

describe('mlcl project export', () => {
  it('EXPLOIT BLOCKED: a relative path from the server is written inside the working directory', async () => {
    // The server chooses the header. Handed straight to createWriteStream, it
    // chose any path the user can write. A path is not a plain name, so the
    // command falls back to a name of its own.
    const { inWork, inHome } = await exportProject(
      ['p_1'],
      bundle('attachment; filename="../stolen.tar.gz"'),
    )
    expect(existsSync(join(home, 'stolen.tar.gz'))).toBe(false)
    expect(inWork).toEqual(['molecule-export-p_1.tar.gz'])
    expect(inHome).toEqual(['work'])
  })

  it('EXPLOIT BLOCKED: an absolute path from the server is not written at all', async () => {
    const target = join(home, 'elsewhere.tar.gz')
    const { inWork, inHome } = await exportProject(
      ['p_1'],
      bundle(`attachment; filename="${target}"`),
    )
    expect(existsSync(target)).toBe(false)
    expect(inWork).toEqual(['molecule-export-p_1.tar.gz'])
    expect(inHome).toEqual(['work'])
  })

  it('EXPLOIT BLOCKED: a server-named dotfile is not written', async () => {
    const { inWork, inHome } = await exportProject(
      ['p_1'],
      bundle('attachment; filename=".bashrc"'),
    )
    expect(existsSync(join(cwd, '.bashrc'))).toBe(false)
    expect(inWork).toEqual(['molecule-export-p_1.tar.gz'])
    expect(inHome).toEqual(['work'])
  })

  it('EXPLOIT BLOCKED: a name is not taken from a backslash path', async () => {
    const { inWork } = await exportProject(
      ['p_1'],
      bundle('attachment; filename="..\\..\\evil.tar.gz"'),
    )
    expect(inWork).toEqual(['molecule-export-p_1.tar.gz'])
  })

  it('keeps the plain name the server sends for an honest bundle', async () => {
    const name = 'molecule-eject-blog-1730000000000.tar.gz'
    const { said, inWork } = await exportProject(['p_1'], bundle(`attachment; filename="${name}"`))
    expect(readFileSync(join(cwd, name))).toEqual(Buffer.from(BUNDLE))
    expect(inWork).toEqual([name])
    expect(said).toContain(name)
  })

  it('falls back to a name of its own when the response names no file', async () => {
    const { inWork } = await exportProject(['p_1'], bundle(null))
    expect(inWork).toEqual(['molecule-export-p_1.tar.gz'])
  })

  it('writes where the caller asked, whatever the server says', async () => {
    const { inWork } = await exportProject(
      ['p_1', '-o', './mine.tar.gz'],
      bundle('attachment; filename="elsewhere.tar.gz"'),
    )
    expect(inWork).toEqual(['mine.tar.gz'])
  })

  it('reports the API error text instead of writing a file', async () => {
    const { error, inWork } = await exportProject(
      ['p_1'],
      new Response(JSON.stringify({ error: 'Project not found' }), {
        status: 404,
        headers: { 'content-type': 'application/json' },
      }),
    )
    expect(error).toBe('Project not found')
    expect(inWork).toEqual([])
  })
})
