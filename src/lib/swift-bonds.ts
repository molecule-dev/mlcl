import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

import { withProjectLock } from './project-lock.js'

const source = 'Sources/AppModel/Bonds.swift'
const prefix = '// mlcl packages: '

/** Native counterparts of app packages in the pinned workspace. Never emit user-supplied code. */
const providers = {
  state: {
    '@molecule/app-state-zustand': 'StateStore<String>("")',
    '@molecule/app-state-jotai': 'AtomBinding<String>("")',
    '@molecule/app-state-redux': 'ReduxStore<String>("")',
  },
  theme: {
    '@molecule/app-theme-css-variables': 'MoleculeTheme()',
    '@molecule/app-theme-css-variables-liquid-glass': 'MoleculeTheme.glass',
  },
  storage: {
    '@molecule/app-storage-localstorage': 'DefaultsStorage()',
    '@molecule/app-storage-capacitor':
      'PreferenceStorage(DefaultsStorage(), prefix: "CapacitorStorage.")',
    '@molecule/app-storage-async-storage': 'FileStorage(directory: directory)',
  },
} as const

const categories = Object.keys(providers) as (keyof typeof providers)[]
const defaults = categories.map((category) => Object.keys(providers[category])[0])
const auth = '@molecule/app-auth'

// SwiftPM resolves the SDK as one dependency. Inject the selected native types
// into the application module so consumers can use them through AppBonds.
const bindings: Record<string, [string, string]> = {
  '@molecule/app-country-flags': [
    'MoleculeCore',
    'public static let countryFlags = CountryFlags.bond',
  ],
  '@molecule/app-country-flags-country-flag-icons': [
    'MoleculeCore',
    'public static func flagArtwork() throws -> CountryFlags { try .standard() }',
  ],
  '@molecule/app-client-search': ['MoleculeCore', 'public typealias Index = any SearchIndex'],
  '@molecule/app-client-search-minisearch': [
    'MoleculeCore',
    'public typealias LocalIndex = LocalSearch',
  ],
  '@molecule/app-keyboard-shortcuts': [
    'MoleculeCore',
    'public typealias Shortcuts = any KeyboardShortcuts',
  ],
  '@molecule/app-keyboard-shortcuts-hotkeys': [
    'MoleculeCore',
    'public typealias Hotkeys = ShortcutRegistry',
  ],
  '@molecule/app-fonts': ['MoleculeCore', 'public typealias Typeface = FontDefinition'],
  '@molecule/app-stepper': ['MoleculeFeatures', 'public static let stepper = StepSequence.bond'],
  '@molecule/app-stepper-default': ['MoleculeFeatures', 'public typealias Steps = StepSequence'],
  '@molecule/app-timeline': ['MoleculeFeatures', 'public static let timeline = Chronology.bond'],
  '@molecule/app-timeline-default': ['MoleculeFeatures', 'public typealias Events = Chronology'],
  '@molecule/app-date-range-picker': [
    'MoleculeFeatures',
    'public static let datePicker = DateSelection.bond',
  ],
  '@molecule/app-date-range-picker-default': [
    'MoleculeFeatures',
    'public typealias Dates = DateSelection',
  ],
  '@molecule/app-filesystem': ['MoleculeCore', 'public typealias Files = AppFiles'],
  '@molecule/app-local-blob-store': ['MoleculeCore', 'public static let blobs = BlobStore.bond'],
  '@molecule/app-local-blob-store-web': [
    'MoleculeCore',
    'public typealias BinaryStore = BlobStore',
  ],
  '@molecule/app-ide-panel-logic': [
    'MoleculeFeatures',
    'public typealias PanelState = IDEPanelState',
  ],
  '@molecule/app-embeddable-chat-widget': [
    'MoleculeFeatures',
    'public typealias EmbeddableChatWidget = EmbeddedChat',
  ],
  '@molecule/app-battery': ['MoleculeFeatures', 'public typealias Battery = BatteryStatus'],
  '@molecule/app-brightness': ['MoleculeFeatures', 'public typealias Brightness = BrightnessState'],
  '@molecule/app-motion': ['MoleculeFeatures', 'public typealias Motion = MotionSample'],
  '@molecule/app-haptics': ['MoleculeFeatures', 'public typealias Haptics = HapticPattern'],
  '@molecule/app-screen-orientation': [
    'MoleculeFeatures',
    'public typealias ScreenOrientation = OrientationState',
  ],
  '@molecule/app-haptics-capacitor': [
    'MoleculeFeatures',
    'public typealias HapticsCapacitor = CapacitorFeedback',
  ],
  '@molecule/app-keyboard': ['MoleculeFeatures', 'public typealias Keyboard = KeyboardSession'],
  '@molecule/app-keyboard-capacitor': [
    'MoleculeFeatures',
    'public typealias KeyboardCapacitor = CapacitorKeyboard',
  ],
  '@molecule/app-keyboard-react-native': [
    'MoleculeFeatures',
    'public typealias KeyboardReactNative = ReactNativeKeyboard',
  ],
  '@molecule/app-status-bar': ['MoleculeFeatures', 'public typealias StatusBar = StatusBarSession'],
  '@molecule/app-status-bar-capacitor': [
    'MoleculeFeatures',
    'public typealias StatusBarCapacitor = CapacitorStatusBar',
  ],
  '@molecule/app-status-bar-react-native': [
    'MoleculeFeatures',
    'public typealias StatusBarReactNative = ReactNativeStatusBar',
  ],
  '@molecule/app-splash-screen': [
    'MoleculeFeatures',
    'public typealias SplashScreen = SplashController',
  ],
  '@molecule/app-splash-screen-capacitor': [
    'MoleculeFeatures',
    'public typealias SplashScreenCapacitor = CapacitorSplash',
  ],
  '@molecule/app-splash-screen-react-native': [
    'MoleculeFeatures',
    'public typealias SplashScreenReactNative = ReactNativeSplash',
  ],
  '@molecule/app-lifecycle': ['MoleculeFeatures', 'public typealias Lifecycle = LifecycleSession'],
  '@molecule/app-lifecycle-capacitor': [
    'MoleculeFeatures',
    'public typealias LifecycleCapacitor = CapacitorLifecycle',
  ],
  '@molecule/app-lifecycle-react-native': [
    'MoleculeFeatures',
    'public typealias LifecycleReactNative = ReactNativeLifecycle',
  ],
  '@molecule/app-canvas-logic': [
    'MoleculeFeatures',
    'public typealias CanvasLogic = DrawingViewport',
  ],
  '@molecule/app-margin-notes-html': [
    'MoleculeFeatures',
    'public typealias MarginNotesHTML = MarginDocument',
  ],
  '@molecule/app-contacts': [
    'MoleculeFeatures',
    'public static let contacts = DeviceBonds.contacts',
  ],
  '@molecule/app-camera': ['MoleculeFeatures', 'public static let camera = DeviceBonds.camera'],
  '@molecule/app-geolocation': [
    'MoleculeFeatures',
    'public static let geolocation = DeviceBonds.geolocation',
  ],
  '@molecule/app-push': ['MoleculeFeatures', 'public static let push = DeviceBonds.push'],
  '@molecule/app-push-capacitor': [
    'MoleculeFeatures',
    'public typealias PushCapacitor = CapacitorPush',
  ],
  '@molecule/app-push-react-native': [
    'MoleculeFeatures',
    'public typealias PushReactNative = ReactNativePush',
  ],
  '@molecule/app-status-dashboard': [
    'MoleculeFeatures',
    'public typealias StatusDashboardModel = ServiceHealth',
  ],
  '@molecule/app-status-dashboard-http': [
    'MoleculeFeatures',
    'public typealias StatusDashboardHTTP = HTTPDashboard',
  ],
  '@molecule/app-iap': ['MoleculeFeatures', 'public typealias IAP = PurchaseCenter'],
  '@molecule/app-iap-revenuecat': [
    'MoleculeFeatures',
    'public typealias IAPRevenueCat = RevenueCatAdapter',
  ],
  '@molecule/app-gallery': ['MoleculeFeatures', 'public typealias GallerySession = AssetGallery'],
  '@molecule/app-gallery-photoswipe': [
    'MoleculeFeatures',
    'public typealias GalleryPhotoSwipe = PhotoSwipeGallery',
  ],
  '@molecule/app-image-crop': ['MoleculeFeatures', 'public typealias ImageCrop = CropSession'],
  '@molecule/app-image-crop-cropperjs': [
    'MoleculeFeatures',
    'public typealias ImageCropCropperJS = RasterCropper',
  ],
  '@molecule/app-file-picker': [
    'MoleculeFeatures',
    'public typealias FilePicker = FilePickerOptions',
  ],
  '@molecule/app-file-picker-expo': [
    'MoleculeFeatures',
    'public typealias FilePickerExpo = ExpoDocumentPicker',
  ],
  '@molecule/app-color-picker': [
    'MoleculeFeatures',
    'public typealias ColorPickerSession = PaletteSession',
  ],
  '@molecule/app-color-picker-default': [
    'MoleculeFeatures',
    'public typealias ColorPickerDefault = DefaultPalette',
  ],
  '@molecule/app-ai-assistant': [
    'MoleculeFeatures',
    'public typealias AIAssistant = AssistantPanel',
  ],
  '@molecule/app-ai-assistant-default': [
    'MoleculeFeatures',
    'public typealias AIAssistantDefault = AssistantClient',
  ],
  '@molecule/app-ai-chat': ['MoleculeFeatures', 'public typealias AIChat = Conversation'],
  '@molecule/app-ai-chat-http': [
    'MoleculeFeatures',
    'public typealias AIChatHTTP = ConversationClient',
  ],
  '@molecule/app-ai-copilot': [
    'MoleculeFeatures',
    'public typealias AICopilot = CompletionRequest',
  ],
  '@molecule/app-ai-copilot-default': [
    'MoleculeFeatures',
    'public typealias AICopilotDefault = CompletionClient',
  ],
  '@molecule/app-ai-image-generator': [
    'MoleculeFeatures',
    'public typealias AIImageGenerator = ImagePrompt',
  ],
  '@molecule/app-ai-image-generator-default': [
    'MoleculeFeatures',
    'public typealias AIImageGeneratorDefault = GeneratedImageClient',
  ],
  '@molecule/app-ai-models': ['MoleculeFeatures', 'public typealias AIModels = ModelCatalog'],
  '@molecule/app-ai-voice': ['MoleculeFeatures', 'public typealias AIVoice = VoiceSession'],
  '@molecule/app-ai-voice-default': [
    'MoleculeFeatures',
    'public typealias AIVoiceDefault = VoiceController',
  ],
  '@molecule/app-device': ['MoleculeFeatures', 'public typealias NativeDevice = SystemDevice'],
  '@molecule/app-health': ['MoleculeFeatures', 'public typealias HealthData = HealthSample'],
  '@molecule/app-nfc': ['MoleculeFeatures', 'public typealias NFCTags = NDEFMessage'],
  '@molecule/app-bluetooth': [
    'MoleculeFeatures',
    'public typealias BluetoothRadio = BluetoothSnapshot',
  ],
  '@molecule/app-local-database': [
    'MoleculeCore',
    'public static let database = LocalDatabaseBond.key',
  ],
  '@molecule/app-local-database-sqlite-wasm': [
    'MoleculeCore',
    'public static let sqlite = SQLiteDatabaseProvider()',
  ],
  '@molecule/app-analytics-mixpanel': [
    'MoleculeCore',
    'public static func mixpanel(_ send: @escaping AnalyticsAdapter.Transport) -> AnalyticsAdapter { AnalyticsAdapter(.mixpanel, send: send) }',
  ],
  '@molecule/app-analytics-posthog': [
    'MoleculeCore',
    'public static func posthog(_ send: @escaping AnalyticsAdapter.Transport) -> AnalyticsAdapter { AnalyticsAdapter(.posthog, send: send) }',
  ],
  '@molecule/app-command-palette': [
    'MoleculeFeatures',
    'public typealias CommandPalette = CommandPaletteModel',
  ],
  '@molecule/app-command-palette-cmdk': [
    'MoleculeFeatures',
    'public typealias CommandPaletteCmdk = CmdkProvider',
  ],
  '@molecule/app-tour': ['MoleculeFeatures', 'public typealias Tour = GuidedTour'],
  '@molecule/app-tour-shepherd': [
    'MoleculeFeatures',
    'public typealias TourShepherd = ShepherdProvider',
  ],
  '@molecule/app-tree-view': ['MoleculeFeatures', 'public typealias TreeView = TextTree'],
  '@molecule/app-tree-view-default': [
    'MoleculeFeatures',
    'public typealias TreeViewDefault = DefaultTreeProvider',
  ],
  '@molecule/app-virtual-scroll': [
    'MoleculeFeatures',
    'public typealias VirtualScroll = VirtualViewport',
  ],
  '@molecule/app-virtual-scroll-tanstack': [
    'MoleculeFeatures',
    'public typealias VirtualScrollTanstack = TanStackProvider',
  ],
  '@molecule/app-drag-drop': ['MoleculeFeatures', 'public typealias DragDrop = DragSession'],
  '@molecule/app-drag-drop-dndkit': [
    'MoleculeFeatures',
    'public typealias DragDropDndKit = DndKitProvider',
  ],
  '@molecule/app-markdown-marked': [
    'MoleculeFeatures',
    'public typealias MarkedMarkdown = MarkedRenderer',
  ],
  '@molecule/app-markdown-react-markdown': [
    'MoleculeFeatures',
    'public typealias ComponentMarkdown = ComponentRenderer',
  ],
  '@molecule/app-rich-text-quill': [
    'MoleculeFeatures',
    'public typealias QuillEditor = DeltaEditor',
  ],
  '@molecule/app-code-editor-monaco': [
    'MoleculeFeatures',
    'public typealias MonacoEditor = SourceWorkspace',
  ],
  '@molecule/app-live-preview': [
    'MoleculeFeatures',
    'public typealias LivePreview = PreviewSession',
  ],
  '@molecule/app-live-preview-iframe': [
    'MoleculeFeatures',
    'public typealias IframePreview = WebPreview',
  ],
  '@molecule/app-http-axios': ['MoleculeAuth', 'public typealias RequestClient = APIClient'],
  '@molecule/app-calendar-fullcalendar': [
    'MoleculeFeatures',
    'public typealias CalendarFullCalendar = FullCalendarAdapter',
  ],
  '@molecule/app-data-table-tanstack': [
    'MoleculeFeatures',
    'public typealias DataTableTanStack = TanStackAdapter',
  ],
  '@molecule/app-kanban-default': [
    'MoleculeFeatures',
    'public typealias KanbanDefault = DefaultKanbanAdapter',
  ],
  '@molecule/app-charts-chartjs': [
    'MoleculeFeatures',
    'public typealias ChartsChartJS = ChartJSAdapter',
  ],
  '@molecule/app-maps-leaflet': [
    'MoleculeFeatures',
    'public typealias MapsLeaflet = LeafletAdapter',
  ],
  '@molecule/app-audio-expo': [
    'MoleculeFeatures',
    'public typealias AudioExpo = ExpoAudioProvider',
  ],
  '@molecule/app-audio-howler': [
    'MoleculeFeatures',
    'public typealias AudioHowler = HowlerAudioProvider',
  ],
  '@molecule/app-audio-recording-expo': [
    'MoleculeFeatures',
    'public typealias RecordingExpo = ExpoRecordingCapture',
  ],
  '@molecule/app-audio-recording-media-recorder': [
    'MoleculeFeatures',
    'public typealias RecordingMediaRecorder = MediaRecorderCapture',
  ],
  '@molecule/app-video-expo': [
    'MoleculeFeatures',
    'public typealias VideoExpo = ExpoVideoProvider',
  ],
  '@molecule/app-video-hls': ['MoleculeFeatures', 'public typealias VideoHLS = HLSVideoProvider'],
  '@molecule/app-file-upload-filepond': [
    'MoleculeFeatures',
    'public typealias FileUploadFilePond = FilePondUploader',
  ],
  '@molecule/app-routing-angular-router': [
    'MoleculeCore',
    'public typealias AngularRouter = AngularNavigator',
  ],
  '@molecule/app-routing-next': ['MoleculeCore', 'public typealias NextRouter = NextNavigator'],
  '@molecule/app-routing-react-navigation': [
    'MoleculeCore',
    'public typealias ReactNavigation = ScreenNavigator',
  ],
  '@molecule/app-routing-react-router': [
    'MoleculeCore',
    'public typealias ReactRouter = ReactNavigator',
  ],
  '@molecule/app-routing-solid-router': [
    'MoleculeCore',
    'public typealias SolidRouter = SolidNavigator',
  ],
  '@molecule/app-routing-sveltekit': [
    'MoleculeCore',
    'public typealias SvelteKitRouter = KitNavigator',
  ],
  '@molecule/app-routing-vue-router': ['MoleculeCore', 'public typealias VueRouter = VueNavigator'],
  '@molecule/app-bonds-default': [
    'MoleculeFeatures',
    'public typealias ApplicationRuntime = AppRuntime',
  ],
  '@molecule/app-badge-capacitor': [
    'MoleculeFeatures',
    'public typealias BadgeBridge = CapacitorBadge',
  ],
  '@molecule/app-clipboard-react-native': [
    'MoleculeFeatures',
    'public typealias ClipboardRN = ReactNativeClipboard',
  ],
  '@molecule/app-clipboard-web': [
    'MoleculeFeatures',
    'public typealias ClipboardBrowser = WebClipboard',
  ],
  '@molecule/app-network-react-native': [
    'MoleculeFeatures',
    'public typealias NetInfoBridge = ReactNativeNetwork',
  ],
  '@molecule/app-share-capacitor': [
    'MoleculeFeatures',
    'public typealias ShareBridge = CapacitorShare',
  ],
  '@molecule/app-platform': ['MoleculeFeatures', 'public typealias RuntimePlatform = HostPlatform'],
  '@molecule/app-icons': ['MoleculeUI', 'public typealias Icons = IconLibrary'],
  '@molecule/app-icons-molecule': ['MoleculeUI', 'public typealias IconsMolecule = MoleculeIcons'],
  '@molecule/app-ui-showcase': ['MoleculeUI', 'public typealias UIShowcase = ComponentShowcase'],
  '@molecule/app-inline-style-dom': [
    'MoleculeFeatures',
    'public typealias InlineStyleDOM = WebInlineStyle',
  ],
  '@molecule/app-overlay-dom': [
    'MoleculeFeatures',
    'public typealias OverlayDOM = WebOverlayStack',
  ],
  '@molecule/app-pointer-events-dom': [
    'MoleculeFeatures',
    'public typealias PointerEventsDOM = WebPointerStream',
  ],
  '@molecule/app-pwa-default': [
    'MoleculeFeatures',
    'public typealias PWADefault = ProgressiveWebApp',
  ],
  '@molecule/app-service-worker-default': [
    'MoleculeFeatures',
    'public typealias ServiceWorkerDefault = WebWorkerPolicy',
  ],
  '@molecule/app-version': [
    'MoleculeFeatures',
    'public typealias VersionClient = WebVersionMonitor',
  ],
  '@molecule/app-vite-config-default': [
    'MoleculeFeatures',
    'public typealias ViteConfigDefault = WebBuildConfig',
  ],
  '@molecule/app-ide': ['MoleculeFeatures', 'public typealias IDEWorkspace = WorkspaceLayout'],
  '@molecule/app-ide-default': [
    'MoleculeFeatures',
    'public typealias IDEDefault = DefaultWorkspaceProvider',
  ],
  '@molecule/app-e2e': ['MoleculeFeatures', 'public typealias E2E = E2ERunner'],
  '@molecule/app-e2e-fixtures-default': [
    'MoleculeFeatures',
    'public typealias E2EFixturesDefault = E2EFixtures',
  ],
  '@molecule/app-e2e-playwright': [
    'MoleculeFeatures',
    'public typealias E2EPlaywright = PlaywrightProvider',
  ],
  '@molecule/app-e2e-preview': [
    'MoleculeFeatures',
    'public typealias E2EPreview = PreviewProvider',
  ],
  '@molecule/app-i18n-i18next': ['MoleculeCore', 'public typealias I18next = TranslationProvider'],
  '@molecule/app-i18n-react-i18next': [
    'MoleculeCore',
    'public typealias TranslationObserver = TranslationProvider',
  ],
  '@molecule/app-realtime-socketio': [
    'MoleculeCore',
    'public typealias SocketIOClient = SocketIOProvider',
  ],
  '@molecule/app-utilities': ['MoleculeCore', 'public typealias AppUtilities = MoleculeUtilities'],
  '@molecule/app-react': ['MoleculeFeatures', 'public typealias ReactHooks = ReactBindings'],
  '@molecule/app-react-native': [
    'MoleculeFeatures',
    'public typealias NativeHooks = ReactNativeBindings',
  ],
  '@molecule/app-angular': [
    'MoleculeFeatures',
    'public typealias AngularServices = AngularBindings',
  ],
  '@molecule/app-vue': ['MoleculeFeatures', 'public typealias VueComposables = VueBindings'],
  '@molecule/app-solid': ['MoleculeFeatures', 'public typealias SolidSignals = SolidBindings'],
  '@molecule/app-svelte': ['MoleculeFeatures', 'public typealias SvelteStores = SvelteBindings'],
  '@molecule/app-framework-conformance': [
    'MoleculeFeatures',
    'public typealias BindingTrace = FrameworkConformance<Int>',
  ],
  '@molecule/app-ai-voice-parakeet': [
    'MoleculeFeatures',
    'public typealias ParakeetVoice = ParakeetVoiceProvider',
  ],
  '@molecule/app-ai-voice-whisper': [
    'MoleculeFeatures',
    'public typealias WhisperVoice = WhisperVoiceProvider',
  ],
  '@molecule/app-ai-voice-whistle': [
    'MoleculeFeatures',
    'public typealias WhistleVoice = WhistleVoiceProvider',
  ],
  '@molecule/app-styling': ['MoleculeUI', 'public typealias Styling = StyleRules'],
  '@molecule/app-theme-nativewind': [
    'MoleculeUI',
    'public typealias ThemeNativewind = NativeThemeController',
  ],
  '@molecule/app-ui-tailwind-glass': [
    'MoleculeUI',
    'public typealias UITailwindGlass = GlassClassMap',
  ],
  '@molecule/app-styling-tailwind': [
    'MoleculeUI',
    'public typealias StylingTailwind = TailwindStyles',
  ],
  '@molecule/app-ui-nativewind': ['MoleculeUI', 'public typealias UINativewind = NativeClassMap'],
  '@molecule/app-ui-tailwind': ['MoleculeUI', 'public typealias UITailwind = TailwindPalette'],
  '@molecule/app-react-ui-kit-components': [
    'MoleculeUI',
    'public typealias ReactUIKITComponents = SharedKit',
  ],
  '@molecule/app-ui-angular': ['MoleculeUI', 'public typealias UIAngular = NativeForm'],
  '@molecule/app-ui-react': ['MoleculeUI', 'public typealias UIReact = NativeForm'],
  '@molecule/app-ui-react-native': ['MoleculeUI', 'public typealias UIReactNative = NativeForm'],
  '@molecule/app-ui-solid': ['MoleculeUI', 'public typealias UISolid = NativeForm'],
  '@molecule/app-ui-svelte': ['MoleculeUI', 'public typealias UISvelte = NativeForm'],
  '@molecule/app-ui-vue': ['MoleculeUI', 'public typealias UIVue = NativeForm'],
  '@molecule/app-bond': ['MoleculeCore', 'public static let registry = BondRegistry()'],
  '@molecule/app-routing': [
    'MoleculeCore',
    'public typealias Router = Navigation\n  public typealias AppRouter = NativeRouter',
  ],
  '@molecule/app-query': [
    'MoleculeCore',
    'public typealias Query<Value: Sendable> = QueryCache<Value>\n  public typealias QueryResources = QueryResource',
  ],
  '@molecule/app-query-memory': [
    'MoleculeCore',
    'public static let cache = QueryCache<Data>()\n  public typealias MemoryQueries = MemoryQueryClient',
  ],
  '@molecule/app-analytics': ['MoleculeCore', 'public typealias AnalyticsClient = EventClient'],
  '@molecule/app-logger': ['MoleculeCore', 'public typealias Logger = EventClient'],
  '@molecule/app-realtime': [
    'MoleculeCore',
    'public static let realtime: any Realtime = WebSocketClient()\n  public typealias RealtimeAPI = RealtimeBinding',
  ],
  '@molecule/app-notification-center': [
    'MoleculeCore',
    'public typealias Notifications = Inbox\n  public typealias FeedOptions = NotificationCenterOptions',
  ],
  '@molecule/app-notification-center-default': [
    'MoleculeCore',
    'public static func inbox() -> Inbox { Inbox() }\n  public typealias FeedProvider = DefaultNotificationProvider',
  ],
  '@molecule/app-i18n-default': [
    'MoleculeCore',
    'public static func translations(_ tag: String) throws -> Translations {\n    try Translations(locale: tag)\n  }',
  ],
  '@molecule/app-audio': [
    'MoleculeFeatures',
    'public typealias Audio = Playback\n  public typealias AudioSessionModel = MediaSession',
  ],
  '@molecule/app-audio-recording': [
    'MoleculeFeatures',
    'public typealias Recorder = RecordingSession\n  public typealias AudioRecording = AudioRecordingService\n  public static let microphone = DeviceBonds.recorder',
  ],
  '@molecule/app-network': ['MoleculeFeatures', 'public static let network = DeviceBonds.network'],
  '@molecule/app-device-calendar': [
    'MoleculeFeatures',
    'public static let calendar = DeviceBonds.calendar',
  ],
  '@molecule/app-biometrics': [
    'MoleculeFeatures',
    'public static let biometrics = DeviceBonds.authentication',
  ],
  '@molecule/app-clipboard': [
    'MoleculeFeatures',
    'public static let clipboard = DeviceBonds.clipboard',
  ],
  '@molecule/app-badge': ['MoleculeFeatures', 'public static let badge = DeviceBonds.badge'],
  '@molecule/app-share': [
    'MoleculeFeatures',
    '#if canImport(SwiftUI)\n    public typealias Share = MoleculeShare\n  #endif',
  ],
  [auth]: [
    'MoleculeAuth',
    'public typealias Account = AuthViewModel\n  public typealias TokenClient<Profile: Codable & Sendable> = JWTClient<Profile>',
  ],
  '@molecule/app-http': [
    'MoleculeAuth',
    'public static let http: any HTTPTransport = HTTPClient()',
  ],
  '@molecule/app-theme': ['MoleculeCore', 'public typealias Theme = MoleculeTheme'],
  '@molecule/app-storage': ['MoleculeCore', 'public typealias Persistence = any Storage'],
  '@molecule/app-state': [
    'MoleculeCore',
    'public typealias State<Value: Sendable> = StateStore<Value>',
  ],
  '@molecule/app-i18n': [
    'MoleculeCore',
    'public typealias LocalePack = Translations\n  public typealias LocaleProvider = TranslationProvider',
  ],
  '@molecule/app-forms': [
    'MoleculeUI',
    'public typealias Form = AccountForm\n  public typealias FormControl = FormController',
  ],
  '@molecule/app-ui': ['MoleculeUI', 'public typealias Column<Row> = MoleculeColumn<Row>'],
  '@molecule/app-calendar': ['MoleculeFeatures', 'public typealias Calendar = Schedule'],
  '@molecule/app-charts': ['MoleculeFeatures', 'public typealias Chart = ChartModel'],
  '@molecule/app-maps': ['MoleculeFeatures', 'public typealias Map = MapModel'],
  '@molecule/app-video': [
    'MoleculeFeatures',
    'public typealias Video = Playback\n  public typealias VideoPlayerModel = VideoPlaybackController',
  ],
  '@molecule/app-markdown': ['MoleculeFeatures', 'public typealias Markdown = MarkdownDocument'],
  '@molecule/app-code-editor': ['MoleculeFeatures', 'public typealias Editor = CodeWorkspace'],
  '@molecule/app-rich-text': ['MoleculeFeatures', 'public typealias RichText = TextDocument'],
  '@molecule/app-file-upload': [
    'MoleculeFeatures',
    'public typealias Uploads = UploadQueue\n  public typealias UploadInstance = FileUploadInstance',
  ],
  '@molecule/app-kanban': [
    'MoleculeFeatures',
    'public typealias Board<Card: Identifiable & Sendable> = KanbanBoard<Card> where Card.ID: Sendable',
  ],
  '@molecule/app-data-table': [
    'MoleculeFeatures',
    'public typealias Table<Row: Identifiable & Sendable> = TableModel<Row> where Row.ID: Sendable',
  ],
}

