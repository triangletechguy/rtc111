import 'package:flutter_test/flutter_test.dart';

import 'package:rtc_integration_smoke/main.dart';

void main() {
  testWidgets('RTC smoke screen renders dashboard config', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(const RtcSmokeApp());

    expect(find.text('RTC Flutter Smoke'), findsOneWidget);
    expect(find.text('Dashboard Project'), findsOneWidget);
    expect(find.text('local-rtc-client'), findsOneWidget);
    expect(find.text('Start'), findsOneWidget);
  });
}
