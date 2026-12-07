// @vitest-environment node
/**
 * A secret never reaches another program through the arguments of a command.
 *
 * Any process on the machine can read another one's arguments, so a password
 * or a connection URL written there is public for as long as the program runs.
 * Two spellings of that mistake have shipped in this workspace: `docker exec -e
 * PGPASSWORD=<value>` in a template script, and `psql "$DATABASE_URL"` in a
 * command of this CLI. This test reads every template and refuses both.
 *
 * @module
 */

import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const TEMPLATES = join(dirname(fileURLToPath(import.meta.url)), '../../../templates')

/** Directories that hold installed or built copies, never source. */
const SKIP = new Set(['node_modules', 'dist', 'build', 'coverage', '.git', '.turbo', '.next'])

const TEXT = /\.(?:sh|mjs|cjs|js|ts|tsx|mts|cts|json|ya?ml|md|mdx)$/

/** A variable whose value is a secret, as the name of a container environment setting. */
const SECRET_SETTING = /[A-Z0-9_]*(?:PASSWORD|PASS|SECRET|TOKEN|KEY|CREDENTIAL)[A-Z0-9_]*/

const CONTAINER_SECRET = new RegExp(
  `\\b(?:docker|podman)\\s+(?:exec|run|container\\s+run)\\b[^\\n]*?\\s(?:-e|--env)\\s+(${SECRET_SETTING.source})=\\S`,
)

/** A database tool given the connection as one argument: a URL variable, or `mysql -p<password>`. */
const DATABASE_TOOL_SECRET = new RegExp(
  `\\b(psql|pg_dump|pg_restore)\\b[^\\n|;&]*?"\\$\\{?[A-Z_]*(?:DATABASE_?|DB_?)URL\\b` +
    `|\\bmysql\\b[^\\n|;&]*?\\s-p(?=[A-Za-z0-9"$])`,
)

/** One command of a file: a line, with the lines it continues into joined onto it. */
function commands(source: string): { text: string; line: number }[] {
  const joined: { text: string; line: number }[] = []
  let text = ''
  let line = 0
  source.split('\n').forEach((raw, index) => {
    if (text === '') line = index + 1
    const ends = raw.endsWith('\\')
    text += ends ? `${raw.slice(0, -1)} ` : raw
    if (!ends) {
      joined.push({ text, line })
      text = ''
    }
  })
  if (text !== '') joined.push({ text, line })
  return joined
}

/** Where a command hands a secret to another program in its arguments. */
export function secretArguments(source: string): { line: number; secret: string }[] {
  return commands(source).flatMap(({ text, line }) => {
    const setting = CONTAINER_SECRET.exec(text)
    if (setting) return [{ line, secret: setting[1]! }]
    return DATABASE_TOOL_SECRET.test(text) ? [{ line, secret: '' }] : []
  })
}

/** The text files of a directory tree, outside installed and built copies. */
function textFiles(dir: string): string[] {
  const found: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue
    const path = join(dir, entry.name)
    if (entry.isDirectory()) found.push(...textFiles(path))
    else if (entry.isFile() && TEXT.test(entry.name)) found.push(path)
  }
  return found
}

describe('a template never hands a secret to another program in the arguments of a command', () => {
  it('names a container setting written out with its value', () => {
    expect(secretArguments('docker exec -e PGPASSWORD="$DEMO_PASSWORD" db psql -U app')).toEqual([
      { line: 1, secret: 'PGPASSWORD' },
    ])
    expect(secretArguments('docker exec -i \\\n  -e DB_PASSWORD=$P db sh')).toEqual([
      { line: 1, secret: 'DB_PASSWORD' },
    ])
  })

  it('accepts a setting whose value comes from the environment, and a setting that is no secret', () => {
    expect(
      secretArguments(
        'PGPASSWORD="$DEMO_PASSWORD" docker exec -e PGPASSWORD db psql -U app\n' +
          'docker run --rm -e HTTP_PROXY= -e CGO_ENABLED=1 img sh',
      ),
    ).toEqual([])
  })

  it('names a database tool given the connection as one argument', () => {
    expect(secretArguments('pg_dump "$DATABASE_URL" --format=custom')).toEqual([
      { line: 1, secret: '' },
    ])
    expect(secretArguments('err=$(psql "${DATABASE_URL}" --quiet)')).toEqual([
      { line: 1, secret: '' },
    ])
    expect(secretArguments('mysql -u root -p"$ROOT_PASSWORD" db')).toEqual([
      { line: 1, secret: '' },
    ])
  })

  it('accepts a database tool given its server, user and password separately', () => {
    expect(
      secretArguments(
        'PGPASSWORD="$DEMO_PASSWORD" psql -h "$DEMO_HOST" -p "$DEMO_PORT" -U "$DEMO_USER" -d "$1"\n' +
          'psql "$PROJECT_URL" --quiet',
      ),
    ).toEqual([])
  })

  it('this repository: no template file does it', () => {
    const offenders = textFiles(TEMPLATES).flatMap((file) =>
      secretArguments(readFileSync(file, 'utf-8')).map(
        ({ line, secret }) =>
          `${relative(TEMPLATES, file)}:${line}: ${secret ? `hands ${secret} to a container with its value in the command` : 'gives a database tool the connection as one argument'}`,
      ),
    )
    expect(offenders).toEqual([])
  })
})
