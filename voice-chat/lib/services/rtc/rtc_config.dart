class RtcConfig {
  const RtcConfig({
    required this.apiBaseUrl,
    required this.signalingUrl,
    required this.appId,
    required this.appKey,
    required this.clientApiKey,
    required this.defaultUserId,
  });

  final String apiBaseUrl;
  final String signalingUrl;
  final String appId;
  final String appKey;
  final String clientApiKey;
  final String defaultUserId;

  static const fromEnvironment = RtcConfig(
    apiBaseUrl: String.fromEnvironment(
      'VOICE_CHAT_RTC_API_BASE_URL',
      defaultValue: 'https://funint.online',
    ),
    signalingUrl: String.fromEnvironment(
      'VOICE_CHAT_RTC_SIGNALING_URL',
      defaultValue: 'https://funint.online',
    ),
    appId: String.fromEnvironment(
      'VOICE_CHAT_RTC_APP_ID',
      defaultValue: 'voice-chat',
    ),
    appKey: String.fromEnvironment('VOICE_CHAT_RTC_APP_KEY'),
    clientApiKey: String.fromEnvironment('VOICE_CHAT_RTC_API_KEY'),
    defaultUserId: String.fromEnvironment(
      'VOICE_CHAT_RTC_USER_ID',
      defaultValue: 'voice-chat-user',
    ),
  );
}
