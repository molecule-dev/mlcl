/**
 * Optional development-only fixture seeder.
 *
 * `server.ts` invokes `seedDevData()` automatically when `NODE_ENV` is neither `'production'`
 * nor `'test'` and `VITEST` is unset, after bonds, migrations, and `registerResourcePolicies()`
 * complete. Keep seeding idempotent so repeated local restarts never duplicate records.
 */
export async function seedDevData(): Promise<void> {
  // No local development fixtures seeded by default.
}
