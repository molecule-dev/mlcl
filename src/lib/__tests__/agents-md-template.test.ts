/**
 * The scaffold's AGENTS.md is the conventions file every coding agent reads on
 * open (`ensureAgentsMd` writes `templates/shared/AGENTS.md.tpl` into the
 * project root).
 *
 * Scaffolds used to ship generated mock suites (`api/src/__tests__/routes.test.ts`,
 * `server.test.ts`, `app/src/__tests__/bonds.test.ts`) that pinned the starter's routes, and
 * AGENTS.md carried an exception telling agents to rewrite or delete them. Scaffolds no longer
 * write them (harness smoke run 4, 2026-11-28), so the file states one rule for shipped tests
 * and says how to exercise a change instead.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { extractBondName } from '../injector.js'
import { loadRegistry } from '../registry.js'

const TEMPLATE = join(
  dirname(fileURLToPath(import.meta.url)),
  '../../../templates/shared/AGENTS.md.tpl',
)

const tpl = readFileSync(TEMPLATE, 'utf-8')

it('keeps the Quick Reference consumed by Synthase usable without template substitution', () => {
  const reference = tpl.split(/^## /m).find((section) => section.startsWith('Quick Reference\n'))
  expect(reference).toContain('getClassMap()')
  expect(reference).toContain('getUserId(res)')
  expect(reference).toContain('.agents/skills/database/SKILL.md')
  expect(reference).not.toContain('{{CLI_COMMAND}}')
})

describe('scaffolded AGENTS.md on tests', () => {
  it('still forbids deleting a shipped test by default', () => {
    expect(tpl).toContain('Preserve shipped tests')
    expect(tpl).toContain('do not edit, invert or delete')
    expect(tpl).toContain('put new tests in separate files')
  })

  it('names no generated test files or their banner', () => {
    expect(tpl).not.toMatch(/GENERATED SCAFFOLDING|generated smoke tests|routes\.test\.ts/)
  })

  it('says how to exercise a changed route and a changed screen', () => {
    expect(tpl).toContain('exercise changed API routes over HTTP and changed screens')
    expect(tpl).toContain('check --steps serve --ready <url> --run')
  })
})

// Codex opened `app/src/bonds/auth.ts`, a name it guessed from the category, after reading the
// first 105 lines of an AGENTS.md whose auth entry (`Wired bond: …auth-default.ts`) sat at line
// 145 (harness eval `scaffold`, 2026-11-24). The wiring line near the top names the file shapes,
// and each example is the name the injector really writes.
describe('scaffolded AGENTS.md on the bond file names', () => {
  const wiring = tpl.split('\n').find((line) => line.includes('Provider wiring lives in'))

  it('names the bond files in the lines an agent reads first (OLD MUSTFAIL)', () => {
    expect(tpl.split('\n').indexOf(wiring ?? '')).toBeLessThan(20)
    expect(wiring).toContain('one file per wired package, named after it')
    expect(wiring).toContain('`<category>-default.ts`')
    expect(wiring).toContain('`Wired bond:`')
  })

  it('gives examples the injector and the registry really produce', () => {
    expect(wiring).toContain(`\`${extractBondName('@molecule/api-database-sqlite')}.ts\``)
    expect(wiring).toContain(`\`${extractBondName('@molecule/app-ui-tailwind')}.ts\``)
    const defaults = loadRegistry()
      .map((entry) => (entry.molecule as { defaultBond?: unknown } | undefined)?.defaultBond)
      .filter((name): name is string => typeof name === 'string')
    expect(defaults).toContain('auth-default')
    expect(defaults.every((name) => /^[a-z0-9-]+-default$/.test(name))).toBe(true)
    expect(wiring).toContain('`auth-default.ts`')
  })
})

describe('synchronized non-restrictive package doc guidance across templates and search CLI', () => {
  const sharedDir = dirname(TEMPLATE)
  const searchCmdPath = join(sharedDir, '../../src/commands/search.ts')

  it('aligns AGENTS*.md.tpl and search.ts with agent-init-section.md.tpl and zero em-dashes', () => {
    for (const file of ['AGENTS.md.tpl', 'AGENTS.static.md.tpl', 'AGENTS.static-node.md.tpl']) {
      const content = readFileSync(join(sharedDir, file), 'utf8')
      expect(content, file).toContain(
        'missing options, behavior, defaults, styling tokens, examples, or signatures',
      )
      expect(content, file).toContain('read_package_doc')
      expect(content, file).not.toContain('only when you actually need an exact API signature')
      expect(content, file).not.toContain('Read docs only on surprise')
    }
    const searchSrc = readFileSync(searchCmdPath, 'utf8')
    expect(searchSrc).toContain(
      'missing options, behavior, defaults, styling tokens, examples, or signatures',
    )
    expect(searchSrc).not.toContain("Check a package's doc only when a signature is missing")
  })
})

describe('compact rendered AGENTS.md byte ceilings, provisional document, and provider updates', () => {
  it('stays under 1,638 B (1.6 KB) for full-stack/app/api/static-node with zero em-dashes', async () => {
    const { mkdirSync, mkdtempSync, rmSync, writeFileSync } = await import('node:fs')
    const { tmpdir } = await import('node:os')
    const { ensureAgentSkills, ensureAgentsMd } = await import('../scaffold.js')
    const { refreshAgentsCapabilityMap } = await import('../capability-map.js')

    const makeDir = (): string => mkdtempSync(join(tmpdir(), 'mlcl-agents-size-'))
    const created: string[] = []
    try {
      // 1. Full-stack with auth
      const fullAuth = makeDir()
      created.push(fullAuth)
      mkdirSync(join(fullAuth, 'api'), { recursive: true })
      mkdirSync(join(fullAuth, 'app'), { recursive: true })
      writeFileSync(
        join(fullAuth, 'package.json'),
        JSON.stringify({ name: 'fs-auth', workspaces: ['api', 'app'] }),
      )
      writeFileSync(
        join(fullAuth, 'api', 'package.json'),
        JSON.stringify({
          dependencies: {
            '@molecule/api-database-sqlite': '1.0.0',
            '@molecule/api-resource-user': '1.0.0',
          },
        }),
      )
      writeFileSync(
        join(fullAuth, 'app', 'package.json'),
        JSON.stringify({
          dependencies: {
            '@molecule/app-auth': '1.0.0',
            '@molecule/app-http': '1.0.0',
            '@molecule/app-react': '5.0.5',
            '@molecule/app-ui': '1.26.0',
            '@molecule/app-ui-react': '4.20.0',
          },
        }),
      )
      await ensureAgentSkills(fullAuth, { projectType: 'full-stack', framework: 'react' })
      // Add a user-owned skill to verify discovery is preserved within budget.
      mkdirSync(join(fullAuth, '.agents', 'skills', 'team-deploy'), { recursive: true })
      writeFileSync(
        join(fullAuth, '.agents', 'skills', 'team-deploy', 'SKILL.md'),
        '---\nname: team-deploy\ndescription: Custom deploy notes\n---\n',
      )
      // Provisional doc during create is tiny and names active command & in-progress files.
      await ensureAgentsMd(fullAuth, undefined, {
        creating: true,
        command: 'npm install && npx mlcl inject',
      })
      const provisional = readFileSync(join(fullAuth, 'AGENTS.md'), 'utf8')
      expect(Buffer.byteLength(provisional, 'utf8')).toBeLessThan(600)
      expect(provisional).toContain('is still writing this project')
      expect(provisional).toContain('npm install && npx mlcl inject')
      expect(provisional).toContain('api/src/handlers/')
      expect(provisional).not.toContain('\u2014')

      // Replace provisional doc with final concise AGENTS.md (<= 1.6 KB / 1,638 B).
      rmSync(join(fullAuth, 'AGENTS.md'))
      await ensureAgentsMd(fullAuth)
      const fullAuthMd = readFileSync(join(fullAuth, 'AGENTS.md'), 'utf8')
      expect(Buffer.byteLength(fullAuthMd, 'utf8')).toBeLessThanOrEqual(1_638)
      expect(fullAuthMd).not.toContain('\u2014')
      expect(fullAuthMd).toContain('`team-deploy`')
      expect(fullAuthMd).toContain('## Declared capability map')
      expect(fullAuthMd).not.toContain('| Skill |')

      // User-authored edits are preserved when adding/removing providers.
      const withUserEdit = `${fullAuthMd}\n## Local team rule\n\nKeep this note.\n`
      writeFileSync(join(fullAuth, 'AGENTS.md'), withUserEdit)
      writeFileSync(
        join(fullAuth, 'app', 'package.json'),
        JSON.stringify({ dependencies: { '@molecule/app-http': '1.0.0' } }),
      )
      await refreshAgentsCapabilityMap(fullAuth)
      const upgraded = readFileSync(join(fullAuth, 'AGENTS.md'), 'utf8')
      expect(upgraded).toContain('## Local team rule\n\nKeep this note.')
      expect(upgraded).toContain('## Declared capability map')

      // 2. Full-stack without auth
      const fullNoAuth = makeDir()
      created.push(fullNoAuth)
      mkdirSync(join(fullNoAuth, 'api'), { recursive: true })
      mkdirSync(join(fullNoAuth, 'app'), { recursive: true })
      writeFileSync(
        join(fullNoAuth, 'package.json'),
        JSON.stringify({ name: 'fs-noauth', workspaces: ['api', 'app'] }),
      )
      writeFileSync(
        join(fullNoAuth, 'app', 'package.json'),
        JSON.stringify({ dependencies: { '@molecule/app-http': '1.0.0' } }),
      )
      await ensureAgentSkills(fullNoAuth, { projectType: 'full-stack', framework: 'react' })
      await ensureAgentsMd(fullNoAuth)
      expect(
        Buffer.byteLength(readFileSync(join(fullNoAuth, 'AGENTS.md'), 'utf8'), 'utf8'),
      ).toBeLessThanOrEqual(1_638)

      // 3. Static Node
      const staticNode = makeDir()
      created.push(staticNode)
      writeFileSync(
        join(staticNode, 'package.json'),
        JSON.stringify({
          name: 'notes-site',
          molecule: { projectType: 'static', framework: 'none' },
          dependencies: {
            '@molecule/api-content-markdown': '1.0.0',
            '@molecule/app-markdown-marked': '1.0.0',
          },
        }),
      )
      await ensureAgentSkills(staticNode, { projectType: 'static', framework: 'none' })
      await ensureAgentsMd(staticNode)
      const staticMd = readFileSync(join(staticNode, 'AGENTS.md'), 'utf8')
      expect(Buffer.byteLength(staticMd, 'utf8')).toBeLessThanOrEqual(1_638)
      expect(staticMd).not.toContain('\u2014')
      expect(staticMd).toContain('.agents/skills/<name>/SKILL.md')
      expect(staticMd).toContain(
        'search_packages({ query: "<interaction>", stack: "app", framework: "none" })',
      )

      // 4. App-only and 5. API-only
      for (const [projectType, deps] of [
        ['app', { '@molecule/app-http': '1.0.0', '@molecule/app-react': '5.0.5' }],
        [
          'api',
          { '@molecule/api-database-sqlite': '1.0.0', '@molecule/api-resource-user': '1.0.0' },
        ],
      ] as const) {
        const ws = makeDir()
        created.push(ws)
        writeFileSync(
          join(ws, 'package.json'),
          JSON.stringify({ name: projectType, dependencies: deps }),
        )
        await ensureAgentSkills(ws, {
          projectType,
          framework: projectType === 'app' ? 'react' : null,
        })
        await ensureAgentsMd(ws)
        const rendered = readFileSync(join(ws, 'AGENTS.md'), 'utf8')
        expect(Buffer.byteLength(rendered, 'utf8'), projectType).toBeLessThanOrEqual(1_638)
        expect(rendered, projectType).not.toContain('\u2014')
      }
    } finally {
      for (const dir of created) rmSync(dir, { recursive: true, force: true })
    }
  })

  it('keeps lean standalone AGENTS.md.tpl (<= 1,300 B), aligns init-section execution/E2E/peer rules, and has zero roleless aria-label in auth templates', async () => {
    const { readdirSync } = await import('node:fs')
    expect(tpl).toContain('Open only edited files; skip `bonds/*`, `node_modules/@molecule/*`.')
    expect(tpl).toContain('startTestApi')
    expect(tpl).toContain('../test-utils/testServer.js')
    expect(tpl).toContain('renderRoute')
    expect(tpl).toContain('../test-utils/renderApp.js')
    expect(tpl).toContain('check --steps typecheck,lint,build,unit --fix')
    expect(tpl).toContain('doctor --fix')
    expect(tpl).not.toContain('Never skip `editMap` targets')
    expect(Buffer.byteLength(tpl, 'utf8')).toBeLessThanOrEqual(1_300)
    expect(tpl).not.toContain('\u2014')

    // agent-init-section.md.tpl (and its mirrored MCP conventions.md) carries the P0.1 synchronous
    // execution contract (120s, await before reading, batch lookups), P0.5 requirement-based E2E
    // selection, P0.6 peer closure + scaffold_project.packages, alreadyWired trust, and /health/ready.
    const initSection = readFileSync(join(dirname(TEMPLATE), 'agent-init-section.md.tpl'), 'utf8')
    expect(initSection).toContain('allow 120 seconds')
    expect(initSection).toContain('before reading generated files or installed contracts')
    expect(initSection).toContain('batch independent lookups')
    expect(initSection).toContain('legacy-peer-deps=true')
    expect(initSection).toContain('scaffold_project.packages')
    expect(initSection).toContain('Omit `e2e` for routine full-stack apps')
    expect(initSection).toContain('e2e: true')
    expect(initSection).toContain('HTTP integration tests and rendered route tests')
    expect(initSection).toContain('ad-hoc headless browsers')
    expect(initSection).toContain('@sparticuz/chromium')
    expect(initSection).toContain('alreadyWired')
    expect(initSection).toContain('preflight-browser,e2e')
    expect(initSection).toContain('/tmp')
    expect(initSection).toContain('/health/ready')
    expect(initSection).toContain('503')
    expect(initSection).not.toContain('\u2014')

    // README.md.tpl keeps a concise Production section (npm run build, NODE_ENV=production npm start, api/.env.example) with zero em-dashes.
    const readmeTpl = readFileSync(join(dirname(TEMPLATE), 'README.md.tpl'), 'utf8')
    expect(readmeTpl).toContain('## Production')
    expect(readmeTpl).toContain('npm run build')
    expect(readmeTpl).toContain('NODE_ENV=production npm start')
    expect(readmeTpl).toContain('api/.env.example')
    expect(readmeTpl).not.toContain('\u2014')

    // No UserMenu template or blog auth page places aria-label on a roleless <div> or <li>.
    const rolelessAriaRe = /<(?:div|li)\b(?![^>]*\brole\s*=)[^>]*\baria-label\s*=/
    const templatesRoot = join(dirname(TEMPLATE), '..')
    for (const fw of readdirSync(join(templatesRoot, 'app'))) {
      const authComponentsDir = join(templatesRoot, 'app', fw, 'features', 'auth', 'components')
      try {
        for (const name of readdirSync(authComponentsDir)) {
          if (!name.startsWith('UserMenu.')) continue
          const src = readFileSync(join(authComponentsDir, name), 'utf8')
          expect(src, `${fw}/${name}`).not.toMatch(rolelessAriaRe)
        }
      } catch (_error) {
        // Framework without auth/components directory.
      }
    }
    for (const rel of [
      'apps/blog/app/src/components/UserMenu.tsx',
      'apps/blog/app/src/pages/Login.tsx',
      'apps/blog/app/src/pages/ForgotPassword.tsx',
    ]) {
      const src = readFileSync(join(templatesRoot, rel), 'utf8')
      expect(src, rel).not.toMatch(rolelessAriaRe)
    }
  })

  it('reconciles fresh-scaffold contractDigest/extensionPoints guidance and keeps scaffold.ts free of stale app/recipes or api-patterns refs', () => {
    expect(tpl).toContain('contractDigest')
    expect(tpl).toContain('extensionPoints')

    const initSection = readFileSync(join(dirname(TEMPLATE), 'agent-init-section.md.tpl'), 'utf8')
    expect(initSection).toContain('**Inspect.**')
    expect(initSection).toContain('contractDigest')
    expect(initSection).toContain('extensionPoints')

    const scaffoldSrc = readFileSync(join(dirname(TEMPLATE), '../../src/lib/scaffold.ts'), 'utf8')
    expect(scaffoldSrc).not.toContain('app/recipes/')
    expect(scaffoldSrc).not.toContain('api-patterns')
  })
})
