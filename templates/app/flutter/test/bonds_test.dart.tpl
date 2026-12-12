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
    final store = getProvider(stateBond).createStore(10);
    addTearDown(store.dispose);
    final changes = <int>[];
    store.addListener(() => changes.add(store.value));
    store.update((value) => value * 2);
    expect(changes, [20]);
  });
}
