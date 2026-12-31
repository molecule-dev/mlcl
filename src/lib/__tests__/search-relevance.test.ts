import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { projectFramework, scorePackage, toSearchEntry } from '../../commands/search.js'
import {
  frameworksAcceptedBy,
  QUICK_START_MAX_CHARS,
  searchPackages,
  searchResultsJson,
  type SearchSourceEntry,
} from '../package-search.js'
import { loadAppFrameworks, loadRegistry } from '../registry.js'
import type { InferredPackage } from '../schema.js'

const packages = loadRegistry()
const react = packages.find((pkg) => pkg.name === '@molecule/app-react')!

/** Small packages using the same inferred-package shape as the actual CLI. */
function pkg(name: string, hints: string[] = [], exports: string[] = []): InferredPackage {
  return {
    ...react,
    name,
    description: '',
    exports,
    molecule: { ...react.molecule!, label: name, category: 'example', intentHints: hints },
  }
}

const appFrameworks = loadAppFrameworks()

/**
 * The command's ranking against the full canonical catalog, as `mlcl search` runs it outside a
 * project: the registry's appFrameworks and no framework filter.
 */
function names(query: string): string[] {
  return searchPackages(packages.map(toSearchEntry), query, { appFrameworks }).map(
    (hit) => hit.name,
  )
}

