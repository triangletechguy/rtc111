import 'dart:async';
import 'dart:math';

import 'package:rtc_flutter_sdk/rtc_flutter_sdk.dart';

import 'funint_rtc_activity.dart';
import 'funint_rtc_config.dart';
import 'funint_rtc_modes.dart';
import 'funint_rtc_token_provider.dart';

class FunintRtcClient {
  FunintRtcClient({required this.config, String? userId})
    : userId = _resolveUserId(config.userIdPrefix, userId);

  final FunintRtcConfig config;
  final String userId;

  bool _initialized = false;
  bool _roomStarted = false;
  FunintRtcToken? _lastToken;
  RtcStartResult? _lastStartResult;

  FunintRtcToken? get lastToken => _lastToken;
  RtcStartResult? get lastStartResult => _lastStartResult;
  bool get roomStarted => _roomStarted;

  void initialize() {
    if (_initialized) return;
    RtcFlutterSdk.initialize(
      appId: config.credentials.appId,
      appKey: config.credentials.appKey,
    );
    _initialized = true;
  }

  Stream<RtcEvent> get events {
    initialize();
    return RtcFlutterSdk.events.map((event) {
      _syncRoomStateFromEvent(event);
      return event;
    });
  }

  Stream<FunintRtcActivity> get activities async* {
    await for (final event in events) {
      final activity = mapRtcActivity(event);
      if (activity != null) yield activity;
    }
  }

  Future<FunintRtcToken> issueToken({
    String? roomId,
    String? rtcMode,
    String? role,
    List<String>? permissions,
  }) async {
    final resolvedRoomId = _required(roomId ?? config.defaultRoomId, 'roomId');
    final resolvedRtcMode = FunintRtcMode.normalize(
      _required(rtcMode ?? config.defaultRtcMode, 'rtcMode'),
    );
    final resolvedRole = _required(role ?? config.defaultRole, 'role');
    final resolvedPermissions =
        permissions ??
        config.defaultPermissions ??
        FunintRtcPermissions.forMode(
          resolvedRtcMode,
          moderator: resolvedRole == FunintRtcRole.moderator,
        );

    final token = await config.tokenProvider.issueToken(
      FunintRtcTokenRequest(
        signalingUrl: config.signalingUri,
        credentials: config.credentials,
        roomId: resolvedRoomId,
        userId: userId,
        rtcMode: resolvedRtcMode,
        role: resolvedRole,
        permissions: resolvedPermissions,
      ),
    );
    _lastToken = token;
    return token;
  }

  Future<RtcStartResult> startRoom({
    String? roomId,
    String? rtcMode,
    String? role,
    List<String>? permissions,
    bool? speakerOn,
  }) async {
    initialize();

    final token = await issueToken(
      roomId: roomId,
      rtcMode: rtcMode,
      role: role,
      permissions: permissions,
    );

    final result = await RtcFlutterSdk.start(
      appId: token.appId,
      appKey: token.appKey,
      accessToken: token.accessToken,
      roomId: token.roomId,
      signalingUrl: config.signalingUrl,
      rtcMode: token.rtcMode,
      speakerOn: speakerOn ?? config.speakerOn,
    );

    _lastToken = token;
    _lastStartResult = result;
    _roomStarted = result.started;
    return result;
  }

  Future<RtcStartResult> startVoiceRoom({
    String? roomId,
    String? role,
    List<String>? permissions,
    bool? speakerOn,
  }) {
    return startRoom(
      roomId: roomId,
      rtcMode: FunintRtcMode.voice,
      role: role,
      permissions: permissions,
      speakerOn: speakerOn,
    );
  }

  Future<RtcStartResult> startOneToOneVoiceCall({
    String? roomId,
    String? role,
    List<String>? permissions,
    bool? speakerOn,
  }) {
    return startRoom(
      roomId: roomId,
      rtcMode: FunintRtcMode.voiceCall,
      role: role,
      permissions: permissions,
      speakerOn: speakerOn,
    );
  }

  Future<RtcStartResult> startGroupVoiceRoom({
    String? roomId,
    String? role,
    List<String>? permissions,
    bool? speakerOn,
  }) {
    return startRoom(
      roomId: roomId,
      rtcMode: FunintRtcMode.groupVoice,
      role: role,
      permissions: permissions,
      speakerOn: speakerOn,
    );
  }

