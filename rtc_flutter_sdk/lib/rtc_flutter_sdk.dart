import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter/services.dart';

class RtcEvent {
  const RtcEvent({required this.name, required this.data});

  factory RtcEvent.fromMethodCall(MethodCall call) {
    return RtcEvent.fromMap(_stringMap(call.arguments));
  }

  factory RtcEvent.fromMap(Map<String, dynamic> data) {
    return RtcEvent(name: data['event']?.toString() ?? 'unknown', data: data);
  }

  final String name;
  final Map<String, dynamic> data;

  bool get isRoomReady =>
      name == 'connected' || name == 'roomJoined' || name == 'roomReady';

  bool get isRoomClosed => name == 'disconnected' || name == 'roomLeft';
}

class RtcStartResult {
  const RtcStartResult({
    required this.started,
    required this.appId,
    required this.appKey,
    required this.roomId,
    required this.rtcMode,
    required this.signalingUrl,
  });

  factory RtcStartResult.fromMap(Map<String, dynamic> data) {
    return RtcStartResult(
      started: data['started'] == true,
      appId: data['appId']?.toString() ?? '',
      appKey: data['appKey']?.toString() ?? '',
      roomId: data['roomId']?.toString() ?? '',
      rtcMode: data['rtcMode']?.toString() ?? '',
      signalingUrl: data['signalingUrl']?.toString() ?? '',
    );
  }

  final bool started;
  final String appId;
  final String appKey;
  final String roomId;
  final String rtcMode;
  final String signalingUrl;
}

class RtcVideoEffects {
  const RtcVideoEffects._();

  static Map<String, Object?> none() {
    return const <String, Object?>{
      'preset': 'none',
      'filter': 'none',
      'aiFilter': 'none',
      'sticker': '',
      'effectPackId': '',
      'filterIntensity': 100,
      'stickerIntensity': 100,
      'faceDetectEnabled': false,
      'faceLandmarksEnabled': false,
      'faceContourEnabled': false,
      'beautyEnabled': false,
      'beautyLevel': 0,
      'smoothingLevel': 0,
      'whiteningLevel': 0,
      'eyeLevel': 0,
      'faceSlimLevel': 0,
      'makeupIntensity': 100,
      'faceDetection': <String, Object?>{},
      'makeup': <String, Object?>{},
    };
  }

  static Map<String, Object?> natural({
    int beautyLevel = 65,
    int smoothingLevel = 55,
    int whiteningLevel = 35,
    int eyeLevel = 20,
    int faceSlimLevel = 20,
  }) {
    return <String, Object?>{
      ...none(),
      'preset': 'natural',
      'filter': 'soft',
      'aiFilter': 'portrait',
      'faceDetectEnabled': true,
      'faceLandmarksEnabled': true,
      'beautyEnabled': true,
      'beautyLevel': beautyLevel.clamp(0, 100).toInt(),
      'smoothingLevel': smoothingLevel.clamp(0, 100).toInt(),
      'whiteningLevel': whiteningLevel.clamp(0, 100).toInt(),
      'eyeLevel': eyeLevel.clamp(0, 100).toInt(),
      'faceSlimLevel': faceSlimLevel.clamp(0, 100).toInt(),
    };
  }

  static Map<String, Object?> glam({
    String lipstick = 'rose',
    String blush = 'peach',
    int beautyLevel = 75,
  }) {
    return <String, Object?>{
      ...natural(
        beautyLevel: beautyLevel,
        smoothingLevel: 65,
        whiteningLevel: 45,
        eyeLevel: 35,
        faceSlimLevel: 30,
      ),
      'preset': 'glam',
      'filter': 'glow',
      'makeupIntensity': 85,
      'makeup': <String, Object?>{
        'lipstick': lipstick,
        'blush': blush,
        'eyeliner': 'soft',
        'eyeshadow': 'champagne',
        'contour': 'soft',
      },
    };
  }

  static Map<String, Object?> cute({String sticker = 'cat_ears'}) {
    return <String, Object?>{
      ...natural(
        beautyLevel: 70,
        smoothingLevel: 60,
        whiteningLevel: 40,
        eyeLevel: 35,
        faceSlimLevel: 25,
      ),
      'preset': 'cute',
      'filter': 'pink',
      'aiFilter': 'anime_soft',
      'sticker': sticker,
      'makeup': const <String, Object?>{'blush': 'pink', 'lipstick': 'tint'},
    };
  }

  static Map<String, Object?> stage() {
    return <String, Object?>{
      ...glam(lipstick: 'berry', blush: 'rose', beautyLevel: 80),
      'preset': 'stage',
      'filter': 'vivid',
      'aiFilter': 'spotlight',
      'effectPackId': 'live_stage',
      'filterIntensity': 90,
      'makeupIntensity': 90,
    };
  }

  static Map<String, Object?> makeup({
    String lipstick = '',
    String blush = '',
    String eyeliner = '',
    String eyeshadow = '',
    String eyebrow = '',
    String contour = '',
    int intensity = 100,
  }) {
    return <String, Object?>{
      'lipstick': lipstick,
      'blush': blush,
      'eyeliner': eyeliner,
      'eyeshadow': eyeshadow,
      'eyebrow': eyebrow,
      'contour': contour,
      'intensity': intensity.clamp(0, 100).toInt(),
    };
  }
}

class RtcTokenInfo {
  const RtcTokenInfo({
    required this.appId,
    required this.appKey,
    required this.roomId,
    required this.userId,
    required this.externalUserId,
    required this.role,
    required this.rtcMode,
    required this.permissions,
    required this.issuedAtEpochSeconds,
    required this.expiresAtEpochSeconds,
    required this.issuer,
    required this.subject,
    required this.tokenId,
    required this.isExpired,
  });

  factory RtcTokenInfo.fromMap(Map<String, dynamic> data) {
    return RtcTokenInfo(
      appId: data['appId']?.toString(),
      appKey: data['appKey']?.toString(),
      roomId: data['roomId']?.toString(),
      userId: data['userId']?.toString(),
      externalUserId: data['externalUserId']?.toString(),
      role: data['role']?.toString(),
      rtcMode: data['rtcMode']?.toString(),
      permissions: _stringList(data['permissions']),
      issuedAtEpochSeconds: _intOrNull(data['issuedAtEpochSeconds']),
      expiresAtEpochSeconds: _intOrNull(data['expiresAtEpochSeconds']),
      issuer: data['issuer']?.toString(),
      subject: data['subject']?.toString(),
      tokenId: data['tokenId']?.toString(),
      isExpired: data['isExpired'] == true,
    );
  }

  final String? appId;
  final String? appKey;
  final String? roomId;
  final String? userId;
  final String? externalUserId;
  final String? role;
  final String? rtcMode;
  final List<String> permissions;
  final int? issuedAtEpochSeconds;
  final int? expiresAtEpochSeconds;
  final String? issuer;
  final String? subject;
  final String? tokenId;
  final bool isExpired;
}

class RtcTokenRequest {
  const RtcTokenRequest({
    required this.signalingUrl,
    required this.appId,
    required this.appKey,
    required this.roomId,
    required this.userId,
    required this.rtcMode,
    required this.role,
    required this.permissions,
  });

  final Uri signalingUrl;
  final String appId;
  final String appKey;
  final String roomId;
  final String userId;
  final String rtcMode;
  final String role;
  final List<String> permissions;

  Map<String, Object?> toCamelJson({bool includeCredentials = true}) {
    return <String, Object?>{
      if (includeCredentials) 'appId': appId,
      if (includeCredentials) 'appKey': appKey,
      'roomId': roomId,
      'userId': userId,
      'role': role,
      'rtcMode': rtcMode,
      if (permissions.isNotEmpty) 'permissions': permissions,
    };
  }

  Map<String, Object?> toSnakeJson({bool includeCredentials = true}) {
    return <String, Object?>{
      if (includeCredentials) 'app_id': appId,
      if (includeCredentials) 'app_key': appKey,
      'room_id': roomId,
      'external_user_id': userId,
      'role': role,
      'rtc_mode': rtcMode,
      if (permissions.isNotEmpty) 'permissions': permissions,
    };
  }
}

