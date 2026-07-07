import 'dart:convert';

import 'package:http/http.dart' as http;

import 'funint_rtc_credentials.dart';

class FunintRtcTokenRequest {
  const FunintRtcTokenRequest({
    required this.signalingUrl,
    required this.credentials,
    required this.roomId,
    required this.userId,
    required this.rtcMode,
    required this.role,
    required this.permissions,
  });

  final Uri signalingUrl;
  final FunintRtcCredentials credentials;
  final String roomId;
  final String userId;
  final String rtcMode;
  final String role;
  final List<String> permissions;

  Map<String, Object?> toCamelJson({bool includeCredentials = true}) {
    return {
      if (includeCredentials) 'appId': credentials.appId,
      if (includeCredentials) 'appKey': credentials.appKey,
      'roomId': roomId,
      'userId': userId,
      'role': role,
      'rtcMode': rtcMode,
      if (permissions.isNotEmpty) 'permissions': permissions,
    };
  }

  Map<String, Object?> toSnakeJson({bool includeCredentials = true}) {
    return {
      if (includeCredentials) 'app_id': credentials.appId,
      if (includeCredentials) 'app_key': credentials.appKey,
      'room_id': roomId,
      'external_user_id': userId,
      'role': role,
      'rtc_mode': rtcMode,
      if (permissions.isNotEmpty) 'permissions': permissions,
    };
  }
}

class FunintRtcToken {
  const FunintRtcToken({
    required this.accessToken,
    required this.appId,
    required this.appKey,
    required this.roomId,
    required this.userId,
    required this.rtcMode,
    required this.raw,
    this.expiresAt,
  });

  factory FunintRtcToken.fromJson(
    Map<String, dynamic> json, {
    required FunintRtcTokenRequest fallback,
  }) {
    final accessToken = _firstString(json, const [
      'accessToken',
      'access_token',
      'token',
    ]);

    if (accessToken == null) {
      throw StateError('RTC token response did not include an access token.');
    }

    return FunintRtcToken(
      accessToken: accessToken,
      appId:
          _firstString(json, const ['appId', 'app_id']) ??
          fallback.credentials.appId,
      appKey:
          _firstString(json, const ['appKey', 'app_key']) ??
          fallback.credentials.appKey,
      roomId:
          _firstString(json, const ['roomId', 'room_id']) ?? fallback.roomId,
      userId:
          _firstString(json, const [
            'userId',
            'user_id',
            'externalUserId',
            'external_user_id',
          ]) ??
          fallback.userId,
      rtcMode:
          _firstString(json, const ['rtcMode', 'rtc_mode']) ?? fallback.rtcMode,
      expiresAt: _parseDate(
        _firstString(json, const ['expiresAt', 'expires_at']),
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
  final Map<String, dynamic> raw;
}

abstract class FunintRtcTokenProvider {
  Future<FunintRtcToken> issueToken(FunintRtcTokenRequest request);
}

class FunintRtcDemoTokenProvider implements FunintRtcTokenProvider {
  FunintRtcDemoTokenProvider({
    this.endpoint,
    http.Client? httpClient,
    this.timeout = const Duration(seconds: 20),
  }) : _client = httpClient ?? http.Client();

  final Uri? endpoint;
  final Duration timeout;
  final http.Client _client;

  @override
  Future<FunintRtcToken> issueToken(FunintRtcTokenRequest request) async {
    final uri = endpoint ?? request.signalingUrl.resolve('/rtc-token');
    final response = await _client
        .post(
          uri,
          headers: const {'content-type': 'application/json'},
          body: jsonEncode(request.toCamelJson()),
        )
        .timeout(timeout);

    return _parseTokenResponse(response, request);
  }
}

class FunintRtcBackendTokenProvider implements FunintRtcTokenProvider {
  FunintRtcBackendTokenProvider({
    required this.endpoint,
    this.headers = const <String, String>{},
    this.includeCredentials = true,
    this.useSnakeCase = false,
    this.bodyBuilder,
    http.Client? httpClient,
    this.timeout = const Duration(seconds: 20),
  }) : _client = httpClient ?? http.Client();

  final Uri endpoint;
  final Map<String, String> headers;
  final bool includeCredentials;
  final bool useSnakeCase;
  final Map<String, Object?> Function(FunintRtcTokenRequest request)?
  bodyBuilder;
  final Duration timeout;
  final http.Client _client;

  @override
  Future<FunintRtcToken> issueToken(FunintRtcTokenRequest request) async {
    final body =
        bodyBuilder?.call(request) ??
        (useSnakeCase
            ? request.toSnakeJson(includeCredentials: includeCredentials)
            : request.toCamelJson(includeCredentials: includeCredentials));

    final response = await _client
        .post(
          endpoint,
          headers: {'content-type': 'application/json', ...headers},
          body: jsonEncode(body),
        )
        .timeout(timeout);

    return _parseTokenResponse(response, request);
  }
}

class FunintRtcClientApiTokenProvider implements FunintRtcTokenProvider {
  FunintRtcClientApiTokenProvider({
    required this.apiBaseUrl,
    required this.clientApiKey,
    http.Client? httpClient,
    this.timeout = const Duration(seconds: 20),
  }) : _client = httpClient ?? http.Client();

  final Uri apiBaseUrl;
  final String clientApiKey;
  final Duration timeout;
  final http.Client _client;

  @override
  Future<FunintRtcToken> issueToken(FunintRtcTokenRequest request) async {
    final response = await _client
        .post(
          apiBaseUrl.resolve('/client/rtc/token'),
          headers: {
            'authorization': 'Bearer ${clientApiKey.trim()}',
            'content-type': 'application/json',
          },
          body: jsonEncode(request.toSnakeJson()),
        )
        .timeout(timeout);

    return _parseTokenResponse(response, request);
  }
}

FunintRtcToken _parseTokenResponse(
  http.Response response,
  FunintRtcTokenRequest request,
) {
  final decoded = _decodeJsonObject(response.body);

  if (response.statusCode < 200 || response.statusCode >= 300) {
    final error =
        _firstString(decoded, const ['error', 'message']) ??
        'RTC token request failed with HTTP ${response.statusCode}.';
    throw StateError(error);
  }

  return FunintRtcToken.fromJson(decoded, fallback: request);
}

Map<String, dynamic> _decodeJsonObject(String body) {
  final decoded = jsonDecode(body);
  if (decoded is Map) {
    return decoded.map((key, value) => MapEntry(key.toString(), value));
  }
  throw StateError('RTC token response was not a JSON object.');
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