  Future<RtcStartResult> startGroupVoiceChat({
    String? roomId,
    String? role,
    List<String>? permissions,
    bool? speakerOn,
  }) {
    return startGroupVoiceRoom(
      roomId: roomId,
      role: role,
      permissions: permissions,
      speakerOn: speakerOn,
    );
  }

  Future<RtcStartResult> startVoiceRoomWithYoutube({
    String? roomId,
    String? role,
    List<String>? permissions,
    bool? speakerOn,
    bool noiseCancellationEnabled = true,
    String? youtubeVideoIdOrUrl,
    String? youtubeTitle,
    double youtubePositionSeconds = 0.0,
    String youtubePlaybackState = 'ready',
  }) async {
    initialize();

    final token = await issueToken(
      roomId: roomId,
      rtcMode: FunintRtcMode.youtube,
      role: role,
      permissions: permissions,
    );

    final result = await RtcFlutterSdk.startVoiceRoomWithYoutube(
      appId: token.appId,
      appKey: token.appKey,
      accessToken: token.accessToken,
      roomId: token.roomId,
      signalingUrl: config.signalingUrl,
      speakerOn: speakerOn ?? config.speakerOn,
      noiseCancellationEnabled: noiseCancellationEnabled,
      youtubeVideoIdOrUrl: youtubeVideoIdOrUrl,
      youtubeTitle: youtubeTitle,
      youtubePositionSeconds: youtubePositionSeconds,
      youtubePlaybackState: youtubePlaybackState,
    );

    _lastToken = token;
    _lastStartResult = result;
    _roomStarted = result.started;
    return result;
  }

  Future<RtcStartResult> startYoutubeVoiceRoom({
    String? roomId,
    String? role,
    List<String>? permissions,
    bool? speakerOn,
    bool noiseCancellationEnabled = true,
    String? youtubeVideoIdOrUrl,
    String? youtubeTitle,
    double youtubePositionSeconds = 0.0,
    String youtubePlaybackState = 'ready',
  }) {
    return startVoiceRoomWithYoutube(
      roomId: roomId,
      role: role,
      permissions: permissions,
      speakerOn: speakerOn,
      noiseCancellationEnabled: noiseCancellationEnabled,
      youtubeVideoIdOrUrl: youtubeVideoIdOrUrl,
      youtubeTitle: youtubeTitle,
      youtubePositionSeconds: youtubePositionSeconds,
      youtubePlaybackState: youtubePlaybackState,
    );
  }

  Future<RtcStartResult> startRoomWithToken(
    FunintRtcToken token, {
    bool? speakerOn,
  }) async {
    initialize();

    final result = await RtcFlutterSdk.start(
      appId: token.appId,
      appKey: token.appKey,
      accessToken: token.accessToken,
      roomId: token.roomId,
      signalingUrl: config.signalingUrl,
      rtcMode: token.rtcMode,
      speakerOn: speakerOn ?? config.speakerOn,
    );

    _lastToken = token;
    _lastStartResult = result;
    _roomStarted = result.started;
    return result;
  }

  void markRoomStarted() {
    initialize();
    _roomStarted = true;
  }

  void markRoomStopped() {
    _roomStarted = false;
  }

  Future<void> leaveRoom() async {
    initialize();
    await RtcFlutterSdk.leaveRoom();
    _roomStarted = false;
  }

  Future<void> release() async {
    initialize();
    await RtcFlutterSdk.release();
    _roomStarted = false;
  }

  Future<void> muteLocalAudio(bool muted) async {
    _ensureRoomStarted();
    await RtcFlutterSdk.muteLocalAudio(muted);
  }

  Future<void> setSpeakerphoneOn(bool enabled) async {
    _ensureRoomStarted();
    await RtcFlutterSdk.setSpeakerphoneOn(enabled);
  }

  Future<bool> setNoiseCancellationEnabled(bool enabled) async {
    _ensureRoomStarted();
    return RtcFlutterSdk.setNoiseCancellationEnabled(enabled);
  }

  Future<void> sendMessage(
    String text, {
    Map<String, Object?> metadata = const <String, Object?>{},
  }) async {
    _ensureRoomStarted();
    await RtcFlutterSdk.sendMessage(
      _required(text, 'text'),
      metadata: _metadata('message', metadata),
    );
  }