class RtcIssuedToken {
  const RtcIssuedToken({
    required this.accessToken,
    required this.appId,
    required this.appKey,
    required this.roomId,
    required this.userId,
    required this.rtcMode,
    required this.iceServers,
    required this.raw,
    this.expiresAt,
  });

  factory RtcIssuedToken.fromJson(
    Map<String, dynamic> json, {
    required RtcTokenRequest fallback,
  }) {
    final accessToken = _firstString(json, const <String>[
      'accessToken',
      'access_token',
      'token',
    ]);

    if (accessToken == null) {
      throw StateError('RTC token response did not include an access token.');
    }

    return RtcIssuedToken(
      accessToken: accessToken,
      appId:
          _firstString(json, const <String>['appId', 'app_id']) ??
          fallback.appId,
      appKey:
          _firstString(json, const <String>['appKey', 'app_key']) ??
          fallback.appKey,
      roomId:
          _firstString(json, const <String>['roomId', 'room_id']) ??
          fallback.roomId,
      userId:
          _firstString(json, const <String>[
            'userId',
            'user_id',
            'externalUserId',
            'external_user_id',
          ]) ??
          fallback.userId,
      rtcMode:
          _firstString(json, const <String>['rtcMode', 'rtc_mode']) ??
          fallback.rtcMode,
      expiresAt: _parseDate(
        _firstString(json, const <String>['expiresAt', 'expires_at']),
      ),
      iceServers: _iceServersList(
        json['iceServers'] ?? json['ice_servers'] ?? json['rtcIceServers'],
      ),
      raw: Map<String, dynamic>.unmodifiable(json),
    );
  }

  final String accessToken;
  final String appId;
  final String appKey;
  final String roomId;
  final String userId;
  final String rtcMode;
  final DateTime? expiresAt;
  final List<Map<String, Object?>> iceServers;
  final Map<String, dynamic> raw;
}

class RtcFlutterSdk {
  RtcFlutterSdk._();

  static const String defaultSignalingUrl = 'https://funint.online';
  static const String voiceRtcMode = 'voice';
  static const String voiceRoomRtcMode = voiceRtcMode;
  static const String voiceCallRtcMode = 'voice_call';
  static const String videoCallRtcMode = 'video_call';
  static const String groupVoiceRtcMode = 'group_voice';
  static const String groupVideoRtcMode = 'group_video';
  static const String soloLiveRtcMode = 'solo_live';
  static const String livePkRtcMode = 'live_pk';
  static const String screenShareRtcMode = 'screen_share';
  static const String youtubeRtcMode = 'youtube';
  static const String youtubeVoiceRoomRtcMode = youtubeRtcMode;
  static const String voiceRoomWithYoutubeRtcMode = youtubeRtcMode;
  static const String publisherRole = 'publisher';
  static const String subscriberRole = 'subscriber';
  static const String moderatorRole = 'moderator';
  static const String localVideoViewType =
      'com.rtcone.sdk/rtc_flutter_sdk/local_video_view';
  static const String remoteVideoViewType =
      'com.rtcone.sdk/rtc_flutter_sdk/remote_video_view';
  static const String defaultAppId = String.fromEnvironment(
    'RTC_APP_ID',
    defaultValue: '',
  );
  static const String defaultAppKey = String.fromEnvironment(
    'RTC_APP_KEY',
    defaultValue: '',
  );
  static const String defaultAccessToken = String.fromEnvironment(
    'RTC_ACCESS_TOKEN',
    defaultValue: '',
  );

  static const MethodChannel _channel = MethodChannel(
    'com.rtcone.sdk/rtc_flutter_sdk',
  );

  static final StreamController<RtcEvent> _events =
      StreamController<RtcEvent>.broadcast();

  static bool _initialized = false;
  static String _appId = defaultAppId;
  static String _appKey = defaultAppKey;

  static Stream<RtcEvent> get events {
    initialize();
    return _events.stream;
  }

  static void initialize({String? appId, String? appKey}) {
    if (appId?.trim().isNotEmpty == true) {
      _appId = appId!.trim();
    }

    if (appKey?.trim().isNotEmpty == true) {
      _appKey = appKey!.trim();
    }

    if (_initialized) return;

    _channel.setMethodCallHandler((call) async {
      if (call.method != 'onRtcEvent') return null;

      final event = RtcEvent.fromMethodCall(call);
      _events.add(event);
      return null;
    });

    _initialized = true;
  }

  static Future<void> _invokeVoid(String method, [Object? arguments]) async {
    initialize();
    await _channel.invokeMethod<void>(method, arguments);
  }

  static void _putTrimmed(
    Map<String, Object?> payload,
    String key,
    String? value,
  ) {
    final trimmed = value?.trim();
    if (trimmed?.isNotEmpty == true) {
      payload[key] = trimmed;
    }
  }

  static String normalizeRtcMode(String rtcMode) {
    final normalized = rtcMode.trim().toLowerCase().replaceAll('-', '_');
    switch (normalized) {
      case 'audio':
      case 'audio_room':
      case 'normal_audio':
      case 'normal_audio_room':
        return voiceRtcMode;
      case 'one_to_one_voice':
      case 'one_to_one_voice_call':
        return voiceCallRtcMode;
      case 'group_voice_chat':
        return groupVoiceRtcMode;
      case 'one_to_one_video':
      case 'one_to_one_video_call':
        return videoCallRtcMode;
      case 'group_video_chat':
        return groupVideoRtcMode;
      case 'solo_video_live':
      case 'solo_live_room':
        return soloLiveRtcMode;
      case 'live_pk_room':
      case 'pk':
        return livePkRtcMode;
      case 'screen':
      case 'screenshare':
      case 'screen_sharing':
        return screenShareRtcMode;
      case 'youtube_room':
      case 'youtube_audio':
      case 'youtube_audio_room':
      case 'youtube_music':
      case 'youtube_music_room':
      case 'youtube_voice':
      case 'youtube_voice_room':
      case 'voice_youtube_room':
      case 'voice_room_with_youtube':
      case 'youtube_watch_party':
      case 'shared_youtube_voice_room':
        return youtubeRtcMode;
      default:
        return normalized.isEmpty ? voiceCallRtcMode : normalized;
    }
  }

  static List<String> permissionsForMode(
    String rtcMode, {
    bool moderator = false,
  }) {
    if (moderator) {
      return const <String>[
        'join',
        'publish_audio',
        'publish_video',
        'chat',
        'signal',
        'moderate',
      ];
    }

    switch (normalizeRtcMode(rtcMode)) {
      case voiceRtcMode:
      case voiceCallRtcMode:
      case groupVoiceRtcMode:
        return const <String>['join', 'publish_audio', 'chat', 'signal'];
      case youtubeRtcMode:
        return const <String>[
          'join',
          'publish_audio',
          'chat',
          'signal',
          'youtube_control',
        ];
      case screenShareRtcMode:
        return const <String>[
          'join',
          'publish_audio',
          'publish_video',
          'screen_share',
          'chat',
          'signal',
        ];
      default:
        return const <String>[
          'join',
          'publish_audio',
          'publish_video',
          'chat',
          'signal',
        ];
    }
  }

