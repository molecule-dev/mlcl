import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:molecule_auth/molecule_auth.dart';
import 'package:{{PROJECT_NAME}}/bonds.dart';
import 'package:{{PROJECT_NAME}}/main.dart';

void main() {
  testWidgets('signed out users can open signup and recover a password', (
    tester,
  ) async {
    configureBonds();
    final auth = AuthClient(apiBase: Uri.parse('https://example.test/api/'));
    addTearDown(auth.dispose);
    await tester.pumpWidget(AccountApp(auth: auth));
    await tester.pumpAndSettle();
    expect(find.text('Log in'), findsOneWidget);
    await tester.tap(find.text('Create account'));
    await tester.pumpAndSettle();
    expect(find.byType(TextFormField), findsNWidgets(3));
    await tester.tap(find.text('Create account'));
    await tester.pumpAndSettle();
    expect(find.text('This field is required'), findsNWidgets(3));
    await tester.ensureVisible(find.text('Log in'));
    await tester.tap(find.text('Log in'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Forgot password?'));
    await tester.pumpAndSettle();
    expect(find.text('Send reset link'), findsOneWidget);
  });
}
