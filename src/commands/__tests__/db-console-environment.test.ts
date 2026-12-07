import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Config } from '@oclif/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import DbConsole from '../db/console.js'

// The mlcl package root (src/commands/__tests__ → three levels up), whose package.json carries the oclif manifest.
const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')

/**
 * A stand-in `psql`, first on the PATH. It records its arguments, the names of the connection
 * variables it was given, and the few values that are not secrets. The password is written to
 * its own file so a failing assertion cannot print it.
 */
const STAND_IN = `#!/bin/sh
printf '%s\\n' "$@" > "$PSQL_ARGS"
env | cut -d= -f1 | grep '^PG' | sort > "$PSQL_VARS"
printf '%s' "\${PGPASSWORD:-}" > "$PSQL_PASSWORD"
printf '%s\\n' "host=\${PGHOST:-}" "port=\${PGPORT:-}" "user=\${PGUSER:-}" "database=\${PGDATABASE:-}" "app=\${PGAPPNAME:-}" "mode=\${PGSSLMODE:-}" > "$PSQL_SHOWN"
`

/** A stand-in that fails the way a real psql does when the server closes the connection. */
const FAILING = `#!/bin/sh
echo 'server closed the connection unexpectedly' >&2
exit 3
`

const PASSWORD = 'hunter2'
const DATABASE_URL = `postgresql://reader:${PASSWORD}@localhost:5432/app?sslmode=disable`

let home: string
let saved: { PATH?: string; DATABASE_URL?: string }

/** Run the command in `home`. It resolves to the text of a refusal, or rejects with what psql's failure threw. */
async function console(argv: string[]): Promise<string | null> {
  const config = await Config.load({ root: MLCL_ROOT })
  const command = new DbConsole(argv, config)
  // oclif's error() prints the message; this.error is replaced to return it.
  vi.spyOn(command, 'error').mockImplementation((message: string) => {
    throw new Error(String(message))
  })
  return command.run().then(
    () => null,
    (error: Error) => error.message,
  )
}

/** What the stand-in psql was given. */
function psqlSaw(): {
  args: string[]
  vars: string[]
  password: string
  shown: Record<string, string>
} {
  const shown: Record<string, string> = {}
  for (const line of readFileSync(process.env.PSQL_SHOWN!, 'utf-8').split('\n')) {
    const equals = line.indexOf('=')
    if (equals !== -1) shown[line.slice(0, equals)] = line.slice(equals + 1)
  }
  return {
    args: readFileSync(process.env.PSQL_ARGS!, 'utf-8').split('\n').filter(Boolean),
    vars: readFileSync(process.env.PSQL_VARS!, 'utf-8').split('\n').filter(Boolean),
    password: readFileSync(process.env.PSQL_PASSWORD!, 'utf-8'),
    shown,
  }
}

/** Whether the stand-in psql ran at all. */
const psqlRan = (): boolean => existsSync(process.env.PSQL_ARGS!)

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'mlcl-db-console-'))
  writeFileSync(join(home, 'psql'), STAND_IN)
  chmodSync(join(home, 'psql'), 0o755)
  saved = { PATH: process.env.PATH, DATABASE_URL: process.env.DATABASE_URL }
  process.env.PATH = `${home}:${saved.PATH}`
  process.env.DATABASE_URL = DATABASE_URL
  process.env.PSQL_ARGS = join(home, 'args')
  process.env.PSQL_VARS = join(home, 'vars')
  process.env.PSQL_PASSWORD = join(home, 'password')
  process.env.PSQL_SHOWN = join(home, 'shown')
  process.chdir(home)
})

afterEach(async () => {
  process.chdir(tmpdir())
  process.env.PATH = saved.PATH
  for (const name of ['PSQL_ARGS', 'PSQL_VARS', 'PSQL_PASSWORD', 'PSQL_SHOWN'])
    delete process.env[name]
  if (saved.DATABASE_URL === undefined) delete process.env.DATABASE_URL
  else process.env.DATABASE_URL = saved.DATABASE_URL
  await rmSync(home, { recursive: true, force: true })
  vi.restoreAllMocks()
})

