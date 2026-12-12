import 'package:molecule_core/molecule_core.dart';
import 'package:molecule_providers/molecule_providers.dart';

const stateProvider = '@molecule/app-state-value-notifier';
const storageProvider = '@molecule/app-storage-preferences';
const themeProvider = '@molecule/app-theme-material';

void configureBonds() {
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
}
