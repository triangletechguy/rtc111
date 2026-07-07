import 'funint_rtc_credentials.dart';
import 'funint_rtc_modes.dart';
import 'funint_rtc_token_provider.dart';

class FunintRtcConfig {
  const FunintRtcConfig({
    required this.credentials,
    required this.tokenProvider,
    this.signalingUrl = const String.fromEnvironment(
      'FUNINT_RTC_SIGNALING_URL',
      defaultValue: 'https://funint.online',
    ),
    this.defaultRtcMode = FunintRtcMode.voiceCall,
    this.defaultRole = FunintRtcRole.publisher,
    this.defaultRoomId,
    this.defaultPermissions,
    this.userIdPrefix = 'rtc-user',
    this.speakerOn = true,
  });

  factory FunintRtcConfig.demo({
    required String appId,
    required String appKey,
    String signalingUrl = 'https://funint.online',
    String defaultRtcMode = FunintRtcMode.voiceCall,
    String defaultRole = FunintRtcRole.publisher,
    String? defaultRoomId,
    List<String>? defaultPermissions,
    String userIdPrefix = 'rtc-user',
    bool speakerOn = true,
  }) {
    return FunintRtcConfig(
      credentials: FunintRtcCredentials(appId: appId, appKey: appKey),
      tokenProvider: FunintRtcDemoTokenProvider(),
      signalingUrl: signalingUrl,
      defaultRtcMode: defaultRtcMode,
      defaultRole: defaultRole,
      defaultRoomId: defaultRoomId,
      defaultPermissions: defaultPermissions,
      userIdPrefix: userIdPrefix,
      speakerOn: speakerOn,
    );
  }

  factory FunintRtcConfig.dashboardProject({
    required String appId,
    required String appKey,
    Uri? tokenEndpoint,
    String? clientApiKey,
    Map<String, String> headers = const <String, String>{},
    bool includeCredentials = true,
    bool useSnakeCase = false,
    String apiBaseUrl = 'https://funint.online',
    String signalingUrl = 'https://funint.online',
    String defaultRtcMode = FunintRtcMode.voiceCall,
    String defaultRole = FunintRtcRole.publisher,
    String? defaultRoomId,
    List<String>? defaultPermissions,
    String userIdPrefix = 'rtc-user',
    bool speakerOn = true,
  }) {
    final trimmedClientApiKey = clientApiKey?.trim();

    if (tokenEndpoint != null) {
      return FunintRtcConfig.backendEndpoint(
        appId: appId,
        appKey: appKey,
        tokenEndpoint: tokenEndpoint,
        headers: headers,
        includeCredentials: includeCredentials,
        useSnakeCase: useSnakeCase,
        signalingUrl: signalingUrl,
        defaultRtcMode: defaultRtcMode,
        defaultRole: defaultRole,
        defaultRoomId: defaultRoomId,
        defaultPermissions: defaultPermissions,
        userIdPrefix: userIdPrefix,
        speakerOn: speakerOn,
      );
    }

    if (trimmedClientApiKey?.isNotEmpty == true) {
      return FunintRtcConfig.trustedClientApi(
        appId: appId,
        appKey: appKey,
        clientApiKey: trimmedClientApiKey!,
        apiBaseUrl: apiBaseUrl,
        signalingUrl: signalingUrl,
        defaultRtcMode: defaultRtcMode,
        defaultRole: defaultRole,
        defaultRoomId: defaultRoomId,
        defaultPermissions: defaultPermissions,
        userIdPrefix: userIdPrefix,
        speakerOn: speakerOn,
      );
    }

    return FunintRtcConfig.demo(
      appId: appId,
      appKey: appKey,
      signalingUrl: signalingUrl,
      defaultRtcMode: defaultRtcMode,
      defaultRole: defaultRole,
      defaultRoomId: defaultRoomId,
      defaultPermissions: defaultPermissions,
      userIdPrefix: userIdPrefix,
      speakerOn: speakerOn,
    );
  }

  factory FunintRtcConfig.backendEndpoint({
    required String appId,
    required String appKey,
    required Uri tokenEndpoint,
    Map<String, String> headers = const <String, String>{},
    bool includeCredentials = true,
    bool useSnakeCase = false,
    String signalingUrl = 'https://funint.online',
    String defaultRtcMode = FunintRtcMode.voiceCall,
    String defaultRole = FunintRtcRole.publisher,
    String? defaultRoomId,
    List<String>? defaultPermissions,
    String userIdPrefix = 'rtc-user',
    bool speakerOn = true,
  }) {
    return FunintRtcConfig(
      credentials: FunintRtcCredentials(appId: appId, appKey: appKey),
      tokenProvider: FunintRtcBackendTokenProvider(
        endpoint: tokenEndpoint,
        headers: headers,
        includeCredentials: includeCredentials,
        useSnakeCase: useSnakeCase,
      ),
      signalingUrl: signalingUrl,
      defaultRtcMode: defaultRtcMode,
      defaultRole: defaultRole,
      defaultRoomId: defaultRoomId,
      defaultPermissions: defaultPermissions,
      userIdPrefix: userIdPrefix,
      speakerOn: speakerOn,
    );
  }

  factory FunintRtcConfig.trustedClientApi({
    required String appId,
    required String appKey,
    required String clientApiKey,
    String apiBaseUrl = 'https://funint.online',
    String signalingUrl = 'https://funint.online',
    String defaultRtcMode = FunintRtcMode.voiceCall,
    String defaultRole = FunintRtcRole.publisher,
    String? defaultRoomId,
    List<String>? defaultPermissions,
    String userIdPrefix = 'rtc-user',
    bool speakerOn = true,
  }) {
    return FunintRtcConfig(
      credentials: FunintRtcCredentials(
        appId: appId,
        appKey: appKey,
        clientApiKey: clientApiKey,
      ),
      tokenProvider: FunintRtcClientApiTokenProvider(
        apiBaseUrl: Uri.parse(apiBaseUrl),
        clientApiKey: clientApiKey,
      ),
      signalingUrl: signalingUrl,
      defaultRtcMode: defaultRtcMode,
      defaultRole: defaultRole,
      defaultRoomId: defaultRoomId,
      defaultPermissions: defaultPermissions,
      userIdPrefix: userIdPrefix,
      speakerOn: speakerOn,
    );
  }

  final FunintRtcCredentials credentials;
  final FunintRtcTokenProvider tokenProvider;
  final String signalingUrl;
  final String defaultRtcMode;
  final String defaultRole;
  final String? defaultRoomId;
  final List<String>? defaultPermissions;
  final String userIdPrefix;
  final bool speakerOn;

  Uri get signalingUri => Uri.parse(signalingUrl);
}
