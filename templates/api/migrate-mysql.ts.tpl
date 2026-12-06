/**
 * Database migration runner (MySQL).
 *
 * Delegates to the bonded migrator in `@molecule/api-database`, keeping concrete
 * database driver imports isolated inside `src/bonds/`. Reads connection settings
 * from MYSQL_URL or the discrete MYSQL_* env vars.
 *
 * Can be called programmatically (imported by server.ts on startup) or directly
 * via: npm run db:setup
 */

import { existsSync, readdirSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

import { hasMigrator, runMigrations as runDatabaseMigrations } from '@molecule/api-database'

import { setupDatabase } from '../bonds/index.js'

// Resolve assets from the API package, independent of the compiler's rootDir.
// fileURLToPath also preserves spaces and URL-significant characters in paths.
let apiDir = dirname(fileURLToPath(import.meta.url))
while (!existsSync(join(apiDir, 'package.json'))) {
  const parent = dirname(apiDir)
  if (parent === apiDir) throw new Error('Cannot locate the API package.json for migrations')
  apiDir = parent
}

const migrationsDir = join(apiDir, 'migrations')
// `__setup__/` is populated at scaffold time from registry-known table SQL
// (see mlcl scaffold.ts copySqlSetupScripts) so resource packages bring their
// own DDL even when the squashed app migration omits it.
const setupDir = join(apiDir, '__setup__')

export async function runMigrations(): Promise<void> {
  if (!hasMigrator()) setupDatabase()
  await runDatabaseMigrations(migrationsDir)
  // Resource-package DDL after the app migrations. Only when __setup__/ holds SQL: an
  // empty one printed "No migration files found." on every healthy boot (X1 flash-m42).
  if (existsSync(setupDir) && readdirSync(setupDir).some((f) => f.endsWith('.sql'))) {
    await runDatabaseMigrations(setupDir, { namespace: '__setup__' })
  }
}

// Allow running directly: npm run db:setup
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await runMigrations()
}
