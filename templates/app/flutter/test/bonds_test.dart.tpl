import 'package:flutter_test/flutter_test.dart';
import 'package:molecule_core/molecule_core.dart';
import 'package:molecule_providers/molecule_providers.dart';
import 'package:molecule_ui/molecule_ui.dart' as ui;
import 'package:{{PROJECT_NAME}}/bonds.dart';

void main() {
  test('selected provider packages control runtime wiring', () {
    configureBonds();
    addTearDown(reset);
    expect(
      getProvider(stateBond),
      stateProvider == '@molecule/app-state-riverpod'
          ? isA<RiverpodStateProvider>()
          : isA<ValueNotifierStateProvider>(),
    );
    expect(
      getProvider(storageBond),
      storageProvider == '@molecule/app-storage-secure'
          ? isA<SecureStorage>()
          : isA<PreferencesStorage>(),
    );
    expect(
      getProvider(themeBond),
      themeProvider == '@molecule/app-theme-glass'
          ? isA<GlassThemeProvider>()
          : isA<MaterialThemeProvider>(),
    );
    expect(
      isBonded(queryBond),
      optionalProviders.contains('@molecule/app-query-memory'),
    );
    expect(
      isBonded(formsBond),
      optionalProviders.contains('@molecule/app-forms'),
    );
    final store = getProvider(stateBond).createStore(10);
    addTearDown(store.dispose);
    final changes = <int>[];
    store.addListener(() => changes.add(store.value));
    store.update((value) => value * 2);
    expect(changes, [20]);
  });

  test('optional providers resolve the requested contracts', () {
    addTearDown(reset);
    configureBonds(
      enabled: const {
        '@molecule/app-query-memory',
        '@molecule/app-forms',
        '@molecule/app-notification-center-default',
        '@molecule/app-realtime-socketio',
        '@molecule/app-local-database',
        '@molecule/app-local-blob-store',
        '@molecule/app-logger',
        '@molecule/app-client-search',
        '@molecule/app-keyboard-shortcuts-hotkeys',
        '@molecule/app-stepper-default',
        '@molecule/app-timeline-default',
        '@molecule/app-color-picker-default',
        '@molecule/app-date-range-picker-default',
      },
    );
    expect(getProvider(queryBond), isA<QueryCache>());
    expect(getProvider(formsBond), isA<ReactiveFormsProvider>());
    expect(getProvider(notificationCenterBond), isA<InboxProvider>());
    expect(getProvider(realtimeBond), isA<SocketIoProvider>());
    expect(getProvider(documentDatabaseBond), isA<DocumentDatabaseProvider>());
    expect(getProvider(localBlobStoreBond), isA<DocumentBlobStoreProvider>());
    expect(getProvider(loggerBond), isA<Telemetry>());
    expect(getProvider(clientSearchBond), isA<MemorySearch>());
    expect(getProvider(shortcutsBond), isA<HardwareShortcuts>());
    expect(getProvider(ui.stepperBond), isA<ui.DefaultStepper>());
    expect(getProvider(ui.timelineBond), isA<ui.DefaultTimeline>());
    expect(getProvider(ui.colorPickerBond), isA<ui.DefaultColorPicker>());
    expect(getProvider(ui.dateRangePickerBond), isA<ui.DefaultDatePicker>());
  });
}
