import 'package:flutter_test/flutter_test.dart';
import 'package:funint_rtc_module/funint_rtc_module.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

void main() {
  const credentials = FunintRtcCredentials(
    appId: 'test-app',
    appKey: 'app_test',
  );

  FunintRtcTokenRequest request() {
    return FunintRtcTokenRequest(
      signalingUrl: Uri.parse('https://funint.online'),
      credentials: credentials,
      roomId: 'room-1',
      userId: 'user-1',
      rtcMode: FunintRtcMode.groupVoice,
      role: FunintRtcRole.publisher,
      permissions: FunintRtcPermissions.voice,
    );
  }

  test('parses token response fields with snake case fallback', () {
    final token = FunintRtcToken.fromJson(const {
      'access_token': 'jwt-token',
      'app_id': 'test-app',
      'app_key': 'app_test',
      'room_id': 'room-1',
      'user_id': 'user-1',
      'rtc_mode': 'group_voice',
    }, fallback: request());

    expect(token.accessToken, 'jwt-token');
    expect(token.appId, 'test-app');
    expect(token.roomId, 'room-1');
    expect(token.rtcMode, FunintRtcMode.groupVoice);
  });

  test(
    'demo token provider posts app credentials to rtc-token endpoint',
    () async {
      late Uri capturedUri;
      late String capturedBody;

      final provider = FunintRtcDemoTokenProvider(
        httpClient: MockClient((request) async {
          capturedUri = request.url;
          capturedBody = request.body;
          return http.Response(
            '{"accessToken":"jwt-token","roomId":"room-1","rtcMode":"group_voice"}',
            200,
            headers: {'content-type': 'application/json'},
          );
        }),
      );

      final token = await provider.issueToken(request());

      expect(capturedUri.toString(), 'https://funint.online/rtc-token');
      expect(capturedBody, contains('"appId":"test-app"'));
      expect(capturedBody, contains('"appKey":"app_test"'));
      expect(token.accessToken, 'jwt-token');
    },
  );

  test('client api provider sends bearer api key and snake case body', () async {
    late String? authorization;
    late String capturedBody;

    final provider = FunintRtcClientApiTokenProvider(
      apiBaseUrl: Uri.parse('https://funint.online'),
      clientApiKey: 'rtc_secret',
      httpClient: MockClient((request) async {
        authorization = request.headers['authorization'];
        capturedBody = request.body;
        return http.Response(
          '{"access_token":"jwt-token","room_id":"room-1","rtc_mode":"group_voice"}',
          200,
          headers: {'content-type': 'application/json'},
        );
      }),
    );

    await provider.issueToken(request());

    expect(authorization, 'Bearer rtc_secret');
    expect(capturedBody, contains('"app_id":"test-app"'));
    expect(capturedBody, contains('"external_user_id":"user-1"'));
    expect(capturedBody, contains('"room_id":"room-1"'));
  });

  test('activity mapper classifies emoji and game messages', () {
    final emoji = mapRtcActivity(
      RtcEvent.fromMap({
        'event': 'messageReceived',
        'message': {'text': '<3'},
      }),
    );
    final game = mapRtcActivity(
      RtcEvent.fromMap({
        'event': 'messageReceived',
        'message': {'text': 'RTC game invite'},
      }),
    );

    expect(emoji?.type, FunintRtcActivityType.emoji);
    expect(emoji?.text, 'Emoji: <3');
    expect(game?.type, FunintRtcActivityType.game);
    expect(game?.text, 'Game: RTC game invite');
  });

  test('client issues normalized tokens through configured provider', () async {
    final provider = _RecordingTokenProvider();
    final rtc = FunintRtcClient(
      config: FunintRtcConfig(
        credentials: credentials,
        tokenProvider: provider,
        defaultRtcMode: 'group-voice',
      ),
      userId: 'user-1',
    );

    final token = await rtc.issueToken(roomId: 'room-1');

    expect(token.accessToken, 'jwt-token');
    expect(provider.lastRequest?.roomId, 'room-1');
    expect(provider.lastRequest?.userId, 'user-1');
    expect(provider.lastRequest?.rtcMode, FunintRtcMode.groupVoice);
    expect(provider.lastRequest?.permissions, FunintRtcPermissions.voice);
    expect(rtc.lastToken, token);
  });

  test(
    'client issues YouTube voice room token with control permission',
    () async {
      final provider = _RecordingTokenProvider();
      final rtc = FunintRtcClient(
        config: FunintRtcConfig(
          credentials: credentials,
          tokenProvider: provider,
          defaultRtcMode: 'voice-room-with-youtube',
        ),
        userId: 'user-1',
      );

      final token = await rtc.issueToken(roomId: 'watch-room-1');

      expect(token.rtcMode, FunintRtcMode.youtube);
      expect(provider.lastRequest?.rtcMode, FunintRtcMode.youtube);
      expect(provider.lastRequest?.permissions, FunintRtcPermissions.youtube);
      expect(
        provider.lastRequest?.permissions,
        contains(FunintRtcPermissions.youtubeControl),
      );
    },
  );

  test('permission helpers normalize RTC mode aliases', () {
    expect(
      FunintRtcPermissions.forMode('group-voice-chat'),
      FunintRtcPermissions.voice,
    );
    expect(
      FunintRtcPermissions.forMode('youtube-voice-room'),
      FunintRtcPermissions.youtube,
    );
    expect(
      FunintRtcPermissions.forMode('solo_video_live'),
      FunintRtcPermissions.video,
    );
  });

  test('dashboard project config picks credential flow', () {
    final backend = FunintRtcConfig.dashboardProject(
      appId: 'test-app',
      appKey: 'app_test',
      tokenEndpoint: Uri.parse('https://client.example/api/rtc/token'),
    );
    final trusted = FunintRtcConfig.dashboardProject(
      appId: 'test-app',
      appKey: 'app_test',
      clientApiKey: 'rtc_secret',
    );
    final demo = FunintRtcConfig.dashboardProject(
      appId: 'test-app',
      appKey: 'app_test',
    );

    expect(backend.tokenProvider, isA<FunintRtcBackendTokenProvider>());
    expect(trusted.tokenProvider, isA<FunintRtcClientApiTokenProvider>());
    expect(demo.tokenProvider, isA<FunintRtcDemoTokenProvider>());
  });
}

class _RecordingTokenProvider implements FunintRtcTokenProvider {
  FunintRtcTokenRequest? lastRequest;

  @override
  Future<FunintRtcToken> issueToken(FunintRtcTokenRequest request) async {
    lastRequest = request;
    return FunintRtcToken(
      accessToken: 'jwt-token',
      appId: request.credentials.appId,
      appKey: request.credentials.appKey,
      roomId: request.roomId,
      userId: request.userId,
      rtcMode: request.rtcMode,
      raw: const <String, dynamic>{},
    );
  }
}
