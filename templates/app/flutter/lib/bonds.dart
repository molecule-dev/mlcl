import 'package:molecule_core/molecule_core.dart';
import 'package:molecule_device/molecule_device.dart' as device;
import 'package:molecule_features/molecule_features.dart' as features;
import 'package:molecule_providers/molecule_providers.dart';
import 'package:molecule_ui/molecule_ui.dart' as ui;

const stateProvider = '@molecule/app-state-value-notifier';
const storageProvider = '@molecule/app-storage-preferences';
const themeProvider = '@molecule/app-theme-material';

const optionalProviders = <String>{
  // Selected by mlcl add --inject.
};

void configureBonds({Set<String> enabled = optionalProviders}) {
  bond(stateBond, switch (stateProvider) {
    '@molecule/app-state-value-notifier' => const ValueNotifierStateProvider(),
    '@molecule/app-state-riverpod' => const RiverpodStateProvider(),
    _ => throw UnsupportedError(stateProvider),
  });
  bond(storageBond, switch (storageProvider) {
    '@molecule/app-storage-preferences' => PreferencesStorage(),
    '@molecule/app-storage-secure' => SecureStorage(),
    _ => throw UnsupportedError(storageProvider),
  });
  bond(themeBond, switch (themeProvider) {
    '@molecule/app-theme-material' => const MaterialThemeProvider(),
    '@molecule/app-theme-glass' => const GlassThemeProvider(),
    _ => throw UnsupportedError(themeProvider),
  });
  bond(routingBond, const GoRouterProvider());
  for (final name in enabled) {
    switch (name) {
      case '@molecule/app-forms':
        bond(formsBond, const ReactiveFormsProvider());
      case '@molecule/app-query-memory':
        bond(queryBond, QueryCache());
      case '@molecule/app-notification-center-default':
        bond(notificationCenterBond, const InboxProvider());
      case '@molecule/app-realtime-socketio':
        bond(realtimeBond, const SocketIoProvider());
      case '@molecule/app-local-database':
        bond(documentDatabaseBond, const DocumentDatabaseProvider());
      case '@molecule/app-local-blob-store':
        bond(localBlobStoreBond, const DocumentBlobStoreProvider());
      case '@molecule/app-logger':
        bond(loggerBond, Telemetry.console());
      case '@molecule/app-client-search':
        bond(clientSearchBond, const MemorySearch());
      case '@molecule/app-keyboard-shortcuts-hotkeys':
        bond(shortcutsBond, HardwareShortcuts());
      case '@molecule/app-stepper-default':
        bond(ui.stepperBond, const ui.DefaultStepper());
      case '@molecule/app-timeline-default':
        bond(ui.timelineBond, const ui.DefaultTimeline());
      case '@molecule/app-color-picker-default':
        bond(ui.colorPickerBond, const ui.DefaultColorPicker());
      case '@molecule/app-date-range-picker-default':
        bond(ui.dateRangePickerBond, const ui.DefaultDatePicker());
      case '@molecule/app-icons-molecule':
        bond(iconSetBond, moleculeIcons);
      case '@molecule/app-country-flags-country-flag-icons':
        bond(countryFlagsBond, countryFlags);
      case '@molecule/app-command-palette-cmdk':
        bond(ui.commandPaletteBond, const ui.NativeCommandPalette());
      case '@molecule/app-audio':
        bond(features.audioBond, const features.NativeAudioProvider());
      case '@molecule/app-audio-recording':
        bond(features.recordingBond, const features.NativeRecordingProvider());
      case '@molecule/app-video':
        bond(features.videoBond, const features.NativeVideoProvider());
      case '@molecule/app-battery':
        bond(device.batteryBond, device.NativePower());
      case '@molecule/app-network':
        bond(
          device.networkBond,
          device.NativeNetwork(
            source: get(device.device) ?? device.PlatformDevice(),
          ),
        );
      case '@molecule/app-share':
        bond(device.shareBond, device.NativeShare());
      case '@molecule/app-haptics':
        bond(device.hapticsBond, device.NativeHaptics());
      case '@molecule/app-badge':
        bond(device.badgeBond, device.NativeBadge());
      case '@molecule/app-brightness':
        bond(device.brightnessBond, device.NativeBrightness());
      case '@molecule/app-biometrics':
        bond(device.biometricsBond, device.NativeBiometrics());
      case '@molecule/app-motion':
        bond(device.motionBond, device.NativeMotion());
      case '@molecule/app-calendar':
        bond(features.calendarBond, const features.FlutterCalendarProvider());
      case '@molecule/app-charts':
        bond(features.chartBond, const features.FlutterCharts());
      case '@molecule/app-maps':
        bond(features.mapsBond, const features.FlutterMaps());
      case '@molecule/app-data-table':
        bond(features.dataTable, const features.MemoryTables());
      case '@molecule/app-drag-drop':
        bond(features.dragDrop, const features.NativeDragDrop());
      case '@molecule/app-kanban':
        bond(features.kanban, const features.MemoryKanban());
      case '@molecule/app-tree-view':
        bond(features.treeViewBond, const features.DefaultTreeView());
      case '@molecule/app-virtual-scroll':
        bond(features.virtualScrollBond, const features.FlutterVirtualScroll());
      case '@molecule/app-gallery':
        bond(features.galleryBond, const features.FlutterGallery());
      case '@molecule/app-markdown':
        bond(features.markdownBond, const features.DartMarkdown());
      case '@molecule/app-rich-text':
        bond(features.richTextBond, const features.QuillProvider());
      case '@molecule/app-code-editor':
        bond(features.codeEditorBond, features.FlutterCodeEditor());
      case '@molecule/app-file-picker':
        bond(features.filePicker, features.NativeFileSelection());
      default:
        throw UnsupportedError(name);
    }
  }
}
