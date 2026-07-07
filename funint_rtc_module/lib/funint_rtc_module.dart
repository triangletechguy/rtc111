/// Reusable high-level Flutter module for Funint.online RTC integrations.
///
/// This package wraps the lower-level `rtc_flutter_sdk` plugin with:
/// - dashboard credential configuration,
/// - token provider helpers,
/// - stable user id generation,
/// - common RTC room controls,
/// - message/emoji/game/gift helpers,
/// - typed activity events for app UIs.
library;

export 'src/funint_rtc_activity.dart';
export 'src/funint_rtc_client.dart';
export 'src/funint_rtc_config.dart';
export 'src/funint_rtc_credentials.dart';
export 'src/funint_rtc_modes.dart';
export 'src/funint_rtc_token_provider.dart';
export 'package:rtc_flutter_sdk/rtc_flutter_sdk.dart'
    show RtcEvent, RtcStartResult, RtcTokenInfo, RtcVideoEffects;
