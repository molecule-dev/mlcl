/**
 * Application-owned configuration for installed `@molecule/api-resource-*` routers
 * and resource access policies.
 *
 * Edit this file instead of generated `src/handlers/*.ts` or `src/server.ts`.
 * `mlcl inject` manages the typed `ResourceOptions` slots while preserving your
 * configured option values and `registerResourcePolicies()` implementation.
 */

/** Typed router option slots for installed configurable resources. */
export interface ResourceOptions {
  readonly _slot?: never
}

/** Router option overrides spread into generated `src/handlers/*.ts` factories. */
export const resourceOptions: ResourceOptions = {}

/**
 * Register parent-resource access policies and startup resource hooks.
 *
 * `server.ts` awaits this in development, test, and production after `setupBonds()`
 * and migrations complete, before `seedDevData()` and `server.listen()`.
 */
export async function registerResourcePolicies(): Promise<void> {
  // Register custom resource access policies here.
}
