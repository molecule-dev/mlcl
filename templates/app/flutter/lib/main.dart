import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/semantics.dart';
import 'package:molecule_auth/molecule_auth.dart';
import 'package:molecule_core/molecule_core.dart';
import 'package:molecule_providers/molecule_providers.dart';
import 'package:molecule_ui/molecule_ui.dart' as ui;

import 'bonds.dart';
import 'title.dart';

Future<void> main() async {
  final binding = WidgetsFlutterBinding.ensureInitialized();
  // Keep the accessibility tree available to keyboard and assistive clients.
  if (kIsWeb) SemanticsBinding.instance.ensureSemantics();
  configureBonds();
  const api = String.fromEnvironment('MOLECULE_API_URL');
  bond(
    authBond,
    AuthClient(
      apiBase: api.isEmpty ? null : Uri.parse(api),
      tokenStore: kIsWeb ? null : SecureTokenStore(),
    ),
  );
  final auth = getProvider(authBond);
  final storage = getProvider(storageBond);
  var mode = ThemeMode.system;
  String? warning;
  try {
    await restoreLocale(binding.platformDispatcher.locale);
  } catch (error) {
    warning = errorLabel(error);
  }
  try {
    final preference = await storage.read('theme');
    mode =
        ThemeMode.values.where((item) => item.name == preference).firstOrNull ??
        ThemeMode.system;
  } catch (error) {
    warning = errorLabel(error);
  }
  try {
    await auth.initialize();
  } catch (error) {
    warning = errorLabel(error);
  }
  runApp(AccountApp(auth: auth, initialMode: mode, warning: warning));
}

/// The saved language wins over device detection. The translation provider
/// resolves regional variants and falls back to English for unknown tags.
Future<void> restoreLocale(Locale device) async {
  try {
    final saved = await getProvider(storageBond).read('locale');
    await setLocale(saved ?? device.toLanguageTag());
  } catch (_) {
    await setLocale('en');
    rethrow;
  }
}

Locale _materialLocale(String code) {
  final parts = code.split('-');
  return kMaterialSupportedLanguages.contains(parts.first)
      ? Locale(parts.first, parts.length > 1 ? parts.last : null)
      : const Locale('en');
}

String errorLabel(Object error) {
  final fallback = t(
    'auth.error.requestFailed',
    defaultValue: 'Request failed',
  );
  return error is AuthException
      ? t(error.key, defaultValue: error.message ?? fallback)
      : fallback;
}

class AccountApp extends StatefulWidget {
  const AccountApp({
    super.key,
    required this.auth,
    this.initialMode = ThemeMode.system,
    this.warning,
  });
  final AuthProvider auth;
  final ThemeMode initialMode;
  final String? warning;

  @override
  State<AccountApp> createState() => _AccountAppState();
}

class _AccountAppState extends State<AccountApp> {
  AuthProvider get auth => widget.auth;
  late final _mode = getProvider(stateBond).createStore(widget.initialMode);
  late final _appearance = Listenable.merge([_mode, translations]);
  bool _changingLocale = false;

  // Keep the router and form state alive when a locale or dictionary changes.
  GoRoute _route({
    required String path,
    required Widget Function(BuildContext, GoRouterState) builder,
  }) => GoRoute(
    path: path,
    builder: (_, state) => ListenableBuilder(
      listenable: translations,
      builder: (context, _) => builder(context, state),
    ),
  );

  late final _router = getProvider(routingBond).createRouter(
    refreshListenable: auth,
    redirect: (context, state) {
      final signedIn = auth.user != null;
      final path = state.uri.path;
      const publicPaths = {
        '/login',
        '/signup',
        '/forgot-password',
        '/reset-password',
      };
      if (signedIn && path != '/settings') return '/settings';
      if (!signedIn && !publicPaths.contains(path)) return '/login';
      return null;
    },
    routes: [
      GoRoute(path: '/', redirect: (_, _) => '/login'),
      _route(
        path: '/login',
        builder: (context, _) => _page(
          context,
          t('auth.login.signInTitle', defaultValue: 'Welcome back'),
          ui.LoginForm(
            errorLabel: errorLabel,
            onLogin: (email, password, token) => auth.login(
              identifier: email,
              password: password,
              twoFactorToken: token,
            ),
          ),
          [
            _link(
              context,
              '/signup',
              t('auth.signup.createAccount', defaultValue: 'Create account'),
            ),
            _link(
              context,
              '/forgot-password',
              t('auth.login.forgotPassword', defaultValue: 'Forgot password?'),
            ),
          ],
        ),
      ),
      _route(
        path: '/signup',
        builder: (context, _) => _page(
          context,
          t(
            'auth.signup.createYourAccount',
            defaultValue: 'Create your account',
          ),
          ui.SignupForm(
            errorLabel: errorLabel,
            onSignup: (username, email, password) => auth.register(
              username: username,
              email: email,
              password: password,
            ),
          ),
          [_loginLink(context)],
        ),
      ),
      _route(
        path: '/forgot-password',
        builder: (context, _) => _page(
          context,
          t(
            'auth.resetPassword.accountRecovery',
            defaultValue: 'Account recovery',
          ),
          ui.ForgotPassword(
            errorLabel: errorLabel,
            onRequest: auth.forgotPassword,
          ),
          [
            _link(
              context,
              '/reset-password',
              t('auth.resetPassword.button', defaultValue: 'Reset password'),
            ),
            _loginLink(context),
          ],
        ),
      ),
      _route(
        path: '/reset-password',
        builder: (context, state) => _page(
          context,
          t('auth.resetPassword.title', defaultValue: 'Reset your password'),
          ui.ResetPassword(
            token: state.uri.queryParameters['token'] ?? '',
            errorLabel: errorLabel,
            onReset: (token, password) =>
                auth.resetPassword(token: token, password: password),
          ),
          [_loginLink(context)],
        ),
      ),
      _route(path: '/settings', builder: (context, _) => _settings(context)),
    ],
  );

