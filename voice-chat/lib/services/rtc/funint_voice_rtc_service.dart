import 'package:funint_rtc_module/funint_rtc_module.dart';

import 'rtc_config.dart';
import 'rtc_service.dart';

class FunintVoiceRtcService implements RtcService {
  FunintVoiceRtcService({this.config = RtcConfig.fromEnvironment});

  final RtcConfig config;
  FunintRtcClient? _client;

  @override
  Future<void> initialize() async {
    _ensureConfigured();
    _client ??= _createClient(userId: config.defaultUserId);
    _client!.initialize();
  }

  @override
  Future<void> joinRoom({
    required String roomId,
    required String userId,
  }) async {
    _ensureConfigured();
    final client = _clientFor(userId);
    await client.startGroupVoiceRoom(roomId: roomId);
    await client.setNoiseCancellationEnabled(true);
  }

  @override
  Future<void> leaveRoom() async {
    await _client?.leaveRoom();
  }

  @override
  Future<void> muteLocalMic(bool muted) async {
    await _client?.muteLocalAudio(muted);
  }

  @override
  Future<void> switchSeat({required int seatNumber}) async {
    await _client?.sendMessage(
      'seat:$seatNumber',
      metadata: {'action': 'switch_seat', 'seatNumber': seatNumber},
    );
  }

  @override
  Future<void> sendMessage({
    required String text,
    required String roomId,
  }) async {
    await _client?.sendMessage(text, metadata: {'roomId': roomId});
  }

  @override
  Future<void> sendGift({
    required String giftId,
    required String roomId,
  }) async {
    await _client?.sendGift(
      giftId: giftId,
      name: 'Royal Gift',
      assetUrl: 'app://voice-palace/gifts/$giftId',
      metadata: {'roomId': roomId},
    );
  }

  FunintRtcClient _clientFor(String userId) {
    final existing = _client;
    if (existing != null && existing.userId == userId) return existing;

    final next = _createClient(userId: userId);
    next.initialize();
    _client = next;
    return next;
  }

  FunintRtcClient _createClient({required String userId}) {
    return FunintRtcClient(
      userId: userId,
      config: FunintRtcConfig.trustedClientApi(
        appId: config.appId,
        appKey: config.appKey,
        clientApiKey: config.clientApiKey,
        apiBaseUrl: config.apiBaseUrl,
        signalingUrl: config.signalingUrl,
        defaultRtcMode: FunintRtcMode.groupVoice,
        defaultPermissions: FunintRtcPermissions.voice,
        userIdPrefix: 'voice-chat',
        speakerOn: true,
      ),
    );
  }

  void _ensureConfigured() {
    if (config.appId.trim().isEmpty ||
        config.appKey.trim().isEmpty ||
        config.clientApiKey.trim().isEmpty) {
      throw StateError(
        'RTC credentials are missing. Build with VOICE_CHAT_RTC_APP_ID, '
        'VOICE_CHAT_RTC_APP_KEY, and VOICE_CHAT_RTC_API_KEY.',
      );
    }
  }
}