  static Future<RtcIssuedToken> issueToken({
    required String appId,
    required String appKey,
    required String roomId,
    required String userId,
    String rtcMode = voiceCallRtcMode,
    String role = publisherRole,
    List<String>? permissions,
    String signalingUrl = defaultSignalingUrl,
    String? clientApiKey,
    Uri? tokenEndpoint,
    Uri? apiBaseUrl,
    Duration timeout = const Duration(seconds: 20),
  }) {
    final normalizedRole = role.trim().isEmpty ? publisherRole : role.trim();
    final normalizedRtcMode = normalizeRtcMode(rtcMode);
    final resolvedPermissions =
        permissions ??
        permissionsForMode(
          normalizedRtcMode,
          moderator: normalizedRole == moderatorRole,
        );
    final apiKey = clientApiKey?.trim() ?? '';

    if (apiKey.isNotEmpty) {
      return issueClientToken(
        appId: appId,
        appKey: appKey,
        clientApiKey: apiKey,
        roomId: roomId,
        userId: userId,
        rtcMode: normalizedRtcMode,
        role: normalizedRole,
        permissions: resolvedPermissions,
        signalingUrl: signalingUrl,
        endpoint: tokenEndpoint,
        apiBaseUrl: apiBaseUrl,
        timeout: timeout,
      );
    }

    return issueDemoToken(
      appId: appId,
      appKey: appKey,
      roomId: roomId,
      userId: userId,
      rtcMode: normalizedRtcMode,
      role: normalizedRole,
      permissions: resolvedPermissions,
      signalingUrl: signalingUrl,
      endpoint: tokenEndpoint,
      timeout: timeout,
    );
  }

  static Future<RtcIssuedToken> issueDemoToken({
    required String appId,
    required String appKey,
    required String roomId,
    required String userId,
    String rtcMode = voiceCallRtcMode,
    String role = publisherRole,
    List<String>? permissions,
    String signalingUrl = defaultSignalingUrl,
    Uri? endpoint,
    Duration timeout = const Duration(seconds: 20),
  }) {
    final request = _tokenRequest(
      appId: appId,
      appKey: appKey,
      roomId: roomId,
      userId: userId,
      rtcMode: rtcMode,
      role: role,
      permissions: permissions,
      signalingUrl: signalingUrl,
    );

    return _postToken(
      endpoint: _resolveEndpoint(
        endpoint ?? request.signalingUrl.resolve('/rtc-token'),
        request.signalingUrl,
      ),
      request: request,
      timeout: timeout,
    );
  }

  static Future<RtcIssuedToken> issueClientToken({
    required String appId,
    required String appKey,
    required String clientApiKey,
    required String roomId,
    required String userId,
    String rtcMode = voiceCallRtcMode,
    String role = publisherRole,
    List<String>? permissions,
    String signalingUrl = defaultSignalingUrl,
    Uri? endpoint,
    Uri? apiBaseUrl,
    Duration timeout = const Duration(seconds: 20),
  }) {
    final request = _tokenRequest(
      appId: appId,
      appKey: appKey,
      roomId: roomId,
      userId: userId,
      rtcMode: rtcMode,
      role: role,
      permissions: permissions,
      signalingUrl: signalingUrl,
    );
    final baseUrl = apiBaseUrl ?? request.signalingUrl;

    return _postToken(
      endpoint: _resolveEndpoint(
        endpoint ?? baseUrl.resolve('/client/rtc/token'),
        baseUrl,
      ),
      request: request,
      headers: <String, String>{
        HttpHeaders.authorizationHeader: 'Bearer ${clientApiKey.trim()}',
      },
      useSnakeCase: true,
      timeout: timeout,
    );
  }

  static RtcTokenRequest _tokenRequest({
    required String appId,
    required String appKey,
    required String roomId,
    required String userId,
    required String rtcMode,
    required String role,
    required List<String>? permissions,
    required String signalingUrl,
  }) {
    final normalizedRtcMode = normalizeRtcMode(rtcMode);
    final normalizedRole = role.trim().isEmpty ? publisherRole : role.trim();

    return RtcTokenRequest(
      signalingUrl: Uri.parse(
        signalingUrl.trim().isEmpty ? defaultSignalingUrl : signalingUrl.trim(),
      ),
      appId: appId.trim(),
      appKey: appKey.trim(),
      roomId: roomId.trim(),
      userId: userId.trim(),
      rtcMode: normalizedRtcMode,
      role: normalizedRole,
      permissions:
          permissions ??
          permissionsForMode(
            normalizedRtcMode,
            moderator: normalizedRole == moderatorRole,
          ),
    );
  }

  static Future<RtcIssuedToken> _postToken({
    required Uri endpoint,
    required RtcTokenRequest request,
    Map<String, String> headers = const <String, String>{},
    bool includeCredentials = true,
    bool useSnakeCase = false,
    Duration timeout = const Duration(seconds: 20),
  }) async {
    final body = useSnakeCase
        ? request.toSnakeJson(includeCredentials: includeCredentials)
        : request.toCamelJson(includeCredentials: includeCredentials);
    Object? lastNetworkError;

    for (var attempt = 0; attempt < 2; attempt += 1) {
      final client = HttpClient();

      try {
        final httpRequest = await client.postUrl(endpoint).timeout(timeout);
        httpRequest.headers.contentType = ContentType.json;
        headers.forEach(httpRequest.headers.set);
        httpRequest.write(jsonEncode(body));

        final response = await httpRequest.close().timeout(timeout);
        final responseBody = await response
            .transform(utf8.decoder)
            .join()
            .timeout(timeout);
        final decoded = _decodeJsonObject(responseBody);

        if (response.statusCode < 200 || response.statusCode >= 300) {
          final error =
              _firstString(decoded, const <String>['error', 'message']) ??
              'RTC token request failed with HTTP ${response.statusCode}.';
          throw StateError(error);
        }

        return RtcIssuedToken.fromJson(decoded, fallback: request);
      } on FormatException catch (error) {
        throw StateError(
          'RTC token response was not valid JSON: ${error.message}',
        );
      } on SocketException catch (error) {
        lastNetworkError = error;
        if (attempt == 0) {
          await Future<void>.delayed(const Duration(milliseconds: 700));
          continue;
        }
      } on HttpException catch (error) {
        lastNetworkError = error;
        if (attempt == 0) {
          await Future<void>.delayed(const Duration(milliseconds: 700));
          continue;
        }
      } on TimeoutException catch (error) {
        lastNetworkError = error;
        if (attempt == 0) {
          await Future<void>.delayed(const Duration(milliseconds: 700));
          continue;
        }
      } finally {
        client.close(force: true);
      }
    }

    throw StateError('RTC token request failed: $lastNetworkError');
  }

  static Uri _resolveEndpoint(Uri endpoint, Uri baseUrl) {
    if (endpoint.hasScheme) return endpoint;
    return baseUrl.resolveUri(endpoint);
  }

  static Future<RtcStartResult> start({
    String? appId,
    String? appKey,
    String? accessToken,
    String? roomId,
    String signalingUrl = defaultSignalingUrl,
    String? rtcMode,
    bool speakerOn = true,
    List<Map<String, Object?>> iceServers = const <Map<String, Object?>>[],
  }) async {
    initialize(appId: appId, appKey: appKey);
    _ensureAndroid();

    final token = accessToken?.trim().isNotEmpty == true
        ? accessToken!.trim()
        : defaultAccessToken;

    if (token.isEmpty) {
      throw StateError(
        'RTC access token is required. Issue a short-lived token from the dashboard/backend.',
      );
    }

    final raw = await _channel.invokeMethod<Object?>('start', {
      if (_appId.trim().isNotEmpty) 'appId': _appId.trim(),
      if (_appKey.trim().isNotEmpty) 'appKey': _appKey.trim(),
      'accessToken': token,
      'roomId': roomId?.trim(),
      'signalingUrl': signalingUrl.trim(),
      'rtcMode': rtcMode?.trim(),
      'speakerOn': speakerOn,
      if (iceServers.isNotEmpty) 'iceServers': iceServers,
    });

    return RtcStartResult.fromMap(_stringMap(raw));
  }

  static Future<RtcStartResult> startAudioRoom({
    String? appId,
    String? appKey,
    String? accessToken,
    String? roomId,
    String signalingUrl = defaultSignalingUrl,
    bool speakerOn = true,
  }) {
    return start(
      appId: appId,
      appKey: appKey,
      accessToken: accessToken,
      roomId: roomId,
      signalingUrl: signalingUrl,
      rtcMode: 'voice',
      speakerOn: speakerOn,
    );
  }