bindings['@molecule/app-query-tanstack'] = [
  'MoleculeCore',
  'public typealias ObservableCache<Value: Sendable> = DocumentCache<Value>',
]
const appBindings: Record<string, [string, string]> = {
  'auth-shell': ['MoleculeUI', 'public typealias AuthShell = AuthShellState'],
  'auth-ui': ['MoleculeUI', 'public typealias AuthUI = OAuthExchange'],
  'settings-panel': [
    'MoleculeUI',
    'public typealias AccountSettings = AccountPanelState\n  public typealias SettingsHost = SettingsAccountHost',
  ],
  ide: ['MoleculeFeatures', 'public typealias WorkspaceEditor = IDEWorkspaceSession'],
  'bonds-default': bindings['@molecule/app-bonds-default'],
}
for (const [feature, binding] of Object.entries(appBindings)) {
  for (const renderer of ['angular', 'react', 'solid', 'svelte', 'vue']) {
    bindings[`@molecule/app-${feature}-${renderer}`] = binding
  }
}

// Expose the higher-level services alongside the lower-level types so an
// injected feature can be configured without importing another adapter.
for (const [feature, alias] of Object.entries({
  'iap-revenuecat': 'PurchaseSDK = RevenueCatSDKStore',
  'audio-recording-media-recorder': 'MediaRecordingDriver = RecordingDriver',
  'audio-recording-expo': 'ExpoRecordingDriver = RecordingDriver',
  'i18n-react-i18next': 'TranslationHook = TranslationHooks',
  'video-hls': 'AdaptiveVideo = HLSMaster',
  'image-crop-cropperjs': 'CropperController = CropController',
  'canvas-logic': 'CanvasInput = CanvasSurfaceInput',
  'ide-panel-logic':
    'IDEPanelController = IDEWorkbench\n  public typealias ModelControls = IDEModelControls',
  'ai-voice': 'VoiceEngines = VoiceEngineRegistry',
  'code-editor-monaco':
    'MonacoController = MonacoSession\n  public typealias LiveCodeEditor = MonacoBrowser',
  'rich-text-quill':
    'QuillController = QuillSession\n  public typealias LiveRichText = QuillBrowser',
  'markdown-react-markdown':
    'ComponentPipeline = MarkdownPipeline\n  public typealias LiveComponentMarkdown = ReactMarkdownBrowser',
  'markdown-marked':
    'MarkedPipeline = MarkdownPipeline\n  public typealias LiveMarkdown = MarkedBrowser',
  'pwa-default': 'PageUpdates = WebPageUpdates',
  'service-worker-default':
    'WorkerCache = WebWorkerCache\n  public typealias OfflineWorker = OfflineProject',
  version: 'ReleaseBuild = ReleaseAssets',
  'vite-config-default':
    'ViteFramework = FrameworkViteConfig\n  public typealias OfflineBuild = OfflineProject',
  'framework-conformance':
    'ConformanceCase = FrameworkBindingCase\n  public typealias ReferenceCatalog = FrameworkReference',
  'local-blob-store-web': 'LiveBlobStore = BrowserBlobStore',
  'inline-style-dom': 'StyleHost = BrowserHost',
  'overlay-dom': 'OverlayHost = BrowserOverlays',
  'pointer-events-dom': 'PointerHost = BrowserPointers',
  'clipboard-web': 'LiveClipboard = BrowserClipboard',
  react: 'ReactHookScope = FrameworkHooks',
  'ui-react': 'ReactShell = RendererShell',
  'react-native': 'ReactNativeHookScope = FrameworkHooks',
  'ui-react-native': 'ReactNativeShell = RendererShell',
  angular: 'AngularHookScope = FrameworkHooks',
  'ui-angular': 'AngularShell = RendererShell',
  vue: 'VueHookScope = FrameworkHooks',
  'ui-vue': 'VueShell = RendererShell',
  solid: 'SolidHookScope = FrameworkHooks',
  'ui-solid': 'SolidShell = RendererShell',
  svelte: 'SvelteHookScope = FrameworkHooks',
  'ui-svelte': 'SvelteShell = RendererShell',
  routing: 'NativeHistory = HistoryRouter',
  'routing-angular-router': 'AngularNavigation = AngularRouteEvent',
  'routing-next': 'NextNavigation = NextRouteEvent',
  'routing-react-navigation': 'ScreenNavigation = ScreenRouteEvent',
  'routing-react-router': 'ReactRouterNavigation = ReactRouteEvent',
  'routing-solid-router': 'SolidNavigation = SolidRouteEvent',
  'routing-sveltekit': 'KitNavigation = KitRouteEvent',
  'routing-vue-router':
    'VueNavigation = VueRouteEvent\n  public typealias VueRouteScope = VueRouterScope',
  'calendar-fullcalendar': 'FullCalendarController = FullCalendarSession',
  'data-table-tanstack': 'TanStackController = TanStackRecords',
  'kanban-default': 'DefaultBoardController = DefaultRecordBoard',
  'charts-chartjs':
    'ChartJSService = ChartJSController\n  public typealias LiveChart = ChartJSBrowser',
  'maps-leaflet': 'LeafletController = LeafletSession\n  public typealias LiveMap = LeafletBrowser',
  calendar: 'CalendarModel = CalendarSession',
  'data-table': 'RecordModel = RecordSession',
  charts: 'ChartController = ChartSession\n  public typealias AdvancedChart = RichChart',
  maps: 'MapController = MapSession',
  'ai-assistant': 'AssistantStream = StreamingAssistant',
  'ai-assistant-default': 'AssistantController = AssistantSession',
  'ai-chat':
    'ChatTranscript = AssistantTranscript\n  public typealias ConversationController = ChatSession',
  'e2e-fixtures-default': 'BrowserAssertions = E2EAssertions',
  'styling-tailwind': 'StyleSession = KitStyleSession',
  'file-upload': 'UploadController = UploadSession',
  'file-upload-filepond': 'FilePondClient = FilePondProvider',
  'ui-tailwind': 'WebCatalog = ClassCatalog',
  'ui-nativewind': 'NativeCatalog = ClassCatalog',
  'ai-chat-http': 'ChatHTTPProvider = HTTPChatProvider',
  'ai-copilot-default': 'CopilotStream = StreamingCopilot',
  'ai-image-generator-default': 'ImageStream = StreamingImageGenerator',
  'analytics-mixpanel':
    'MixpanelClient = MixpanelAnalytics\n  public typealias SessionReplay = MixpanelReplay',
  'analytics-posthog': 'PostHogClient = PostHogAnalytics',
  'http-axios':
    'AxiosClient = AxiosHTTPClient\n  public typealias AxiosTransport = NativeAxiosTransport',
  'client-search-minisearch': 'MiniSearchProvider = MiniSearchIndex',
  'bonds-default': 'SharedDefaults = DefaultBonds\n  public typealias Shell = RendererBootstrap',
  badge: 'BadgeService = BadgeController',
  brightness: 'DisplayBrightness = BrightnessController',
  clipboard: 'Pasteboard = ClipboardService',
  'device-calendar':
    'EventStore = DeviceEventStore\n  public typealias DeviceCalendarService = DeviceCalendarClient',
  biometrics: 'DeviceAuthentication = BiometricService',
  ui: 'SwiftKit = KitProvider\n  public typealias ToastNotifications = ToastQueue\n  public typealias StyleCatalog = ClassCatalog',
})) {
  bindings['@molecule/app-' + feature][1] += '\n  public typealias ' + alias
}

