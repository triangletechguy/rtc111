import 'package:funint_rtc_module/funint_rtc_module.dart';

/// Example registry for several mobile apps using the same reusable module.
///
/// Each app gets its own dashboard App ID/App Key. Public production apps
/// should use backendEndpoint so the API key/server secret stays on a server.
class RtcAppRegistry {
  const RtcAppRegistry._();

  static FunintRtcClient voiceDemo() {
    return FunintRtcClient(
      config: FunintRtcConfig.demo(
        appId: 'voice-demo-app',
        appKey: 'rtc_app_ad8d0e8593b340af8c1b05e877d53541',
        defaultRoomId: 'voice-demo-room',
        defaultRtcMode: FunintRtcMode.groupVoice,
        userIdPrefix: 'voice-demo',
      ),
    );
  }

  static FunintRtcClient customerAppA() {
    return FunintRtcClient(
      config: FunintRtcConfig.backendEndpoint(
        appId: 'customer-a-app',
        appKey: 'app_from_dashboard_for_customer_a',
        tokenEndpoint: Uri.parse('https://customer-a.example/api/rtc/token'),
        defaultRoomId: 'customer-a-lobby',
        defaultRtcMode: FunintRtcMode.groupVoice,
        userIdPrefix: 'customer-a',
      ),
    );
  }

  static FunintRtcClient internalTrustedApp() {
    return FunintRtcClient(
      config: FunintRtcConfig.trustedClientApi(
        appId: 'internal-ops-app',
        appKey: 'app_from_dashboard_for_internal_ops',
        clientApiKey: 'backend_only_api_key_for_trusted_internal_builds',
        defaultRoomId: 'internal-ops-room',
        defaultRtcMode: FunintRtcMode.groupVoice,
        userIdPrefix: 'internal-ops',
      ),
    );
  }
}

Future<void> smokeTest(FunintRtcClient rtc) async {
  await rtc.startRoom();
  await rtc.sendMessage('Hello from the reusable RTC module.');
  await rtc.sendEmoji('<3');
  await rtc.sendGameInvite(text: 'RTC game invite', gameId: 'room-game');
  await rtc.leaveRoom();
}