  Future<void> sendComment(
    String text, {
    Map<String, Object?> metadata = const <String, Object?>{},
  }) async {
    _ensureRoomStarted();
    await RtcFlutterSdk.sendComment(
      _required(text, 'text'),
      metadata: _metadata('comment', metadata),
    );
  }

  Future<void> sendEmoji(
    String emoji, {
    Map<String, Object?> metadata = const <String, Object?>{},
  }) async {
    _ensureRoomStarted();
    await RtcFlutterSdk.sendMessage(
      _required(emoji, 'emoji'),
      metadata: _metadata('emoji', {'emoji': emoji, ...metadata}),
    );
  }

  Future<void> sendGameInvite({
    String text = 'Game invite',
    String gameId = 'funint-game',
    String action = 'invite',
    Map<String, Object?> metadata = const <String, Object?>{},
  }) async {
    _ensureRoomStarted();
    await RtcFlutterSdk.sendMessage(
      _required(text, 'text'),
      metadata: _metadata('game', {
        'gameId': gameId,
        'action': action,
        ...metadata,
      }),
    );
  }

  Future<void> sendGift({
    required String giftId,
    required String name,
    required String assetUrl,
    String? assetType,
    int quantity = 1,
    String? receiverUserId,
    Map<String, Object?> metadata = const <String, Object?>{},
  }) async {
    _ensureRoomStarted();
    await RtcFlutterSdk.sendGift(
      giftId: _required(giftId, 'giftId'),
      name: _required(name, 'name'),
      assetUrl: _required(assetUrl, 'assetUrl'),
      assetType: assetType,
      quantity: quantity,
      receiverUserId: receiverUserId,
      metadata: _metadata('gift', metadata),
    );
  }

  Future<void> likeRoom() async {
    _ensureRoomStarted();
    await RtcFlutterSdk.likeRoom();
  }

  Future<void> shareRoom({String target = 'app'}) async {
    _ensureRoomStarted();
    await RtcFlutterSdk.shareRoom(target: target);
  }

  Future<void> selectYoutubeVideo(
    String videoIdOrUrl, {
    String? title,
    double positionSeconds = 0.0,
    String playbackState = 'ready',
  }) async {
    _ensureRoomStarted();
    await RtcFlutterSdk.selectYoutubeVideo(
      videoIdOrUrl,
      title: title,
      positionSeconds: positionSeconds,
      playbackState: playbackState,
    );
  }

  Future<void> playYoutube([double? positionSeconds]) async {
    _ensureRoomStarted();
    await RtcFlutterSdk.playYoutube(positionSeconds);
  }

  Future<void> pauseYoutube([double? positionSeconds]) async {
    _ensureRoomStarted();
    await RtcFlutterSdk.pauseYoutube(positionSeconds);
  }

  Future<void> stopYoutube([double? positionSeconds]) async {
    _ensureRoomStarted();
    await RtcFlutterSdk.stopYoutube(positionSeconds);
  }

  Future<void> seekYoutube(double positionSeconds) async {
    _ensureRoomStarted();
    await RtcFlutterSdk.seekYoutube(positionSeconds);
  }

  Future<void> syncYoutubePlayback(Map<String, Object?> payload) async {
    _ensureRoomStarted();
    await RtcFlutterSdk.syncYoutubePlayback(payload);
  }

  void _ensureRoomStarted() {
    initialize();
    if (!_roomStarted) {
      throw StateError('Start RTC before using room controls.');
    }
  }

  void _syncRoomStateFromEvent(RtcEvent event) {
    if (event.isRoomReady) {
      _roomStarted = true;
      return;
    }
    if (event.isRoomClosed) {
      _roomStarted = false;
    }
  }

  Map<String, Object?> _metadata(String kind, Map<String, Object?> metadata) {
    return {'kind': kind, 'source': 'funint_rtc_module', ...metadata};
  }
}

String _required(String? value, String name) {
  final trimmed = value?.trim();
  if (trimmed == null || trimmed.isEmpty) {
    throw ArgumentError.value(value, name, '$name is required');
  }
  return trimmed;
}

String _resolveUserId(String prefix, String? userId) {
  final trimmed = userId?.trim();
  if (trimmed?.isNotEmpty == true) return trimmed!;

  final safePrefix = prefix.trim().isEmpty ? 'rtc-user' : prefix.trim();
  final randomSuffix = Random().nextInt(0xffffff).toRadixString(16);
  return '$safePrefix-${DateTime.now().millisecondsSinceEpoch}-$randomSuffix';
}