  static Future<RtcStartResult> startVoiceRoom({
    String? appId,
    String? appKey,
    String? accessToken,
    String? roomId,
    String signalingUrl = defaultSignalingUrl,
    bool speakerOn = true,
  }) {
    return startAudioRoom(
      appId: appId,
      appKey: appKey,
      accessToken: accessToken,
      roomId: roomId,
      signalingUrl: signalingUrl,
      speakerOn: speakerOn,
    );
  }

  static Future<RtcStartResult> startVoiceCall({
    String? appId,
    String? appKey,
    String? accessToken,
    String? roomId,
    String signalingUrl = defaultSignalingUrl,
    bool speakerOn = true,
  }) {
    return start(
      appId: appId,
      appKey: appKey,
      accessToken: accessToken,
      roomId: roomId,
      signalingUrl: signalingUrl,
      rtcMode: 'voice_call',
      speakerOn: speakerOn,
    );
  }

  static Future<RtcStartResult> startOneToOneVoiceCall({
    String? appId,
    String? appKey,
    String? accessToken,
    String? roomId,
    String signalingUrl = defaultSignalingUrl,
    bool speakerOn = true,
  }) {
    return startVoiceCall(
      appId: appId,
      appKey: appKey,
      accessToken: accessToken,
      roomId: roomId,
      signalingUrl: signalingUrl,
      speakerOn: speakerOn,
    );
  }

  static Future<RtcStartResult> startVideoCall({
    String? appId,
    String? appKey,
    String? accessToken,
    String? roomId,
    String signalingUrl = defaultSignalingUrl,
    bool speakerOn = true,
  }) {
    return start(
      appId: appId,
      appKey: appKey,
      accessToken: accessToken,
      roomId: roomId,
      signalingUrl: signalingUrl,
      rtcMode: 'video_call',
      speakerOn: speakerOn,
    );
  }

  static Future<RtcStartResult> startOneToOneVideoCall({
    String? appId,
    String? appKey,
    String? accessToken,
    String? roomId,
    String signalingUrl = defaultSignalingUrl,
    bool speakerOn = true,
  }) {
    return startVideoCall(
      appId: appId,
      appKey: appKey,
      accessToken: accessToken,
      roomId: roomId,
      signalingUrl: signalingUrl,
      speakerOn: speakerOn,
    );
  }

  static Future<RtcStartResult> startGroupVoiceRoom({
    String? appId,
    String? appKey,
    String? accessToken,
    String? roomId,
    String signalingUrl = defaultSignalingUrl,
    bool speakerOn = true,
  }) {
    return start(
      appId: appId,
      appKey: appKey,
      accessToken: accessToken,
      roomId: roomId,
      signalingUrl: signalingUrl,
      rtcMode: 'group_voice',
      speakerOn: speakerOn,
    );
  }

  static Future<RtcStartResult> startGroupVoiceChat({
    String? appId,
    String? appKey,
    String? accessToken,
    String? roomId,
    String signalingUrl = defaultSignalingUrl,
    bool speakerOn = true,
  }) {
    return startGroupVoiceRoom(
      appId: appId,
      appKey: appKey,
      accessToken: accessToken,
      roomId: roomId,
      signalingUrl: signalingUrl,
      speakerOn: speakerOn,
    );
  }

  static Future<RtcStartResult> startGroupVideoRoom({
    String? appId,
    String? appKey,
    String? accessToken,
    String? roomId,
    String signalingUrl = defaultSignalingUrl,
    bool speakerOn = true,
  }) {
    return start(
      appId: appId,
      appKey: appKey,
      accessToken: accessToken,
      roomId: roomId,
      signalingUrl: signalingUrl,
      rtcMode: 'group_video',
      speakerOn: speakerOn,
    );
  }

  static Future<RtcStartResult> startGroupVideoChat({
    String? appId,
    String? appKey,
    String? accessToken,
    String? roomId,
    String signalingUrl = defaultSignalingUrl,
    bool speakerOn = true,
  }) {
    return startGroupVideoRoom(
      appId: appId,
      appKey: appKey,
      accessToken: accessToken,
      roomId: roomId,
      signalingUrl: signalingUrl,
      speakerOn: speakerOn,
    );
  }

  static Future<RtcStartResult> startSoloVideoLive({
    String? appId,
    String? appKey,
    String? accessToken,
    String? roomId,
    String signalingUrl = defaultSignalingUrl,
    bool speakerOn = true,
  }) {
    return start(
      appId: appId,
      appKey: appKey,
      accessToken: accessToken,
      roomId: roomId,
      signalingUrl: signalingUrl,
      rtcMode: 'solo_live',
      speakerOn: speakerOn,
    );
  }

  static Future<RtcStartResult> startSoloLive({
    String? appId,
    String? appKey,
    String? accessToken,
    String? roomId,
    String signalingUrl = defaultSignalingUrl,
    bool speakerOn = true,
  }) {
    return startSoloVideoLive(
      appId: appId,
      appKey: appKey,
      accessToken: accessToken,
      roomId: roomId,
      signalingUrl: signalingUrl,
      speakerOn: speakerOn,
    );
  }

  static Future<RtcStartResult> startLivePkRoom({
    String? appId,
    String? appKey,
    String? accessToken,
    String? roomId,
    String signalingUrl = defaultSignalingUrl,
    bool speakerOn = true,
  }) {
    return start(
      appId: appId,
      appKey: appKey,
      accessToken: accessToken,
      roomId: roomId,
      signalingUrl: signalingUrl,
      rtcMode: 'live_pk',
      speakerOn: speakerOn,
    );
  }

  static Future<RtcStartResult> startLiveVideoPk({
    String? appId,
    String? appKey,
    String? accessToken,
    String? roomId,
    String signalingUrl = defaultSignalingUrl,
    bool speakerOn = true,
  }) {
    return startLivePkRoom(
      appId: appId,
      appKey: appKey,
      accessToken: accessToken,
      roomId: roomId,
      signalingUrl: signalingUrl,
      speakerOn: speakerOn,
    );
  }

  static Future<RtcStartResult> startScreenShareRoom({
    String? appId,
    String? appKey,
    String? accessToken,
    String? roomId,
    String signalingUrl = defaultSignalingUrl,
    bool speakerOn = true,
  }) {
    return start(
      appId: appId,
      appKey: appKey,
      accessToken: accessToken,
      roomId: roomId,
      signalingUrl: signalingUrl,
      rtcMode: 'screen_share',
      speakerOn: speakerOn,
    );
  }

  static Future<RtcStartResult> startScreenShareSession({
    String? appId,
    String? appKey,
    String? accessToken,
    String? roomId,
    String signalingUrl = defaultSignalingUrl,
    bool speakerOn = true,
  }) {
    return startScreenShareRoom(
      appId: appId,
      appKey: appKey,
      accessToken: accessToken,
      roomId: roomId,
      signalingUrl: signalingUrl,
      speakerOn: speakerOn,
    );
  }

  static Future<RtcStartResult> startYoutubeRoom({
    String? appId,
    String? appKey,
    String? accessToken,
    String? roomId,
    String signalingUrl = defaultSignalingUrl,
    bool speakerOn = true,
  }) {
    return start(
      appId: appId,
      appKey: appKey,
      accessToken: accessToken,
      roomId: roomId,
      signalingUrl: signalingUrl,
      rtcMode: 'youtube',
      speakerOn: speakerOn,
    );
  }

  static Future<RtcStartResult> startYoutubeVoiceRoom({
    String? appId,
    String? appKey,
    String? accessToken,
    String? roomId,
    String signalingUrl = defaultSignalingUrl,
    bool speakerOn = true,
    bool noiseCancellationEnabled = true,
    String? youtubeVideoIdOrUrl,
    String? youtubeTitle,
    double youtubePositionSeconds = 0.0,
    String youtubePlaybackState = 'ready',
  }) {
    return startVoiceRoomWithYoutube(
      appId: appId,
      appKey: appKey,
      accessToken: accessToken,
      roomId: roomId,
      signalingUrl: signalingUrl,
      speakerOn: speakerOn,
      noiseCancellationEnabled: noiseCancellationEnabled,
      youtubeVideoIdOrUrl: youtubeVideoIdOrUrl,
      youtubeTitle: youtubeTitle,
      youtubePositionSeconds: youtubePositionSeconds,
      youtubePlaybackState: youtubePlaybackState,
    );
  }

