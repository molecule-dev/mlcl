import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Config } from '@oclif/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Check from '../../commands/check.js'
import { discoverPackages, planCheckSteps } from '../check.js'
import * as hooks from '../check-stop-hook.js'
import {
  changeSwiftBonds,
  swiftAppDirectory,
  swiftPackages,
  writeSwiftBonds,
} from '../swift-bonds.js'

describe('Swift app wiring', () => {
  let root: string, app: string, source: string
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'mlcl-swift-'))
    app = join(root, 'app')
    source = join(app, 'Sources/AppModel/Bonds.swift')
    await writeSwiftBonds(app, [])
    await writeFile(join(app, 'Package.swift'), '')
  })
  afterEach(async () => {
    await rm(root, { force: true, recursive: true })
  })
  it('selects one provider per category and injects an auth factory without losing swaps', async () => {
    expect(swiftAppDirectory(root)).toBe(app)
    expect(swiftAppDirectory(app)).toBe(app)
    const replacements = [
      '@molecule/app-state-redux',
      '@molecule/app-theme-css-variables-liquid-glass',
      '@molecule/app-storage-async-storage',
    ]
    for (const [i, name] of replacements.entries()) {
      await changeSwiftBonds(app, [name], { replace: swiftPackages([])[i] })
    }
    await changeSwiftBonds(app, ['@molecule/app-auth'], { inject: true })
    const result = await readFile(source, 'utf8')
    expect(result).toContain('HistoryStore<String>')
    expect(result).toContain('MoleculeTheme.glass')
    expect(result).toContain('FileStorage(directory:')
    expect(result).toContain(
      'AuthViewModel(baseURL: baseURL, storage: credentials(baseURL: baseURL)',
    )
    for (const name of swiftPackages([])) expect(result).not.toContain('"' + name + '"')
    await changeSwiftBonds(app, ['@molecule/app-auth'], { inject: true })
    expect(await readFile(source, 'utf8')).toBe(result)
  })
  it('validates locale packages against the installed SDK and keeps selections through swaps', async () => {
    const dir = join(app, 'Vendor/Molecule/Sources/MoleculeCore/Resources/locales')
    const name = '@molecule/app-locales-auth'
    await mkdir(dir, { recursive: true })
    await writeFile(join(dir, 'en.json'), JSON.stringify({ [name]: { login: 'Login' } }))
    await changeSwiftBonds(app, [name, name], { inject: true })
    await changeSwiftBonds(app, ['@molecule/app-state-redux'], {
      replace: '@molecule/app-state-zustand',
    })
    const wired = await readFile(source, 'utf8')
    expect(wired).toContain(
      'Translations(locale: locale).packs.filter { packages.contains($0.key) }',
    )
    expect(wired).toContain('HistoryStore<String>')
    expect(swiftPackages([name, name], app)).toEqual([...swiftPackages([]), name])
    for (const invalid of ['@molecule/app-locales-missing', name + '")', name + '/../secret']) {
      await expect(changeSwiftBonds(app, [invalid], { inject: true })).rejects.toThrow(
        'No native Swift',
      )
    }
    expect(await readFile(source, 'utf8')).toBe(wired)
  })
  it('injects typed cache, routing, events, realtime and native device contracts', async () => {
    const requested = [
      'query',
      'query-memory',
      'routing',
      'logger',
      'analytics',
      'realtime',
      'network',
      'badge',
      'clipboard',
      'biometrics',
      'device-calendar',
      'audio-recording',
      'share',
      'notification-center',
    ]
    await changeSwiftBonds(
      app,
      requested.map((name) => '@molecule/app-' + name),
      { inject: true },
    )
    const content = await readFile(source, 'utf8')
    for (const token of [
      'QueryCache<Data>()',
      'Router = Navigation',
      'Logger = EventClient',
      'AnalyticsClient = EventClient',
      'WebSocketClient()',
      'Notifications = Inbox',
      'Share = MoleculeShare',
      'DeviceBonds.network',
      'DeviceBonds.badge',
      'DeviceBonds.clipboard',
      'DeviceBonds.authentication',
      'DeviceBonds.calendar',
      'DeviceBonds.recorder',
    ])
      expect(content).toContain(token)
    expect(() => swiftPackages(['@molecule/app-realtime-socketio'])).toThrow('No native Swift')
  })
  it('resolves supported renderer aliases to one Swift declaration per feature', async () => {
    const names = [
      'progress-bar',
      'progress-rings',
      'achievement-card',
      'currency-display',
      'amount-input',
      'price-range-slider',
      'adjustment-slider',
      'password-generator',
      'password-strength-meter',
      'secret-row',
      'danger-zone',
      'settings-actions-bar',
      'settings-container',
      'notification-badge',
      'status-badge',
      'trend-chip',
      'status-summary',
      'hero-metric-card',
      'kpi-card',
      'rating-display',
      'rating-form',
      'survey-question',
      'vote-cluster',
      'nps-distribution',
      'emoji-reactions',
      'filter-bar',
      'tab-filter',
      'sort-picker',
      'tag-input',
      'search-autocomplete',
      'faceted-search',
      'action-menu',
      'breadcrumb',
      'bulk-action-toolbar',
      'collapsible-section',
      'empty-state',
      'pagination-bar',
      'section-divider',
      'list-item-row',
      'address-display',
      'contact-display',
      'contact-form',
      'author-bio-card',
      'avatar-stack',
      'presence-indicator',
      'newsletter-signup',
      'card-grid',
      'comparison-row',
      'detail-header',
      'info-display',
      'related-items-card',
      'floating-action-button',
      'help-button',
      'announcement-bar',
      'inline-edit',
      'safe-link',
      'copy-link-field',
      'share-link-card',
      'social-share-buttons',
      'embed-snippet',
      'join-code',
      'qr-code',
      'cookie-banner',
      'activity-feed',
      'activity-timeline',
      'audit-log-row',
      'inbox-row',
      'message-bubble',
      'message-preview',
      'typing-indicator',
      'notification-feed',
      'forum-thread-row',
      'countdown',
      'relative-time',
      'reading-progress-bar',
      'mini-calendar',
      'time-slot-picker',
      'habit-streak-card',
    ].flatMap((feature) =>
      ['angular', 'react', 'solid', 'svelte', 'vue'].map(
        (renderer) => `@molecule/app-${feature}-${renderer}`,
      ),
    )
    await changeSwiftBonds(app, names, { inject: true })
    const content = await readFile(source, 'utf8')
    for (const name of names) expect(content).toContain('"' + name + '"')
    for (const declaration of [
      'ProgressBar = ProgressMetric',
      'ProgressRings = [ProgressMetric]',
      'AchievementCard = Achievement',
      'CurrencyDisplay = Price',
      'AmountInput = AmountDraft',
      'PriceRangeSlider = PriceRange',
      'AdjustmentSlider = Adjustment',
      'PasswordGenerator = PasswordPolicy',
      'PasswordStrengthMeter = PasswordAssessment',
      'SecretRow = SecretEntry',
      'DangerZone = DestructiveAction',
      'SettingsActionsBar = SettingsSaveState',
      'SettingsContainer = SettingsNavigation',
      'NotificationBadge = NotificationCounter',
      'StatusBadge = StatusLabel',
      'TrendChip = TrendMetric',
      'StatusSummary = ServiceSummary',
      'HeroMetricCard = HeroMetric',
      'KpiCard = KpiMetric',
      'RatingDisplay = RatingScale',
      'RatingForm = ReviewDraft',
      'SurveyQuestion = SurveyField',
      'VoteCluster = VoteState',
      'NpsDistribution = NetPromoterDistribution',
      'EmojiReactions = ReactionList',
      'FilterBar = FilterState',
      'TabFilter = FilterTabs',
      'SortPicker = SortSelection',
      'TagInput = TagDraft',
      'SearchAutocomplete = SuggestionState',
      'FacetedSearch = FacetState',
      'ActionMenu = ActionMenuModel',
      'Breadcrumb = BreadcrumbTrail',
      'BulkActionToolbar = BulkSelection',
      'CollapsibleSection = SectionExpansion',
      'EmptyState = EmptyMessage',
      'PaginationBar = PageWindow',
      'SectionDivider = DividerLayout',
      'ListItemRow = ListRowModel',
      'AddressDisplay = MailingAddress',
      'ContactDisplay = ContactProfile',
      'ContactForm = ContactDraft',
      'AuthorBioCard = AuthorProfile',
      'AvatarStack = AvatarGroup',
      'PresenceIndicator = PresenceStatus',
      'NewsletterSignup = NewsletterDraft',
      'CardGrid = CardGridLayout',
      'ComparisonRow = MetricComparison',
      'DetailHeader = DetailHeading',
      'InfoDisplay = DefinitionFields',
      'RelatedItemsCard = RelatedItems',
      'FloatingActionButton = FloatingAction',
      'HelpButton = HelpAction',
      'AnnouncementBar = Announcement',
      'InlineEdit = InlineEditor',
      'SafeLink = LinkDestination',
      'CopyLinkField = CopyFeedback',
      'ShareLinkCard = SharedLink',
      'SocialShareButtons = SocialShare',
      'EmbedSnippet = EmbedTemplate',
      'JoinCode = JoinCodeEntry',
      'QRCode = QRPayload',
      'CookieBanner = CookiePreferences',
      'ActivityFeed = ActivityStream',
      'ActivityTimeline = EventTimeline',
      'AuditLogRow = AuditEntry',
      'InboxRow = MailSummary',
      'MessageBubble = ChatMessage',
      'MessagePreview = ConversationSummary',
      'TypingIndicator = TypingPulse',
      'NotificationFeed = NotificationStream',
      'ForumThreadRow = DiscussionThread',
      'Countdown = CountdownState',
      'RelativeTime = TimeDistance',
      'ReadingProgressBar = ReadingProgress',
      'MiniCalendar = MonthGrid',
      'TimeSlotPicker = SlotSelection',
      'HabitStreakCard = HabitStreak',
    ]) {
      expect(content.split('public typealias ' + declaration)).toHaveLength(2)
    }
    expect(() => swiftPackages(['@molecule/app-progress-bar-unknown'])).toThrow('No native Swift')
  })
  it('rejects invalid batches, wrong replacements and locally edited sources without partial writes', async () => {
    const before = await readFile(source, 'utf8')
    await expect(
      changeSwiftBonds(app, ['@molecule/app-state-redux', 'unknown'], { inject: true }),
    ).rejects.toThrow('No native Swift')
    await expect(
      changeSwiftBonds(app, ['@molecule/app-state-redux'], {
        replace: '@molecule/app-storage-localstorage',
      }),
    ).rejects.toThrow('--replace @molecule/app-state-zustand')
    expect(await readFile(source, 'utf8')).toBe(before)
    const edited = before + '// Local customization\n'
    await writeFile(source, edited)
    await expect(changeSwiftBonds(app, ['@molecule/app-auth'], { inject: true })).rejects.toThrow(
      'local edits',
    )
    expect(await readFile(source, 'utf8')).toBe(edited)
  })
  it('uses SwiftPM from standalone project roots with a launcher manifest', async () => {
    await writeFile(
      join(root, 'package.json'),
      JSON.stringify({ scripts: { build: 'swift build --package-path app' } }),
    )
    const { steps } = planCheckSteps(discoverPackages(root), {
      budgetMs: 120000,
      steps: ['typecheck', 'lint', 'build'],
      swiftDefaults: true,
    })
    expect(steps.map((s) => s.command)).toEqual(['swift build', 'swift test'])
    expect(steps.every((s) => s.dir === app)).toBe(true)
  })
  it('checks both app and API while respecting an explicit build-only selection', async () => {
    await writeFile(join(root, 'package.json'), JSON.stringify({ workspaces: ['api'] }))
    await mkdir(join(root, 'api'))
    await writeFile(
      join(root, 'api', 'package.json'),
      JSON.stringify({ scripts: { build: 'tsc' } }),
    )
    const packages = discoverPackages(root)
    const plan = planCheckSteps(packages, {
      budgetMs: 120000,
      steps: ['typecheck', 'lint', 'build'],
      swiftDefaults: true,
    })
    expect(plan.steps.map((s) => s.command)).toEqual(
      expect.arrayContaining(['swift build', 'swift test', 'npm run --silent build']),
    )
    expect(
      planCheckSteps(discoverPackages(app), { budgetMs: 10000, steps: ['build'] }).steps.map(
        (s) => s.command,
      ),
    ).toEqual(['swift build'])
  })
})

it('reports unit tests as run when the Swift check plan includes them by default', async () => {
  const config = await Config.load({ root: join(import.meta.dirname, '../../..') })
  const result = vi.spyOn(hooks, 'runRecordedCheck').mockResolvedValue({
    ok: true,
    report: 'PASS unit (app)',
    results: [
      {
        kind: 'unit',
        status: 'passed',
        name: 'unit (app)',
        durationMs: 5,
        errors: [],
        errorTotal: 0,
        logPath: '',
      },
    ],
  })
  vi.stubEnv('MOLECULE_UPGRADE_CHECK', '0')
  try {
    for (const args of [[], ['--json']]) {
      const cmd = new Check(args, config)
      const output: string[] = []
      cmd.log = (line = '') => {
        output.push(String(line))
      }
      await cmd.run()
      if (args.length) expect(JSON.parse(output.join('')).notRun).toEqual(['e2e'])
      else {
        expect(output.join('')).toContain('PASS unit (app)')
        expect(output.join('')).not.toContain('Tests did not run')
      }
    }
  } finally {
    result.mockRestore()
    vi.unstubAllEnvs()
  }
})
