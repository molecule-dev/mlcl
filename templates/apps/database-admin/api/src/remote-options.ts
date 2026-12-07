/**
 * Connection policy options passed to `@molecule/api-database-remote`.
 *
 * Production defaults to public-network-only and zero SQLite roots so
 * user-registered connections cannot reach host/private services or local files.
 * Set `REMOTE_DB_ALLOW_PRIVATE_NETWORKS=true` to allow private/loopback
 * database hosts in production, and `REMOTE_DB_SQLITE_ROOTS=/dir1,/dir2` to
 * allow SQLite files under explicit directories.
 *
 * @module
 */
export interface RemoteConnectPolicy {
  allowPrivateNetworks: boolean
  sqliteRoots: string[]
}

/**
 * Resolve remote database policy from environment variables.
 */
export function getRemoteConnectOptions(env: NodeJS.ProcessEnv = process.env): RemoteConnectPolicy {
  const rawAllowPrivate = env.REMOTE_DB_ALLOW_PRIVATE_NETWORKS?.trim().toLowerCase()
  const allowPrivateNetworks =
    rawAllowPrivate === 'true' || rawAllowPrivate === '1'
      ? true
      : rawAllowPrivate === 'false' || rawAllowPrivate === '0'
        ? false
        : env.NODE_ENV !== 'production'
  const sqliteRoots = (env.REMOTE_DB_SQLITE_ROOTS ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)
  return { allowPrivateNetworks, sqliteRoots }
}
