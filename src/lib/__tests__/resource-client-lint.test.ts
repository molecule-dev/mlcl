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
})