  static Future<RtcStartResult> startVoiceRoomWithYoutube({
    String? appId,
    String? appKey,
    String? accessToken,
    String? roomId,
    String signalingUrl = defaultSignalingUrl,
    bool speakerOn = true,
    bool noiseCancellationEnabled = true,
    String? youtubeVideoIdOrUrl,
    String? youtubeTitle,
    double youtubePositionSeconds = 0.0,
    String youtubePlaybackState = 'ready',
  }) async {
    final result = await startYoutubeRoom(
      appId: appId,
      appKey: appKey,
      accessToken: accessToken,
      roomId: roomId,
      signalingUrl: signalingUrl,
      speakerOn: speakerOn,
    );
    await setNoiseCancellationEnabled(noiseCancellationEnabled);

    final selectedVideo = youtubeVideoIdOrUrl?.trim();
    if (selectedVideo?.isNotEmpty == true) {
      await selectYoutubeVideo(
        selectedVideo!,
        title: youtubeTitle,
        positionSeconds: youtubePositionSeconds,
        playbackState: youtubePlaybackState,
      );
    }

    return result;
  }

  static Future<List<String>> requiredAndroidPermissions(
    String accessToken, {
    String? rtcMode,
  }) async {
    _ensureAndroid();
    final raw = await _channel.invokeMethod<Object?>(
      'requiredAndroidPermissions',
      {'accessToken': accessToken, 'rtcMode': rtcMode?.trim()},
    );
    return _stringList(raw);
  }

  static Future<List<String>> requiredAndroidPermissionsForAudioRoom(
    String accessToken,
  ) {
    return requiredAndroidPermissions(accessToken, rtcMode: 'voice');
  }

  static Future<List<String>> requiredAndroidPermissionsForVoiceRoom(
    String accessToken,
  ) {
    return requiredAndroidPermissionsForAudioRoom(accessToken);
  }

  static Future<List<String>> requiredAndroidPermissionsForVoiceCall(
    String accessToken,
  ) {
    return requiredAndroidPermissions(accessToken, rtcMode: 'voice_call');
  }

  static Future<List<String>> requiredAndroidPermissionsForOneToOneVoiceCall(
    String accessToken,
  ) {
    return requiredAndroidPermissionsForVoiceCall(accessToken);
  }

  static Future<List<String>> requiredAndroidPermissionsForVideoCall(
    String accessToken,
  ) {
    return requiredAndroidPermissions(accessToken, rtcMode: 'video_call');
  }

  static Future<List<String>> requiredAndroidPermissionsForOneToOneVideoCall(
    String accessToken,
  ) {
    return requiredAndroidPermissionsForVideoCall(accessToken);
  }

  static Future<List<String>> requiredAndroidPermissionsForGroupVoiceRoom(
    String accessToken,
  ) {
    return requiredAndroidPermissions(accessToken, rtcMode: 'group_voice');
  }

  static Future<List<String>> requiredAndroidPermissionsForGroupVoiceChat(
    String accessToken,
  ) {
    return requiredAndroidPermissionsForGroupVoiceRoom(accessToken);
  }

  static Future<List<String>> requiredAndroidPermissionsForGroupVideoRoom(
    String accessToken,
  ) {
    return requiredAndroidPermissions(accessToken, rtcMode: 'group_video');
  }

  static Future<List<String>> requiredAndroidPermissionsForGroupVideoChat(
    String accessToken,
  ) {
    return requiredAndroidPermissionsForGroupVideoRoom(accessToken);
  }

  static Future<List<String>> requiredAndroidPermissionsForSoloVideoLive(
    String accessToken,
  ) {
    return requiredAndroidPermissions(accessToken, rtcMode: 'solo_live');
  }

  static Future<List<String>> requiredAndroidPermissionsForSoloLive(
    String accessToken,
  ) {
    return requiredAndroidPermissionsForSoloVideoLive(accessToken);
  }

  static Future<List<String>> requiredAndroidPermissionsForLivePk(
    String accessToken,
  ) {
    return requiredAndroidPermissions(accessToken, rtcMode: 'live_pk');
  }

  static Future<List<String>> requiredAndroidPermissionsForLiveVideoPk(
    String accessToken,
  ) {
    return requiredAndroidPermissionsForLivePk(accessToken);
  }

  static Future<List<String>> requiredAndroidPermissionsForScreenShare(
    String accessToken,
  ) {
    return requiredAndroidPermissions(accessToken, rtcMode: 'screen_share');
  }

  static Future<List<String>> requiredAndroidPermissionsForYoutubeRoom(
    String accessToken,
  ) {
    return requiredAndroidPermissions(accessToken, rtcMode: 'youtube');
  }

  static Future<List<String>> requiredAndroidPermissionsForYoutubeVoiceRoom(
    String accessToken,
  ) {
    return requiredAndroidPermissionsForYoutubeRoom(accessToken);
  }

  static Future<List<String>> requiredAndroidPermissionsForVoiceRoomWithYoutube(
    String accessToken,
  ) {
    return requiredAndroidPermissionsForYoutubeRoom(accessToken);
  }

  static Future<RtcTokenInfo> parseToken(String accessToken) async {
    _ensureAndroid();
    final raw = await _channel.invokeMethod<Object?>('parseToken', {
      'accessToken': accessToken,
    });
    return RtcTokenInfo.fromMap(_stringMap(raw));
  }

  static Future<void> muteLocalAudio(bool muted) async {
    initialize();
    await _invokeVoid('muteLocalAudio', {'muted': muted});
  }

  static Future<void> setSpeakerphoneOn(bool enabled) async {
    initialize();
    await _invokeVoid('setSpeakerphoneOn', {'enabled': enabled});
  }

  static Future<void> setLocalVideoEnabled(bool enabled) async {
    initialize();
    await _invokeVoid('setLocalVideoEnabled', {'enabled': enabled});
  }

  static Future<bool> switchCamera() async {
    initialize();
    final switched = await _channel.invokeMethod<bool>('switchCamera');
    return switched ?? false;
  }

  static Future<bool> setNoiseCancellationEnabled(bool enabled) async {
    initialize();
    final actual = await _channel.invokeMethod<bool>(
      'setNoiseCancellationEnabled',
      {'enabled': enabled},
    );
    return actual ?? enabled;
  }

  static Future<bool> isNoiseCancellationEnabled() async {
    initialize();
    final enabled = await _channel.invokeMethod<bool>(
      'isNoiseCancellationEnabled',
    );
    return enabled ?? false;
  }

  static Future<bool> enableNoiseCancellation() async {
    initialize();
    final enabled = await _channel.invokeMethod<bool>(
      'enableNoiseCancellation',
    );
    return enabled ?? true;
  }

  static Future<bool> disableNoiseCancellation() async {
    initialize();
    final enabled = await _channel.invokeMethod<bool>(
      'disableNoiseCancellation',
    );
    return enabled ?? false;
  }

  static Future<bool> toggleNoiseCancellation() async {
    initialize();
    final enabled = await _channel.invokeMethod<bool>(
      'toggleNoiseCancellation',
    );
    return enabled ?? false;
  }

  static Future<void> setVideoEffects(Map<String, Object?> effects) async {
    initialize();
    await _invokeVoid('setVideoEffects', {'effects': effects});
  }

  static Future<void> setVideoFilter(String filter) async {
    initialize();
    await _invokeVoid('setVideoFilter', {'filter': filter.trim()});
  }

  static Future<void> setAiFilter(String aiFilter) async {
    initialize();
    await _invokeVoid('setAiFilter', {'aiFilter': aiFilter.trim()});
  }