  Widget _link(BuildContext context, String path, String label) => ui.Button(
    label: label,
    variant: ui.ButtonVariant.text,
    onPressed: () => context.go(path),
  );

  Widget _loginLink(BuildContext context) =>
      _link(context, '/login', t('auth.login.logIn', defaultValue: 'Log in'));

  Widget _page(
    BuildContext context,
    String title,
    Widget child,
    List<Widget> links,
  ) => _frame(
    context,
    ui.Card(
      title: title,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: MoleculeTheme.of(context).gap,
        children: [
          child,
          Wrap(alignment: WrapAlignment.center, children: links),
        ],
      ),
    ),
  );

  Widget _settings(BuildContext context) {
    final user = auth.user;
    if (user == null) return const SizedBox.shrink();
    return _frame(
      context,
      ui.SettingsPanel(
        key: ValueKey(user.id),
        name: user.name ?? '',
        errorLabel: errorLabel,
        onSave: (name) => auth.updateProfile(name: name),
        onChangePassword: (current, next) =>
            auth.changePassword(currentPassword: current, newPassword: next),
      ),
      signedIn: true,
    );
  }

  Future<void> _changeLocale(BuildContext context, String code) async {
    if (_changingLocale) return;
    _changingLocale = true;
    try {
      await setLocale(code);
      await getProvider(storageBond).write('locale', translations.locale);
    } catch (error) {
      if (context.mounted) ui.Toast.show(context, errorLabel(error));
    } finally {
      _changingLocale = false;
    }
  }

  Future<void> _toggleTheme(BuildContext context) async {
    final next = Theme.of(context).brightness == Brightness.dark
        ? ThemeMode.light
        : ThemeMode.dark;
    _mode.setState(next);
    try {
      await getProvider(storageBond).write('theme', next.name);
    } catch (error) {
      if (context.mounted) ui.Toast.show(context, errorLabel(error));
    }
  }

  Future<void> _signOut(BuildContext context) async {
    try {
      await auth.logout();
    } catch (error) {
      if (context.mounted) ui.Toast.show(context, errorLabel(error));
    }
  }

  Widget _frame(BuildContext context, Widget content, {bool signedIn = false}) {
    final tokens = MoleculeTheme.of(context);
    return Scaffold(
      appBar: ui.AppHeader(
        title: appTitle,
        actions: [
          PopupMenuButton<String>(
            tooltip: t('footer.language', defaultValue: 'Language'),
            icon: const Icon(Icons.language),
            initialValue: translations.locale,
            onSelected: (code) => _changeLocale(context, code),
            itemBuilder: (_) => [
              for (final locale in translations.locales)
                CheckedPopupMenuItem<String>(
                  key: ValueKey('locale-${locale.code}'),
                  value: locale.code,
                  checked: locale.code == translations.locale,
                  child: Text(locale.name ?? locale.code),
                ),
            ],
          ),
          IconButton(
            tooltip: t('theme.toggle', defaultValue: 'Toggle theme'),
            onPressed: () => _toggleTheme(context),
            icon: const Icon(Icons.brightness_6_outlined),
          ),
          if (signedIn)
            ui.Button(
              label: t('settings.logOut', defaultValue: 'Log out'),
              variant: ui.ButtonVariant.text,
              onPressed: () => _signOut(context),
            ),
        ],
      ),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: EdgeInsets.all(tokens.gap),
            child: ConstrainedBox(
              constraints: BoxConstraints(maxWidth: tokens.formWidth),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                spacing: tokens.gap,
                children: [
                  if (widget.warning != null)
                    Semantics(liveRegion: true, child: Text(widget.warning!)),
                  content,
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  @override
  void dispose() {
    _router.dispose();
    _mode.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = getProvider(themeBond);
    return ListenableBuilder(
      listenable: _appearance,
      builder: (context, _) => MaterialApp.router(
        title: appTitle,
        debugShowCheckedModeBanner: false,
        localizationsDelegates: GlobalMaterialLocalizations.delegates,
        locale: _materialLocale(translations.locale),
        supportedLocales: {
          const Locale('en'),
          for (final locale in translations.locales)
            _materialLocale(locale.code),
        },
        builder: (_, child) => Directionality(
          textDirection: translations.direction,
          child: child!,
        ),
        theme: theme.build(Brightness.light),
        darkTheme: theme.build(Brightness.dark),
        themeMode: _mode.value,
        routerConfig: _router,
      ),
    );
  }
}
