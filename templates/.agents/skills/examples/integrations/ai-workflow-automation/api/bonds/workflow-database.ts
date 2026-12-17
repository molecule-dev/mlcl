/**
 * Workflow bond: wires `@molecule/api-workflow-database` into the `@molecule/api-workflow` core
 * through the core's `setProvider()` accessor. `npx mlcl add @molecule/api-workflow-database
 * --inject` writes this same file to `api/src/bonds/`, calls it from `api/src/bonds/index.ts`, and
 * copies the bond's `workflow.sql` into `api/__setup__/` for `npm run db:setup`.
 *
 * The core persists each automation run as a state-machine instance (queued → running →
 * succeeded | skipped | failed) with a timestamped transition history, so run status survives a
 * reload or a restart. See `lib/run-lifecycle.ts`.
 */
import { setProvider } from '@molecule/api-workflow'
import { provider } from '@molecule/api-workflow-database'

/** Bond the database-backed workflow provider (tables: workflows, workflow_instances, workflow_events). */
export function setupWorkflowDatabase(): void {
  setProvider(provider)
}