  static Future<void> setSticker(String sticker, {int? intensity}) async {
    initialize();
    final payload = <String, Object?>{
      'sticker': sticker.trim(),
      if (intensity != null) 'intensity': intensity.clamp(0, 100).toInt(),
    };
    await _invokeVoid('setSticker', payload);
  }

  static Future<void> setFaceDetectEnabled(bool enabled) async {
    initialize();
    await _invokeVoid('setFaceDetectEnabled', {'enabled': enabled});
  }

  static Future<void> setFaceDetectionOptions({
    bool enabled = true,
    bool landmarksEnabled = true,
    bool contourEnabled = false,
    double minConfidence = 0.65,
    int maxFaces = 1,
  }) async {
    initialize();
    await _invokeVoid('setFaceDetectionOptions', {
      'enabled': enabled,
      'landmarksEnabled': landmarksEnabled,
      'contourEnabled': contourEnabled,
      'minConfidence': minConfidence.clamp(0, 1).toDouble(),
      'maxFaces': maxFaces.clamp(1, 8).toInt(),
    });
  }

  static Future<void> setBeautyEnabled(bool enabled, {int level = 65}) async {
    initialize();
    await _invokeVoid('setBeautyEnabled', {
      'enabled': enabled,
      'beautyLevel': level.clamp(0, 100).toInt(),
    });
  }

  static Future<void> setBeautyLevels({
    int beautyLevel = 65,
    int smoothingLevel = 55,
    int whiteningLevel = 35,
    int eyeLevel = 20,
    int faceSlimLevel = 20,
  }) async {
    initialize();
    await _invokeVoid('setBeautyLevels', {
      'beautyLevel': beautyLevel.clamp(0, 100).toInt(),
      'smoothingLevel': smoothingLevel.clamp(0, 100).toInt(),
      'whiteningLevel': whiteningLevel.clamp(0, 100).toInt(),
      'eyeLevel': eyeLevel.clamp(0, 100).toInt(),
      'faceSlimLevel': faceSlimLevel.clamp(0, 100).toInt(),
    });
  }

  static Future<void> setBeautyMakeup(Map<String, Object?> makeup) async {
    initialize();
    await _invokeVoid('setBeautyMakeup', {'makeup': makeup});
  }

  static Future<void> setBeautyMakeupPreset({
    String lipstick = '',
    String blush = '',
    String eyeliner = '',
    String eyeshadow = '',
    String eyebrow = '',
    String contour = '',
    int intensity = 100,
  }) async {
    initialize();
    await _invokeVoid('setBeautyMakeupPreset', {
      'lipstick': lipstick.trim(),
      'blush': blush.trim(),
      'eyeliner': eyeliner.trim(),
      'eyeshadow': eyeshadow.trim(),
      'eyebrow': eyebrow.trim(),
      'contour': contour.trim(),
      'intensity': intensity.clamp(0, 100).toInt(),
    });
  }

  static Future<void> applyLiveBeautyPreset([String preset = 'natural']) async {
    initialize();
    await _invokeVoid('applyLiveBeautyPreset', {'preset': preset.trim()});
  }

  static Future<void> applyVideoEffectPreset([
    String preset = 'natural',
  ]) async {
    initialize();
    await _invokeVoid('applyVideoEffectPreset', {'preset': preset.trim()});
  }

  static Future<Map<String, dynamic>> getVideoEffectCatalog() async {
    initialize();
    final raw = await _channel.invokeMethod<Object?>('getVideoEffectCatalog');
    return _stringMap(raw);
  }

  static Future<void> reportFaceDetectionResult(
    Map<String, Object?> result, {
    bool broadcast = false,
  }) async {
    initialize();
    await _invokeVoid('reportFaceDetectionResult', {
      'result': result,
      'broadcast': broadcast,
    });
  }

  static Future<void> clearVideoEffects() async {
    initialize();
    await _invokeVoid('clearVideoEffects');
  }

  static Future<Map<String, dynamic>> getVideoEffects() async {
    initialize();
    final raw = await _channel.invokeMethod<Object?>('getVideoEffects');
    return _stringMap(raw);
  }

  static Future<bool> startScreenShare({
    int width = 720,
    int height = 1280,
    int fps = 15,
  }) async {
    initialize();
    final started = await _channel.invokeMethod<bool>('startScreenShare', {
      'width': width,
      'height': height,
      'fps': fps,
    });
    return started ?? false;
  }

  static Future<bool> stopScreenShare({
    int width = 720,
    int height = 1280,
    int fps = 15,
  }) async {
    initialize();
    final stopped = await _channel.invokeMethod<bool>('stopScreenShare', {
      'width': width,
      'height': height,
      'fps': fps,
    });
    return stopped ?? false;
  }

  static Future<void> setScreenShareEnabled(bool enabled) async {
    initialize();
    await _invokeVoid('setScreenShareEnabled', {'enabled': enabled});
  }

  static Future<void> setVoiceEffects(Map<String, Object?> effects) async {
    initialize();
    await _invokeVoid('setVoiceEffects', effects);
  }

  static Future<void> setVoiceChangerPreset(String preset) async {
    initialize();
    await _invokeVoid('setVoiceChangerPreset', {'preset': preset.trim()});
  }

  static Future<void> clearVoiceEffects() async {
    initialize();
    await _invokeVoid('clearVoiceEffects');
  }

  static Future<Map<String, dynamic>> getVoiceEffects() async {
    initialize();
    final raw = await _channel.invokeMethod<Object?>('getVoiceEffects');
    return _stringMap(raw);
  }

  static Future<void> sendMessage(
    String text, {
    String? replyToMessageId,
    Map<String, Object?> metadata = const <String, Object?>{},
  }) async {
    initialize();
    await _invokeVoid('sendMessage', {
      'text': text,
      if (replyToMessageId?.trim().isNotEmpty == true)
        'replyToMessageId': replyToMessageId!.trim(),
      if (metadata.isNotEmpty) 'metadata': metadata,
    });
  }

  static Future<void> replyToMessage(
    String messageId,
    String text, {
    Map<String, Object?> metadata = const <String, Object?>{},
  }) async {
    initialize();
    await _invokeVoid('replyToMessage', {
      'messageId': messageId.trim(),
      'text': text,
      if (metadata.isNotEmpty) 'metadata': metadata,
    });
  }

  static Future<void> sendComment(
    String text, {
    String? replyToMessageId,
    Map<String, Object?> metadata = const <String, Object?>{},
  }) async {
    initialize();
    await _invokeVoid('sendComment', {
      'text': text,
      if (replyToMessageId?.trim().isNotEmpty == true)
        'replyToMessageId': replyToMessageId!.trim(),
      if (metadata.isNotEmpty) 'metadata': metadata,
    });
  }

  static Future<void> replyToComment(
    String messageId,
    String text, {
    Map<String, Object?> metadata = const <String, Object?>{},
  }) async {
    initialize();
    await _invokeVoid('replyToComment', {
      'messageId': messageId.trim(),
      'text': text,
      if (metadata.isNotEmpty) 'metadata': metadata,
    });
  }

  static Future<void> sendVoiceMessage({
    required String mediaUrl,
    double durationSeconds = 0,
    String mimeType = 'audio/webm',
    String? replyToMessageId,
    Map<String, Object?> metadata = const <String, Object?>{},
  }) async {
    initialize();
    await _invokeVoid('sendVoiceMessage', {
      'mediaUrl': mediaUrl.trim(),
      'durationSeconds': durationSeconds < 0 ? 0 : durationSeconds,
      'mimeType': mimeType.trim(),
      if (replyToMessageId?.trim().isNotEmpty == true)
        'replyToMessageId': replyToMessageId!.trim(),
      if (metadata.isNotEmpty) 'metadata': metadata,
    });
  }