// These web packages share a native model across all five renderers. Reuse
// the same declaration when multiple aliases appear in one package selection.
for (const [feature, declaration] of Object.entries({
  'filter-bar': 'public typealias FilterBar = FilterState',
  'tab-filter': 'public typealias TabFilter = FilterTabs',
  'sort-picker': 'public typealias SortPicker = SortSelection',
  'tag-input': 'public typealias TagInput = TagDraft',
  'search-autocomplete': 'public typealias SearchAutocomplete = SuggestionState',
  'faceted-search': 'public typealias FacetedSearch = FacetState',
  'action-menu': 'public typealias ActionMenu = ActionMenuModel',
  breadcrumb: 'public typealias Breadcrumb = BreadcrumbTrail',
  'bulk-action-toolbar': 'public typealias BulkActionToolbar = BulkSelection',
  'collapsible-section': 'public typealias CollapsibleSection = SectionExpansion',
  'empty-state': 'public typealias EmptyState = EmptyMessage',
  'pagination-bar': 'public typealias PaginationBar = PageWindow',
  'section-divider': 'public typealias SectionDivider = DividerLayout',
  'list-item-row': 'public typealias ListItemRow = ListRowModel',
  'address-display': 'public typealias AddressDisplay = MailingAddress',
  'contact-display': 'public typealias ContactDisplay = ContactProfile',
  'contact-form': 'public typealias ContactForm = ContactDraft',
  'author-bio-card': 'public typealias AuthorBioCard = AuthorProfile',
  'avatar-stack': 'public typealias AvatarStack = AvatarGroup',
  'presence-indicator': 'public typealias PresenceIndicator = PresenceStatus',
  'newsletter-signup': 'public typealias NewsletterSignup = NewsletterDraft',
  'card-grid': 'public typealias CardGrid = CardGridLayout',
  'comparison-row': 'public typealias ComparisonRow = MetricComparison',
  'detail-header': 'public typealias DetailHeader = DetailHeading',
  'info-display': 'public typealias InfoDisplay = DefinitionFields',
  'related-items-card': 'public typealias RelatedItemsCard = RelatedItems',
  'floating-action-button': 'public typealias FloatingActionButton = FloatingAction',
  'help-button': 'public typealias HelpButton = HelpAction',
  'announcement-bar': 'public typealias AnnouncementBar = Announcement',
  'inline-edit': 'public typealias InlineEdit = InlineEditor',
  'safe-link': 'public typealias SafeLink = LinkDestination',
  'copy-link-field': 'public typealias CopyLinkField = CopyFeedback',
  'share-link-card': 'public typealias ShareLinkCard = SharedLink',
  'social-share-buttons': 'public typealias SocialShareButtons = SocialShare',
  'embed-snippet': 'public typealias EmbedSnippet = EmbedTemplate',
  'join-code': 'public typealias JoinCode = JoinCodeEntry',
  'qr-code': 'public typealias QRCode = QRPayload',
  'cookie-banner': 'public typealias CookieBanner = CookiePreferences',
  'activity-feed': 'public typealias ActivityFeed = ActivityStream',
  'activity-timeline': 'public typealias ActivityTimeline = EventTimeline',
  'audit-log-row': 'public typealias AuditLogRow = AuditEntry',
  'inbox-row': 'public typealias InboxRow = MailSummary',
  'message-bubble': 'public typealias MessageBubble = ChatMessage',
  'message-preview': 'public typealias MessagePreview = ConversationSummary',
  'typing-indicator': 'public typealias TypingIndicator = TypingPulse',
  'notification-feed': 'public typealias NotificationFeed = NotificationStream',
  'forum-thread-row': 'public typealias ForumThreadRow = DiscussionThread',
  countdown: 'public typealias Countdown = CountdownState',
  'relative-time': 'public typealias RelativeTime = TimeDistance',
  'reading-progress-bar': 'public typealias ReadingProgressBar = ReadingProgress',
  'mini-calendar': 'public typealias MiniCalendar = MonthGrid',
  'time-slot-picker': 'public typealias TimeSlotPicker = SlotSelection',
  'habit-streak-card': 'public typealias HabitStreakCard = HabitStreak',
  'listing-card': 'public typealias ListingCard = Listing',
  'vendor-card': 'public typealias VendorCard = VendorProfile',
  'job-listing-row': 'public typealias JobListingRow = JobListing',
  'subscription-plan-card': 'public typealias SubscriptionPlanCard = SubscriptionPlan',
  'pricing-table': 'public typealias PricingTable = PricingMatrix',
  'loyalty-tier-badge': 'public typealias LoyaltyTierBadge = LoyaltyProgress',
  'order-timeline': 'public typealias OrderTimeline = OrderHistory',
  'ticker-row': 'public typealias TickerRow = MarketQuote',
  'transactions-table': 'public typealias TransactionsTable = TransactionLedger',
  checklist: 'public typealias Checklist = TaskChecklist',
  'flashcard-card': 'public typealias FlashcardCard = StudyCard',
  'quiz-card': 'public typealias QuizCard = QuizQuestion',
  'class-schedule': 'public typealias ClassSchedule = WeeklySchedule',
  gradebook: 'public typealias Gradebook = CourseGrades',
  'leaderboard-row': 'public typealias LeaderboardRow = RankedPlayer',
  'leaderboard-list': 'public typealias LeaderboardList = Standings',
  'reputation-badge': 'public typealias ReputationBadge = ReputationScore',
  'note-card': 'public typealias NoteCard = StudyNote',
  'auth-brand-header': 'public typealias AuthBrandHeader = LoginBrand',
  'auth-modal': 'public typealias AuthModal = LoginSheet',
  'oauth-buttons': 'public typealias OAuthButtons = OAuthChoices',
  'oauth-logos': 'public typealias OAuthLogos = ProviderMark',
  'onboarding-modal': 'public typealias OnboardingModal = OnboardingFlow',
  'notification-center': 'public typealias NotificationCenter = NotificationPanel',
  'notifications-page': 'public typealias NotificationsPage = NotificationPager',
  'root-error-boundary': 'public typealias RootErrorBoundary = RootRecovery',
  'feature-flag-row': 'public typealias FeatureFlagRow = ManagedFeature',
  stepper: 'public typealias Stepper = StepSequence',
  timeline: 'public typealias Timeline = Chronology',
  'stage-timeline': 'public typealias StageTimeline = StepSequence',
  'status-timeline': 'public typealias StatusTimeline = StepSequence',
  'day-timeline': 'public typealias DayTimeline = DayRail',
  'log-viewer': 'public typealias LogViewer = LogStream',
  'diff-viewer': 'public typealias DiffViewer = LineDiff',
  'code-block': 'public typealias CodeBlock = CodeSnippet',
  'http-inspector': 'public typealias HttpInspector = RequestDraft',
  'webhook-inspector': 'public typealias WebhookInspector = DeliveryHistory',
  'trace-waterfall': 'public typealias TraceWaterfall = TraceLayout',
  'exif-panel': 'public typealias ExifPanel = PhotoMetadata',
  header: 'public typealias Header = BrandHeader',
  footer: 'public typealias Footer = AppFooter',
  'nav-chrome': 'public typealias NavChrome = NavigationLayout',
  'page-chrome': 'public typealias PageChrome = PageHeading',
  'detail-page-layout': 'public typealias DetailPageLayout = DetailPage',
  'shell-layout': 'public typealias ShellLayout = ShellFrame',
  'top-nav-layout': 'public typealias TopNavLayout = TopNavigation',
  'sidebar-layout': 'public typealias SidebarLayout = SidebarNavigation',
  'storefront-chrome': 'public typealias StorefrontChrome = Storefront',
  sparkline: 'public typealias SparklineChart = Sparkline',
  heatmap: 'public typealias HeatmapChart = Heatmap',
  'word-cloud': 'public typealias WordCloudChart = WordCloud',
  'chart-wrapper': 'public typealias ChartCard = ChartWrapper',
  'color-picker': 'public typealias ColorPicker = PickerColor',
  'color-swatch-picker': 'public typealias SwatchPicker = SwatchPalette',
  'bias-indicator': 'public typealias BiasIndicator = BiasScore',
  'weather-card': 'public typealias WeatherCard = WeatherReport',
  'moderation-queue': 'public typealias ModerationQueue = ModerationReview',
  'integration-card': 'public typealias IntegrationCard = IntegrationStatus',
  'legal-pages': 'public typealias LegalPages = LegalDocument',
  'plan-updated-page': 'public typealias PlanUpdatedPage = PaymentReturn',
  'pricing-page': 'public typealias PricingPage = PlanCatalog',
  'medication-row': 'public typealias MedicationRow = MedicationRecord',
  'muscle-group-badge': 'public typealias MuscleGroupBadge = MuscleGroup',
  'video-call-controls': 'public typealias VideoCallControls = CallControls',
  'editor-layout': 'public typealias EditorLayout = CanvasLayout',
  'editor-toolbar': 'public typealias EditorToolbar = EditorActions',
  'drawing-toolbar': 'public typealias DrawingToolbar = DrawingPalette',
  'layer-panel': 'public typealias LayerPanel = LayerStack',
  'annotation-pin': 'public typealias AnnotationPin = PinBoard',
  'margin-notes': 'public typealias MarginNotes = AnnotatedDocument',
  'wiki-page-header': 'public typealias WikiPageHeader = WikiHeading',
  'node-editor-panel': 'public typealias NodeEditorPanel = NodeInspector',
  carousel: 'public typealias Carousel = SlideDeck',
  'image-gallery': 'public typealias ImageGallery = GallerySelection',
  'image-gallery-editor': 'public typealias ImageGalleryEditor = GalleryEditor',
  'photo-lightbox': 'public typealias PhotoLightbox = PhotoViewer',
  'file-card': 'public typealias FileCard = FileSummary',
  'file-dropzone': 'public typealias FileDropzone = FileSelection',
  'slide-thumbnail': 'public typealias SlideThumbnail = SlidePreview',
  'reorderable-list': 'public typealias ReorderableList = ListOrder',
  'feature-audio-effects-rack': 'public typealias AudioEffectsRack = EffectChain',
  'feature-audio-mixer': 'public typealias AudioMixer = MixerConsole',
  'feature-audio-waveform': 'public typealias AudioWaveform = WaveformData',
  'feature-piano-roll': 'public typealias PianoRoll = MidiGrid',
  'feature-track-lane': 'public typealias TrackLane = ClipTrack',
  'feature-transport-bar': 'public typealias TransportBar = TransportState',
  'feature-chapter-list': 'public typealias ChapterList = ChapterTimeline',
  'audio-player': 'public typealias AudioPlayer = AudioTrack',
  'audio-recorder': 'public typealias AudioRecorder = RecorderController',
  'now-playing-bar': 'public typealias NowPlayingBar = PlaybackQueue',
  'video-player': 'public typealias VideoPlayer = VideoTrack',
  'feature-video-scrubber': 'public typealias VideoScrubber = Filmstrip',
  'feature-video-timeline': 'public typealias VideoTimeline = TimelineEditor',
  'feature-barcode-scanner': 'public typealias BarcodeScanner = BarcodeReader',
  'admin-table': 'public typealias AdminTable = AdminGrid',
  'data-table-ui': 'public typealias DataTableUI = TableCard',
  'spreadsheet-grid': 'public typealias SpreadsheetGrid = Spreadsheet',
  'kanban-board': 'public typealias KanbanBoardUI = TaskBoard',
  'rule-builder': 'public typealias RuleBuilder = RuleEditor',
  'feature-thread-tree': 'public typealias ThreadTree = CommentTree',
  'search-ui': 'public typealias SearchUI = QuickSearch',
  'home-page': 'public typealias HomePage = HomeGreeting',
  billing: 'public typealias Billing = AccountBilling',
  'chatbot-tester': 'public typealias ChatbotTester = BotSandbox',
  'feature-canvas': 'public typealias CanvasSurface = DrawingScene',
  'feature-image-canvas': 'public typealias ImageCanvas = ImageWorkspace',
  'whiteboard-canvas': 'public typealias WhiteboardCanvas = SketchBoard',
  'feature-animation-canvas': 'public typealias AnimationCanvas = MotionTimeline',
  'canvas-engine': 'public typealias CanvasEngine = VectorWorkspace',
  'flow-canvas': 'public typealias FlowCanvas = FlowDiagram',
  'mind-map-canvas': 'public typealias MindMapCanvas = MindTree',
  'map-drawing': 'public typealias MapDrawing = DrawingSurface',
  'feature-graph-view': 'public typealias FeatureGraphView = FeatureGraph',
  'three-viewer':
    'public typealias ThreeViewer = ModelScene\n  public typealias SceneController = ViewerController',
  'drag-drop-dndkit': 'public typealias SortableList = SortableListModel',
  'achievement-card': 'public typealias AchievementCard = Achievement',
  'currency-display': 'public typealias CurrencyDisplay = Price',
  'amount-input': 'public typealias AmountInput = AmountDraft',
  'price-range-slider': 'public typealias PriceRangeSlider = PriceRange',
  'adjustment-slider': 'public typealias AdjustmentSlider = Adjustment',
  'password-generator': 'public typealias PasswordGenerator = PasswordPolicy',
  'password-strength-meter': 'public typealias PasswordStrengthMeter = PasswordAssessment',
  'secret-row': 'public typealias SecretRow = SecretEntry',
  'danger-zone': 'public typealias DangerZone = DestructiveAction',
  'settings-actions-bar': 'public typealias SettingsActionsBar = SettingsSaveState',
  'settings-container': 'public typealias SettingsContainer = SettingsNavigation',
  'notification-badge': 'public typealias NotificationBadge = NotificationCounter',
  'status-badge': 'public typealias StatusBadge = StatusLabel',
  'trend-chip': 'public typealias TrendChip = TrendMetric',
  'status-summary': 'public typealias StatusSummary = ServiceSummary',
  'hero-metric-card': 'public typealias HeroMetricCard = HeroMetric',
  'kpi-card': 'public typealias KpiCard = KpiMetric',
  'rating-display': 'public typealias RatingDisplay = RatingScale',
  'rating-form': 'public typealias RatingForm = ReviewDraft',
  'survey-question': 'public typealias SurveyQuestion = SurveyField',
  'vote-cluster': 'public typealias VoteCluster = VoteState',
  'nps-distribution': 'public typealias NpsDistribution = NetPromoterDistribution',
  'emoji-reactions': 'public typealias EmojiReactions = ReactionList',
  'progress-bar': 'public typealias ProgressBar = ProgressMetric',
  'progress-rings': 'public typealias ProgressRings = [ProgressMetric]',
})) {
  const binding: [string, string] = ['MoleculeFeatures', declaration]
  for (const renderer of ['angular', 'react', 'solid', 'svelte', 'vue']) {
    bindings[`@molecule/app-${feature}-${renderer}`] = binding
  }
}

