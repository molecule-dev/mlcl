// @vitest-environment node
/**
 * The `database-admin` app and the remote database utility must agree on what
 * a registered database may reach.
 *
 * `@molecule/api-database-remote` connects to public addresses only from 1.1.0
 * on, and opens a SQLite file only inside a directory the app names. Until the
 * template pins that version its calls pass no options (the older utility takes
 * none). Past the bump, a call without options refuses every database inside a
 * private network and every SQLite file, so the pin bump has to bring the
 * template's options with it. This test fails on whichever side is left behind.
 *
 * @module
 */

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

/** The first version of the utility that judges the target itself. */
export const JUDGED_SINCE = '1.1.0'

/** Whether `pinned` is at or past `version`, both exact `major.minor.patch` pins. */
export function atLeast(pinned: string, version: string): boolean {
  const numbers = (value: string): number[] => value.split('.').map(Number)
  const [major = 0, minor = 0, patch = 0] = numbers(pinned)
  const [wantedMajor = 0, wantedMinor = 0, wantedPatch = 0] = numbers(version)
  return (
    major > wantedMajor ||
    (major === wantedMajor &&
      (minor > wantedMinor || (minor === wantedMinor && patch >= wantedPatch)))
  )
}

/** The `connectRemote(` calls of one source, and how many of them pass options. */
export function remoteCalls(source: string): { calls: number; withOptions: number } {
  const bodies: string[] = []
  for (const call of source.matchAll(/(?<![\w.])connectRemote\(/g)) {
    // The call's own arguments: everything up to the parenthesis that closes it.
    let depth = 1
    let at = call.index + call[0].length
    for (; at < source.length && depth > 0; at++) {
      if (source[at] === '(') depth++
      else if (source[at] === ')') depth--
    }
    bodies.push(source.slice(call.index + call[0].length, at - 1))
  }
  return {
    calls: bodies.length,
    withOptions: bodies.filter((body) => /allowPrivateNetworks/.test(body)).length,
  }
}

/** What is wrong with a combination of pin and calls, or null. */
export function optionsMismatch(pinned: string, sources: Record<string, string>): string | null {
  const behind = Object.entries(sources).flatMap(([file, source]) => {
    const { calls, withOptions } = remoteCalls(source)
    return calls > withOptions
      ? [`${file}: ${calls - withOptions} of ${calls} pass no options`]
      : []
  })
  if (atLeast(pinned, JUDGED_SINCE)) {
    return behind.length === 0
      ? null
      : `@molecule/api-database-remote ${pinned} connects to public addresses only and opens no ` +
          "SQLite file unless the app names where they may live. Pass the app's options as the " +
          'third argument of every connectRemote call (allowPrivateNetworks, sqliteRoots):\n' +
          behind.join('\n')
  }
  const ahead = Object.entries(sources).filter(([, source]) => /allowPrivateNetworks/.test(source))
  return ahead.length === 0
    ? null
    : `@molecule/api-database-remote ${pinned} takes no options, so these files do not compile. ` +
        `The options arrive with the pin at ${JUDGED_SINCE}:\n` +
        ahead.map(([file]) => file).join('\n')
}

const APP = join(
  dirname(fileURLToPath(import.meta.url)),
  '../../../templates/apps/database-admin/api',
)
const HANDLERS = ['handlers/connections.ts', 'handlers/queries.ts', 'handlers/schema.ts']

describe('the database-admin app passes the options its pinned database utility takes', () => {
  it('reads the pin as an exact version', () => {
    expect(atLeast('1.0.7', JUDGED_SINCE)).toBe(false)
    expect(atLeast('1.1.0', JUDGED_SINCE)).toBe(true)
    expect(atLeast('1.10.0', JUDGED_SINCE)).toBe(true)
    expect(atLeast('2.0.0', JUDGED_SINCE)).toBe(true)
  })

  it('counts a call by whether its own arguments carry the option', () => {
    const source = [
      'const a = await connectRemote({ url }, {}, remoteOptions)',
      'const b = await connectRemote(',
      '  { url, type },',
      '  {},',
      '  { allowPrivateNetworks: true },',
      ')',
      'const c = await connectRemote({ url, type })',
    ].join('\n')
    expect(remoteCalls(source)).toEqual({ calls: 3, withOptions: 1 })
    expect(remoteCalls('connectRemote({ url }, {}, { allowPrivateNetworks })')).toEqual({
      calls: 1,
      withOptions: 1,
    })
  })

  it('refuses whichever side a bump leaves behind', () => {
    const bare = { 'a.ts': 'connectRemote({ url })' }
    const passed = { 'a.ts': 'connectRemote({ url }, {}, { allowPrivateNetworks: true })' }
    expect(optionsMismatch('1.1.0', bare)).toContain('pass no options')
    expect(optionsMismatch('1.0.7', passed)).toContain('do not compile')
    expect(optionsMismatch('1.1.0', passed)).toBeNull()
    expect(optionsMismatch('1.0.7', bare)).toBeNull()
  })

  it('this template: the pin and the calls agree', () => {
    const manifest = JSON.parse(readFileSync(join(APP, 'package.json'), 'utf-8')) as {
      dependencies?: Record<string, string>
    }
    const pinned = manifest.dependencies?.['@molecule/api-database-remote']
    if (!pinned) throw new Error('the template must pin @molecule/api-database-remote')
    const sources = Object.fromEntries(
      HANDLERS.map((file) => [file, readFileSync(join(APP, 'src', file), 'utf-8')]),
    )
    expect(optionsMismatch(pinned, sources)).toBeNull()
  })
})
