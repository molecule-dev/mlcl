import { readFileSync } from 'node:fs'
import { delimiter, join, resolve } from 'node:path'

import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'

import type { WorkflowJob } from '@molecule/api-ci-github-actions'

import { envForFramework, selectShard } from '../../../scripts/check-framework-scaffolds.mjs'

const ROOT = resolve(import.meta.dirname, '../../..')
const WORKFLOWS = join(ROOT, '.github', 'workflows')

type Job = Partial<WorkflowJob> & { uses?: string }

function jobsOf(filename: string): Record<string, Job> {
  return (parse(readFileSync(join(WORKFLOWS, filename), 'utf8')) as { jobs: Record<string, Job> })
    .jobs
}

describe('framework-scaffolds sharding', () => {
  const registry = JSON.parse(readFileSync(join(ROOT, 'registry.json'), 'utf8')) as {
    appFrameworks: Record<string, unknown>
  }
  const appFrameworks = Object.keys(registry.appFrameworks)

  it('partitions every registry appFramework across 11 shards with no overlap or omission', () => {
    const shards = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(
      (n) => selectShard(appFrameworks, `${n}/11`) as string[],
    )
    for (const shard of shards) {
      expect(shard.length).toBeGreaterThan(0)
    }
    const flattened = shards.flat()
    expect(new Set(flattened).size).toBe(appFrameworks.length)
    expect([...flattened].sort()).toEqual([...appFrameworks].sort())
  })

  it('rejects out-of-range or malformed shard specifications', () => {
    expect(() => selectShard(appFrameworks, '0/4')).toThrow(/invalid --shard/)
    expect(() => selectShard(appFrameworks, '5/4')).toThrow(/invalid --shard/)
    expect(() => selectShard(appFrameworks, '1/0')).toThrow(/invalid --shard/)
    expect(() => selectShard(appFrameworks, 'bad')).toThrow(/invalid --shard/)
  })

  it('isolates npm 12 and strict allow-scripts strictly to React', () => {
    const baseEnv = {
      PATH: '/usr/bin:/bin',
      MLCL_REACT_NPM_BIN: '/tmp/npm12/node_modules/.bin',
      npm_config_strict_allow_scripts: 'true',
      DATABASE_URL: 'postgres://postgres:postgres@127.0.0.1:5432/postgres',
    }
    const reactEnv = envForFramework('react', baseEnv, { isolateDatabase: true })
    expect(reactEnv.PATH).toBe(`/tmp/npm12/node_modules/.bin${delimiter}/usr/bin:/bin`)
    expect(reactEnv.npm_config_strict_allow_scripts).toBe('true')
    expect(reactEnv.DATABASE_URL).toBe('postgres://postgres:postgres@127.0.0.1:5432/scaffold_react')

    const angularEnv = envForFramework('angular', baseEnv, { isolateDatabase: true })
    expect(angularEnv.PATH).toBe('/usr/bin:/bin')
    expect(angularEnv.npm_config_strict_allow_scripts).toBeUndefined()
    expect(angularEnv.DATABASE_URL).toBe(
      'postgres://postgres:postgres@127.0.0.1:5432/scaffold_angular',
    )

    const rnWebEnv = envForFramework('react-native-web', baseEnv, { isolateDatabase: true })
    expect(rnWebEnv.DATABASE_URL).toBe(
      'postgres://postgres:postgres@127.0.0.1:5432/scaffold_react_native_web',
    )

    const singleRunEnv = envForFramework('angular', baseEnv, { isolateDatabase: false })
    expect(singleRunEnv.DATABASE_URL).toBe(baseEnv.DATABASE_URL)
  })

  it('runs framework-scaffolds.yml as 11 sharded jobs without global npm 12 pollution', () => {
    const jobs = jobsOf('framework-scaffolds.yml')
    expect(Object.keys(jobs)).toEqual(['scaffold'])
    const scaffold = jobs.scaffold
    expect(scaffold.strategy?.matrix?.shard).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
    expect(scaffold['timeout-minutes']).toBeGreaterThanOrEqual(25)

    const runs = (scaffold.steps ?? []).map((step) => step.run ?? '').join('\n')
    expect(runs).not.toContain('npm install -g npm@')
    expect(runs).not.toContain('npm_config_strict_allow_scripts=true')
    expect(runs).toContain('MLCL_REACT_NPM_BIN=')
    expect(runs).toContain('--shard=${{ matrix.shard }}/11 --both')

    expect(jobsOf('ci.yml')['framework-scaffolds']?.uses).toBe(
      './.github/workflows/framework-scaffolds.yml',
    )
    expect(jobsOf('release.yml')['framework-scaffolds']?.uses).toBe(
      './.github/workflows/framework-scaffolds.yml',
    )
  })
})
