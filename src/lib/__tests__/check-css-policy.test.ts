// @vitest-environment node
import { execFileSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { analyzeAppCssPolicy, findHardcodedCssColor, parseCssNodes } from '../check-css-policy.js'
import { runStaticQualityChecks } from '../check-quality.js'

const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')
const tempDirs: string[] = []

function makeWorkspace(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'mlcl-css-policy-'))
  tempDirs.push(dir)
  for (const [rel, content] of Object.entries(files)) {
    const full = join(dir, rel)
    mkdirSync(full.slice(0, full.lastIndexOf('/')), { recursive: true })
    writeFileSync(full, content)
  }
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()
    if (dir) rmSync(dir, { recursive: true, force: true })
  }
})

describe('check-css-policy: Astra Section 10.3 negative controls (MUST REJECT)', () => {
  it('rejects a large authored component stylesheet (>150 lines)', () => {
    const largeCss = Array.from(
      { length: 60 },
      (_, i) => `.card-${i} {\n  display: flex;\n  padding: 12px;\n}\n`,
    ).join('')
    const res = analyzeAppCssPolicy({
      files: [
        {
          relPath: 'pages/Blog.css',
          filePath: 'app/src/pages/Blog.css',
          content: largeCss,
        },
      ],
    })
    expect(res.diagnostics.some((d) => d.code === 'large-custom-stylesheet')).toBe(true)
    expect(res.diagnostics[0]!.message).toContain('Large custom stylesheet')
    expect(res.diagnostics[0]!.message).toContain('@molecule/app-ui-react')
    expect(res.diagnostics[0]!.message).toContain('getClassMap()')
  })

  it('rejects 6 split small stylesheets containing unsupported custom component selectors', () => {
    const files = ['header', 'hero', 'cards', 'sidebar', 'modal', 'footer'].map((part) => ({
      relPath: `styles/${part}.css`,
      filePath: `app/src/styles/${part}.css`,
      content: `.${part}-box {\n  display: grid;\n  gap: 1rem;\n}\n.${part}-title {\n  font-weight: 700;\n}\n`,
    }))
    const res = analyzeAppCssPolicy({ files })
    expect(res.summary.unauthorizedFiles).toBe(6)
    expect(res.summary.unauthorizedRules).toBe(12)
    expect(res.diagnostics.some((d) => d.code === 'split-custom-stylesheets')).toBe(true)
    const agg = res.diagnostics.find((d) => d.code === 'split-custom-stylesheets')!
    expect(agg.message).toContain('6 stylesheets')
    expect(agg.message).toContain('12 custom rule(s)')
  })

  it('rejects custom component selectors smuggled into index.css', () => {
    const indexCss = [
      "@import 'tailwindcss';",
      "@import '@molecule/app-ui-tailwind/base.css';",
      '',
      '.article-card {',
      '  display: flex;',
      '  gap: 1rem;',
      '}',
      '.article-card:hover {',
      '  opacity: 0.9;',
      '}',
    ].join('\n')
    const res = analyzeAppCssPolicy({
      files: [{ relPath: 'index.css', filePath: 'app/src/index.css', content: indexCss }],
    })
    expect(res.diagnostics).toHaveLength(1)
    expect(res.diagnostics[0]!.code).toBe('custom-selector')
    expect(res.diagnostics[0]!.line).toBe(4)
    expect(res.diagnostics[0]!.message).toContain("'.article-card'")
    expect(res.diagnostics[0]!.message).toContain('@utility')
    expect(res.diagnostics[0]!.message).toContain('cm.appStyle()')
  })

  it('rejects custom component selectors smuggled into theme.css', () => {
    const themeCss = [
      ':root {',
      '  --color-primary: #1565c0;',
      '}',
      "[data-mol-mode='dark'] {",
      '  --color-primary: #42a5f5;',
      '}',
      '.hero-panel {',
      '  display: grid;',
      '  padding: 2rem;',
      '}',
    ].join('\n')
    const res = analyzeAppCssPolicy({
      files: [{ relPath: 'theme.css', filePath: 'app/src/theme.css', content: themeCss }],
    })
    expect(res.diagnostics).toHaveLength(1)
    expect(res.diagnostics[0]!.code).toBe('custom-selector')
    expect(res.diagnostics[0]!.line).toBe(7)
    expect(res.diagnostics[0]!.message).toContain("'.hero-panel'")
  })

  it('rejects custom component selectors hidden inside nested @media, @supports, @layer, :where(), CSS nesting, or @utility (including nested #id and hardcoded colors)', () => {
    const nestedCss = [
      '@media (min-width: 768px) {',
      '  @layer components {',
      '    .feed-grid {',
      '      display: grid;',
      '    }',
      '  }',
      '}',
      '@supports (display: grid) {',
      '  .supports-card {',
      '    display: grid;',
      '  }',
      '}',
      'main {',
      '  .nested-item {',
      '    padding: 8px;',
      '  }',
      '}',
      ':where(.disguised-card) {',
      '  display: block;',
      '}',
      '[data-page-layout="split"] {',
      '  display: flex;',
      '}',
      '@utility sneaky-wrapper {',
      '  .smuggled-inside-utility {',
      '    padding: 1rem;',
      '    color: #ff0000;',
      '  }',
      '  #smuggled-id-inside-utility {',
      '    padding: 0.5rem;',
      '  }',
      '}',
    ].join('\n')
    const res = analyzeAppCssPolicy({
      files: [{ relPath: 'index.css', filePath: 'app/src/index.css', content: nestedCss }],
    })
    expect(res.summary.unauthorizedRules).toBe(7)
    expect(res.diagnostics.some((d) => d.code === 'custom-selector' && d.line === 3)).toBe(true)
    expect(res.diagnostics.some((d) => d.code === 'hardcoded-color' && d.line === 27)).toBe(true)
  })

  it('rejects custom component attribute selectors like [data-card]{display:grid} consistently across entry, separate, and @media stylesheets', () => {
    const inIndex = analyzeAppCssPolicy({
      files: [
        {
          relPath: 'index.css',
          filePath: 'app/src/index.css',
          content: "@import 'tailwindcss';\n[data-card]{display:grid}\n",
        },
      ],
    })
    expect(inIndex.diagnostics.some((d) => d.code === 'custom-selector' && d.line === 2)).toBe(true)

    const inSeparate = analyzeAppCssPolicy({
      files: [
        {
          relPath: 'styles/cards.css',
          filePath: 'app/src/styles/cards.css',
          content: '[data-card]{display:grid}\n',
        },
      ],
    })
    expect(inSeparate.diagnostics.some((d) => d.code === 'custom-selector' && d.line === 1)).toBe(
      true,
    )

    const inMedia = analyzeAppCssPolicy({
      files: [
        {
          relPath: 'index.css',
          filePath: 'app/src/index.css',
          content: '@media (min-width: 640px) {\n  [data-card]{display:grid}\n}\n',
        },
      ],
    })
    expect(inMedia.diagnostics.some((d) => d.code === 'custom-selector' && d.line === 2)).toBe(true)
  })

  it('rejects element-only multi-rule custom page stylesheets outside index.css/theme.css/@layer base', () => {
    const res = analyzeAppCssPolicy({
      files: [
        {
          relPath: 'pages/Home.css',
          filePath: 'app/src/pages/Home.css',
          content: 'main { display: grid; gap: 1rem; }\nsection { padding: 2rem; }\n',
        },
      ],
    })
    expect(res.diagnostics.some((d) => d.code === 'custom-selector')).toBe(true)
  })

  it('rejects a renamed generated-foo.css file without generator provenance (even with fake AUTO-GENERATED comment)', () => {
    const fakeGenerated = [
      '/* AUTO-GENERATED */',
      '.editorial-hero {',
      '  display: flex;',
      '  padding: 2rem;',
      '}',
    ].join('\n')
    const res = analyzeAppCssPolicy({
      files: [
        {
          relPath: 'styles/generated-foo.css',
          filePath: 'app/src/styles/generated-foo.css',
          content: fakeGenerated,
        },
      ],
      hasGeneratedVisualClassMap: false,
    })
    expect(res.diagnostics.some((d) => d.code === 'custom-selector')).toBe(true)

    // Even if hasGeneratedVisualClassMap is true, arbitrary custom selectors in a fake generated file are still rejected.
    const resWithFlag = analyzeAppCssPolicy({
      files: [
        {
          relPath: 'styles/generated-foo.css',
          filePath: 'app/src/styles/generated-foo.css',
          content: fakeGenerated,
        },
      ],
      hasGeneratedVisualClassMap: true,
    })
    expect(resWithFlag.diagnostics.some((d) => d.code === 'custom-selector')).toBe(true)
  })

  it('rejects unverified supplied-styles/ files when index.css does not import ./supplied-styles/entry.css', () => {
    const res = analyzeAppCssPolicy({
      files: [
        {
          relPath: 'index.css',
          filePath: 'app/src/index.css',
          content: "@import 'tailwindcss';\n",
        },
        {
          relPath: 'supplied-styles/bypass.css',
          filePath: 'app/src/supplied-styles/bypass.css',
          content: '.bypass-card { display: flex; background: #ffffff; }\n',
        },
      ],
    })
    expect(res.diagnostics.some((d) => d.code === 'custom-selector')).toBe(true)
    expect(res.diagnostics.some((d) => d.code === 'hardcoded-color')).toBe(true)
  })

  it('rejects hardcoded raw RGB/hex colors outside approved :root/dark-mode theme variable declarations', () => {
    const res = analyzeAppCssPolicy({
      files: [
        {
          relPath: 'index.css',
          filePath: 'app/src/index.css',
          content: 'body {\n  background: #ffffff;\n  color: rgba(15, 23, 42, 0.9);\n}\n',
        },
      ],
    })
    expect(res.diagnostics).toHaveLength(1)
    expect(res.diagnostics[0]!.code).toBe('hardcoded-color')
    expect(res.diagnostics[0]!.line).toBe(2)
    expect(res.diagnostics[0]!.message).toContain('Custom stylesheet hardcodes raw RGB/hex')
  })
})

