import { describe, expect, it } from 'vitest'

import { compactScaffoldResult, scaffoldProjectCliArgs } from '../../../mcp/src/scaffold-args.js'

describe('MCP scaffold_project caller', () => {
  it('forwards the supplied OpenAPI contract to the shared mlcl scaffold', () => {
    expect(
      scaffoldProjectCliArgs({
        name: 'accounts',
        type: 'full-stack',
        framework: 'react',
        packages: '@molecule/api-resource-user,@molecule/app-auth',
        api_contract: '/contracts/accounts.json',
        skip_install: true,
      }),
    ).toEqual([
      'create',
      'accounts',
      '--no-interactive',
      '--json',
      '--no-e2e',
      '--type',
      'full-stack',
      '--framework',
      'react',
      '--packages',
      '@molecule/api-resource-user,@molecule/app-auth',
      '--api-contract',
      '/contracts/accounts.json',
      '--skip-install',
    ])
  })

  it('scaffolds Python through the API runtime and reports Python edit points', () => {
    expect(scaffoldProjectCliArgs({ name: 'python-api', backend: 'python', type: 'api' })).toEqual([
      'create',
      'python-api',
      '--no-interactive',
      '--json',
      '--no-verify',
      '--no-e2e',
      '--type',
      'api',
      '--backend',
      'python',
    ])
    const report = JSON.parse(
      compactScaffoldResult(
        JSON.stringify({ ok: true, path: '/test/python-api', backend: 'python' }),
      ),
    )
    expect(report).toMatchObject({
      backend: 'python',
      ports: { api: 4000 },
      editPoints: { api: 'app.py' },
    })
  })

  it('reports both workspaces for a full-stack Python scaffold', () => {
    const args = scaffoldProjectCliArgs({
      name: 'python-stack',
      type: 'full-stack',
      backend: 'python',
      framework: 'react',
    })
    expect(args.slice(-6)).toEqual([
      '--type',
      'full-stack',
      '--backend',
      'python',
      '--framework',
      'react',
    ])
    const report = JSON.parse(
      compactScaffoldResult(
        JSON.stringify({
          ok: true,
          path: '/test/python-stack',
          type: 'full-stack',
          backend: 'python',
          framework: 'react',
        }),
      ),
    )
    expect(report).toMatchObject({
      type: 'full-stack',
      framework: 'react',
      ports: { api: 4000, app: 3000 },
      editPoints: { api: 'api/app.py', app: 'app/src', serve: 'npm run dev' },
    })
  })
})