  static Future<void> sendImageMessage({
    required String mediaUrl,
    String caption = '',
    String? mimeType,
    String? replyToMessageId,
    Map<String, Object?> metadata = const <String, Object?>{},
  }) async {
    initialize();
    await _invokeVoid('sendImageMessage', {
      'mediaUrl': mediaUrl.trim(),
      'caption': caption,
      if (mimeType?.trim().isNotEmpty == true) 'mimeType': mimeType!.trim(),
      if (replyToMessageId?.trim().isNotEmpty == true)
        'replyToMessageId': replyToMessageId!.trim(),
      if (metadata.isNotEmpty) 'metadata': metadata,
    });
  }

  static Future<void> requestMessageHistory({int limit = 50}) async {
    initialize();
    await _invokeVoid('requestMessageHistory', {
      'limit': limit.clamp(1, 200).toInt(),
    });
  }

  static Future<void> unsendMessage(String messageId) async {
    initialize();
    await _invokeVoid('unsendMessage', {'messageId': messageId.trim()});
  }

  static Future<void> deleteMessage(
    String messageId, {
    bool forMe = false,
  }) async {
    initialize();
    await _invokeVoid('deleteMessage', {
      'messageId': messageId.trim(),
      'forMe': forMe,
    });
  }

  static Future<void> sendGift({
    required String giftId,
    required String name,
    required String assetUrl,
    String? assetType,
    int quantity = 1,
    String? receiverUserId,
    Map<String, Object?> metadata = const <String, Object?>{},
  }) async {
    initialize();
    await _invokeVoid('sendGift', {
      'giftId': giftId.trim(),
      'name': name.trim(),
      'assetUrl': assetUrl.trim(),
      if (assetType?.trim().isNotEmpty == true) 'assetType': assetType!.trim(),
      'quantity': quantity.clamp(1, 999).toInt(),
      if (receiverUserId?.trim().isNotEmpty == true)
        'receiverUserId': receiverUserId!.trim(),
      if (metadata.isNotEmpty) 'metadata': metadata,
    });
  }

  static Future<void> updateRoomProfile({
    String? name,
    String? profilePictureUrl,
  }) {
    final payload = <String, Object?>{};
    _putTrimmed(payload, 'name', name);
    _putTrimmed(payload, 'profilePictureUrl', profilePictureUrl);
    return _invokeVoid('updateRoomProfile', payload);
  }

  static Future<void> updateRoomSettings(Map<String, Object?> settings) {
    return _invokeVoid('updateRoomSettings', {'settings': settings});
  }

  static Future<void> updateRoomMicAmount(int maxMicCount) {
    return _invokeVoid('updateRoomMicAmount', {
      'maxMicCount': maxMicCount.clamp(0, 64).toInt(),
    });
  }

  static Future<void> setRoomJoinEnabled(bool enabled) {
    return _invokeVoid('setRoomJoinEnabled', {'enabled': enabled});
  }

  static Future<void> setRoomChatEnabled(bool enabled) {
    return _invokeVoid('setRoomChatEnabled', {'enabled': enabled});
  }

  static Future<void> setPrivateRoomPassword(String password) {
    return _invokeVoid('setPrivateRoomPassword', {'password': password});
  }

  static Future<void> clearPrivateRoomPassword() {
    return _invokeVoid('clearPrivateRoomPassword');
  }

  static Future<void> setRoomEntryNotificationEnabled(bool enabled) {
    return _invokeVoid('setRoomEntryNotificationEnabled', {'enabled': enabled});
  }

  static Future<void> setRoomTheme(Map<String, Object?> theme) {
    return _invokeVoid('setRoomTheme', {'theme': theme});
  }

  static Future<void> setRoomAnnouncement(String text, {bool pinned = true}) {
    return _invokeVoid('setRoomAnnouncement', {'text': text, 'pinned': pinned});
  }

  static Future<void> clearRoomAnnouncement() {
    return _invokeVoid('clearRoomAnnouncement');
  }

  static Future<void> updateRoomAdmins({
    List<String> admins = const <String>[],
    List<String> superAdmins = const <String>[],
  }) {
    return _invokeVoid('updateRoomAdmins', {
      'admins': admins,
      'superAdmins': superAdmins,
    });
  }

  static Future<void> kickUserFromRoom({
    String? targetUserId,
    String? targetSocketId,
    String? reason,
    bool permanent = false,
    int durationSeconds = 0,
    Map<String, Object?> metadata = const <String, Object?>{},
  }) {
    final payload = <String, Object?>{
      'permanent': permanent,
      'durationSeconds': durationSeconds,
    };
    _putTrimmed(payload, 'targetUserId', targetUserId);
    _putTrimmed(payload, 'targetSocketId', targetSocketId);
    _putTrimmed(payload, 'reason', reason);
    if (metadata.isNotEmpty) payload['metadata'] = metadata;
    return _invokeVoid('kickUserFromRoom', payload);
  }

  static Future<void> requestKickHistory() {
    return _invokeVoid('requestKickHistory');
  }

  static Future<void> editKickHistory(
    String historyId,
    Map<String, Object?> updates,
  ) {
    return _invokeVoid('editKickHistory', {
      'historyId': historyId.trim(),
      'updates': updates,
    });
  }

  static Future<void> cleanComments({String? targetUserId}) {
    final payload = <String, Object?>{};
    _putTrimmed(payload, 'targetUserId', targetUserId);
    return _invokeVoid('cleanComments', payload);
  }

  static Future<void> muteUserMic({
    String? targetUserId,
    String? targetSocketId,
    bool enabled = false,
  }) {
    final payload = <String, Object?>{'enabled': enabled};
    _putTrimmed(payload, 'targetUserId', targetUserId);
    _putTrimmed(payload, 'targetSocketId', targetSocketId);
    return _invokeVoid('muteUserMic', payload);
  }

  static Future<void> setChatBan({
    required String targetUserId,
    bool enabled = true,
    String? reason,
    bool permanent = false,
    int durationSeconds = 0,
    Map<String, Object?> metadata = const <String, Object?>{},
  }) {
    final payload = <String, Object?>{
      'targetUserId': targetUserId.trim(),
      'enabled': enabled,
      'permanent': permanent,
      'durationSeconds': durationSeconds,
    };
    _putTrimmed(payload, 'reason', reason);
    if (metadata.isNotEmpty) payload['metadata'] = metadata;
    return _invokeVoid('setChatBan', payload);
  }

  static Future<void> requestChatBanHistory() {
    return _invokeVoid('requestChatBanHistory');
  }

  static Future<void> editChatBanHistory(
    String historyId,
    Map<String, Object?> updates,
  ) {
    return _invokeVoid('editChatBanHistory', {
      'historyId': historyId.trim(),
      'updates': updates,
    });
  }

  static Future<void> likeRoom() {
    return _invokeVoid('likeRoom');
  }

  static Future<void> shareRoom({String target = 'app'}) {
    return _invokeVoid('shareRoom', {'target': target});
  }

  static Future<void> blockUser({
    required String blockedUserId,
    String? reason,
    Map<String, Object?> metadata = const <String, Object?>{},
  }) {
    final payload = <String, Object?>{'blockedUserId': blockedUserId.trim()};
    _putTrimmed(payload, 'reason', reason);
    if (metadata.isNotEmpty) payload['metadata'] = metadata;
    return _invokeVoid('blockUser', payload);
  }

  static Future<void> unblockUser({
    required String blockedUserId,
    String? reason,
    Map<String, Object?> metadata = const <String, Object?>{},
  }) {
    final payload = <String, Object?>{'blockedUserId': blockedUserId.trim()};
    _putTrimmed(payload, 'reason', reason);
    if (metadata.isNotEmpty) payload['metadata'] = metadata;
    return _invokeVoid('unblockUser', payload);
  }

  static Future<void> requestBlockedUsers() {
    return _invokeVoid('requestBlockedUsers');
  }

  static Future<void> checkSecurity(
    String text, {
    String category = 'text',
  }) async {
    initialize();
    await _invokeVoid('checkSecurity', {'text': text, 'category': category});
  }

  static Future<void> checkAiSecurity(String text, {String category = 'text'}) {
    return checkSecurity(text, category: category);
  }