describe('check-css-policy: Astra Section 10.3 positive controls (MUST PASS)', () => {
  it('passes theme.css light/dark variables and @theme palette blocks', () => {
    const res = analyzeAppCssPolicy({
      files: [
        {
          relPath: 'index.css',
          filePath: 'app/src/index.css',
          content: [
            "@import 'tailwindcss';",
            '@plugin "@tailwindcss/typography";',
            "@source '../../node_modules/@molecule/app-ui-tailwind/dist';",
            "@import '@molecule/app-ui-tailwind/base.css';",
            '@custom-variant dark (&:where(.dark, .dark *));',
            '@theme {',
            '  --color-accent: #1565c0;',
            '}',
            '@font-face {',
            "  font-family: 'BrandSans';",
            "  src: url('./fonts/brand.woff2') format('woff2');",
            '}',
            '@keyframes fade-in {',
            '  from { opacity: 0; }',
            '  to { opacity: 1; }',
            '}',
          ].join('\n'),
        },
        {
          relPath: 'theme.css',
          filePath: 'app/src/theme.css',
          content: [
            ':root {',
            '  --color-primary: #1565c0;',
            '  --color-background: #faf9f6;',
            '  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.05);',
            '}',
            "[data-mol-mode='dark'] {",
            '  --color-primary: #42a5f5;',
            '  --color-background: #0d0d0d;',
            '}',
            "[data-theme='dark'], .dark {",
            '  --color-surface: #18181b;',
            '}',
          ].join('\n'),
        },
      ],
    })
    expect(res.diagnostics).toEqual([])
  })

  it('passes starter reset definitions (index.css.tpl and index-tailwind.css.tpl)', () => {
    const baseReset = readFileSync(join(MLCL_ROOT, 'templates/app/shared/index.css.tpl'), 'utf8')
    const tailwindEntry = readFileSync(
      join(MLCL_ROOT, 'templates/app/shared/index-tailwind.css.tpl'),
      'utf8',
    )
      .replace('{{TAILWIND_CSS_IMPORTS}}', "@import 'tailwindcss';")
      .replaceAll('{{NM_PREFIX}}', '../..')
      .replaceAll('{{FRAMEWORK}}', 'react')
      .replace('{{EXTRA_UI_SOURCE_SCANS}}', '')

    expect(
      analyzeAppCssPolicy({
        files: [{ relPath: 'index.css', filePath: 'app/src/index.css', content: baseReset }],
      }).diagnostics,
    ).toEqual([])

    expect(
      analyzeAppCssPolicy({
        files: [{ relPath: 'index.css', filePath: 'app/src/index.css', content: tailwindEntry }],
      }).diagnostics,
    ).toEqual([])
  })

  it('allows #root mount resets, var(--bg, #ffffff) fallbacks, and color-scheme in dark-mode token blocks while still catching raw colors outside var()', () => {
    const cleanRes = analyzeAppCssPolicy({
      files: [
        {
          relPath: 'index.css',
          filePath: 'app/src/index.css',
          content: [
            "@import 'tailwindcss';",
            'html, body, #root {',
            '  min-height: 100%;',
            '  background-color: var(--bg, #ffffff);',
            '  color: var(--fg, #111827);',
            '}',
            '@media (prefers-reduced-motion: reduce) {',
            '  * {',
            '    scroll-behavior: auto;',
            '  }',
            '}',
          ].join('\n'),
        },
        {
          relPath: 'theme.css',
          filePath: 'app/src/theme.css',
          content: [
            ':root {',
            '  color-scheme: light;',
            '  --bg: #ffffff;',
            '}',
            "[data-mol-mode='dark'], .dark {",
            '  color-scheme: dark;',
            '  --bg: #0f172a;',
            '}',
          ].join('\n'),
        },
      ],
    })
    expect(cleanRes.diagnostics).toEqual([])

    // Raw color outside var() in the same declaration is still caught, and unclosed var( cannot mask hex colors.
    expect(findHardcodedCssColor('var(--bg, #ffffff)')).toBeNull()
    expect(findHardcodedCssColor('linear-gradient(var(--a, #ffffff), #000000)')).toBe('#000000')
    expect(findHardcodedCssColor('var(--unclosed, #ff0000')).toBe('#ff0000')
  })

  it('passes typed application utilities (@utility) including radial glows and & child combinators', () => {
    const res = analyzeAppCssPolicy({
      files: [
        {
          relPath: 'index.css',
          filePath: 'app/src/index.css',
          content: [
            "@import 'tailwindcss';",
            "@import '@molecule/app-ui-tailwind/base.css';",
            '@utility hero-radial-glow {',
            '  background-image: radial-gradient(circle at 30% 20%, rgba(255, 255, 255, 0.12), transparent 60%);',
            '}',
            '@utility footer-first-link-gap {',
            '  & > a:first-child {',
            '    margin-right: calc(var(--spacing) * 4);',
            '  }',
            '}',
          ].join('\n'),
        },
      ],
    })
    expect(res.diagnostics).toEqual([])
  })

  it('passes verified supplied-styles/entry.css with relative assets and imported partials', () => {
    const res = analyzeAppCssPolicy({
      files: [
        {
          relPath: 'index.css',
          filePath: 'app/src/index.css',
          content: [
            "@import 'tailwindcss';",
            '/* Put supplied CSS in ./supplied-styles/entry.css, beside its relative assets. */',
            "@import './supplied-styles/entry.css';",
          ].join('\n'),
        },
        {
          relPath: 'supplied-styles/entry.css',
          filePath: 'app/src/supplied-styles/entry.css',
          content:
            "@import './tokens.css';\n.brand-banner { background-image: url('./banner.webp'); color: #111111; }\n",
        },
        {
          relPath: 'supplied-styles/tokens.css',
          filePath: 'app/src/supplied-styles/tokens.css',
          content: '.brand-chip { border: 1px solid #d4d4d4; }\n',
        },
      ],
    })
    expect(res.diagnostics).toEqual([])
  })

  it('passes verified generated-visual-tokens.css with generator provenance', () => {
    const blogTokens = readFileSync(
      join(MLCL_ROOT, 'templates/apps/blog/app/src/styles/generated-visual-tokens.css'),
      'utf8',
    )
    const res = analyzeAppCssPolicy({
      files: [
        {
          relPath: 'index.css',
          filePath: 'app/src/index.css',
          content: '@source "../generatedVisualClassMap.ts";\n',
        },
        {
          relPath: 'styles/generated-visual-tokens.css',
          filePath: 'app/src/styles/generated-visual-tokens.css',
          content: blogTokens,
        },
      ],
      hasGeneratedVisualClassMap: true,
    })
    expect(res.diagnostics).toEqual([])
  })

  it('skips ClassMap CSS policy for static HTML sites (isStatic: true)', () => {
    const res = analyzeAppCssPolicy({
      isStatic: true,
      files: [
        {
          relPath: 'site.css',
          filePath: 'public/site.css',
          content: '.post-header { background: #fff; color: #111; }\n',
        },
      ],
    })
    expect(res.diagnostics).toEqual([])
  })

  it('preserves baseline template styling while catching newly added custom selectors in the same file', () => {
    const baseline = readFileSync(
      join(MLCL_ROOT, 'templates/apps/mind-mapping/app/src/theme.css'),
      'utf8',
    )
    // Editing only a theme variable keeps all baseline rules passing with 0 errors.
    const validEdit = baseline.replace('--color-primary: #4060ec;', '--color-primary: #0f766e;')
    expect(
      analyzeAppCssPolicy({
        files: [
          {
            relPath: 'theme.css',
            filePath: 'app/src/theme.css',
            content: validEdit,
            baselineContent: baseline,
          },
        ],
      }).diagnostics,
    ).toEqual([])

    // Adding a NEW custom component selector on top of the baseline IS rejected!
    const badEdit = `${validEdit}\n.my-new-panel {\n  display: flex;\n  background: #ffffff;\n}\n`
    const badRes = analyzeAppCssPolicy({
      files: [
        {
          relPath: 'theme.css',
          filePath: 'app/src/theme.css',
          content: badEdit,
          baselineContent: baseline,
        },
      ],
    })
    expect(badRes.diagnostics.some((d) => d.code === 'custom-selector')).toBe(true)
    expect(badRes.diagnostics.some((d) => d.code === 'hardcoded-color')).toBe(true)
    expect(badRes.diagnostics.find((d) => d.code === 'custom-selector')!.message).toContain(
      "'.my-new-panel'",
    )
  })

  it('preserves unrelated legacy styling outside changed scope (inScope: false)', () => {
    const res = analyzeAppCssPolicy({
      files: [
        {
          relPath: 'legacy.css',
          filePath: 'app/src/legacy.css',
          content: '.legacy-card { background: #ffffff; padding: 16px; }\n',
          inScope: false,
        },
        {
          relPath: 'theme.css',
          filePath: 'app/src/theme.css',
          content: ':root { --color-primary: #1565c0; }\n',
          inScope: true,
        },
      ],
    })
    expect(res.diagnostics).toEqual([])
  })

  it('produces zero false positives across all flagship templates in mlcl/templates/apps/', () => {
    const appsDir = join(MLCL_ROOT, 'templates/apps')
    const walkCss = (dir: string): string[] => {
      if (!existsSync(dir)) return []
      const out: string[] = []
      const visit = (d: string): void => {
        for (const e of readdirSync(d, { withFileTypes: true })) {
          const p = join(d, e.name)
          if (e.isDirectory()) visit(p)
          else if (e.name.endsWith('.css')) out.push(p)
        }
      }
      visit(dir)
      return out
    }

    let checkedApps = 0
    for (const entry of readdirSync(appsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue
      const appDir = join(appsDir, entry.name, 'app')
      const srcDir = join(appDir, 'src')
      if (!existsSync(srcDir)) continue
      checkedApps++
      const pkgPath = join(appDir, 'package.json')
      const pkg = existsSync(pkgPath)
        ? (JSON.parse(readFileSync(pkgPath, 'utf8')) as { molecule?: { projectType?: string } })
        : {}
      const isStatic = pkg.molecule?.projectType === 'static'
      const cssFiles = walkCss(srcDir)
      const hasGen =
        existsSync(join(appDir, 'generatedVisualClassMap.ts')) ||
        existsSync(join(srcDir, 'generatedVisualClassMap.ts'))
      const res = analyzeAppCssPolicy({
        isStatic,
        hasGeneratedVisualClassMap: hasGen,
        files: cssFiles.map((filePath) => {
          const relPath = relative(srcDir, filePath).replace(/\\/g, '/')
          const content = readFileSync(filePath, 'utf8')
          return {
            relPath,
            filePath,
            content,
            // Existing shipped template index.css / theme.css represent the template's own baseline.
            baselineContent:
              relPath === 'index.css' || relPath === 'theme.css' ? content : undefined,
          }
        }),
      })
      expect(res.diagnostics, `template ${entry.name}`).toEqual([])
    }
    expect(checkedApps).toBeGreaterThan(100)
  })
})

describe('check-quality integration: git baseline & shipped template safety', () => {
  it('catches index.css smuggling and 6-file split bypasses through runStaticQualityChecks', () => {
    const root = makeWorkspace({
      'app/package.json': JSON.stringify({
        name: 'demo-app',
        dependencies: { '@molecule/app-ui': '1.0.0', '@molecule/app-ui-react': '4.0.0' },
      }),
      'app/src/index.css':
        "@import 'tailwindcss';\n.hero-banner { display: flex; padding: 2rem; }\n",
    })
    const res = runStaticQualityChecks(root, join(root, 'app'))
    expect(res.errors.some((e) => e.includes("'.hero-banner'"))).toBe(true)

    const splitRoot = makeWorkspace({
      'app/package.json': JSON.stringify({
        name: 'split-app',
        dependencies: { '@molecule/app-ui': '1.0.0', '@molecule/app-ui-react': '4.0.0' },
      }),
      ...Object.fromEntries(
        ['a', 'b', 'c', 'd', 'e', 'f'].map((name) => [
          `app/src/styles/${name}.css`,
          `.box-${name} { display: grid; }\n`,
        ]),
      ),
    })
    const splitRes = runStaticQualityChecks(splitRoot, join(splitRoot, 'app'))
    expect(splitRes.errors.some((e) => e.includes('split across 6 stylesheets'))).toBe(true)
  })

  it('allows unmodified shipped flagship template CSS without git, while rejecting newly added rules in a git baseline repo', () => {
    const blogIndex = readFileSync(join(MLCL_ROOT, 'templates/apps/blog/app/src/index.css'), 'utf8')
    const blogTheme = readFileSync(join(MLCL_ROOT, 'templates/apps/blog/app/src/theme.css'), 'utf8')

    // Unmodified copy (with relocated @source path & prepended header comment, as mlcl create writes) passes.
    const unversioned = makeWorkspace({
      'app/package.json': JSON.stringify({
        name: 'blog-copy',
        dependencies: { '@molecule/app-ui': '1.0.0', '@molecule/app-ui-react': '4.0.0' },
      }),
      'app/src/index.css': blogIndex.replaceAll(
        '../../../../../../node_modules/',
        '../../node_modules/',
      ),
      'app/src/theme.css': `/* APP COLOR PALETTE */\n${blogTheme}`,
    })
    expect(runStaticQualityChecks(unversioned, join(unversioned, 'app')).errors).toEqual([])

    // Git-tracked template: editing a theme variable passes, adding a new custom class fails.
    const gitRoot = makeWorkspace({
      'app/package.json': JSON.stringify({
        name: 'blog-git',
        dependencies: { '@molecule/app-ui': '1.0.0', '@molecule/app-ui-react': '4.0.0' },
      }),
      'app/src/index.css': blogIndex,
      'app/src/theme.css': blogTheme,
    })
    const git = (args: string[]): void => {
      execFileSync('git', args, {
        cwd: gitRoot,
        stdio: 'ignore',
        env: {
          ...process.env,
          GIT_AUTHOR_NAME: 'Test',
          GIT_AUTHOR_EMAIL: 'test@example.com',
          GIT_COMMITTER_NAME: 'Test',
          GIT_COMMITTER_EMAIL: 'test@example.com',
        },
      })
    }
    git(['init', '-q'])
    git(['add', '.'])
    git(['commit', '-q', '-m', 'Initial scaffold'])

    writeFileSync(
      join(gitRoot, 'app/src/theme.css'),
      blogTheme.replace('--mol-color-primary: #1a8917;', '--mol-color-primary: #1565c0;'),
    )
    expect(runStaticQualityChecks(gitRoot, join(gitRoot, 'app')).errors).toEqual([])

    writeFileSync(
      join(gitRoot, 'app/src/index.css'),
      `${blogIndex}\n.my-smuggled-card { padding: 12px; }\n`,
    )
    const smuggled = runStaticQualityChecks(gitRoot, join(gitRoot, 'app'))
    expect(smuggled.errors.some((e) => e.includes("'.my-smuggled-card'"))).toBe(true)
  })
})

describe('check-css-policy parser & hygiene', () => {
  it('handles var() color fallbacks, rgb(var(--x) / 0.8), url(#id), and zero em-dashes', () => {
    expect(findHardcodedCssColor('2px solid var(--color-border-focus, #4070e0)')).toBeNull()
    expect(findHardcodedCssColor('rgb(var(--fg) / 0.8)')).toBeNull()
    expect(findHardcodedCssColor("url('#clip-mask')")).toBeNull()
    expect(findHardcodedCssColor('rgba(255, 255, 255, 0.9)')).toBe('rgba(255, 255, 255, 0.9)')
    expect(findHardcodedCssColor('#1a1a2e')).toBe('#1a1a2e')

    const ast = parseCssNodes('/* comment\nline 2 */\n.a {\n  color: red;\n}\n')
    expect(ast).toHaveLength(1)
    expect(ast[0]!.line).toBe(3)

    const src = readFileSync(join(import.meta.dirname, '..', 'check-css-policy.ts'), 'utf8')
    expect(src).not.toContain('\u2014')
  })

  it('sharpens diagnostics for nested selectors inside @utility and documents flat @utility policy in CSS templates', () => {
    const nestedUtilityRes = analyzeAppCssPolicy({
      files: [
        {
          relPath: 'index.css',
          filePath: 'app/src/index.css',
          content: [
            "@import 'tailwindcss';",
            '@utility editorial-prose {',
            '  & [data-callout] {',
            '    padding: 1rem;',
            '  }',
            '}',
          ].join('\n'),
        },
      ],
    })
    expect(nestedUtilityRes.diagnostics).toHaveLength(1)
    const diag = nestedUtilityRes.diagnostics[0]!
    expect(diag.code).toBe('custom-selector')
    expect(diag.line).toBe(3)
    expect(diag.message).toContain("nested selector '& [data-callout]' inside @utility")
    expect(diag.message).toContain('flat CSS declarations')
    expect(diag.message).toContain('src/app-styles.d.ts')
    expect(diag.message).toContain("cm.appStyle('my-effect')")
    expect(diag.message).not.toContain('\u2014')

    const indexTpl = readFileSync(join(MLCL_ROOT, 'templates/app/shared/index.css.tpl'), 'utf8')
    const tailwindTpl = readFileSync(
      join(MLCL_ROOT, 'templates/app/shared/index-tailwind.css.tpl'),
      'utf8',
    )
    const appStylesTpl = readFileSync(
      join(MLCL_ROOT, 'templates/app/shared/app-styles.d.ts.tpl'),
      'utf8',
    )
    for (const [label, content] of [
      ['index.css.tpl', indexTpl],
      ['index-tailwind.css.tpl', tailwindTpl],
    ] as const) {
      expect(content, label).toContain('& [data-...]')
      expect(content, label).toContain('theme.css')
      expect(content, label).toContain('flat @utility')
      expect(content, label).toContain('app-styles.d.ts')
      expect(content, label).toContain('cm.appStyle()')
      expect(content, label).toContain('@utility hero-glow {')
      expect(content, label).not.toContain('\u2014')
    }
    expect(appStylesTpl).toContain('flat `@utility`')
    expect(appStylesTpl).toContain('interface AppStyles')
    expect(appStylesTpl).toContain('export {}')
    expect(appStylesTpl).not.toContain('\u2014')
  })
})