for (const [feature, declaration] of Object.entries({
  analytics: 'public typealias PageListener = PageVisits',
  'client-search': 'public typealias SearchController = SearchSession',
  'keyboard-shortcuts': 'public typealias ShortcutController = ShortcutBinding',
  query: 'public typealias QueryModel<Value: Sendable> = QueryController<Value>',
})) {
  const binding: [string, string] = ['MoleculeCore', declaration]
  for (const renderer of ['angular', 'react', 'solid', 'svelte', 'vue']) {
    bindings[`@molecule/app-${feature}-${renderer}`] = binding
  }
}
bindings['@molecule/app-i18n-default-react'] = bindings['@molecule/app-i18n-default']

for (const renderer of ['angular', 'solid', 'svelte', 'vue']) {
  bindings['@molecule/app-embeddable-chat-widget-' + renderer] =
    bindings['@molecule/app-embeddable-chat-widget']
}

// Font providers are bundled in the pinned SDK. Only interpolate catalog IDs.
for (const font of [
  'arimo',
  'caveat',
  'dm-mono',
  'dm-sans',
  'dm-serif-display',
  'eb-garamond',
  'ibm-plex-mono',
  'ibm-plex-sans',
  'inter',
  'inter-tight',
  'ionicons',
  'jetbrains-mono',
  'lato',
  'lora',
  'manrope',
  'material-symbols',
  'merriweather',
  'newsreader',
  'noto-serif',
  'playfair-display',
  'plus-jakarta-sans',
  'public-sans',
  'sora',
  'source-sans-3',
  'source-serif-4',
  'space-grotesk',
  'space-mono',
  'system',
]) {
  const name = font
    .split('-')
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join('')
  bindings['@molecule/app-fonts-' + font] = [
    'MoleculeCore',
    `public static func font${name}() throws -> FontDefinition { try .load("${font}") }`,
  ]
}

