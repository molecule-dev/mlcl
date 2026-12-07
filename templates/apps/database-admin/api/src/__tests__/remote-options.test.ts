import { describe, expect, it } from 'vitest'

import { getRemoteConnectOptions } from '../remote-options.js'

describe('getRemoteConnectOptions', () => {
  it('disallows private networks and SQLite roots by default in production', () => {
    expect(getRemoteConnectOptions({ NODE_ENV: 'production' })).toEqual({
      allowPrivateNetworks: false,
      sqliteRoots: [],
    })
  })

  it('allows private networks by default in local dev and honors explicit overrides', () => {
    expect(getRemoteConnectOptions({ NODE_ENV: 'development' })).toEqual({
      allowPrivateNetworks: true,
      sqliteRoots: [],
    })
    expect(
      getRemoteConnectOptions({
        NODE_ENV: 'production',
        REMOTE_DB_ALLOW_PRIVATE_NETWORKS: 'true',
        REMOTE_DB_SQLITE_ROOTS: ' /var/data/db , /srv/sqlite ',
      }),
    ).toEqual({
      allowPrivateNetworks: true,
      sqliteRoots: ['/var/data/db', '/srv/sqlite'],
    })
    expect(
      getRemoteConnectOptions({
        NODE_ENV: 'development',
        REMOTE_DB_ALLOW_PRIVATE_NETWORKS: 'false',
      }),
    ).toEqual({
      allowPrivateNetworks: false,
      sqliteRoots: [],
    })
  })
})
