import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:molecule_auth/molecule_auth.dart';
import 'package:molecule_core/molecule_core.dart';
import 'package:molecule_providers/molecule_providers.dart';
import 'package:{{PROJECT_NAME}}/bonds.dart';
import 'package:{{PROJECT_NAME}}/main.dart';

class _Preferences extends StorageProvider {
  final values = <String, String>{};
  @override
  Future<String?> read(String key) async => values[key];
  @override
  Future<void> write(String key, String value) async {
    values[key] = value;
  }

  @override
  Future<void> remove(String key) async {
    values.remove(key);
  }

  @override
  Future<Set<String>> rawKeys() async => values.keys.toSet();
}

class _Account extends AuthClient {
  _Account() : super(apiBase: Uri.parse('https://example.test/api/'));
  @override
  User get user => User.fromJson({'id': 'user', 'name': 'Ada'});
}

Future<void> pick(WidgetTester tester, String language) async {
  await tester.tap(find.byIcon(Icons.language));
  await tester.pumpAndSettle();
  final item = find.ancestor(
    of: find.text(language),
    matching: find.byType(CheckedPopupMenuItem<String>),
  );
  expect(item, findsOneWidget);
  await Scrollable.ensureVisible(tester.element(item), alignment: 0.5);
  await tester.pumpAndSettle();
  await tester.tap(item);
  await tester.pumpAndSettle();
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  final packs = <String, LocalePack>{};
  setUpAll(() async {
    for (final code in ['en', 'ar', 'fr']) {
      packs[code] = await loadLocalePack(code);
    }
  });
  late _Preferences storage;
  setUp(() async {
    configureBonds();
    storage = _Preferences();
    bond(storageBond, storage);
    bond(i18nBond, Translations(loader: (code) async => packs[code]!));
    await restoreLocale(const Locale('en'));
  });
  tearDown(() {
    translations.dispose();
    reset();
  });

  test(
    'uses the device language first and English for an unknown language',
    () async {
      await restoreLocale(const Locale('fr', 'FR'));
      expect(translations.locale, 'fr');
      expect(t('auth.login.logIn'), 'Se connecter');
      await restoreLocale(const Locale('xx'));
      expect(translations.locale, 'en');
      expect(t('auth.login.logIn'), 'Log in');
    },
  );

  testWidgets('language changes update validation and preserve unsaved input', (
    tester,
  ) async {
    final auth = AuthClient(apiBase: Uri.parse('https://example.test/api/'));
    addTearDown(auth.dispose);
    await tester.pumpWidget(AccountApp(auth: auth));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextFormField).first, 'ada@example.org');
    await tester.tap(find.text('Log in'));
    await tester.pumpAndSettle();
    expect(find.text('This field is required'), findsOneWidget);
    await pick(tester, 'العربية');
    expect(storage.values['locale'], 'ar');
    expect(find.text('تسجيل الدخول'), findsOneWidget);
    expect(find.text('هذا الحقل مطلوب'), findsOneWidget);
    expect(find.text('ada@example.org'), findsOneWidget);
    final context = tester.element(find.byType(TextFormField).first);
    expect(Directionality.of(context), TextDirection.rtl);
    expect(Localizations.localeOf(context).languageCode, 'ar');
    await setLocale('en');
    await restoreLocale(const Locale('fr'));
    await tester.pumpAndSettle();
    expect(find.text('تسجيل الدخول'), findsOneWidget);
    await pick(tester, 'English');
    expect(find.text('Log in'), findsOneWidget);
    expect(Directionality.of(context), TextDirection.ltr);
  });

  testWidgets('settings track the chosen locale and live dictionary edits', (
    tester,
  ) async {
    final auth = _Account();
    addTearDown(auth.dispose);
    await tester.pumpWidget(AccountApp(auth: auth));
    await tester.pumpAndSettle();
    expect(find.text('Ada'), findsOneWidget);
    await tester.enterText(find.byType(TextFormField).first, 'Grace');
    await pick(tester, 'Français');
    expect(find.text('Grace'), findsOneWidget);
    expect(find.text('Changer le mot de passe'), findsOneWidget);
    expect(find.text('Se déconnecter'), findsOneWidget);
    translations.addTranslations('fr', {'settings.logOut': 'Quitter'});
    await tester.pumpAndSettle();
    expect(find.text('Quitter'), findsOneWidget);
    expect(find.text('Se déconnecter'), findsNothing);
    expect(storage.values['locale'], 'fr');
  });
}
