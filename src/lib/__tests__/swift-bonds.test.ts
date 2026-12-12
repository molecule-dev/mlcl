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
  swiftBindingNames,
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
  it('keeps generated provider names unique when all Swift bindings are injected together', async () => {
    await writeSwiftBonds(app, ['@molecule/app-auth', ...swiftBindingNames()])
    const generated = await readFile(source, 'utf8')
    const names = Array.from(
      generated.matchAll(/^ {2}public typealias (\w+)/gm),
      (match) => match[1],
    )
    expect(names).toContain('Notifications')
    expect(names).toContain('ToastNotifications')
    expect(names).toContain('LiveCodeEditor')
    expect(names).toContain('OfflineWorker')
    expect(new Set(names).size).toBe(names.length)
  })
  it('injects bundled fonts, icon fonts and sequence providers', async () => {
    await changeSwiftBonds(
      app,
      [
        'fonts',
        'fonts-inter',
        'fonts-material-symbols',
        'date-range-picker-default',
        'timeline-default',
        'stepper-default',
      ].map((key) => '@molecule/app-' + key),
      { inject: true },
    )
    const content = await readFile(source, 'utf8')
    expect(content).toContain('fontInter() throws -> FontDefinition { try .load("inter") }')
    expect(content).toContain(
      'fontMaterialSymbols() throws -> FontDefinition { try .load("material-symbols") }',
    )
    expect(content).toContain('typealias Steps = StepSequence')
    expect(content).toContain('typealias Events = Chronology')
    expect(content).toContain('typealias Dates = DateSelection')
  })
  it('selects atom state and scoped preferences and injects native database and device contracts', async () => {
    await changeSwiftBonds(app, ['@molecule/app-state-jotai'], {
      replace: '@molecule/app-state-zustand',
    })
    await changeSwiftBonds(app, ['@molecule/app-storage-capacitor'], {
      replace: '@molecule/app-storage-localstorage',
    })
    await changeSwiftBonds(
      app,
      [
        'local-database',
        'local-database-sqlite-wasm',
        'push',
        'contacts',
        'geolocation',
        'camera',
        'status-dashboard-http',
        'motion',
        'haptics',
      ].map((name) => '@molecule/app-' + name),
      { inject: true },
    )
    const content = await readFile(source, 'utf8')
    for (const pattern of [
      'state = AtomBinding<String>',
      'PreferenceStorage(DefaultsStorage()',
      'LocalDatabaseBond.key',
      'SQLiteDatabaseProvider()',
      'DeviceBonds.push',
      'DeviceBonds.contacts',
      'DeviceBonds.geolocation',
      'DeviceBonds.camera',
      'StatusDashboardHTTP = HTTPDashboard',
      'Motion = MotionSample',
      'Haptics = HapticPattern',
    ])
      expect(content).toContain(pattern)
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
    expect(result).toContain('ReduxStore<String>')
    expect(result).toContain('MoleculeTheme.glass')
    expect(result).toContain('FileStorage(directory:')
    expect(result).toContain(
      'AuthViewModel(baseURL: baseURL, storage: credentials(baseURL: baseURL)',
    )
    for (const name of swiftPackages([])) expect(result).not.toContain('"' + name + '"')
    await changeSwiftBonds(app, ['@molecule/app-auth'], { inject: true })
    expect(await readFile(source, 'utf8')).toBe(result)
  })
  it('imports both modules for the standalone Axios transport and keeps typed bindings after add', async () => {
    await changeSwiftBonds(app, ['@molecule/app-http-axios'], { inject: true })
    const http = await readFile(source, 'utf8')
    expect(http).toContain('import MoleculeAuth')
    expect(http).toContain('import MoleculeFeatures')
    expect(http).toContain('public typealias AxiosTransport = NativeAxiosTransport')
    await changeSwiftBonds(
      app,
      [
        '@molecule/app-auth',
        '@molecule/app-ui',
        '@molecule/app-charts',
        '@molecule/app-ai-chat',
        '@molecule/app-file-upload',
      ],
      { inject: true },
    )
    const generated = await readFile(source, 'utf8')
    expect(generated.match(/^import MoleculeFeatures$/gm)).toHaveLength(1)
    for (const binding of [
      'TokenClient<Profile: Codable & Sendable> = JWTClient<Profile>',
      'StyleCatalog = ClassCatalog',
      'AdvancedChart = RichChart',
      'ConversationController = ChatSession',
      'UploadController = UploadSession',
      'AxiosTransport = NativeAxiosTransport',
    ])
      expect(generated).toContain('public typealias ' + binding)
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
    expect(wired).toContain('ReduxStore<String>')
    expect(swiftPackages([name, name], app)).toEqual([...swiftPackages([]), name])
    for (const invalid of ['@molecule/app-locales-missing', name + '")', name + '/../secret']) {
      await expect(changeSwiftBonds(app, [invalid], { inject: true })).rejects.toThrow(
        'No native Swift',
      )
    }
    expect(await readFile(source, 'utf8')).toBe(wired)
  })
  it('wires application services and shared account features only once', async () => {
    const packages = [
      'bonds-default',
      'bonds-default-react',
      'auth-shell-solid',
      'auth-shell-react',
      'settings-panel-svelte',
      'auth-ui-vue',
      'ide-angular',
      'query-tanstack',
      'i18n-i18next',
      'icons-molecule',
      'realtime-socketio',
      'file-upload-filepond',
      'routing-next',
      'ai-voice-parakeet',
    ].map((name) => '@molecule/app-' + name)
    await changeSwiftBonds(app, packages, { inject: true })
    const generated = await readFile(source, 'utf8')
    for (const name of packages) expect(generated).toContain(JSON.stringify(name))
    for (const model of [
      'AppRuntime',
      'AuthShellState',
      'AccountPanelState',
      'OAuthExchange',
      'IDEWorkspaceSession',
      'DocumentCache<Value>',
      'TranslationProvider',
      'MoleculeIcons',
      'SocketIOProvider',
      'FilePondUploader',
      'NextNavigator',
      'ParakeetVoiceProvider',
    ]) {
      expect(generated.split(' = ' + model + '\n'), model).toHaveLength(2)
    }
  })
  it('injects typed cache, routing, events, realtime and native device contracts', async () => {
    const requested = [
      'query',
      'query-memory',
      'routing',
      'logger',
      'analytics',
      'realtime',
      'realtime-socketio',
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
      'SocketIOClient = SocketIOProvider',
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
    expect(() => swiftPackages(['@molecule/app-realtime-socketio-unknown'])).toThrow(
      'No native Swift',
    )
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
      'drag-drop-dndkit',
      'feature-canvas',
      'feature-image-canvas',
      'whiteboard-canvas',
      'feature-animation-canvas',
      'canvas-engine',
      'flow-canvas',
      'mind-map-canvas',
      'map-drawing',
      'feature-graph-view',
      'three-viewer',
      'home-page',
      'billing',
      'chatbot-tester',
      'moderation-queue',
      'integration-card',
      'legal-pages',
      'plan-updated-page',
      'pricing-page',
      'medication-row',
      'muscle-group-badge',
      'video-call-controls',
      'editor-layout',
      'editor-toolbar',
      'drawing-toolbar',
      'layer-panel',
      'annotation-pin',
      'margin-notes',
      'wiki-page-header',
      'node-editor-panel',
      'carousel',
      'image-gallery',
      'image-gallery-editor',
      'photo-lightbox',
      'file-card',
      'file-dropzone',
      'slide-thumbnail',
      'reorderable-list',
      'feature-audio-effects-rack',
      'feature-audio-mixer',
      'feature-audio-waveform',
      'feature-piano-roll',
      'feature-track-lane',
      'feature-transport-bar',
      'feature-chapter-list',
      'audio-player',
      'audio-recorder',
      'now-playing-bar',
      'video-player',
      'feature-video-scrubber',
      'feature-video-timeline',
      'feature-barcode-scanner',
      'admin-table',
      'data-table-ui',
      'spreadsheet-grid',
      'kanban-board',
      'rule-builder',
      'feature-thread-tree',
      'search-ui',
      'listing-card',
      'vendor-card',
      'job-listing-row',
      'subscription-plan-card',
      'pricing-table',
      'loyalty-tier-badge',
      'order-timeline',
      'ticker-row',
      'transactions-table',
      'checklist',
      'flashcard-card',
      'quiz-card',
      'class-schedule',
      'gradebook',
      'leaderboard-row',
      'leaderboard-list',
      'reputation-badge',
      'note-card',
      'auth-brand-header',
      'auth-modal',
      'oauth-buttons',
      'oauth-logos',
      'onboarding-modal',
      'notification-center',
      'notifications-page',
      'root-error-boundary',
      'feature-flag-row',
      'stepper',
      'timeline',
      'stage-timeline',
      'status-timeline',
      'day-timeline',
      'log-viewer',
      'diff-viewer',
      'code-block',
      'http-inspector',
      'webhook-inspector',
      'trace-waterfall',
      'exif-panel',
      'header',
      'footer',
      'nav-chrome',
      'page-chrome',
      'detail-page-layout',
      'shell-layout',
      'top-nav-layout',
      'sidebar-layout',
      'storefront-chrome',
      'sparkline',
      'heatmap',
      'word-cloud',
      'chart-wrapper',
      'color-picker',
      'color-swatch-picker',
      'bias-indicator',
      'weather-card',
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
      'SortableList = SortableListModel',
      'CanvasSurface = DrawingScene',
      'ImageCanvas = ImageWorkspace',
      'WhiteboardCanvas = SketchBoard',
      'AnimationCanvas = MotionTimeline',
      'CanvasEngine = VectorWorkspace',
      'FlowCanvas = FlowDiagram',
      'MindMapCanvas = MindTree',
      'MapDrawing = DrawingSurface',
      'FeatureGraphView = FeatureGraph',
      'ThreeViewer = ModelScene',
      'HomePage = HomeGreeting',
      'Billing = AccountBilling',
      'ChatbotTester = BotSandbox',
      'ModerationQueue = ModerationReview',
      'IntegrationCard = IntegrationStatus',
      'LegalPages = LegalDocument',
      'PlanUpdatedPage = PaymentReturn',
      'PricingPage = PlanCatalog',
      'MedicationRow = MedicationRecord',
      'MuscleGroupBadge = MuscleGroup',
      'VideoCallControls = CallControls',
      'EditorLayout = CanvasLayout',
      'EditorToolbar = EditorActions',
      'DrawingToolbar = DrawingPalette',
      'LayerPanel = LayerStack',
      'AnnotationPin = PinBoard',
      'MarginNotes = AnnotatedDocument',
      'WikiPageHeader = WikiHeading',
      'NodeEditorPanel = NodeInspector',
      'Carousel = SlideDeck',
      'ImageGallery = GallerySelection',
      'ImageGalleryEditor = GalleryEditor',
      'PhotoLightbox = PhotoViewer',
      'FileCard = FileSummary',
      'FileDropzone = FileSelection',
      'SlideThumbnail = SlidePreview',
      'ReorderableList = ListOrder',
      'AudioEffectsRack = EffectChain',
      'AudioMixer = MixerConsole',
      'AudioWaveform = WaveformData',
      'PianoRoll = MidiGrid',
      'TrackLane = ClipTrack',
      'TransportBar = TransportState',
      'ChapterList = ChapterTimeline',
      'AudioPlayer = AudioTrack',
      'AudioRecorder = RecorderController',
      'NowPlayingBar = PlaybackQueue',
      'VideoPlayer = VideoTrack',
      'VideoScrubber = Filmstrip',
      'VideoTimeline = TimelineEditor',
      'BarcodeScanner = BarcodeReader',
      'AdminTable = AdminGrid',
      'DataTableUI = TableCard',
      'SpreadsheetGrid = Spreadsheet',
      'KanbanBoardUI = TaskBoard',
      'RuleBuilder = RuleEditor',
      'ThreadTree = CommentTree',
      'SearchUI = QuickSearch',
      'ListingCard = Listing',
      'VendorCard = VendorProfile',
      'JobListingRow = JobListing',
      'SubscriptionPlanCard = SubscriptionPlan',
      'PricingTable = PricingMatrix',
      'LoyaltyTierBadge = LoyaltyProgress',
      'OrderTimeline = OrderHistory',
      'TickerRow = MarketQuote',
      'TransactionsTable = TransactionLedger',
      'Checklist = TaskChecklist',
      'FlashcardCard = StudyCard',
      'QuizCard = QuizQuestion',
      'ClassSchedule = WeeklySchedule',
      'Gradebook = CourseGrades',
      'LeaderboardRow = RankedPlayer',
      'LeaderboardList = Standings',
      'ReputationBadge = ReputationScore',
      'NoteCard = StudyNote',
      'AuthBrandHeader = LoginBrand',
      'AuthModal = LoginSheet',
      'OAuthButtons = OAuthChoices',
      'OAuthLogos = ProviderMark',
      'OnboardingModal = OnboardingFlow',
      'NotificationCenter = NotificationPanel',
      'NotificationsPage = NotificationPager',
      'RootErrorBoundary = RootRecovery',
      'FeatureFlagRow = ManagedFeature',
      'Stepper = StepSequence',
      'Timeline = Chronology',
      'StageTimeline = StepSequence',
      'StatusTimeline = StepSequence',
      'DayTimeline = DayRail',
      'LogViewer = LogStream',
      'DiffViewer = LineDiff',
      'CodeBlock = CodeSnippet',
      'HttpInspector = RequestDraft',
      'WebhookInspector = DeliveryHistory',
      'TraceWaterfall = TraceLayout',
      'ExifPanel = PhotoMetadata',
      'Header = BrandHeader',
      'Footer = AppFooter',
      'NavChrome = NavigationLayout',
      'PageChrome = PageHeading',
      'DetailPageLayout = DetailPage',
      'ShellLayout = ShellFrame',
      'TopNavLayout = TopNavigation',
      'SidebarLayout = SidebarNavigation',
      'StorefrontChrome = Storefront',
      'SparklineChart = Sparkline',
      'HeatmapChart = Heatmap',
      'WordCloudChart = WordCloud',
      'ChartCard = ChartWrapper',
      'ColorPicker = PickerColor',
      'SwatchPicker = SwatchPalette',
      'BiasIndicator = BiasScore',
      'WeatherCard = WeatherReport',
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