/** Exercise every supported native declaration together in the generated app. */
export function swiftBindingNames(): string[] {
  return Object.keys(bindings).sort()
}

// Locale names are validated against the installed SDK, which may predate this CLI.
const localeName = /^@molecule\/app-locales-[a-z0-9-]+$/

function installedLocales(appDir: string, names: string[]): Set<string> {
  if (!names.some((name) => localeName.test(name))) return new Set()
  const file = join(appDir, 'Vendor/Molecule/Sources/MoleculeCore/Resources/locales/en.json')
  if (!existsSync(file)) throw new Error('Missing installed Swift locale inventory.')
  const packs: unknown = JSON.parse(readFileSync(file, 'utf8'))
  if (!packs || typeof packs !== 'object' || Array.isArray(packs))
    throw new Error('Invalid installed Swift locale inventory.')
  return new Set(Object.keys(packs).filter((name) => localeName.test(name)))
}

function categoryOf(
  name: string,
  locales?: ReadonlySet<string>,
): keyof typeof providers | undefined {
  const match = categories.find((category) => Object.hasOwn(providers[category], name))
  if (!match && !Object.hasOwn(bindings, name) && !locales?.has(name))
    throw new Error(`No native Swift binding for ${name} in this scaffold.`)
  return match
}

/** Detect a generated Swift app, either directly or in a full-stack workspace. */
export function isSwiftApp(dir: string): boolean {
  return existsSync(join(dir, 'Package.swift')) && existsSync(join(dir, source))
}

