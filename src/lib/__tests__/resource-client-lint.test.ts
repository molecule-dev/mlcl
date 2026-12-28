/**
 * `mlcl resources` records its clients in the workspace's ESLint config, whatever age the config
 * is: the short form that runs @molecule/eslint-config, a config that has the generated block but
 * still imports the rule from `./eslint-rules/`, and one written before the block existed.
 *
 * @module
 */

import { existsSync, readFileSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { writeAppResourceModule } from '../app-resource-modules.js'
import { readDeclaredPackages } from '../capability-map.js'
import { getRawRegistry } from '../registry.js'
import { removeResourceClientLint, writeResourceClientLint } from '../resource-client-lint.js'

const SHARED = join(import.meta.dirname, '../../../templates/shared')
const TEMPLATE = readFileSync(join(SHARED, 'eslint.config.js.tpl'), 'utf8')
const RULE = readFileSync(join(SHARED, 'prefer-generated-resource-clients.mjs'), 'utf8').replace(
  'Run mlcl resources',
  'Run npx mlcl resources',
)
const RULE_IMPORT =
  "import { generatedResourceClientConfig } from './eslint-rules/prefer-generated-resource-clients.mjs'"
const BLOCK =
  '// BEGIN GENERATED RESOURCE CLIENTS\n// prettier-ignore\nconst generatedResourceClients = []\n// END GENERATED RESOURCE CLIENTS'

/** A config with the generated block whose rule is imported from the workspace's own copy. */
const BLOCK_AND_LOCAL_RULE = `${RULE_IMPORT}

${BLOCK}

export default [...generatedResourceClientConfig(generatedResourceClients, import.meta.url)]
`

/** A config written before the generated block. */
const BEFORE_BLOCK = `import preferDeclaredClients, { scaffoldRules } from './eslint-rules/prefer-declared-clients.mjs'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { rules: { 'molecule-local/fetch-hooks-use-the-query-cache': 'warn' } },
)
`

let project: string

beforeEach(async () => {
  project = await mkdtemp(join(tmpdir(), 'resource-client-lint-'))
  await mkdir(join(project, 'app'), { recursive: true })
})

afterEach(async () => {
  await rm(project, { recursive: true, force: true })
})

/** Record one generated client for `GET /articles` in the app workspace. */
async function record(): Promise<void> {
  await writeResourceClientLint(
    project,
    'app',
    ['--contract', 'specs/openapi.json'],
    [
      {
        path: 'app/src/resources/articles.ts',
        routes: [{ path: '/articles', methods: 'GET', exportName: 'useArticles' }],
      },
    ],
    [],
    ['/articles', '/articles/{slug}'],
  )
}

const config = (): Promise<string> => readFile(join(project, 'app/eslint.config.js'), 'utf8')
const ruleCopy = join('app', 'eslint-rules', 'prefer-generated-resource-clients.mjs')

describe('writeResourceClientLint', () => {
  it('records the clients in the short form without copying a rule into the workspace', async () => {
    await writeFile(join(project, 'app/eslint.config.js'), TEMPLATE)
    await record()
    const written = await config()
    expect(written).toContain('"exportName": "useArticles"')
    expect(written).toContain('"uncovered": [\n      "/articles/{slug}"\n    ]')
    expect(written.replace(/\/\/ BEGIN[\s\S]*\/\/ END GENERATED RESOURCE CLIENTS/, BLOCK)).toBe(
      TEMPLATE,
    )
    expect(existsSync(join(project, 'app', 'eslint-rules'))).toBe(false)
  })

  it('supplies the rule a config with the block still imports from ./eslint-rules/', async () => {
    await writeFile(join(project, 'app/eslint.config.js'), BLOCK_AND_LOCAL_RULE)
    await record()
    expect(await config()).toContain('"exportName": "useArticles"')
    expect(await readFile(join(project, ruleCopy), 'utf8')).toBe(RULE)
  })

  it('adds the block, the rule import and the rule to a config from before the block', async () => {
    await writeFile(join(project, 'app/eslint.config.js'), BEFORE_BLOCK)
    await record()
    const written = await config()
    expect(written).toContain(RULE_IMPORT)
    expect(written).toContain('...generatedResourceClientConfig(')
    expect(written).toContain("'molecule-local/fetch-hooks-use-the-query-cache': 'error'")
    expect(await readFile(join(project, ruleCopy), 'utf8')).toBe(RULE)
  })

  it("keeps a workspace's own rule copy", async () => {
    await writeFile(join(project, 'app/eslint.config.js'), BLOCK_AND_LOCAL_RULE)
    await mkdir(join(project, 'app', 'eslint-rules'))
    await writeFile(join(project, ruleCopy), '// edited\n')
    await record()
    expect(await readFile(join(project, ruleCopy), 'utf8')).toBe('// edited\n')
  })
})

describe('removeResourceClientLint', () => {
  it('prunes removed --package registrations while keeping sibling packages and contract entries, and deletes untouched unimported generated clients', async () => {
    await writeFile(join(project, 'app/eslint.config.js'), TEMPLATE)
    await mkdir(join(project, 'app/src/resources'), { recursive: true })
    await writeFile(
      join(project, 'app/src/resources/tags.ts'),
      '/**\n * Generated by mlcl for @molecule/api-resource-tag. This module is the supported client for its routes.\n */\nexport const useTags = () => []\n',
    )
    await writeFile(
      join(project, 'app/src/resources/comments.ts'),
      '/**\n * Generated by mlcl for @molecule/api-resource-comment. This module is the supported client for its routes.\n */\nexport const useComments = () => []\n',
    )

    await writeResourceClientLint(
      project,
      'app',
      ['--package', '@molecule/api-resource-tag'],
      [
        {
          path: 'app/src/resources/tags.ts',
          routes: [{ path: '/tags', methods: 'GET', exportName: 'useTags' }],
        },
      ],
      [],
      ['/tags'],
    )
    await writeResourceClientLint(
      project,
      'app',
      ['--package', '@molecule/api-resource-comment'],
      [
        {
          path: 'app/src/resources/comments.ts',
          routes: [{ path: '/comments', methods: 'GET', exportName: 'useComments' }],
        },
      ],
      [],
      ['/comments'],
    )
    await record()

    const removed = await removeResourceClientLint(project, 'app', ['@molecule/api-resource-tag'])
    expect(removed.modifiedFiles).toEqual([join(project, 'app/eslint.config.js')])
    expect(removed.deletedFiles).toEqual([join(project, 'app/src/resources/tags.ts')])

    const written = await config()
    expect(written).not.toContain('@molecule/api-resource-tag')
    expect(written).not.toContain('src/resources/tags.ts')
    expect(written).toContain('@molecule/api-resource-comment')
    expect(written).toContain('specs/openapi.json')
    expect(existsSync(join(project, 'app/src/resources/tags.ts'))).toBe(false)
    expect(existsSync(join(project, 'app/src/resources/comments.ts'))).toBe(true)
  })

  it('keeps generated resource client file when still imported by app source or when hand-edited, while still pruning stale ESLint registration', async () => {
    await writeFile(join(project, 'app/eslint.config.js'), TEMPLATE)
    await mkdir(join(project, 'app/src/resources'), { recursive: true })
    await mkdir(join(project, 'app/src/pages'), { recursive: true })
    // Imported generated file
    await writeFile(
      join(project, 'app/src/resources/tags.ts'),
      '/* Generated by mlcl for @molecule/api-resource-tag */\nexport const useTags = () => []\n',
    )
    await writeFile(
      join(project, 'app/src/pages/Tags.tsx'),
      "import { useTags } from '../resources/tags.js'\nexport const Tags = () => useTags()\n",
    )
    // Hand-authored (no mlcl header) file
    await writeFile(
      join(project, 'app/src/resources/badges.ts'),
      'export const useBadges = () => []\n',
    )

    await writeResourceClientLint(
      project,
      'app',
      ['--package', '@molecule/api-resource-tag'],
      [
        {
          path: 'app/src/resources/tags.ts',
          routes: [{ path: '/tags', methods: 'GET', exportName: 'useTags' }],
        },
      ],
      [],
      ['/tags'],
    )
    await writeResourceClientLint(
      project,
      'app',
      ['--package', '@molecule/api-resource-badge'],
      [
        {
          path: 'app/src/resources/badges.ts',
          routes: [{ path: '/badges', methods: 'GET', exportName: 'useBadges' }],
        },
      ],
      [],
      ['/badges'],
    )

    const removed = await removeResourceClientLint(project, 'app', [
      '@molecule/api-resource-tag',
      '@molecule/api-resource-badge',
    ])
    expect(removed.modifiedFiles).toEqual([join(project, 'app/eslint.config.js')])
    expect(removed.deletedFiles).toEqual([])
    expect(existsSync(join(project, 'app/src/resources/tags.ts'))).toBe(true)
    expect(existsSync(join(project, 'app/src/resources/badges.ts'))).toBe(true)
    const written = await config()
    expect(written).toContain('const generatedResourceClients = []')
  })

  it('deletes untouched generated resource clients that import shared DTOs from ../types/api.js', async () => {
    await writeFile(join(project, 'app/eslint.config.js'), TEMPLATE)
    await mkdir(join(project, 'app/src/resources'), { recursive: true })
    await writeFile(
      join(project, 'app/src/resources/tags.ts'),
      [
        '// Generated by mlcl for @molecule/api-resource-tag',
        "import type { Tag } from '../types/api.js'",
        'export const useTags = (): Tag[] => []',
      ].join('\n'),
    )
    await writeResourceClientLint(
      project,
      'app',
      ['--package', '@molecule/api-resource-tag'],
      [
        {
          path: 'app/src/resources/tags.ts',
          routes: [{ path: '/tags', methods: 'GET', exportName: 'useTags' }],
        },
      ],
      [],
      ['/tags'],
    )

    const removed = await removeResourceClientLint(project, 'app', ['@molecule/api-resource-tag'])
    expect(removed.deletedFiles).toEqual([join(project, 'app/src/resources/tags.ts')])
    expect(existsSync(join(project, 'app/src/resources/tags.ts'))).toBe(false)
    expect(await config()).toContain('const generatedResourceClients = []')
  })

  it('preserves generated clients whose function body, exports, or URL were hand-edited', async () => {
    await writeFile(join(project, 'app/eslint.config.js'), TEMPLATE)
    await mkdir(join(project, 'app/src/resources'), { recursive: true })
    const bodyEditedPath = join(project, 'app/src/resources/tags.ts')
    const extraExportPath = join(project, 'app/src/resources/articles.ts')
    const urlEditedPath = join(project, 'app/src/resources/projects.ts')

    await writeFile(
      bodyEditedPath,
      '// Generated by mlcl for @molecule/api-resource-tag\nexport const useTags = () => []\n',
    )
    await writeFile(
      extraExportPath,
      '// Generated by mlcl for @molecule/api-resource-article\nexport const useArticles = () => []\n',
    )
    await writeFile(
      urlEditedPath,
      "// Generated by mlcl for @molecule/api-resource-project\nexport const path = '/projects'\n",
    )

    await writeResourceClientLint(
      project,
      'app',
      ['--package', '@molecule/api-resource-tag'],
      [
        {
          path: 'app/src/resources/tags.ts',
          routes: [{ path: '/tags', methods: 'GET', exportName: 'useTags' }],
        },
      ],
      [],
      ['/tags'],
    )
    await writeResourceClientLint(
      project,
      'app',
      ['--package', '@molecule/api-resource-article'],
      [
        {
          path: 'app/src/resources/articles.ts',
          routes: [{ path: '/articles', methods: 'GET', exportName: 'useArticles' }],
        },
      ],
      [],
      ['/articles'],
    )
    await writeResourceClientLint(
      project,
      'app',
      ['--package', '@molecule/api-resource-project'],
      [
        {
          path: 'app/src/resources/projects.ts',
          routes: [{ path: '/projects', methods: 'GET', exportName: 'useProjects' }],
        },
      ],
      [],
      ['/projects'],
    )

    // Hand-edit each file after registration while keeping the Generated by mlcl header.
    await writeFile(
      bodyEditedPath,
      '// Generated by mlcl for @molecule/api-resource-tag\nexport const useTags = () => ["custom"]\n',
    )
    await writeFile(
      extraExportPath,
      '// Generated by mlcl for @molecule/api-resource-article\nexport const useArticles = () => []\nexport const customHelper = () => 42\n',
    )
    await writeFile(
      urlEditedPath,
      "// Generated by mlcl for @molecule/api-resource-project\nexport const path = '/v2/projects'\n",
    )

    const removed = await removeResourceClientLint(project, 'app', [
      '@molecule/api-resource-tag',
      '@molecule/api-resource-article',
      '@molecule/api-resource-project',
    ])
    expect(removed.deletedFiles).toEqual([])
    expect(existsSync(bodyEditedPath)).toBe(true)
    expect(existsSync(extraExportPath)).toBe(true)
    expect(existsSync(urlEditedPath)).toBe(true)
    expect(await config()).toContain('const generatedResourceClients = []')
  })

  it('verifies legacy registrations without sha256 against planAppResourceModules and preserves hand edits', async () => {
    const registry = getRawRegistry()
    const since =
      registry.packages['@molecule/app-query-react'].decisionGuide!.resourceModules!.since
    await mkdir(join(project, 'api'), { recursive: true })
    await mkdir(join(project, 'app/src'), { recursive: true })
    await writeFile(
      join(project, 'api/package.json'),
      JSON.stringify({
        dependencies: {
          '@molecule/api-resource-article': '1.0.0',
          '@molecule/api-resource-project': '1.0.0',
        },
      }),
    )
    await writeFile(
      join(project, 'app/package.json'),
      JSON.stringify({
        dependencies: {
          '@molecule/app-http': '1.0.0',
          '@molecule/app-query-react': since,
        },
      }),
    )
    await writeFile(join(project, 'app/eslint.config.js'), TEMPLATE)

    const declared = await readDeclaredPackages(project)
    await writeAppResourceModule(project, registry, declared, '@molecule/api-resource-article')
    await writeAppResourceModule(project, registry, declared, '@molecule/api-resource-project')

    // Strip sha256 from eslint.config.js to simulate a legacy registration.
    const strippedConfig = (await config()).replace(/\n\s*"sha256":\s*"[^"]+",/g, '')
    await writeFile(join(project, 'app/eslint.config.js'), strippedConfig)

    // Hand-edit projects.ts body while leaving articles.ts untouched.
    const projectsPath = join(project, 'app/src/resources/projects.ts')
    const articlesPath = join(project, 'app/src/resources/articles.ts')
    await writeFile(
      projectsPath,
      (await readFile(projectsPath, 'utf8')).replace("path: '/projects'", "path: '/v2/projects'"),
    )

    const removed = await removeResourceClientLint(project, 'app', [
      '@molecule/api-resource-article',
      '@molecule/api-resource-project',
    ])
    expect(removed.deletedFiles).toEqual([articlesPath])
    expect(existsSync(articlesPath)).toBe(false)
    expect(existsSync(projectsPath)).toBe(true)
  })

  it('refuses absolute paths, parent traversal, symlinked directories, symlinked files, and symlinked eslint.config.js', async () => {
    const outside = await mkdtemp(join(tmpdir(), 'resource-client-outside-'))
    try {
      const victimAbs = join(outside, 'abs-victim.ts')
      const victimRel = join(project, 'outside-parent.ts')
      const victimDirFile = join(outside, 'dir-victim.ts')
      const victimSymFile = join(outside, 'file-victim.ts')
      const generatedBody =
        '// Generated by mlcl for @molecule/api-resource-tag\nexport const useTags = () => []\n'

      await writeFile(victimAbs, generatedBody)
      await writeFile(victimRel, generatedBody)
      await writeFile(victimDirFile, generatedBody)
      await writeFile(victimSymFile, generatedBody)

      await mkdir(join(project, 'app/src/real-resources'), { recursive: true })
      await symlink(outside, join(project, 'app/src/linked-dir'))
      await symlink(victimSymFile, join(project, 'app/src/real-resources/linked.ts'))

      const hostileRegistrations = [
        {
          args: ['--package', '@molecule/api-resource-tag'],
          clients: [
            { path: victimAbs, routes: [] },
            { path: '../outside-parent.ts', routes: [] },
            { path: 'src/../../outside-parent.ts', routes: [] },
            { path: 'src/linked-dir/dir-victim.ts', routes: [] },
            { path: 'src/real-resources/linked.ts', routes: [] },
          ],
          uncovered: [],
        },
      ]
      const hostileConfig = TEMPLATE.replace(
        BLOCK,
        `// BEGIN GENERATED RESOURCE CLIENTS\n// prettier-ignore\nconst generatedResourceClients = ${JSON.stringify(hostileRegistrations, null, 2)}\n// END GENERATED RESOURCE CLIENTS`,
      )
      await writeFile(join(project, 'app/eslint.config.js'), hostileConfig)

      const removed = await removeResourceClientLint(project, 'app', ['@molecule/api-resource-tag'])
      expect(removed.deletedFiles).toEqual([])
      expect(existsSync(victimAbs)).toBe(true)
      expect(existsSync(victimRel)).toBe(true)
      expect(existsSync(victimDirFile)).toBe(true)
      expect(existsSync(victimSymFile)).toBe(true)

      // Symlinked eslint.config.js pointing outside the workspace MUST be refused without reading/writing.
      const externalConfig = join(outside, 'external-eslint.config.js')
      await writeFile(externalConfig, hostileConfig)
      await rm(join(project, 'app/eslint.config.js'))
      await symlink(externalConfig, join(project, 'app/eslint.config.js'))

      const symlinkRemoved = await removeResourceClientLint(project, 'app', [
        '@molecule/api-resource-tag',
      ])
      expect(symlinkRemoved.modifiedFiles).toEqual([])
      expect(symlinkRemoved.deletedFiles).toEqual([])
      expect(await readFile(externalConfig, 'utf8')).toBe(hostileConfig)

      // writeResourceClientLint MUST also refuse writing through a symlinked eslint.config.js.
      await record()
      expect(await readFile(externalConfig, 'utf8')).toBe(hostileConfig)
    } finally {
      await rm(outside, { recursive: true, force: true })
    }
  })

  it('tracks _runtime.ts ownership digest, deletes unmodified _runtime.ts on last-client removal, and preserves customized or unrecognized _runtime.ts', async () => {
    const registry = getRawRegistry()
    const since =
      registry.packages['@molecule/app-query-react'].decisionGuide!.resourceModules!.since
    await mkdir(join(project, 'api'), { recursive: true })
    await mkdir(join(project, 'app/src'), { recursive: true })
    await writeFile(
      join(project, 'api/package.json'),
      JSON.stringify({
        dependencies: {
          '@molecule/api-resource-article': '1.0.0',
          '@molecule/api-resource-project': '1.0.0',
        },
      }),
    )
    await writeFile(
      join(project, 'app/package.json'),
      JSON.stringify({
        dependencies: {
          '@molecule/app-http': '1.0.0',
          '@molecule/app-query-react': since,
        },
      }),
    )
    await writeFile(join(project, 'app/eslint.config.js'), TEMPLATE)

    const declared = await readDeclaredPackages(project)
    await writeAppResourceModule(project, registry, declared, '@molecule/api-resource-article')
    await writeAppResourceModule(project, registry, declared, '@molecule/api-resource-project')

    const runtimePath = join(project, 'app/src/resources/_runtime.ts')
    const articlesPath = join(project, 'app/src/resources/articles.ts')
    const projectsPath = join(project, 'app/src/resources/projects.ts')
    expect(existsSync(runtimePath)).toBe(true)

    // Manifest records _runtime.ts framework, authMode, version, and sha256 digest.
    const cfg = await config()
    expect(cfg).toContain('"path": "src/resources/_runtime.ts"')
    expect(cfg).toContain('"framework": "react"')
    expect(cfg).toContain('"authMode": "public"')
    expect(cfg).toContain('"version": 1')

    // Removing one of two clients keeps _runtime.ts because the remaining client still imports it.
    const partial = await removeResourceClientLint(project, 'app', [
      '@molecule/api-resource-project',
    ])
    expect(partial.deletedFiles).toEqual([projectsPath])
    expect(existsSync(runtimePath)).toBe(true)

    // Customizing _runtime.ts (even keeping the Generated by mlcl header) protects it on last-client removal.
    const originalRuntime = await readFile(runtimePath, 'utf8')
    await writeFile(runtimePath, `${originalRuntime}\nexport const customRuntimeHelper = () => 1\n`)
    const customRemoved = await removeResourceClientLint(project, 'app', [
      '@molecule/api-resource-article',
    ])
    expect(customRemoved.deletedFiles).toEqual([articlesPath])
    expect(existsSync(articlesPath)).toBe(false)
    expect(existsSync(runtimePath)).toBe(true)

    // Re-generate cleanly with an unmodified _runtime.ts and confirm last-client removal deletes it.
    await rm(runtimePath)
    await writeAppResourceModule(project, registry, declared, '@molecule/api-resource-article')
    expect(existsSync(runtimePath)).toBe(true)
    const cleanRemoved = await removeResourceClientLint(project, 'app', [
      '@molecule/api-resource-article',
    ])
    expect(cleanRemoved.deletedFiles).toEqual([runtimePath, articlesPath])
    expect(existsSync(runtimePath)).toBe(false)
    expect(existsSync(articlesPath)).toBe(false)

    // Unrecognized _runtime.ts (no recorded runtime digest in manifest) MUST be preserved even with header comment.
    await writeAppResourceModule(project, registry, declared, '@molecule/api-resource-article')
    const withoutRuntimeRecord = (await config()).replace(
      /,\n\s*"runtime":\s*\{[\s\S]*?\n\s*\}/g,
      '',
    )
    await writeFile(join(project, 'app/eslint.config.js'), withoutRuntimeRecord)
    const unrecognizedRemoved = await removeResourceClientLint(project, 'app', [
      '@molecule/api-resource-article',
    ])
    expect(unrecognizedRemoved.deletedFiles).toEqual([articlesPath])
    expect(existsSync(runtimePath)).toBe(true)

    // Numbered managed runtimes (`_runtime.managed.2.ts`) MUST also be cleaned up on last-client
    // removal when untouched, while customized primary and slot-1 runtimes stay intact.
    const managedSlot1Path = join(project, 'app/src/resources/_runtime.managed.ts')
    const managedSlot2Path = join(project, 'app/src/resources/_runtime.managed.2.ts')
    await writeFile(runtimePath, '// custom primary\n')
    await writeFile(managedSlot1Path, '// custom managed slot 1\n')
    await writeAppResourceModule(project, registry, declared, '@molecule/api-resource-article')
    expect(existsSync(managedSlot2Path)).toBe(true)
    expect(await readFile(articlesPath, 'utf8')).toContain("from './_runtime.managed.2.js'")

    // Round-14 MEDIUM 6: A retained backtick dynamic import (`import(\`./_runtime.managed.2.js\`)`)
    // in a kept app source file (including Vue/Svelte SFC `<script>` blocks) MUST preserve the
    // referenced numbered managed runtime when removing the last generated resource client!
    await writeAppResourceModule(project, registry, declared, '@molecule/api-resource-article')
    expect(existsSync(managedSlot2Path)).toBe(true)
    const keeperPath = join(project, 'app/src/resources/loader.ts')
    await writeFile(
      keeperPath,
      'export const loadRuntime = () => import(`./_runtime.managed.2.js`)\n',
    )
    const retainedDynamic = await removeResourceClientLint(project, 'app', [
      '@molecule/api-resource-article',
    ])
    expect(retainedDynamic.deletedFiles).toEqual([articlesPath])
    expect(existsSync(managedSlot2Path)).toBe(true)
    await rm(keeperPath)

    // Also verify SFC `<script lang="ts">` backtick dynamic import protects the runtime.
    await writeAppResourceModule(project, registry, declared, '@molecule/api-resource-article')
    const sfcKeeperPath = join(project, 'app/src/resources/Loader.svelte')
    await writeFile(
      sfcKeeperPath,
      '<script lang="ts">\n  export const loadRuntime = () => import(`./_runtime.managed.2.js`)\n</script>\n<div />\n',
    )
    const retainedSfc = await removeResourceClientLint(project, 'app', [
      '@molecule/api-resource-article',
    ])
    expect(retainedSfc.deletedFiles).toEqual([articlesPath])
    expect(existsSync(managedSlot2Path)).toBe(true)
    await rm(sfcKeeperPath)

    // Round-15 MEDIUM 3: TypeScript `import('...')` type nodes, `import x = require('...')`
    // assignments, and Svelte template markup dynamic imports MUST protect referenced clients
    // and numbered managed runtimes from deletion.
    await writeAppResourceModule(project, registry, declared, '@molecule/api-resource-article')
    const importTypeKeeperPath = join(project, 'app/src/resources/types-ref.ts')
    await writeFile(
      importTypeKeeperPath,
      "export type KeptPage = import('./_runtime.managed.2.js').PageResult<unknown>\n",
    )
    const retainedImportType = await removeResourceClientLint(project, 'app', [
      '@molecule/api-resource-article',
    ])
    expect(retainedImportType.deletedFiles).toEqual([articlesPath])
    expect(existsSync(managedSlot2Path)).toBe(true)
    await rm(importTypeKeeperPath)

    await writeAppResourceModule(project, registry, declared, '@molecule/api-resource-article')
    const importEqualsKeeperPath = join(project, 'app/src/resources/cjs-ref.ts')
    await writeFile(
      importEqualsKeeperPath,
      "import rt = require('./_runtime.managed.2.js')\nexport const ref = rt\n",
    )
    const retainedImportEquals = await removeResourceClientLint(project, 'app', [
      '@molecule/api-resource-article',
    ])
    expect(retainedImportEquals.deletedFiles).toEqual([articlesPath])
    expect(existsSync(managedSlot2Path)).toBe(true)
    await rm(importEqualsKeeperPath)

    await writeAppResourceModule(project, registry, declared, '@molecule/api-resource-article')
    const svelteMarkupKeeperPath = join(project, 'app/src/resources/MarkupLoader.svelte')
    await writeFile(
      svelteMarkupKeeperPath,
      "<button on:click={() => import('./_runtime.managed.2.js')}>Load</button>\n{#await import('./articles.js') then mod}\n  <span>{Boolean(mod)}</span>\n{/await}\n",
    )
    const retainedSvelteMarkup = await removeResourceClientLint(project, 'app', [
      '@molecule/api-resource-article',
    ])
    expect(retainedSvelteMarkup.deletedFiles).toEqual([])
    expect(existsSync(articlesPath)).toBe(true)
    expect(existsSync(managedSlot2Path)).toBe(true)
    await rm(svelteMarkupKeeperPath)

    // Round-16 MEDIUM 2: Vue template `@click` and `:load` directive dynamic imports MUST
    // protect both the referenced client and numbered managed runtime from deletion!
    await writeAppResourceModule(project, registry, declared, '@molecule/api-resource-article')
    const vueMarkupKeeperPath = join(project, 'app/src/resources/MarkupLoader.vue')
    await writeFile(
      vueMarkupKeeperPath,
      [
        '<template>',
        '  <button @click="() => import(\'./_runtime.managed.2.js\')">Load</button>',
        '  <Widget :load="() => import(\'./articles.js\')" />',
        '</template>',
        '',
      ].join('\n'),
    )
    const retainedVueMarkup = await removeResourceClientLint(project, 'app', [
      '@molecule/api-resource-article',
    ])
    expect(retainedVueMarkup.deletedFiles).toEqual([])
    expect(existsSync(articlesPath)).toBe(true)
    expect(existsSync(managedSlot2Path)).toBe(true)
    await rm(vueMarkupKeeperPath)

    // Round-17 HIGH 3: Vue dynamic directives with modifiers (`@[evt].once`, `:[attr].prop`)
    // MUST also protect both referenced clients and numbered managed runtimes from deletion!
    await writeAppResourceModule(project, registry, declared, '@molecule/api-resource-article')
    const vueDynamicModifierPath = join(project, 'app/src/resources/DynamicModifier.vue')
    await writeFile(
      vueDynamicModifierPath,
      [
        '<template>',
        '  <button @[evt].once="() => import(\'./articles.js\')">Load</button>',
        '  <Widget :[attr].prop="() => import(\'./_runtime.managed.2.js\')" />',
        '</template>',
        '',
      ].join('\n'),
    )
    const retainedDynamicModifier = await removeResourceClientLint(project, 'app', [
      '@molecule/api-resource-article',
    ])
    expect(retainedDynamicModifier.deletedFiles).toEqual([])
    expect(existsSync(articlesPath)).toBe(true)
    expect(existsSync(managedSlot2Path)).toBe(true)
    await rm(vueDynamicModifierPath)

    // Round-18 HIGH 3: Vue dynamic directives with nested brackets (`@[events[0]].once`,
    // `:[map['k'][0]].prop`) MUST protect both referenced clients and numbered managed runtimes!
    await writeAppResourceModule(project, registry, declared, '@molecule/api-resource-article')
    const vueNestedBracketPath = join(project, 'app/src/resources/NestedBracket.vue')
    await writeFile(
      vueNestedBracketPath,
      [
        '<template>',
        '  <button @[events[0]].once="() => import(\'./articles.js\')">Load</button>',
        "  <Widget :[map['k'][0]].prop=\"() => import('./_runtime.managed.2.js')\" />",
        '</template>',
        '',
      ].join('\n'),
    )
    const retainedNestedBracket = await removeResourceClientLint(project, 'app', [
      '@molecule/api-resource-article',
    ])
    expect(retainedNestedBracket.deletedFiles).toEqual([])
    expect(existsSync(articlesPath)).toBe(true)
    expect(existsSync(managedSlot2Path)).toBe(true)
    await rm(vueNestedBracketPath)

    // Round-19 HIGH 2: Vue `<template>{{ a < b / c }}</template>` (and stray `/` inside tags)
    // MUST terminate immediately without hanging in `scanVueDirectiveAttributes`!
    await writeAppResourceModule(project, registry, declared, '@molecule/api-resource-article')
    const vueComparisonPath = join(project, 'app/src/resources/ComparisonExpr.vue')
    await writeFile(vueComparisonPath, '<template>{{ a < b / c }}<div a / b>ok</div></template>\n')
    const comparisonRemoval = await removeResourceClientLint(project, 'app', [
      '@molecule/api-resource-article',
    ])
    expect(comparisonRemoval.deletedFiles.sort()).toEqual([managedSlot2Path, articlesPath].sort())
    await rm(vueComparisonPath)

    // Round-19 HIGH 3: HTML entities inside Vue directive values (`&quot;`, `&#39;`, `&#x22;`)
    // MUST be decoded before AST target scanning so referenced clients and runtimes are kept!
    await writeAppResourceModule(project, registry, declared, '@molecule/api-resource-article')
    const vueHtmlEntitiesPath = join(project, 'app/src/resources/EntityLoader.vue')
    await writeFile(
      vueHtmlEntitiesPath,
      [
        '<template>',
        '  <button @click="() => import(&quot;./articles.js&quot;)">Load</button>',
        '  <Widget :load="() => import(&#39;./_runtime.managed.2.js&#39;)" />',
        '</template>',
        '',
      ].join('\n'),
    )
    const retainedEntities = await removeResourceClientLint(project, 'app', [
      '@molecule/api-resource-article',
    ])
    expect(retainedEntities.deletedFiles).toEqual([])
    expect(existsSync(articlesPath)).toBe(true)
    expect(existsSync(managedSlot2Path)).toBe(true)
    await rm(vueHtmlEntitiesPath)

    // Round-20 HIGH 2: Vue 3 `.prop` shorthand bindings (`.loader="..."`, `.[events[0]].camel="..."`)
    // MUST protect referenced clients and numbered managed runtimes from deletion!
    await writeAppResourceModule(project, registry, declared, '@molecule/api-resource-article')
    const vueDotPropPath = join(project, 'app/src/resources/DotPropLoader.vue')
    await writeFile(
      vueDotPropPath,
      [
        '<template>',
        '  <Widget .loader="() => import(\'./articles.js\')" />',
        '  <Widget .[events[0]].camel="() => import(\'./_runtime.managed.2.js\')" />',
        '</template>',
        '',
      ].join('\n'),
    )
    const retainedDotProp = await removeResourceClientLint(project, 'app', [
      '@molecule/api-resource-article',
    ])
    expect(retainedDotProp.deletedFiles).toEqual([])
    expect(existsSync(articlesPath)).toBe(true)
    expect(existsSync(managedSlot2Path)).toBe(true)
    await rm(vueDotPropPath)

    // Round-21 HIGH 3: Vue 3 `#slot` shorthand directives (`#default="{ load = () => import('./articles.js') }"`,
    // `#[slotName]="{ a, fn: load = () => import('./_runtime.managed.2.js') }"`) MUST protect
    // referenced clients and numbered managed runtimes from deletion!
    await writeAppResourceModule(project, registry, declared, '@molecule/api-resource-article')
    const vueSlotShorthandPath = join(project, 'app/src/resources/SlotShorthandLoader.vue')
    await writeFile(
      vueSlotShorthandPath,
      [
        '<template>',
        '  <Widget #default="{ load = () => import(\'./articles.js\') }">',
        '    <span>{{ load }}</span>',
        '  </Widget>',
        '  <Widget #[slotName]="{ a, fn: load = () => import(\'./_runtime.managed.2.js\') }">',
        '    <span>{{ a }}{{ load }}</span>',
        '  </Widget>',
        '</template>',
        '',
      ].join('\n'),
    )
    const retainedSlotShorthand = await removeResourceClientLint(project, 'app', [
      '@molecule/api-resource-article',
    ])
    expect(retainedSlotShorthand.deletedFiles).toEqual([])
    expect(existsSync(articlesPath)).toBe(true)
    expect(existsSync(managedSlot2Path)).toBe(true)
    await rm(vueSlotShorthandPath)

    // Round-22 HIGH 4: Parenthesized / type-asserted dynamic `import(('./articles.js'))` inside
    // Vue slots MUST unwrap cleanly and protect both `articles.ts` and `_runtime.managed.2.ts`!
    await writeAppResourceModule(project, registry, declared, '@molecule/api-resource-article')
    const vueParenSlotPath = join(project, 'app/src/resources/ParenSlotLoader.vue')
    await writeFile(
      vueParenSlotPath,
      [
        '<template>',
        '  <Widget #default="{ load = () => import((\'./articles.js\')) }">',
        '    <span>{{ load }}</span>',
        '  </Widget>',
        '  <Widget #extra="{ rt = () => import((\'./_runtime.managed.2.js\' as const)) }">',
        '    <span>{{ rt }}</span>',
        '  </Widget>',
        '</template>',
        '',
      ].join('\n'),
    )
    const retainedParenSlot = await removeResourceClientLint(project, 'app', [
      '@molecule/api-resource-article',
    ])
    expect(retainedParenSlot.deletedFiles).toEqual([])
    expect(existsSync(articlesPath)).toBe(true)
    expect(existsSync(managedSlot2Path)).toBe(true)
    await rm(vueParenSlotPath)

    // Round-23 MEDIUM 2: Vite query/hash suffixes (`./articles.ts?raw`, `./_runtime.managed.2.ts?url`,
    // `@/resources/articles.ts?inline#section`) MUST resolve to the underlying client/runtime and
    // protect both files from deletion!
    await writeAppResourceModule(project, registry, declared, '@molecule/api-resource-article')
    const vueViteQueryPath = join(project, 'app/src/resources/ViteQueryLoader.vue')
    await writeFile(
      vueViteQueryPath,
      [
        '<script setup lang="ts">',
        "import rawArticles from './articles.ts?raw'",
        "import managedUrl from './_runtime.managed.2.ts?url#fragment'",
        'void rawArticles',
        'void managedUrl',
        '</script>',
        '<template><div>loaded</div></template>',
        '',
      ].join('\n'),
    )
    const retainedViteQuery = await removeResourceClientLint(project, 'app', [
      '@molecule/api-resource-article',
    ])
    expect(retainedViteQuery.deletedFiles).toEqual([])
    expect(existsSync(articlesPath)).toBe(true)
    expect(existsSync(managedSlot2Path)).toBe(true)
    await rm(vueViteQueryPath)

    // Round-24 HIGH 2: Root-relative Vite `/src/resources/articles.ts?raw` imports in a retained
    // Vue component MUST resolve against the app root and protect both client and managed runtime!
    await writeAppResourceModule(project, registry, declared, '@molecule/api-resource-article')
    const vueRootRelPath = join(project, 'app/src/Keep.vue')
    await writeFile(
      vueRootRelPath,
      [
        '<script setup lang="ts">',
        "import rawArticles from '/src/resources/articles.ts?raw'",
        "import rawRuntime from '/src/resources/_runtime.managed.2.ts?url'",
        'void rawArticles',
        'void rawRuntime',
        '</script>',
        '<template><div>keep</div></template>',
        '',
      ].join('\n'),
    )
    const retainedRootRel = await removeResourceClientLint(project, 'app', [
      '@molecule/api-resource-article',
    ])
    expect(retainedRootRel.deletedFiles).toEqual([])
    expect(existsSync(articlesPath)).toBe(true)
    expect(existsSync(managedSlot2Path)).toBe(true)
    await rm(vueRootRelPath)

    // Round-25 HIGH 3: Vue `<script setup lang="tsx">` containing JSX with a dynamic import
    // (`<div>{renderPreview(import('/src/resources/articles.ts?raw'))}</div>`) MUST parse with
    // `ScriptKind.TSX` and protect both `articles.ts` and `_runtime.managed.2.ts`!
    await writeAppResourceModule(project, registry, declared, '@molecule/api-resource-article')
    const vueTsxScriptPath = join(project, 'app/src/KeepTsx.vue')
    await writeFile(
      vueTsxScriptPath,
      [
        '<script setup lang="tsx">',
        'declare function renderPreview(p: unknown): unknown',
        "export const Preview = () => <div>{renderPreview(import('/src/resources/articles.ts?raw'))}{renderPreview(import('./resources/_runtime.managed.2.ts?url'))}</div>",
        '</script>',
        '<template><Preview /></template>',
        '',
      ].join('\n'),
    )
    const retainedTsxScript = await removeResourceClientLint(project, 'app', [
      '@molecule/api-resource-article',
    ])
    expect(retainedTsxScript.deletedFiles).toEqual([])
    expect(existsSync(articlesPath)).toBe(true)
    expect(existsSync(managedSlot2Path)).toBe(true)
    await rm(vueTsxScriptPath)

    // Round-26 HIGH 4: Vue `<script setup generic="T extends Record<string, unknown>" lang="tsx">`
    // contains `>` inside the quoted `generic` attribute and MUST NOT truncate the opening tag or
    // miss `lang="tsx"` and JSX dynamic imports!
    await writeAppResourceModule(project, registry, declared, '@molecule/api-resource-article')
    const vueGenericTsxPath = join(project, 'app/src/KeepGenericTsx.vue')
    await writeFile(
      vueGenericTsxPath,
      [
        '<script setup generic="T extends Record<string, unknown>" lang="tsx">',
        'declare function renderPreview(p: unknown): unknown',
        "export const Preview = () => <div>{renderPreview(import('/src/resources/articles.ts?raw'))}{renderPreview(import('./resources/_runtime.managed.2.ts?url'))}</div>",
        '</script>',
        '<template><Preview /></template>',
        '',
      ].join('\n'),
    )
    const retainedGenericTsx = await removeResourceClientLint(project, 'app', [
      '@molecule/api-resource-article',
    ])
    expect(retainedGenericTsx.deletedFiles).toEqual([])
    expect(existsSync(articlesPath)).toBe(true)
    expect(existsSync(managedSlot2Path)).toBe(true)
    await rm(vueGenericTsxPath)

    // Round-27 HIGH 1: Unicode characters whose `.toLowerCase()` expands length (e.g. `\u0130`
    // Turkish capital dotted I) before `<script setup>` MUST NOT shift slice offsets or lose imports!
    await writeAppResourceModule(project, registry, declared, '@molecule/api-resource-article')
    const vueUnicodePath = join(project, 'app/src/KeepUnicode.vue')
    await writeFile(
      vueUnicodePath,
      [
        `<template><div>\u0130stanbul</div></template>`,
        '<script setup lang="ts">',
        "import './resources/articles.js'",
        "import './resources/_runtime.managed.2.js'",
        '</script>',
        '',
      ].join('\n'),
    )
    const retainedUnicode = await removeResourceClientLint(project, 'app', [
      '@molecule/api-resource-article',
    ])
    expect(retainedUnicode.deletedFiles).toEqual([])
    expect(existsSync(articlesPath)).toBe(true)
    expect(existsSync(managedSlot2Path)).toBe(true)
    await rm(vueUnicodePath)

    // Once no kept file references `_runtime.managed.2.ts`, last-client removal cleans it up cleanly.
    await writeAppResourceModule(project, registry, declared, '@molecule/api-resource-article')
    const numberedRemoved = await removeResourceClientLint(project, 'app', [
      '@molecule/api-resource-article',
    ])
    expect(numberedRemoved.deletedFiles.sort()).toEqual([managedSlot2Path, articlesPath].sort())
    expect(existsSync(managedSlot2Path)).toBe(false)
    expect(existsSync(articlesPath)).toBe(false)
    expect(existsSync(runtimePath)).toBe(true)
    expect(existsSync(managedSlot1Path)).toBe(true)
  })
})
