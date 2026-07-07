import 'package:flutter_test/flutter_test.dart';
import 'package:voice_chat_flutter_app/app.dart';

void main() {
  testWidgets('App starts', (tester) async {
    await tester.pumpWidget(const VoiceChatApp());
    expect(find.text('Voice Palace'), findsOneWidget);
  });
}