describe('mlcl db console', () => {
  it('EXPLOIT BLOCKED: the connection string never sits in the psql process arguments', async () => {
    // Any process on the machine can read another's arguments; a console session runs for minutes.
    expect(await console([])).toBeNull()
    const { args } = psqlSaw()
    expect(args).toEqual([])
    expect(args.join(' ')).not.toContain(PASSWORD)
  })

  it('hands psql the connection through its own environment instead', async () => {
    await console([])
    const { vars, password, shown } = psqlSaw()
    expect(password).toBe(PASSWORD)
    expect(shown).toMatchObject({
      host: 'localhost',
      port: '5432',
      user: 'reader',
      database: 'app',
      mode: 'disable',
    })
    expect(vars).toEqual(
      ['PGDATABASE', 'PGHOST', 'PGPASSWORD', 'PGPORT', 'PGSSLMODE', 'PGUSER'].sort(),
    )
  })

  it('forwards flags to psql and nothing else', async () => {
    await console(['--', '-c', '\\dt'])
    expect(psqlSaw().args).toEqual(['-c', '\\dt'])
  })

  it('reaches a server through its socket when the URL names one after a user', async () => {
    // psql accepts this form and the web URL parser rejects it.
    process.env.DATABASE_URL = 'postgresql://reader@/app?host=/var/run/postgresql&port=5433'
    expect(await console([])).toBeNull()
    const { vars, shown } = psqlSaw()
    expect(shown).toMatchObject({ host: '/var/run/postgresql', port: '5433', user: 'reader' })
    expect(vars).not.toContain('PGPASSWORD')
  })

  it('reads the form that carries everything as a setting', async () => {
    process.env.DATABASE_URL =
      'postgresql:///app?host=localhost&port=5433&user=fred&password=secret'
    await console([])
    const { password, shown } = psqlSaw()
    expect(shown).toMatchObject({ host: 'localhost', port: '5433', user: 'fred', database: 'app' })
    expect(password).toBe('secret')
  })

  it('decodes a user, a password and a database the way psql does', async () => {
    process.env.DATABASE_URL = `postgresql://re%40ader:${PASSWORD}@db.example.com/an%20alytics?sslmode=require`
    await console([])
    const { password, shown } = psqlSaw()
    expect(shown).toMatchObject({
      user: 're@ader',
      database: 'an alytics',
      host: 'db.example.com',
      mode: 'require',
    })
    expect(password).toBe(PASSWORD)
  })

  it('reads an IPv6 address without its brackets', async () => {
    process.env.DATABASE_URL = 'postgresql://[2001:db8::1]:5432/app'
    await console([])
    expect(psqlSaw().shown).toMatchObject({ host: '2001:db8::1', port: '5432' })
  })

  it('reads a percent-encoded socket directory written as the server', async () => {
    process.env.DATABASE_URL = 'postgresql://%2Fvar%2Frun%2Fpostgresql/mydb'
    await console([])
    expect(psqlSaw().shown).toMatchObject({ host: '/var/run/postgresql', database: 'mydb' })
  })

  it('reads the short postgres scheme', async () => {
    process.env.DATABASE_URL = 'postgres://db.example.com/app'
    await console([])
    expect(psqlSaw().shown).toMatchObject({ host: 'db.example.com', database: 'app' })
  })

  it('reads a list of servers, with a port for each or for none', async () => {
    process.env.DATABASE_URL = 'postgresql://a.example.com:5432,[2001:db8::2]:5433/app'
    await console([])
    expect(psqlSaw().shown).toMatchObject({ host: 'a.example.com,2001:db8::2', port: '5432,5433' })

    process.env.DATABASE_URL = 'postgresql://a.example.com,b.example.com/app'
    await console([])
    const { vars, shown } = psqlSaw()
    expect(shown.host).toBe('a.example.com,b.example.com')
    expect(vars).not.toContain('PGPORT')
  })

  it('refuses a list of servers with a port on some only, before psql runs', async () => {
    process.env.DATABASE_URL = 'postgresql://a.example.com:5432,b.example.com/app'
    const message = await console([])
    expect(message).toContain('port for some of its servers')
    expect(psqlRan()).toBe(false)
  })

  it('keeps a plus sign in a setting as psql reads it: a plus sign', async () => {
    // The web form reader turns a plus sign into a space; psql does not.
    process.env.DATABASE_URL = 'postgresql://db.example.com/app?application_name=a+b'
    await console([])
    expect(psqlSaw().shown.app).toBe('a+b')
  })

  it('keeps the last of a setting given twice, as psql does', async () => {
    process.env.DATABASE_URL = 'postgresql://db.example.com/app?sslmode=disable&sslmode=require'
    await console([])
    expect(psqlSaw().shown.mode).toBe('require')
  })

  it('refuses a setting psql has no environment variable for, before psql runs', async () => {
    for (const setting of ['search_path=reporting', 'replication=true', 'pgbouncer=true']) {
      process.env.DATABASE_URL = `postgresql://reader:${PASSWORD}@localhost/app?${setting}`
      const message = await console([])
      expect(message).toContain(setting.slice(0, setting.indexOf('=')))
      expect(message).not.toContain(PASSWORD)
      expect(message).toContain('pass the URL to psql yourself')
    }
    expect(psqlRan()).toBe(false)
  })

  it('refuses a setting written without a value', async () => {
    process.env.DATABASE_URL = 'postgresql://reader@localhost/app?sslmode'
    expect(await console([])).toContain('without a value')
    expect(psqlRan()).toBe(false)
  })

  it('refuses a setting no URL reader can decode', async () => {
    process.env.DATABASE_URL = 'postgresql://reader@localhost/app?sslmode=%zz'
    expect(await console([])).toContain('percent escape')
    expect(psqlRan()).toBe(false)
  })

  it('refuses a database that is not Postgres', async () => {
    process.env.DATABASE_URL = 'mysql://reader:secret@localhost/app'
    const message = await console([])
    expect(message).toContain('Postgres')
    expect(message).toContain('mysql')
    expect(message).not.toContain('secret')
    expect(psqlRan()).toBe(false)
  })

  it('EXPLOIT BLOCKED: a failing psql reports no part of the URL', async () => {
    // The command line of a failing program is printed with its error.
    writeFileSync(join(home, 'psql'), FAILING)
    const message = await console(['--', '-c', 'select 1'])
    expect(message).toContain('exit code 3')
    expect(message).toContain('select 1')
    expect(message).not.toContain(PASSWORD)
    expect(message).not.toContain('postgresql://')
  })
})
