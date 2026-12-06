import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'

import ts from 'typescript'
import { afterEach, describe, expect, it } from 'vitest'

import { readMigrateRunner } from '../migrate-runner.js'

const exec = promisify(execFile)
const temporary: string[] = []
afterEach(async () => {
  await Promise.all(temporary.splice(0).map((path) => rm(path, { recursive: true, force: true })))
})

/** Execute the complete emitted runner; only the database transport is a fixture. */
async function runFixture(
  source: string,
  layout: string,
  options: {
    escapedPath?: boolean
    empty?: boolean
    withoutManifest?: boolean
    recordNamespaces?: boolean
  } = {},
): Promise<string[]> {
  const root = await mkdtemp(join(tmpdir(), 'mlcl-migration-layout-'))
  temporary.push(root)
  const api = join(root, options.escapedPath ? 'api space #% ü' : 'api')
  const runner = join(api, layout, layout.startsWith('src/') ? 'migrate.ts' : 'migrate.js')
  await mkdir(dirname(runner), { recursive: true })
  const bondsDir = join(dirname(dirname(runner)), 'bonds')
  await mkdir(bondsDir, { recursive: true })
  await writeFile(join(bondsDir, 'index.js'), 'export function setupDatabase() {}\n')
  if (!options.withoutManifest) {
    await writeFile(join(api, 'package.json'), JSON.stringify({ type: 'module' }))
  }
  await writeFile(join(api, '.env'), 'DATABASE_URL=postgres://fixture:fixture@localhost/fixture\n')
  const trace = join(root, 'queries.jsonl')
  const transport = `
    import { appendFileSync, existsSync, readdirSync, readFileSync } from 'node:fs';
    import { basename, join } from 'node:path';
    function record(sql) { appendFileSync(process.env.FIXTURE_TRACE, JSON.stringify(sql) + '\\n'); }
    export function createMigrator(dir, options) { return async () => {
      if (process.env.FIXTURE_NAMESPACES === 'true')
        record('fixture options ' + JSON.stringify({
          directory: basename(dir),
          namespace: options?.namespace,
          legacyDirectories: options?.legacyDirectories?.map(directory => basename(directory)),
        }));
      if (!existsSync(dir)) return;
      for (const file of readdirSync(dir).filter(f => f.endsWith('.sql')).sort())
        record(readFileSync(join(dir, file), 'utf8'));
    }; }
    export function createMigratorPglite(...dirs) {
      return async () => { for (const dir of dirs) await createMigrator(dir)(); };
    }
    export function hasMigrator() { return true; }
    export async function runMigrations(dir, options) {
      await createMigrator(dir, options)();
    }
    export function deriveSsl() { return false; }
    export default { Client: class {
      async connect() {}
      async end() {}
      async query(sql) { record(sql); return { rows: [] }; }
    } };
  `
  for (const pkg of [
    'pg',
    // Bonded migrator interface used by SQLite/MySQL migration runners.
    '@molecule/api-database',
    // The checked-in flagship delegates still import their migrator from the bundle.
    '@molecule/api-bonds-default-express',
    // A PGlite runner imports this bond's `createMigrator` on its browser branch.
    '@molecule/api-database-pglite',
    '@molecule/api-database-postgresql',
    '@molecule/api-database-sqlite',
    '@molecule/api-database-mysql',
    // DuckDB and MotherDuck renderers import their OWN bond's `createMigrator`
    // at the top level, so their runners execute against these stubs exactly
    // like the SQLite/MySQL ones. Without the stubs the emitted runner cannot
    // even load, which is how an unpinned namespace used to stay invisible.
    '@molecule/api-database-duckdb',
    '@molecule/api-database-motherduck',
  ]) {
    const dir = join(api, 'node_modules', pkg)
    await mkdir(dir, { recursive: true })
    await writeFile(
      join(dir, 'package.json'),
      JSON.stringify({ type: 'module', exports: './index.js' }),
    )
    await writeFile(join(dir, 'index.js'), transport)
  }
  if (!options.empty) {
    for (const [dir, sql] of [
      ['migrations', 'fixture migration'],
      ['__setup__', 'fixture setup'],
    ]) {
      await mkdir(join(api, dir))
      await writeFile(join(api, dir, '001.sql'), sql)
    }
  }
  await writeFile(
    runner,
    runner.endsWith('.ts')
      ? source
      : ts.transpileModule(source, {
          compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
        }).outputText,
  )
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    FIXTURE_TRACE: trace,
    FIXTURE_NAMESPACES: String(options.recordNamespaces ?? false),
  }
  // Exercise .env lookup without relying on the launcher working directory.
  delete env.DATABASE_URL
  delete env.MOL_BOND_PROFILE
  const args = [runner]
  if (options.withoutManifest) {
    // This case models a machine with NO enclosing API package. TMPDIR can
    // itself be inside a checkout; hide only ancestor manifests in this child
    // process so the host's package.json cannot turn absence into a success.
    const isolation = join(root, 'no-ancestor-manifest.mjs')
    await writeFile(
      isolation,
      `
      import fs from 'node:fs';
      import { syncBuiltinESMExports } from 'node:module';
      import { resolve, sep } from 'node:path';
      const exists = fs.existsSync;
      const boundary = ${JSON.stringify(api)} + sep;
      fs.existsSync = (path) => {
        const absolute = resolve(String(path));
        if (absolute.endsWith(sep + 'package.json') && !absolute.startsWith(boundary)) return false;
        return exists(path);
      };
      syncBuiltinESMExports();
    `,
    )
    args.unshift('--import', isolation)
  }
  await exec(process.execPath, args, { cwd: root, env, timeout: 10_000 })
  try {
    return (await readFile(trace, 'utf8'))
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as string)
      .filter((sql) => sql.startsWith('fixture '))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw error
  }
}