  static Future<void> reportSecurityIncident({
    required String message,
    String category = 'manual_report',
    String? targetUserId,
    String? severity,
    bool? blocked,
    Map<String, Object?> metadata = const <String, Object?>{},
  }) async {
    initialize();
    final payload = <String, Object?>{
      'message': message,
      'category': category,
      if (targetUserId?.trim().isNotEmpty == true)
        'targetUserId': targetUserId!.trim(),
      if (severity?.trim().isNotEmpty == true) 'severity': severity!.trim(),
      if (metadata.isNotEmpty) 'metadata': metadata,
    };

    if (blocked != null) {
      payload['blocked'] = blocked;
    }

    await _invokeVoid('reportSecurityIncident', payload);
  }

  static Future<void> reportAiSecurityIncident({
    required String message,
    String category = 'manual_report',
    String? targetUserId,
    String? severity,
    bool? blocked,
    Map<String, Object?> metadata = const <String, Object?>{},
  }) {
    return reportSecurityIncident(
      message: message,
      category: category,
      targetUserId: targetUserId,
      severity: severity,
      blocked: blocked,
      metadata: metadata,
    );
  }

  static Future<void> setYoutubeVideo(
    String videoIdOrUrl, {
    String? title,
    double positionSeconds = 0.0,
    String playbackState = 'ready',
  }) async {
    initialize();
    await _invokeVoid('setYoutubeVideo', {
      'videoIdOrUrl': videoIdOrUrl,
      'title': title,
      'positionSeconds': positionSeconds,
      'playbackState': playbackState,
    });
  }

  static Future<void> selectYoutubeVideo(
    String videoIdOrUrl, {
    String? title,
    double positionSeconds = 0.0,
    String playbackState = 'ready',
  }) {
    return setYoutubeVideo(
      videoIdOrUrl,
      title: title,
      positionSeconds: positionSeconds,
      playbackState: playbackState,
    );
  }

  static Future<void> setYoutubeVideoFile(
    String videoIdOrUrl, {
    String? title,
    double positionSeconds = 0.0,
    String playbackState = 'ready',
  }) {
    return setYoutubeVideo(
      videoIdOrUrl,
      title: title,
      positionSeconds: positionSeconds,
      playbackState: playbackState,
    );
  }

  static Future<void> playYoutube([double? positionSeconds]) async {
    initialize();
    await _invokeVoid('playYoutube', {'positionSeconds': positionSeconds});
  }

  static Future<void> pauseYoutube([double? positionSeconds]) async {
    initialize();
    await _invokeVoid('pauseYoutube', {'positionSeconds': positionSeconds});
  }

  static Future<void> stopYoutube([double? positionSeconds]) async {
    initialize();
    await _invokeVoid('stopYoutube', {'positionSeconds': positionSeconds});
  }

  static Future<void> seekYoutube(double positionSeconds) async {
    initialize();
    await _invokeVoid('seekYoutube', {'positionSeconds': positionSeconds});
  }

  static Future<void> updateYoutubeState(Map<String, Object?> payload) async {
    initialize();
    await _invokeVoid('updateYoutubeState', payload);
  }

  static Future<void> syncYoutubePlayback(Map<String, Object?> payload) {
    return updateYoutubeState(payload);
  }

  static Future<void> updateLivePkState(Map<String, Object?> payload) async {
    initialize();
    await _invokeVoid('updateLivePkState', payload);
  }

  static Future<void> startLivePk({
    String? opponentUserId,
    Map<String, Object?> metadata = const <String, Object?>{},
  }) async {
    initialize();
    await _invokeVoid('startLivePk', {
      if (opponentUserId?.trim().isNotEmpty == true)
        'opponentUserId': opponentUserId!.trim(),
      if (metadata.isNotEmpty) 'metadata': metadata,
    });
  }

  static Future<void> updateLivePkScore({
    required int hostScore,
    required int opponentScore,
    Map<String, Object?> metadata = const <String, Object?>{},
  }) async {
    initialize();
    await _invokeVoid('updateLivePkScore', {
      'hostScore': hostScore,
      'opponentScore': opponentScore,
      if (metadata.isNotEmpty) 'metadata': metadata,
    });
  }

  static Future<void> endLivePk({
    Map<String, Object?> metadata = const <String, Object?>{},
  }) async {
    initialize();
    await _invokeVoid('endLivePk', {
      if (metadata.isNotEmpty) 'metadata': metadata,
    });
  }

  static Future<void> leaveRoom() async {
    initialize();
    await _invokeVoid('leaveRoom');
  }

  static Future<void> release() async {
    initialize();
    await _invokeVoid('release');
  }

  static void _ensureAndroid() {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) {
      throw UnsupportedError('RTC Flutter SDK is currently Android-only.');
    }
  }
}

enum RtcVideoViewFit { cover, contain }

class RtcLocalVideoView extends StatelessWidget {
  const RtcLocalVideoView({
    super.key,
    this.mirror = true,
    this.fit = RtcVideoViewFit.cover,
  });

  final bool mirror;
  final RtcVideoViewFit fit;

  @override
  Widget build(BuildContext context) {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) {
      return const SizedBox.shrink();
    }

    return AndroidView(
      viewType: RtcFlutterSdk.localVideoViewType,
      layoutDirection: TextDirection.ltr,
      creationParams: <String, Object?>{'mirror': mirror, 'fit': fit.name},
      creationParamsCodec: const StandardMessageCodec(),
    );
  }
}

class RtcRemoteVideoView extends StatelessWidget {
  const RtcRemoteVideoView({
    super.key,
    this.mirror = false,
    this.fit = RtcVideoViewFit.cover,
  });

  final bool mirror;
  final RtcVideoViewFit fit;

  @override
  Widget build(BuildContext context) {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) {
      return const SizedBox.shrink();
    }

    return AndroidView(
      viewType: RtcFlutterSdk.remoteVideoViewType,
      layoutDirection: TextDirection.ltr,
      creationParams: <String, Object?>{'mirror': mirror, 'fit': fit.name},
      creationParamsCodec: const StandardMessageCodec(),
    );
  }
}

Map<String, dynamic> _stringMap(Object? raw) {
  if (raw is! Map) return <String, dynamic>{};

  return raw.map((key, value) {
    return MapEntry(key.toString(), value);
  });
}

List<String> _stringList(Object? raw) {
  if (raw is! Iterable) return <String>[];
  return raw.map((value) => value.toString()).toList(growable: false);
}

List<Map<String, Object?>> _iceServersList(Object? raw) {
  if (raw is! Iterable) return const <Map<String, Object?>>[];

  return raw
      .whereType<Map>()
      .map((entry) {
        return entry.map((key, value) => MapEntry(key.toString(), value));
      })
      .where((entry) {
        final urls = entry['urls'] ?? entry['url'];
        if (urls is Iterable) {
          return urls.any((url) => url.toString().trim().isNotEmpty);
        }
        return urls?.toString().trim().isNotEmpty == true;
      })
      .map((entry) {
        if (entry.containsKey('urls') || !entry.containsKey('url')) {
          return entry;
        }
        return <String, Object?>{...entry, 'urls': entry['url']};
      })
      .toList(growable: false);
}

int? _intOrNull(Object? value) {
  if (value is int) return value;
  if (value is num) return value.toInt();
  return int.tryParse(value?.toString() ?? '');
}

Map<String, dynamic> _decodeJsonObject(String body) {
  final trimmed = body.trim();
  if (trimmed.isEmpty) return <String, dynamic>{};

  final decoded = jsonDecode(trimmed);
  if (decoded is Map) {
    return decoded.map((key, value) => MapEntry(key.toString(), value));
  }
  throw const FormatException('Expected a JSON object.');
}

String? _firstString(Map<String, dynamic> json, List<String> keys) {
  for (final key in keys) {
    final value = json[key]?.toString().trim();
    if (value?.isNotEmpty == true) return value;
  }
  return null;
}

DateTime? _parseDate(String? value) {
  if (value == null) return null;
  return DateTime.tryParse(value);
}
