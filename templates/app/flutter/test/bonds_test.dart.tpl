import 'package:flutter_test/flutter_test.dart';
import 'package:molecule_core/molecule_core.dart';
import 'package:molecule_providers/molecule_providers.dart';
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
      },
    );
    expect(getProvider(queryBond), isA<QueryCache>());
    expect(getProvider(formsBond), isA<ReactiveFormsProvider>());
    expect(getProvider(notificationCenterBond), isA<InboxProvider>());
    expect(getProvider(realtimeBond), isA<SocketIoProvider>());
    expect(getProvider(documentDatabaseBond), isA<DocumentDatabaseProvider>());
    expect(getProvider(localBlobStoreBond), isA<DocumentBlobStoreProvider>());
    expect(getProvider(loggerBond), isA<Telemetry>());
  });
}
