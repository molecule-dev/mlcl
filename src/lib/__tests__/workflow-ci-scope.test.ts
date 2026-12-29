import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'

import {
  classifyMlclScope,
  classifyRegistryChange,
  isVersionOnlyManifestChange,
  resolveDiff,
  SCOPE_GROUPS,
} from '../../../scripts/ci-scope.mjs'

const ROOT = resolve(import.meta.dirname, '../../..')
const CI_WORKFLOW = join(ROOT, '.github/workflows/ci.yml')

interface ParsedWorkflow {
  on?: { schedule?: Array<{ cron: string }> }
  concurrency?: { group?: string; 'cancel-in-progress'?: boolean }
  jobs: Record<
    string,
    {
      needs?: string | string[]
      if?: string
      'runs-on'?: string
      outputs?: Record<string, string>
      'timeout-minutes'?: number
    }
  >
}

describe('mlcl ci-scope workflow gating', () => {
  const workflow = parse(readFileSync(CI_WORKFLOW, 'utf8')) as ParsedWorkflow

  it('declares a daily schedule backstop and separates schedule concurrency from pushes', () => {
    expect(workflow.on?.schedule?.length ?? 0).toBeGreaterThan(0)
    expect(workflow.concurrency?.group).toContain("github.event_name == 'schedule'")
  })

  it('exposes every SCOPE_GROUPS key on the changes job and wires every key to at least one job', () => {
    const outputs = workflow.jobs.changes?.outputs ?? {}
    expect(Object.keys(outputs).sort()).toEqual([...SCOPE_GROUPS].sort())

    const referencedOutputs = new Set<string>()
    for (const [name, job] of Object.entries(workflow.jobs)) {
      if (name === 'changes') continue
      const needs = Array.isArray(job.needs) ? job.needs : job.needs ? [job.needs] : []
      if (!needs.includes('changes')) continue
      const match = job.if?.match(
        /github\.event_name == 'schedule' \|\| needs\.changes\.outputs\.([a-z_]+) == 'true'/,
      )
      expect(
        match,
        `job "${name}" depends on changes without a valid schedule/output guard`,
      ).not.toBeNull()
      const key = match![1]
      expect(SCOPE_GROUPS).toContain(key)
      referencedOutputs.add(key)
    }
    expect([...referencedOutputs].sort()).toEqual([...SCOPE_GROUPS].sort())
  })

  it('keeps core CLI verification jobs unconditional on every push and PR', () => {
    for (const coreJob of ['build', 'test', 'lint', 'security', 'registry-sync']) {
      const job = workflow.jobs[coreJob]
      expect(job, `missing core job ${coreJob}`).toBeDefined()
      expect(job.needs).toBeUndefined()
    }
  })

  it('pairs every Apple Silicon macOS job in ci.yml with a macos-15-intel fallback job', () => {
    const appleSiliconJobs = Object.entries(workflow.jobs).filter(
      ([, job]) =>
        typeof job['runs-on'] === 'string' && /^macos-(?!.*-intel$)/.test(job['runs-on']),
    )
    expect(appleSiliconJobs.length).toBeGreaterThan(0)
    for (const [jobName, job] of appleSiliconJobs) {
      expect(job['runs-on'], `${jobName} must pin macos-15`).toBe('macos-15')
      const fallbackName = `${jobName}-intel`
      const fallback = workflow.jobs[fallbackName]
      expect(fallback, `${jobName} must define paired fallback job ${fallbackName}`).toBeDefined()
      expect(fallback['runs-on'], `${fallbackName} must target macos-15-intel`).toBe(
        'macos-15-intel',
      )
      expect(
        fallback['timeout-minutes'],
        `${fallbackName} must set timeout-minutes`,
      ).toBeGreaterThan(0)
      const needs = Array.isArray(fallback.needs)
        ? fallback.needs
        : fallback.needs
          ? [fallback.needs]
          : []
      expect(needs, `${fallbackName} must depend on ${jobName}`).toContain(jobName)
      expect(needs, `${fallbackName} must depend on changes`).toContain('changes')
      expect(
        fallback.if,
        `${fallbackName} must use always() so cancelled runner acquisition still triggers it`,
      ).toContain('always()')
      expect(
        fallback.if,
        `${fallbackName} must not use !cancelled() (GitHub treats an upstream cancelled job as cancelled() == true)`,
      ).not.toContain('!cancelled()')
      expect(fallback.if, `${fallbackName} must trigger when ${jobName} fails`).toContain(
        `needs.${jobName}.result == 'failure'`,
      )
      expect(fallback.if, `${fallbackName} must trigger when ${jobName} is cancelled`).toContain(
        `needs.${jobName}.result == 'cancelled'`,
      )
    }
  })

  it('fails closed on empty/unknown diffs, workflow edits, shared scaffold files, and unknown files', () => {
    const allTrue = Object.fromEntries(SCOPE_GROUPS.map((g) => [g, true]))
    for (const input of [
      null,
      [],
      ['.github/workflows/ci.yml'],
      ['scripts/ci-scope.mjs'],
      ['src/lib/scaffold.ts'],
      ['src/commands/create.ts'],
      ['templates/app/react/src/App.tsx'],
      ['templates/shared/tsconfig.json'],
      ['src/lib/brand-new-unclassified-helper.ts'],
    ]) {
      const result = classifyMlclScope(input as string[] | null)
      for (const group of SCOPE_GROUPS) {
        expect(result[group], `expected ${group}=true for ${JSON.stringify(input)}`).toBe(
          allTrue[group],
        )
      }
    }
  })

  it('skips all heavy scaffold jobs for docs, project skills, tests, and non-scaffold commands', () => {
    const result = classifyMlclScope([
      'README.md',
      'docs/LISTINGS.md',
      'templates/project-skills/security/SKILL.md',
      'src/lib/__tests__/security-skill.test.ts',
      'src/lib/project-upgrades.ts',
      'src/commands/upgrade.ts',
    ])
    for (const group of SCOPE_GROUPS) {
      expect(result[group], `expected ${group}=false`).toBe(false)
    }
  })

  it('skips heavy scaffold jobs on version-only package.json + package-lock.json bumps, but fails closed on dependency edits', () => {
    const basePkg = JSON.stringify({ name: 'mlcl', version: '2.4.0', dependencies: { a: '1.0.0' } })
    const bumpedPkg = JSON.stringify({
      name: 'mlcl',
      version: '2.5.0',
      dependencies: { a: '1.0.0' },
    })
    const depChangedPkg = JSON.stringify({
      name: 'mlcl',
      version: '2.5.0',
      dependencies: { a: '2.0.0' },
    })
    const baseLock = JSON.stringify({
      name: 'mlcl',
      version: '2.4.0',
      packages: { '': { name: 'mlcl', version: '2.4.0' } },
    })
    const bumpedLock = JSON.stringify({
      name: 'mlcl',
      version: '2.5.0',
      packages: { '': { name: 'mlcl', version: '2.5.0' } },
    })

    expect(isVersionOnlyManifestChange('package.json', basePkg, bumpedPkg)).toBe(true)
    expect(isVersionOnlyManifestChange('package.json', basePkg, depChangedPkg)).toBe(false)
    expect(isVersionOnlyManifestChange('package-lock.json', baseLock, bumpedLock)).toBe(true)

    const versionOnly = classifyMlclScope(['package.json', 'package-lock.json'], {
      readFileAt: (which, file) =>
        file === 'package.json'
          ? which === 'base'
            ? basePkg
            : bumpedPkg
          : which === 'base'
            ? baseLock
            : bumpedLock,
    })
    expect(SCOPE_GROUPS.some((g) => versionOnly[g])).toBe(false)

    const depBump = classifyMlclScope(['package.json'], {
      readFileAt: (which) => (which === 'base' ? basePkg : depChangedPkg),
    })
    expect(SCOPE_GROUPS.every((g) => depBump[g])).toBe(true)
  })

  it('scopes single-language and framework changes strictly to their affected groups', () => {
    const csharp = classifyMlclScope(['src/lib/csharp-project.ts', 'templates/csharp/Program.cs'])
    expect(SCOPE_GROUPS.filter((g) => csharp[g])).toEqual(['csharp'])

    const go = classifyMlclScope(['src/lib/go-http.ts', 'scripts/verify-go-backend.mjs'])
    expect(SCOPE_GROUPS.filter((g) => go[g])).toEqual(['go'])

    const frameworks = classifyMlclScope([
      '.github/workflows/framework-scaffolds.yml',
      'scripts/check-framework-scaffolds.mjs',
    ])
    expect(SCOPE_GROUPS.filter((g) => frameworks[g])).toEqual(['framework_scaffolds'])

    const nextjs = classifyMlclScope(['templates/app/nextjs/src/app/page.tsx'])
    expect(SCOPE_GROUPS.filter((g) => nextjs[g]).sort()).toEqual(['framework_scaffolds', 'nextjs'])
  })

  it('scopes registry.json JS pin syncs to JS/web scaffolds and activates native SDK jobs only when their section changes', () => {
    const baseReg = JSON.stringify({
      version: '1',
      packages: { '@molecule/api-core': { version: '1.0.0' } },
      goApi: { version: '1.0.0' },
      pythonApi: { version: '1.0.0' },
      kotlinApp: { version: '1.0.0' },
      flutterApp: { version: '1.0.0' },
    })
    const jsOnlyReg = JSON.stringify({
      version: '1',
      packages: { '@molecule/api-core': { version: '1.1.0' } },
      goApi: { version: '1.0.0' },
      pythonApi: { version: '1.0.0' },
      kotlinApp: { version: '1.0.0' },
      flutterApp: { version: '1.0.0' },
    })
    const goAndJsReg = JSON.stringify({
      version: '1',
      packages: { '@molecule/api-core': { version: '1.1.0' } },
      goApi: { version: '1.1.0' },
      pythonApi: { version: '1.0.0' },
      kotlinApp: { version: '1.0.0' },
      flutterApp: { version: '1.0.0' },
    })
    const unknownKeyReg = JSON.stringify({
      version: '1',
      packages: { '@molecule/api-core': { version: '1.0.0' } },
      brandNewSection: { ok: true },
    })

    const jsScope = classifyMlclScope(['registry.json'], {
      readFileAt: (which) => (which === 'base' ? baseReg : jsOnlyReg),
    })
    expect(jsScope.framework_scaffolds).toBe(true)
    expect(jsScope.hono).toBe(true)
    expect(jsScope.nextjs).toBe(true)
    expect(jsScope.visual_parity).toBe(true)
    expect(jsScope.java).toBe(false)
    expect(jsScope.rust).toBe(false)
    expect(jsScope.go).toBe(false)
    expect(jsScope.swift).toBe(false)
    expect(jsScope.kotlin).toBe(false)
    expect(jsScope.flutter).toBe(false)

    const goScope = classifyMlclScope(['registry.json'], {
      readFileAt: (which) => (which === 'base' ? baseReg : goAndJsReg),
    })
    expect(goScope.go).toBe(true)
    expect(goScope.framework_scaffolds).toBe(true)
    expect(goScope.rust).toBe(false)

    expect(classifyRegistryChange(baseReg, unknownKeyReg)).toBeNull()
    const unknownScope = classifyMlclScope(['registry.json'], {
      readFileAt: (which) => (which === 'base' ? baseReg : unknownKeyReg),
    })
    expect(SCOPE_GROUPS.every((g) => unknownScope[g])).toBe(true)
  })

  it('fails closed in resolveDiff on schedule events or missing bases', () => {
    expect(resolveDiff({ GITHUB_EVENT_NAME: 'schedule' })).toBeNull()
    expect(
      resolveDiff({
        GITHUB_EVENT_NAME: 'push',
        GITHUB_EVENT_BEFORE: '0000000000000000000000000000000000000000',
      }),
    ).toBeNull()
    expect(resolveDiff({ GITHUB_EVENT_NAME: 'pull_request' })).toBeNull()
    const ok = resolveDiff(
      { GITHUB_EVENT_NAME: 'push', GITHUB_EVENT_BEFORE: 'abc1234' },
      (_cmd, ...rest) => (rest[0] === '--name-only' ? 'README.md\n' : ''),
    )
    expect(ok).toEqual({ base: 'abc1234', files: ['README.md'] })
  })
})