describe('migration runner runtime layouts', () => {
  // The resource-setup replay keeps its OWN ledger namespace. Dropping
  // `{ namespace: '__setup__' }` from either template leaves the suite green
  // everywhere else (the content assertions only look for the call shape), so
  // the namespace is pinned here by RUNNING the runner and reading the options
  // the bond's `createMigrator` receives.
  for (const provider of ['duckdb', 'motherduck']) {
    it(`${provider}: replays __setup__ under its own namespace`, async () => {
      const source = await readMigrateRunner([`@molecule/api-database-${provider}`])
      expect(await runFixture(source, 'dist/src/scripts', { recordNamespaces: true })).toEqual([
        'fixture options {"directory":"migrations"}',
        'fixture migration',
        'fixture options {"directory":"__setup__","namespace":"__setup__"}',
        'fixture setup',
      ])
    })
  }

  it('SQLite wires independent setup identities and both legacy source directories', async () => {
    const source = await readMigrateRunner(['@molecule/api-database-sqlite'])
    expect(await runFixture(source, 'dist/src/scripts', { recordNamespaces: true })).toEqual([
      'fixture options {"directory":"migrations","legacyDirectories":["__setup__"]}',
      'fixture migration',
      'fixture options {"directory":"__setup__","namespace":"__setup__","legacyDirectories":["migrations"]}',
      'fixture setup',
    ])
  })

  for (const provider of ['postgresql', 'pglite', 'sqlite', 'mysql', 'duckdb', 'motherduck']) {
    for (const layout of ['src/scripts', 'dist/scripts', 'dist/src/scripts']) {
      it(`${provider}: reads API migrations and setup from ${layout}`, async () => {
        const source = await readMigrateRunner([`@molecule/api-database-${provider}`])
        expect(await runFixture(source, layout)).toEqual(['fixture migration', 'fixture setup'])
      })
    }
    it(`${provider}: decodes URL-escaped API paths`, async () => {
      const source = await readMigrateRunner([`@molecule/api-database-${provider}`])
      expect(await runFixture(source, 'dist/src/scripts', { escapedPath: true })).toEqual([
        'fixture migration',
        'fixture setup',
      ])
    })
    it(`${provider}: permits a package with no migrations or setup`, async () => {
      const source = await readMigrateRunner([`@molecule/api-database-${provider}`])
      expect(await runFixture(source, 'dist/src/scripts', { empty: true })).toEqual([])
    })
    it(`${provider}: refuses an unlocatable API package instead of silently skipping SQL`, async () => {
      const source = await readMigrateRunner([`@molecule/api-database-${provider}`])
      await expect(
        runFixture(source, 'src/scripts', { withoutManifest: true }),
      ).rejects.toMatchObject({
        stderr: expect.stringContaining('Cannot locate the API package.json for migrations'),
      })
    })
  }

  it('the checked-in blog delegate reads migrations from dist/src', async () => {
    const source = await readFile(
      join(import.meta.dirname, '../../../templates/apps/blog/api/src/scripts/migrate.ts'),
      'utf8',
    )
    // This legacy delegate applies app migrations only; preserve that contract.
    expect(await runFixture(source, 'dist/src/scripts')).toEqual(['fixture migration'])
  })
})