/** Resolve the frontend from the same directories that accept app package commands. */
export function swiftAppDirectory(root: string): string | undefined {
  return [root, join(root, 'app')].find(isSwiftApp)
}

/** List the effective Swift app packages after applying provider selections. */
export function swiftPackages(packages: string[], appDir?: string): string[] {
  const locales = appDir ? installedLocales(appDir, packages) : undefined
  const selected = new Map<string, string>()
  for (const name of packages) {
    const category = categoryOf(name, locales)
    if (category) selected.set(category, name)
  }
  const names = categories.map((key, i) => selected.get(key) ?? defaults[i])
  for (const name of new Set(packages))
    if (Object.hasOwn(bindings, name) || locales?.has(name)) names.push(name)
  return names
}

function render(appDir: string, packages: string[]): string {
  const names = swiftPackages(packages, appDir)
  const [state, theme, storage] = categories.map((key, i) => {
    const entries: Record<string, string> = providers[key]
    return entries[names[i]]
  })
  const includeAuth = packages.includes(auth)
  const extras = [
    ...new Set(names.filter((name) => Object.hasOwn(bindings, name)).map((name) => bindings[name])),
  ]
  if (names.some((name) => localeName.test(name))) {
    extras.push([
      'MoleculeCore',
      `public static func localePacks(for locale: String) throws -> Translations.Pack {
    try Translations(locale: locale).packs.filter { packages.contains($0.key) }
  }`,
    ])
  }
  const modules = new Set(['MoleculeCore', ...extras.map(([module]) => module)])
  if (
    names.some(
      (name) =>
        name === '@molecule/app-routing-vue-router' ||
        name === '@molecule/app-http-axios' ||
        name === '@molecule/app-local-blob-store-web' ||
        name.startsWith('@molecule/app-settings-panel-'),
    )
  )
    modules.add('MoleculeFeatures')
  return `${prefix}${JSON.stringify(names)}
// Generated by mlcl. Use add --inject or swap to change providers.
import Foundation
${[...modules]
  .sort()
  .map((module) => 'import ' + module)
  .join('\n')}

public enum AppBonds {
  public static let packages = [
${names.map((name) => `    "${name}",`).join('\n')}
  ]
${extras.map(([, declaration]) => '  ' + declaration + '\n').join('')}  public static let state = ${state}
  public static let theme = ${theme}
  private static let directory = FileManager.default.urls(
    for: .applicationSupportDirectory, in: .userDomainMask
  )[0].appendingPathComponent("Molecule")
  public static let storage: any Storage = ${storage}

  public static func credentials(
    baseURL: URL, environment: [String: String] = ProcessInfo.processInfo.environment
  ) -> any Storage {
    #if canImport(Security)
      KeychainStorage(service: baseURL.absoluteString)
    #elseif os(Linux)
      guard let encoded = environment["MOLECULE_STORAGE_KEY"],
        let key = Data(base64Encoded: encoded),
        let secure = try? SecureStorage(base: storage, key: key)
      else { return MemoryStorage() }
      return secure
    #else
      MemoryStorage()
    #endif
  }
${
  includeAuth
    ? `
  public static func auth(baseURL: URL, mode: SessionMode = .cookie) -> AuthViewModel {
    AuthViewModel(baseURL: baseURL, storage: credentials(baseURL: baseURL), mode: mode)
  }
`
    : ''
}}
`
}

