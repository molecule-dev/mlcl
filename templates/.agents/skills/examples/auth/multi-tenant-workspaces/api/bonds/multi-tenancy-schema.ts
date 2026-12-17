/**
 * MultiTenancySchema bond setup
 *
 * The same file `npx mlcl add @molecule/api-multi-tenancy-schema --inject` generates
 * (path `api/src/bonds/multi-tenancy-schema.ts`), shown so a custom stack can copy it.
 *
 * What this provider is: a REQUEST-SCOPED tenant context (AsyncLocalStorage). Once a
 * request is inside a tenant scope, `getTenant()` from `@molecule/api-multi-tenancy`
 * returns that request's tenant across every `await`, and two concurrent requests never see
 * each other's tenant.
 *
 * What it is NOT, despite the name: it creates and selects no Postgres schema and scopes
 * no query. Data isolation is the app's `workspace_id` filter (api/lib/tenant-scope.ts).
 * Its tenant registry (`createTenant`/`listTenants`) and `getTenantMiddleware()` keep
 * tenants in process memory, which a restart empties (the middleware then answers 404 for
 * every tenant), so this example keeps workspaces in the database and does not mount
 * `getTenantMiddleware()`. With no `resolveAuthorizedTenantIds`, that middleware refuses
 * every tenant header anyway (fails closed).
 */

import { setProvider } from '@molecule/api-multi-tenancy'
import { provider } from '@molecule/api-multi-tenancy-schema'

export function setupMultiTenancySchema(): void {
  setProvider(provider)
}
