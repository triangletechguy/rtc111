class FunintRtcCredentials {
  const FunintRtcCredentials({
    required this.appId,
    required this.appKey,
    this.clientApiKey,
  });

  /// Dashboard App ID, for example `client-company-app`.
  final String appId;

  /// Dashboard App Key, for example `app_...`.
  final String appKey;

  /// Backend-only Client API Key / Server Secret.
  ///
  /// Do not put this value in a public production mobile app. Prefer a backend
  /// token endpoint. This field exists for trusted/internal builds and local
  /// testing where the risk is understood.
  final String? clientApiKey;

  bool get hasClientApiKey => clientApiKey?.trim().isNotEmpty == true;

  FunintRtcCredentials copyWith({
    String? appId,
    String? appKey,
    String? clientApiKey,
  }) {
    return FunintRtcCredentials(
      appId: appId ?? this.appId,
      appKey: appKey ?? this.appKey,
      clientApiKey: clientApiKey ?? this.clientApiKey,
    );
  }
}