describe('search capability and symbol relevance', () => {
  it.each(['native node dependencies', 'npm workspace deployment'])(
    'finds the Node deployment artifact generator for %s',
    (query) => {
      expect(names(query)[0]).toBe('@molecule/api-staging-docker-compose')
    },
  )

  it.each([
    'server backed toggle',
    'optimistic toggle',
    'follow button',
    'favorite button',
    'star button',
    'thread subscription',
  ])('discovers the headless server toggle and its contract for %s', (query) => {
    const [hit] = searchPackages(packages.map(toSearchEntry), query, {
      stack: 'app',
      framework: 'react',
    })
    expect(hit?.name).toBe('@molecule/app-react')
    expect(hit?.description).toContain('useOptimisticToggle')
    expect(hit?.description).toContain('toggle()')
    expect(hit?.description).toContain('commit(desired)')
  })

  it('keeps a local toggle switch discoverable as a UI primitive', () => {
    const [hit] = searchPackages(packages.map(toSearchEntry), 'toggle switch', {
      stack: 'app',
      framework: 'react',
    })
    expect(hit?.name).toBe('@molecule/app-ui-react')
  })

  it.each([
    'profile form',
    'profile settings form',
    'edit profile',
    'profile form hook',
    'account profile form',
  ])('finds the shared profile controller for %s', (query) => {
    expect(names(query)[0]).toBe('@molecule/app-react')
  })

  // Every framework binding exports the same hook names, so a symbol query
  // finds each of them with the same score; the project's framework picks one.
  // Without one they come in the registry's appFrameworks order, React's first.
  // app-react-native re-exports app-react's hooks, and its entry lists them.
  const bindings = [
    '@molecule/app-react',
    '@molecule/app-vue',
    '@molecule/app-svelte',
    '@molecule/app-solid',
    '@molecule/app-angular',
    '@molecule/app-react-native',
  ]
  it.each(['useProfileForm', 'useprofileform', 'useProfileForm()'])(
    'finds every framework binding exporting %s',
    (query) => {
      expect(names(query).slice(0, bindings.length)).toEqual(bindings)
    },
  )

  it.each([
    ['react', '@molecule/app-react'],
    ['vue', '@molecule/app-vue'],
    ['svelte', '@molecule/app-svelte'],
    ['solid', '@molecule/app-solid'],
    ['angular', '@molecule/app-angular'],
  ])("returns the %s project's binding for useProfileForm", (framework, binding) => {
    const hits = searchPackages(packages.map(toSearchEntry), 'useProfileForm', { framework })
    expect(hits[0]?.name).toBe(binding)
    expect(hits.map((hit) => hit.name).filter((name) => bindings.includes(name))).toEqual([binding])
  })

  it('offers a renamed package only under the name that replaced it', () => {
    const entries = [
      {
        name: '@molecule/app-widget-react',
        stack: 'app' as const,
        replacedBy: '@molecule/app-widget',
        label: 'Widget',
        description: 'Widget setup',
      },
      {
        name: '@molecule/app-widget',
        stack: 'app' as const,
        label: 'Widget',
        description: 'Widget setup',
      },
    ]
    expect(searchPackages(entries, 'widget').map((hit) => hit.name)).toEqual([
      '@molecule/app-widget',
    ])
    expect(searchPackages(entries, 'widget react').map((hit) => hit.name)).toEqual([
      '@molecule/app-widget',
    ])
  })

  it('never offers a tooling package as a capability, with or without a stack filter', () => {
    const entries = [
      {
        name: '@molecule/eslint-config',
        stack: 'tooling' as const,
        label: 'ESLint config',
        description: 'ESLint config',
      },
      {
        name: '@molecule/app-eslint-report',
        stack: 'app' as const,
        label: 'ESLint report',
        description: 'ESLint report',
      },
    ]
    expect(searchPackages(entries, 'eslint').map((hit) => hit.name)).toEqual([
      '@molecule/app-eslint-report',
    ])
    expect(searchPackages(entries, 'eslint', { stack: 'app' }).map((hit) => hit.name)).toEqual([
      '@molecule/app-eslint-report',
    ])
  })

  // Round 34: Claude's searches ranked the template bundles, it named both in a custom stack, and
  // the Express bond bundle's required peers added 43 dependencies (Stripe, S3, Meilisearch, ...).
  it.each([
    ['express http server', '@molecule/api-server-default-express'],
    ['api authentication JWT login register', '@molecule/api-bonds-default-express'],
    ['default express bond setup', '@molecule/api-bonds-default-express'],
    ['default react bonds', '@molecule/app-bonds-default-react'],
  ])('never offers a bundle only the scaffolds choose: %s (OLD MUSTFAIL)', (query, bundle) => {
    const entries = packages.map(toSearchEntry)
    const stack = bundle.startsWith('@molecule/api-') ? 'api' : 'app'
    for (const options of [{ limit: 100 }, { stack, limit: 100 } as const])
      expect(searchPackages(entries, query, options).map((hit) => hit.name)).not.toContain(bundle)
  })

  it('counterexample: still offers the capabilities those searches are for, a hidden core and the PWA defaults', () => {
    const entries = packages.map(toSearchEntry)
    const names = (query: string): string[] =>
      searchPackages(entries, query, { limit: 10 }).map((hit) => hit.name)
    expect(names('api authentication JWT login register')).toContain('@molecule/api-resource-user')
    expect(names('api config')).toContain('@molecule/api-config')
    expect(names('pwa default')).toContain('@molecule/app-pwa-default')
  })

  it('counterexample: a framework keeps framework-neutral packages', () => {
    const all = searchPackages(packages.map(toSearchEntry), 'payments', { limit: 100 })
    const vue = searchPackages(packages.map(toSearchEntry), 'payments', {
      framework: 'vue',
      limit: 100,
    })
    expect(all.length).toBeGreaterThan(0)
    expect(vue.map((hit) => hit.name)).toEqual(
      all
        .map((hit) => hit.name)
        .filter((name) => {
          const framework = packages.find((p) => p.name === name)?.molecule?.framework
          return !framework || framework === 'vue'
        }),
    )
  })

  const appFrameworks = loadAppFrameworks()

  it.each([
    ['react', ['react']],
    ['vue', ['vue']],
    ['svelte', ['svelte']],
    ['solid', ['solid']],
    ['angular', ['angular']],
    // A native project installs no react-dom, so React DOM packages are not its own.
    ['react-native', ['react-native']],
    // react-native-web renders with the react-native UI set on React DOM + react-router.
    ['react-native-web', ['react-native-web', 'react-native', 'react']],
  ])('a %s project imports packages written for %j', (project, accepted) => {
    expect(frameworksAcceptedBy(project, appFrameworks)).toEqual(accepted)
  })

  it('accepts only its own key for a framework the registry does not know, and skips malformed entries', () => {
    expect(frameworksAcceptedBy('qwik', appFrameworks)).toEqual(['qwik'])
    const malformed = { web: { dependencies: { a: '1' } }, broken: null } as unknown as Record<
      string,
      { dependencies?: Record<string, string> }
    >
    expect(frameworksAcceptedBy('web', malformed)).toEqual(['web'])
  })

  it('keeps React and react-native packages for a react-native-web project', () => {
    const entries = packages.map(toSearchEntry)
    const rnw = searchPackages(entries, 'useProfileForm', {
      framework: 'react-native-web',
      appFrameworks,
    })
    expect(rnw[0]?.name).toBe('@molecule/app-react')
    expect(rnw.map((hit) => hit.name).filter((name) => bindings.includes(name))).toEqual([
      '@molecule/app-react',
      '@molecule/app-react-native',
    ])
    // A native project finds the hook in its own binding, which re-exports React's.
    const native = searchPackages(entries, 'useProfileForm', {
      framework: 'react-native',
      appFrameworks,
    })
    expect(native[0]?.name).toBe('@molecule/app-react-native')
    const ui = searchPackages(entries, 'react native ui', {
      framework: 'react-native-web',
      appFrameworks,
      limit: 100,
    }).map((hit) => hit.name)
    expect(ui).toContain('@molecule/app-ui-react-native')
    // Counterexamples: a React project does not get the react-native UI set, and a
    // native project does not get React DOM bindings.
    expect(
      searchPackages(entries, 'react native ui', {
        framework: 'react',
        appFrameworks,
        limit: 100,
      }).map((hit) => hit.name),
    ).not.toContain('@molecule/app-ui-react-native')
    expect(
      searchPackages(entries, 'useProfileForm', { framework: 'react-native', appFrameworks }).map(
        (hit) => hit.name,
      ),
    ).not.toContain('@molecule/app-react')
  })

  it('reads the framework a project declares, from its app half or its own manifest', () => {
    const dir = mkdtempSync(join(tmpdir(), 'search-framework-'))
    try {
      expect(projectFramework(dir)).toBeUndefined()
      // Counterexample: depending on a framework (mlcl depends on React for its tests)
      // is not declaring one.
      writeFileSync(
        join(dir, 'package.json'),
        JSON.stringify({ devDependencies: { react: '19.3.1' } }),
      )
      expect(projectFramework(dir)).toBeUndefined()
      writeFileSync(join(dir, 'package.json'), JSON.stringify({ molecule: { framework: 'vue' } }))
      expect(projectFramework(dir)).toBe('vue')
      mkdirSync(join(dir, 'app'))
      writeFileSync(
        join(dir, 'app', 'package.json'),
        JSON.stringify({ molecule: { framework: 'svelte' } }),
      )
      expect(projectFramework(dir)).toBe('svelte')
      writeFileSync(join(dir, 'app', 'package.json'), '{ not json')
      expect(projectFramework(dir)).toBe('vue')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('makes full phrase evidence outrank an incidental name substring generically', () => {
    const capability = pkg('@molecule/app-bindings', ['account editor'])
    const incidental = pkg('@molecule/app-account-editorial')
    const partialHint = pkg('@molecule/app-different', ['account editorial'])
    expect(scorePackage(capability, 'account editor')).toBeGreaterThan(
      scorePackage(incidental, 'account editor'),
    )
    expect(scorePackage(capability, 'account editor')).toBeGreaterThan(
      scorePackage(partialHint, 'account editor'),
    )
    expect(scorePackage(capability, 'Account-Editor')).toBeGreaterThan(0)
  })

  it('matches a whole exported symbol, never its substring or a longer invented name', () => {
    const capability = pkg('@molecule/app-bindings', [], ['useAccountEditor'])
    expect(scorePackage(capability, 'useAccountEditor')).toBeGreaterThan(0)
    expect(scorePackage(capability, 'use')).toBe(0)
    expect(scorePackage(capability, 'useAccountEditorState')).toBe(0)
    expect(scorePackage(pkg('@molecule/app-other', [], ['*']), '!!!')).toBe(0)
    expect(scorePackage(pkg('@molecule/app-other', [], ['account_editor']), 'account-editor')).toBe(
      0,
    )
    expect(scorePackage(pkg('@molecule/app-other', [], ['$']), '$')).toBeGreaterThan(0)
  })

  it('preserves partial package-name and ordinary category/provider discovery', () => {
    expect(names('postgres')[0]).toBe('@molecule/api-database-postgresql')
    expect(names('postg')[0]).toBe('@molecule/api-database-postgresql')
    expect(names('database').slice(0, 5)).toContain('@molecule/api-database')
    expect(
      names('query')
        .slice(0, 3)
        .every((name) => packages.find((p) => p.name === name)?.molecule?.category === 'query'),
    ).toBe(true)
    // The two packages `payment` names lead; the in-memory capture provider no longer wins a tie.
    expect(names('payment').slice(0, 2).sort()).toEqual([
      '@molecule/api-payments',
      '@molecule/api-resource-payment',
    ])
    expect(names('waveform')[0]).toBe('@molecule/app-feature-audio-waveform-react')
    // Framework counterparts can occupy every leading unfiltered hit. Exercise
    // the project's framework filter, as the CLI does for a React app.
    const routing = searchPackages(packages.map(toSearchEntry), 'URL pagination filters', {
      stack: 'app',
      framework: 'react',
    })
    expect(routing.slice(0, 3).map((hit) => hit.name)).toContain(
      '@molecule/app-routing-react-router',
    )
  })

  it("gives a feature's framework counterparts one place when no framework is named", () => {
    const frameworks = ['react', 'vue', 'svelte', 'solid', 'angular']
    const entries: SearchSourceEntry[] = [
      ...frameworks.map((framework): SearchSourceEntry => ({
        name: `@molecule/app-feature-wave-${framework}`,
        stack: 'app',
        category: 'audio-waveform',
        label: `Wave ${framework}`,
        description: 'Draws an audio waveform',
        framework,
      })),
      {
        name: '@molecule/app-wave-peaks',
        stack: 'app',
        category: 'audio',
        label: 'Peaks',
        description: 'Waveform peaks',
      },
    ]
    const run = (query: string, framework?: string): string[] =>
      searchPackages(entries, query, { appFrameworks, framework }).map((hit) => hit.name)

    // All six score the same: React's counterpart leads its group (the registry lists it first,
    // although angular sorts first by name), the other feature comes next, then the rest of the
    // group in the registry's framework order.
    expect(run('waveform')).toEqual([
      '@molecule/app-feature-wave-react',
      '@molecule/app-wave-peaks',
      ...['vue', 'svelte', 'solid', 'angular'].map((key) => `@molecule/app-feature-wave-${key}`),
    ])
    // A query naming a framework leads with that framework's counterpart.
    expect(run('waveform angular').slice(0, 2)).toEqual([
      '@molecule/app-feature-wave-angular',
      '@molecule/app-wave-peaks',
    ])
    // Counterexample: a framework filter keeps only the importable counterpart, in score order.
    expect(run('waveform', 'vue')).toEqual([
      '@molecule/app-feature-wave-vue',
      '@molecule/app-wave-peaks',
    ])
  })

  it('counts a query that names a category and an export once, so the core leads its providers', () => {
    // Mailgun, Sendmail and SES export an alias named `email`: with both bonuses a query for the
    // category put all three above @molecule/api-emails, and Codex searched again for the core
    // (harness eval `find`, 2026-11-25).
    const api = searchPackages(packages.map(toSearchEntry), 'email', { stack: 'api', limit: 6 })
    expect(api[0]?.name).toBe('@molecule/api-emails')
    const core = { ...pkg('@molecule/app-widgets'), name: '@molecule/app-widgets' }
    const provider = pkg('@molecule/app-widgets-acme', [], ['example'])
    expect(scorePackage(core, 'example')).toBeGreaterThanOrEqual(scorePackage(provider, 'example'))
    // Counterexample: an export alone still finds its package, and a category member that exports
    // the name still outranks a package that only exports it.
    const owner = { ...pkg('@molecule/app-elsewhere', [], ['example']) }
    owner.molecule = { ...owner.molecule!, category: 'other' }
    expect(scorePackage(owner, 'example')).toBeGreaterThan(0)
    expect(scorePackage(provider, 'example')).toBeGreaterThan(scorePackage(owner, 'example'))
  })

  it('gives an equal score to the package the other matches build on', () => {
    type Entry = SearchSourceEntry
    const entry = (name: string, runtimeDependencies?: string[]): Entry => ({
      name,
      stack: 'api',
      category: 'widgets',
      label: 'Widgets',
      description: 'Widgets',
      ...(runtimeDependencies ? { runtimeDependencies } : {}),
    })
    const order = (list: Entry[]): string[] =>
      searchPackages(list, 'widgets').map((hit) => hit.name)
    // All three score the same; api-alpha-widgets sorts first by name, api-zeta-widgets builds on
    // api-base-widgets.
    expect(
      order([
        entry('@molecule/api-alpha-widgets'),
        entry('@molecule/api-base-widgets'),
        entry('@molecule/api-zeta-widgets', ['@molecule/api-base-widgets']),
      ]),
    ).toEqual([
      '@molecule/api-base-widgets',
      '@molecule/api-alpha-widgets',
      '@molecule/api-zeta-widgets',
    ])
    // Counterexample: with nothing built on any of them, the shorter name leads (it holds more of
    // the query), then the name decides as before.
    expect(
      order([
        entry('@molecule/api-zeta-widgets'),
        entry('@molecule/api-base-widgets'),
        entry('@molecule/api-alpha-widgets'),
        entry('@molecule/api-widgets'),
      ]),
    ).toEqual([
      '@molecule/api-widgets',
      '@molecule/api-alpha-widgets',
      '@molecule/api-base-widgets',
      '@molecule/api-zeta-widgets',
    ])
    expect(names('transactional email')[0]).toBe('@molecule/api-emails')
  })

  // An agent asked for `users`, `api-users` and `api-server-express` in turn: the first ranked
  // email, feature flags and notifications, the second found nothing, so it guessed more names
  // before it read the user resource's doc (harness eval `scaffold`, 2026-11-25; OLD MUSTFAIL).
  it('finds a package by a plural word or a hyphenated name of its words', () => {
    for (const query of ['users', 'api-users', 'api-user', '@molecule/api-users'])
      expect(names(query)[0], query).toBe('@molecule/api-resource-user')
    expect(scorePackage(pkg('@molecule/app-cookie-banner'), 'cookies')).toBeGreaterThan(0)
    expect(scorePackage(pkg('@molecule/api-category'), 'categories')).toBeGreaterThan(0)
    expect(scorePackage(pkg('@molecule/app-class-list'), 'classes')).toBeGreaterThan(0)
    expect(scorePackage(pkg('@molecule/app-auth-ui-react'), 'react-auth')).toBeGreaterThan(0)
    // Every word of the query in one hint (`url backed pagination filters`) puts the router first.
    expect(names('URL pagination filters')[0]).toBe('@molecule/app-routing-react-router')
  })

  it('counterexample: a hyphenated name needs every word, and a word ending in ss stays whole', () => {
    // The bundle `api-server-express` names is scaffold-only, and no other package has both words.
    expect(names('api-server-express')).toEqual([])
    expect(scorePackage(pkg('@molecule/api-middleware-express'), 'api-server-express')).toBe(0)
    // Prose spellings are not names: `sign-up` does not match a package named `signup`.
    expect(scorePackage(pkg('@molecule/app-signup-form'), 'sign-up')).toBe(0)
    expect(scorePackage(pkg('@molecule/app-clas'), 'class')).toBe(0)
    // A hint holding every query word ranks below one holding the phrase.
    const phrase = pkg('@molecule/app-one', ['favorite button'])
    const words = pkg('@molecule/app-two', ['favorite unfavorite button'])
    expect(scorePackage(phrase, 'favorite button')).toBeGreaterThan(
      scorePackage(words, 'favorite button'),
    )
    expect(scorePackage(words, 'favorite button')).toBeGreaterThan(0)
  })

  // The icon set exports an icon named `user`, and the export alone put it first for `user`;
  // the locale bond's description holds "user resource", which put it above the resource for
  // that query (OLD MUSTFAIL).
  it('leads a word query with the package it names, ahead of an icon export or a locale bond', () => {
    expect(names('user')[0]).toBe('@molecule/api-resource-user')
    expect(names('user resource')[0]).toBe('@molecule/api-resource-user')
    for (const [query, name] of [
      ['upload', '@molecule/api-uploads'],
      ['uploads', '@molecule/api-uploads'],
      ['map', '@molecule/app-maps'],
      ['vue', '@molecule/app-vue'],
      // A category's name leads with its core, ahead of the capture provider and the queue backends.
      ['payments', '@molecule/api-payments'],
      ['queue', '@molecule/api-queue'],
      ['cache', '@molecule/api-cache'],
    ])
      expect(names(query)[0], query).toBe(name)
    expect(scorePackage(pkg('@molecule/app-widget'), 'widget')).toBeGreaterThan(160)
    // Counterexample: a query naming a provider still leads with it.
    expect(names('stripe')[0]).toBe('@molecule/api-payments-stripe')
  })

  it('counterexample: a name word, a locale bond and a symbol-cased query get no name credit', () => {
    const owner = pkg('@molecule/app-widget')
    const word = pkg('@molecule/app-widget-shelf')
    const locale = { ...pkg('@molecule/app-locales-widget') }
    locale.molecule = { ...locale.molecule!, type: 'locales' }
    // Only the package the word names gets the name's weight (160): the one holding it as one of
    // its words, the locale bond and a capitalized symbol lookup get their word scores alone.
    expect(scorePackage(word, 'widget')).toBeLessThan(100)
    expect(scorePackage(locale, 'widget')).toBeLessThan(100)
    expect(scorePackage(owner, 'Widget')).toBeLessThan(100)
    // The core of the category keeps its place: the payments resource holds the word, not the name.
    expect(names('payments').slice(0, 3)).toContain('@molecule/api-payments')
    expect(names('User')[0]).toBe('@molecule/app-icons-molecule')
  })

  // Harness smoke run 5 (2026-11-28): an agent asked for "search SQLite" and was offered an
  // in-browser index first. "upload files to s3" did not list the S3 provider in its top three.
  it.each([
    ['file uploads s3', '@molecule/api-uploads-s3'],
    ['upload files to s3', '@molecule/api-uploads-s3'],
    ['search postgres', '@molecule/api-search-postgres'],
    ['send email with resend', '@molecule/api-emails-resend'],
    ['queue redis', '@molecule/api-queue-redis'],
    ['cache redis', '@molecule/api-cache-redis'],
    ['database postgresql', '@molecule/api-database-postgresql'],
  ])('a query naming a vendor and its capability leads with that provider: %s', (query, first) => {
    expect(names(query)[0]).toBe(first)
  })

  it('a vendor word ranks a provider first only beside its own capability', () => {
    const core = { ...pkg('@molecule/api-widgets'), description: 'Store widgets.' }
    core.molecule = { ...core.molecule!, type: 'core', category: 'widgets' }
    const provider = pkg('@molecule/api-widgets-acme')
    provider.molecule = {
      ...provider.molecule!,
      type: 'provider',
      implements: '@molecule/api-widgets',
    }
    const other = pkg('@molecule/api-gadgets-acme', ['acme widgets dashboard', 'widgets acme'])
    other.molecule = { ...other.molecule!, type: 'provider', implements: '@molecule/api-gadgets' }
    const gadgets = { ...pkg('@molecule/api-gadgets'), description: 'Store gadgets.' }
    gadgets.molecule = { ...gadgets.molecule!, type: 'core', category: 'gadgets' }
    const rank = (query: string): string[] =>
      searchPackages([core, provider, other, gadgets].map(toSearchEntry), query).map(
        (hit) => hit.name,
      )
    // The other provider's hints match the whole query better, yet the query names the capability
    // the first one provides and the vendor word that sets it apart.
    expect(scorePackage(other, 'widgets acme')).toBeGreaterThan(
      scorePackage(provider, 'widgets acme'),
    )
    expect(rank('widgets acme')[0]).toBe('@molecule/api-widgets-acme')
    expect(rank('gadgets acme')[0]).toBe('@molecule/api-gadgets-acme')
    // Counterexample: the vendor word alone names no capability and keeps the score order.
    expect(rank('acme')).toEqual(
      [...rank('acme')].sort(
        (a, b) =>
          scorePackage(
            [core, provider, other, gadgets].find((p) => p.name === b)!,
            'acme',
          ) -
          scorePackage(
            [core, provider, other, gadgets].find((p) => p.name === a)!,
            'acme',
          ),
      ),
    )
  })

  it('counterexample: queries naming no vendor keep their first result', () => {
    expect(names('file uploads')[0]).toBe('@molecule/api-uploads')
    expect(names('payments')[0]).toBe('@molecule/api-payments')
    expect(names('s3')[0]).toBe('@molecule/api-uploads-s3')
    expect(names('full text search')[0]).toBe('@molecule/api-search')
  })

  it('keeps exact package names above incidental symbols and rejects unrelated phrase matches', () => {
    const exact = pkg('@molecule/app-bindings')
    const symbol = pkg('@molecule/app-other', [], ['app-bindings'])
    expect(scorePackage(exact, '@molecule/app-bindings')).toBeGreaterThan(
      scorePackage(symbol, 'app-bindings'),
    )
    expect(names('profile format').slice(0, 3)).not.toContain('@molecule/app-react')
    expect(names('useProfileFormState')).not.toContain('@molecule/app-react')
  })

  it('ranks whole-word matches above mid-word substrings and excludes locale noise from capability queries', () => {
    const appTagHits = searchPackages(packages.map(toSearchEntry), 'tags', {
      stack: 'app',
      framework: 'react',
    }).map((hit) => hit.name)
    const tagInputIdx = appTagHits.indexOf('@molecule/app-tag-input-react')
    const stageIdx = appTagHits.indexOf('@molecule/app-stage-timeline-react')
    expect(tagInputIdx).toBeGreaterThan(-1)
    if (stageIdx !== -1) expect(tagInputIdx).toBeLessThan(stageIdx)
    expect(appTagHits.some((name) => name.includes('-locales-'))).toBe(false)
    // Explicit locale queries still find locale packages.
    expect(names('locales user').some((name) => name.includes('-locales-'))).toBe(true)
  })

  it('does not promote multi-word sub-capability providers above parent chat providers on text AI queries', () => {
    const hits = names('AI text generation DeepSeek OpenAI chat completions').slice(0, 3)
    expect(hits.slice(0, 2).sort()).toEqual([
      '@molecule/api-ai-deepseek',
      '@molecule/api-ai-openai',
    ])
    expect(hits).not.toContain('@molecule/api-ai-image-generation-openai')
    expect(hits).not.toContain('@molecule/api-ai-embeddings-openai')
    // Counterexample: asking for OpenAI image generation still puts the image provider first.
    expect(names('AI image generation OpenAI')[0]).toBe('@molecule/api-ai-image-generation-openai')
  })

  it('ranks an explicit hyphenated package slug ahead of incidental substring matches in multi-word queries', () => {
    expect(names('margin-notes-html section sticky prompt summary panel switch vanilla')[0]).toBe(
      '@molecule/app-margin-notes-html',
    )
  })

  it('ranks margin-notes-html first on behavioral sticky-section scroll queries without regressing unrelated queries', () => {
    expect(names('sticky section IntersectionObserver mobile scroll web vanilla')[0]).toBe(
      '@molecule/app-margin-notes-html',
    )
    expect(names('section annotations')[0]).toBe('@molecule/app-margin-notes-html')
    // Controls must remain intact.
    expect(names('virtual scroll')[0]).toBe('@molecule/app-virtual-scroll')
    expect(names('web search')[0]).toBe('@molecule/api-web-search')
    expect(names('webhook endpoint')[0]).toBe('@molecule/api-webhook')
    expect(names('mobile scrolling')[0]).toBe('@molecule/app-virtual-scroll')
  })

  it('does not let short tokens like ide match provider or promote unrelated molecule-vendor packages', () => {
    const hits = names(
      'transcript parse Claude Code export Codex CLI Markdown Molecule IDE transcript provenance paragraph attribution',
    ).slice(0, 6)
    expect(hits).not.toContain('@molecule/app-icons-molecule')
    expect(hits).not.toContain('@molecule/api-image-molecule')
    expect(hits).not.toContain('@molecule/api-pdf-molecule')
    expect(hits.slice(0, 4)).toContain('@molecule/api-agent-transcript-claude-code')
    expect(hits.slice(0, 4)).toContain('@molecule/api-agent-transcript-molecule-ide')
  })

  it('keeps URLs inside quoted strings intact in trimQuickStart and never emits incomplete JSX or import-only snippets', async () => {
    const { trimQuickStart } = await import('../package-search.js')
    const urlSnippet = [
      "import { parseMarkdownBlocks } from '@molecule/app-markdown-marked'",
      "const doc = parseMarkdownBlocks('## Intro\\n\\nSee [docs][ref].\\n\\n[ref]: https://example.com')",
      '// trailing extra commentary ' + 'x'.repeat(700),
    ].join('\n')
    const trimmed = trimQuickStart(urlSnippet, 220)
    expect(trimmed).toContain("parseMarkdownBlocks('## Intro")
    // A single unclosed multi-line block larger than maxChars is omitted rather than broken.
    const giantSingleBlock = 'const cfg = {\n' + '  a: 1,\n'.repeat(120) + '}'
    expect(trimQuickStart(giantSingleBlock, 120)).toBe('')
    // Unclosed multi-line JSX opening tag must not be emitted broken.
    const brokenJsx = [
      "import { TraceWaterfall } from '@molecule/app-trace-waterfall-react'",
      'export function Demo() {',
      '  return (',
      '    <TraceWaterfall',
      '      spans={spans}',
      '      selectedId={id}',
      '    />',
      '  )',
      '}',
      '// extra ' + 'x'.repeat(700),
    ].join('\n')
    const jsxOut = trimQuickStart(brokenJsx, 120)
    expect(jsxOut).not.toContain('<TraceWaterfall')
    // Import-only truncation must return empty string.
    const importOnly = [
      "import { a, b } from '@molecule/app-http'",
      'const huge = {\n' + '  k: 1,\n'.repeat(100) + '}',
    ].join('\n')
    expect(trimQuickStart(importOnly, 90)).toBe('')
  })

  it('preserves ordinary query winners (XML feeds, SQL, stripe billing, logs)', () => {
    expect(names('XML feeds')[0]).toBe('@molecule/api-sitemap-xml')
    expect(names('SQL').slice(0, 3)).toContain('@molecule/api-database')
    expect(names('SQL database')[0]).toBe('@molecule/api-database')
    expect(names('SQLite')[0]).toBe('@molecule/api-database-sqlite')
    expect(names('stripe billing')[0]).toBe('@molecule/api-payments-stripe')
    expect(names('logs').slice(0, 2).sort()).toEqual([
      '@molecule/api-logger',
      '@molecule/app-logger',
    ])
  })

  it('ranks blog articles ahead of post-prefixed database/analytics/email providers via non-adjacent hints and bounded prefix scoring', () => {
    const entries = packages.map(toSearchEntry)
    const hits = searchPackages(entries, 'blog posts publishing tags comments', {
      stack: 'api',
      appFrameworks,
      limit: 6,
    }).map((hit) => hit.name)
    expect(hits.slice(0, 3)).toContain('@molecule/api-resource-article')
    expect(hits).toContain('@molecule/api-resource-comment')
    expect(hits).toContain('@molecule/api-resource-tag')
    expect(hits).not.toContain('@molecule/api-database-postgresql')
    expect(hits).not.toContain('@molecule/api-analytics-posthog')
    expect(hits).not.toContain('@molecule/api-emails-postmark')
  })

  it('covers both transcript readers (including autodetect) and provenance attribution in top 6 for multi-capability queries', () => {
    const entries = packages.map(toSearchEntry)
    const query =
      'Claude Code /export Codex CLI Molecule IDE transcript provenance attribution parse transcript diff'
    const allHits = searchPackages(entries, query, { appFrameworks, limit: 6 })
    const allNames = allHits.map((hit) => hit.name)
    expect(allNames).toContain('@molecule/api-agent-transcript-autodetect')
    expect(allNames).toContain('@molecule/api-text-provenance-overlap')
    expect(allHits.filter((hit) => hit.category === 'agent-transcript').length).toBeLessThanOrEqual(
      3,
    )

    const apiNames = searchPackages(entries, query, {
      stack: 'api',
      appFrameworks,
      limit: 6,
    }).map((hit) => hit.name)
    expect(apiNames).toContain('@molecule/api-agent-transcript-autodetect')
    expect(apiNames).toContain('@molecule/api-text-provenance-overlap')
  })

  it('deduplicates repeated query words, normalizes English suffixes, and leaves single-category/vendor/symbol queries untouched', () => {
    const transcriptPkg = packages.find((p) => p.name === '@molecule/api-agent-transcript')!
    expect(scorePackage(transcriptPkg, 'transcript transcript transcript')).toBe(
      scorePackage(transcriptPkg, 'transcript'),
    )

    const attributionPkg = pkg('@molecule/api-demo-provenance', [
      'attribute paragraphs to a transcript',
    ])
    attributionPkg.description = 'Attributes paragraphs by overlap'
    expect(scorePackage(attributionPkg, 'attribution')).toBeGreaterThan(0)

    const publishingPkg = pkg('@molecule/api-demo-blog', ['blog publishing'])
    publishingPkg.description = 'Draft and publish workflow'
    expect(scorePackage(publishingPkg, 'blog posts publishing tags comments')).toBeGreaterThan(
      scorePackage(pkg('@molecule/api-demo-postgresql'), 'blog posts publishing tags comments'),
    )

    // Counterexamples: single-category, single-vendor, single-provider, and exact-symbol queries stay focused.
    const entries = packages.map(toSearchEntry)
    const paymentHits = searchPackages(entries, 'payments', { appFrameworks, limit: 6 })
    expect(paymentHits[0]?.name).toBe('@molecule/api-payments')
    expect(paymentHits.filter((h) => h.category === 'payments').length).toBeGreaterThanOrEqual(4)
    expect(searchPackages(entries, 'stripe', { appFrameworks, limit: 6 })[0]?.name).toBe(
      '@molecule/api-payments-stripe',
    )
    expect(searchPackages(entries, 'useProfileForm', { appFrameworks, limit: 6 })[0]?.name).toBe(
      '@molecule/app-react',
    )
    expect(
      searchPackages(entries, 'Claude Code transcript', { appFrameworks, limit: 6 })[0]?.name,
    ).toBe('@molecule/api-agent-transcript-claude-code')
  })

  it('prefers framework-agnostic -html variants when framework is omitted or none while keeping explicit React/framework bindings first when requested', () => {
    const entries = packages.map(toSearchEntry)
    expect(searchPackages(entries, 'margin notes', { appFrameworks, limit: 6 })[0]?.name).toBe(
      '@molecule/app-margin-notes-html',
    )
    expect(
      searchPackages(entries, 'margin notes', {
        framework: 'none',
        appFrameworks,
        limit: 6,
      })[0]?.name,
    ).toBe('@molecule/app-margin-notes-html')
    // Explicit React project or query naming React keeps the React binding first.
    expect(
      searchPackages(entries, 'margin notes', {
        framework: 'react',
        appFrameworks,
        limit: 6,
      })[0]?.name,
    ).toBe('@molecule/app-margin-notes-react')
    expect(
      searchPackages(entries, 'margin notes react', { appFrameworks, limit: 6 })[0]?.name,
    ).toBe('@molecule/app-margin-notes-react')
    // Framework-only symbol (no -html counterpart) keeps React first.
    expect(names('useProfileForm')[0]).toBe('@molecule/app-react')
  })

  it('ranks @molecule/api-resource-article #1 for "blog posts" and top 3 for "posts" without prefix pollution from postgres/posthog/postmark', () => {
    const entries = packages.map(toSearchEntry)
    const multi = searchPackages(entries, 'blog posts publishing tags comments', {
      stack: 'api',
      appFrameworks,
      limit: 6,
    }).map((hit) => hit.name)
    expect(multi[0]).toBe('@molecule/api-resource-article')
    expect(multi.some((name) => /post(?:gres|hog|mark)/.test(name))).toBe(false)

    const blogPosts = searchPackages(entries, 'blog posts', {
      stack: 'api',
      appFrameworks,
      limit: 6,
    }).map((hit) => hit.name)
    expect(blogPosts[0]).toBe('@molecule/api-resource-article')
    expect(blogPosts.some((name) => /post(?:gres|hog|mark)/.test(name))).toBe(false)

    const posts = searchPackages(entries, 'posts', {
      stack: 'api',
      appFrameworks,
      limit: 6,
    }).map((hit) => hit.name)
    expect(posts.slice(0, 3)).toContain('@molecule/api-resource-article')
    expect(posts.some((name) => /post(?:gres|hog|mark)/.test(name))).toBe(false)

    // Explicit controls stay #1.
    expect(names('posthog')[0]).toBe('@molecule/api-analytics-posthog')
    expect(names('sqlite')[0]).toBe('@molecule/api-database-sqlite')
    expect(names('logger')[0]).toBe('@molecule/api-logger')
    expect(names('SQL database')[0]).toBe('@molecule/api-database')
    expect(names('stripe billing')[0]).toBe('@molecule/api-payments-stripe')
  })

  it('surfaces both transcript aggregator and text-provenance in top 6 with compact Quick Starts while preserving single-capability searches', () => {
    const entries = packages.map(toSearchEntry)
    const multiCapabilityQuery =
      'agent transcript Claude Code export plain text Codex Markdown Molecule IDE parse provenance attribution'
    const hits = searchPackages(entries, multiCapabilityQuery, { appFrameworks, limit: 6 })
    const hitNames = hits.map((h) => h.name)

    // 1. Aggregator promoted to #1 ahead of individual providers it bundles, with compact bundled list.
    expect(hitNames[0]).toBe('@molecule/api-agent-transcript-autodetect')
    expect(hits[0]?.includes).toContain('bundles: @molecule/api-agent-transcript-{')
    expect(hits[0]?.includes).toContain('claude-code')
    expect(hits[0]?.includes).toContain('codex')
    expect(hits[0]?.includes).toContain('molecule-ide')

    // 2. Category diversity surfaces text-provenance inside top 6 despite namedVendorFamilies.size === 1!
    expect(
      hitNames.some(
        (n) =>
          n === '@molecule/api-text-provenance-overlap' || n === '@molecule/api-text-provenance',
      ),
    ).toBe(true)

    // 3. At most 1 primary Quick Start per capability family.
    const qsCategories = hits.filter((h) => Boolean(h.quickStart)).map((h) => h.category)
    expect(new Set(qsCategories).size).toBe(qsCategories.length)
    expect(qsCategories).toContain('agent-transcript')
    expect(qsCategories).toContain('text-provenance')

    // 4. Serialized JSON stays compact (well below Wave 23's 5,992 chars even while including
    //    both transcript aggregator and text-provenance Quick Starts), every Quick Start <= 650 chars, zero em-dashes.
    const json = searchResultsJson(hits)
    expect(json.length).toBeLessThan(4_800)
    expect(json).not.toContain('\u2014')
    const parsed = JSON.parse(json) as Array<{
      name: string
      quickStart?: string
      quickStartDoc?: string
    }>
    expect(QUICK_START_MAX_CHARS).toBeLessThanOrEqual(600)
    for (const row of parsed) {
      if (row.quickStart) {
        expect(row.quickStart.length).toBeLessThanOrEqual(QUICK_START_MAX_CHARS + 50)
      }
    }

    // 5. Preserve exact package, exact symbol, single category, and single-capability + unrelated-noise searches.
    const exactPkg = searchPackages(entries, '@molecule/api-resource-article', {
      appFrameworks,
      limit: 6,
    })
    expect(exactPkg[0]?.name).toBe('@molecule/api-resource-article')

    const exactSym = searchPackages(entries, 'createArticleHandlers', {
      appFrameworks,
      limit: 6,
    })
    expect(exactSym[0]?.name).toBe('@molecule/api-resource-article')

    const singleCat = searchPackages(entries, 'payments', { appFrameworks, limit: 6 })
    expect(singleCat[0]?.name).toBe('@molecule/api-payments')
    expect(singleCat.every((h) => h.category === 'payments')).toBe(true)

    const singleVendor = searchPackages(entries, 'file uploads s3', { appFrameworks, limit: 6 })
    expect(singleVendor[0]?.name).toBe('@molecule/api-uploads-s3')

    const baselineStripe = searchPackages(entries, 'stripe payments', {
      appFrameworks,
      limit: 6,
    })
    const singleWithNoise = searchPackages(entries, 'stripe payments xyzzy quux frob', {
      appFrameworks,
      limit: 6,
    })
    expect(singleWithNoise[0]?.name).toBe('@molecule/api-payments-stripe')
    expect(singleWithNoise.map((h) => h.name)).toEqual(baselineStripe.map((h) => h.name))
  })

  it('breaks equal-score provider ties deterministically: real providers over -capture stubs, core defaultProvider first, then alphabetical', () => {
    const entries: SearchSourceEntry[] = [
      {
        name: '@molecule/api-widgets',
        stack: 'api',
        type: 'core',
        category: 'widgets',
        label: 'Widgets',
        description: 'Widgets interface',
        defaultProvider: '@molecule/api-widgets-zeta',
      },
      {
        name: '@molecule/api-widgets-capture',
        stack: 'api',
        type: 'provider',
        implements: '@molecule/api-widgets',
        category: 'widgets',
        label: 'Widgets Capture',
        description: 'Widgets provider',
      },
      {
        name: '@molecule/api-widgets-alpha',
        stack: 'api',
        type: 'provider',
        implements: '@molecule/api-widgets',
        category: 'widgets',
        label: 'Widgets Alpha',
        description: 'Widgets provider',
      },
      {
        name: '@molecule/api-widgets-zeta',
        stack: 'api',
        type: 'provider',
        implements: '@molecule/api-widgets',
        category: 'widgets',
        label: 'Widgets Zeta',
        description: 'Widgets provider',
      },
    ]
    const providerHits = searchPackages(entries, 'widgets', { stack: 'api' })
      .map((h) => h.name)
      .filter((n) => n !== '@molecule/api-widgets')
    expect(providerHits).toEqual([
      '@molecule/api-widgets-zeta',
      '@molecule/api-widgets-alpha',
      '@molecule/api-widgets-capture',
    ])

    // Against the real registry, `email` does not rank the dev `-capture` stub as the first provider.
    const realEmailProviders = searchPackages(packages.map(toSearchEntry), 'email', {
      stack: 'api',
      limit: 6,
    })
      .map((h) => h.name)
      .filter((name) => packages.find((p) => p.name === name)?.molecule?.type === 'provider')
    expect(realEmailProviders[0]).toBeDefined()
    expect(realEmailProviders[0]).not.toBe('@molecule/api-emails-capture')
  })

  it('Wave 27 P0.4: surfaces a separate deduplicated framework-free app UI hit on unfiltered static-site queries only when UI/interaction relevance is positive, preserving exact matches, API-only, React, limits, and hidden packages', () => {
    const mockAppFrameworks = {
      react: { dependencies: { react: '19.0.0', 'react-dom': '19.0.0' } },
      vue: { dependencies: { vue: '3.5.0' } },
    }
    const entries: SearchSourceEntry[] = [
      // Static-site / deploy / feed API packages that crowd static queries.
      {
        name: '@molecule/api-static-site',
        stack: 'api',
        type: 'core',
        category: 'static-site',
        label: 'Static Site Builder',
        description: 'Static site generator for HTML builds.',
        intentHints: ['static site generator', 'static html build'],
      },
      {
        name: '@molecule/api-static-verify',
        stack: 'api',
        type: 'feature',
        category: 'static-verify',
        label: 'Static Site Verify',
        description: 'Verify static site HTML output and links.',
        intentHints: ['verify static site', 'static html check'],
      },
      {
        name: '@molecule/api-deploy-target-s3',
        stack: 'api',
        type: 'provider',
        category: 'deploy-target',
        label: 'S3 Static Deploy',
        description: 'Deploy static site builds to S3.',
        intentHints: ['deploy static site'],
      },
      {
        name: '@molecule/api-deploy-target-cf',
        stack: 'api',
        type: 'provider',
        category: 'deploy-target',
        label: 'Cloudflare Static Deploy',
        description: 'Deploy static site builds to Cloudflare Pages.',
        intentHints: ['static site hosting'],
      },
      {
        name: '@molecule/api-feed-rss',
        stack: 'api',
        type: 'feature',
        category: 'feed-rss',
        label: 'RSS & Atom Feeds',
        description: 'Generate RSS and Atom XML feeds for a static site.',
        intentHints: ['rss atom feed', 'static site feed'],
      },
      // Hidden scaffold-only package MUST stay hidden!
      {
        name: '@molecule/static-site-thin',
        stack: 'api',
        type: 'bundle',
        selection: 'scaffold-only',
        category: 'static-site',
        label: 'Static Site Thin Bundle',
        description: 'Internal scaffold-only static site bundle.',
        intentHints: ['static site interactive guide collapsible drawer'],
      },
      // Hidden neutral app UI package MUST also stay hidden!
      {
        name: '@molecule/app-hidden-drawer-html',
        stack: 'app',
        type: 'feature',
        selection: 'scaffold-only',
        category: 'drawer',
        label: 'Hidden Drawer',
        description: 'Collapsible interactive guide drawer for static HTML.',
        intentHints: ['interactive guide collapsible drawer'],
      },
      // Mock second framework-free neutral UI package (unseen interaction!).
      {
        name: '@molecule/app-drawer-html',
        stack: 'app',
        type: 'feature',
        category: 'drawer',
        label: 'Collapsible Guide Drawer (HTML)',
        description:
          'Accessible collapsible disclosure drawer for interactive guides without React.',
        intentHints: ['interactive guide collapsible drawer', 'static html drawer'],
        exports: ['renderGuideDrawer', 'guideDrawerScript'],
        quickStart:
          "import { renderGuideDrawer } from '@molecule/app-drawer-html'\nconst html = renderGuideDrawer({ title: 'Guide', items: [] })",
      },
      // Framework-bound React counterpart for the same feature.
      {
        name: '@molecule/app-drawer-react',
        stack: 'app',
        type: 'feature',
        framework: 'react',
        category: 'drawer',
        label: 'Collapsible Guide Drawer (React)',
        description: 'React collapsible disclosure drawer for interactive guides.',
        intentHints: ['interactive guide collapsible drawer', 'react drawer'],
        runtimeDependencies: ['react'],
      },
      // Higher-ranked unrelated API package matching static+site.
      {
        name: '@molecule/api-static-sitemap',
        stack: 'api',
        type: 'feature',
        category: 'sitemap',
        label: 'Static Sitemap',
        description: 'Generate XML sitemaps for static sites.',
        intentHints: ['static site sitemap xml'],
      },
    ]

    // 1. Unfiltered static-site query with genuine UI/interaction intent (`interactive guide collapsible drawer`)
    //    within tight `limit: 4` surfaces the separate deduplicated framework-free `@molecule/app-drawer-html`
    //    and NEVER surfaces hidden packages (`static-site-thin` / `app-hidden-drawer-html`).
    const interactiveHits = searchPackages(
      entries,
      'static site build interactive guide collapsible drawer',
      { appFrameworks: mockAppFrameworks, limit: 4 },
    )
    expect(interactiveHits).toHaveLength(4)
    expect(interactiveHits.map((h) => h.name)).toContain('@molecule/app-drawer-html')
    expect(interactiveHits.map((h) => h.name)).not.toContain('@molecule/static-site-thin')
    expect(interactiveHits.map((h) => h.name)).not.toContain('@molecule/app-hidden-drawer-html')
    // Deduplicated: no duplicate package names and React counterpart does not duplicate the slot.
    expect(new Set(interactiveHits.map((h) => h.name)).size).toBe(interactiveHits.length)
    expect(interactiveHits.map((h) => h.name)).not.toContain('@molecule/app-drawer-react')

    // 2. Negative control: feed-only output (`static site rss atom feed`) must NOT promote any
    //    irrelevant framework-free app UI package!
    const feedOnly = searchPackages(entries, 'static site rss atom feed', {
      appFrameworks: mockAppFrameworks,
      limit: 5,
    })
    expect(feedOnly.map((h) => h.name)).toContain('@molecule/api-feed-rss')
    expect(feedOnly.map((h) => h.name)).not.toContain('@molecule/app-drawer-html')
    expect(feedOnly.map((h) => h.name)).not.toContain('@molecule/static-site-thin')

    // 3. Explicit `stack: "api"` preserves API-only results (zero app packages).
    const apiOnly = searchPackages(
      entries,
      'static site build interactive guide collapsible drawer',
      { stack: 'api', appFrameworks: mockAppFrameworks, limit: 5 },
    )
    expect(apiOnly.every((h) => h.stack === 'api')).toBe(true)
    expect(apiOnly.map((h) => h.name)).not.toContain('@molecule/app-drawer-html')

    // 4. Explicit `framework: "react"` preserves React results.
    const reactOnly = searchPackages(
      entries,
      'static site build interactive guide collapsible drawer',
      { stack: 'app', framework: 'react', appFrameworks: mockAppFrameworks, limit: 5 },
    )
    expect(reactOnly.map((h) => h.name)).toContain('@molecule/app-drawer-react')

    // 5. Explicit `framework: "none"` excludes React bindings while keeping framework-free app UI.
    const noneOnly = searchPackages(entries, 'interactive guide collapsible drawer', {
      stack: 'app',
      framework: 'none',
      appFrameworks: mockAppFrameworks,
      limit: 5,
    })
    expect(noneOnly.map((h) => h.name)).toContain('@molecule/app-drawer-html')
    expect(noneOnly.map((h) => h.name)).not.toContain('@molecule/app-drawer-react')

    // 6. Exact package name and `limit: 1` are preserved untouched.
    const exact = searchPackages(entries, '@molecule/api-static-site', {
      appFrameworks: mockAppFrameworks,
      limit: 1,
    })
    expect(exact).toHaveLength(1)
    expect(exact[0]?.name).toBe('@molecule/api-static-site')

    // 7. Negated framework query ("without react") prefers framework-free counterpart over `-react`.
    const withoutReact = searchPackages(entries, 'static site collapsible drawer without react', {
      appFrameworks: mockAppFrameworks,
      limit: 4,
    })
    expect(withoutReact.map((h) => h.name)).toContain('@molecule/app-drawer-html')
    expect(withoutReact.map((h) => h.name)).not.toContain('@molecule/app-drawer-react')
  })
})