/** Write the complete selection atomically, keeping package metadata and Swift wiring together. */
export async function writeSwiftBonds(appDir: string, packages: string[]): Promise<void> {
  const content = render(appDir, packages)
  const target = join(appDir, source)
  await mkdir(dirname(target), { recursive: true })
  const temp = target + '.' + randomUUID()
  await writeFile(temp, content, { flag: 'wx' })
  await rename(temp, target)
}

/** Verify both the generated file and the outgoing provider before replacing any wiring. */
export async function changeSwiftBonds(
  appDir: string,
  packages: string[],
  options: { inject: boolean } | { replace?: string },
): Promise<void> {
  await withProjectLock(appDir, async () => {
    const current = await readFile(join(appDir, source), 'utf8')
    if (!current.startsWith(prefix)) throw new Error('Missing generated Swift package list.')
    const names: unknown = JSON.parse(current.split('\n')[0].slice(prefix.length))
    if (
      !Array.isArray(names) ||
      names.some((name) => typeof name !== 'string') ||
      render(appDir, names) !== current
    )
      throw new Error(`Preserve local edits to ${source} before changing Swift bonds.`)
    if ('inject' in options) {
      if (!options.inject)
        throw new Error('Swift packages ship with the pinned SDK. Use --inject to wire them.')
    } else {
      const category = categoryOf(packages[0])
      if (!category) throw new Error('Select a swappable Swift provider.')
      const previous = names.find((name) => categoryOf(name) === category)
      if (options.replace !== undefined && previous !== options.replace)
        throw new Error(`Expected --replace ${previous} for Swift ${category}.`)
    }
    await writeSwiftBonds(appDir, [...names, ...packages])
  })
}
