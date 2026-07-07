# RTC Cloud Flutter SDK 2.8.4

Platform: Mobile
Release: Stable
Updated: Jul 2026

Use this SDK package to integrate Flutter apps with the Funint RTC voice service.
The package includes the Flutter plugin, the high-level reusable Flutter module,
integration docs, and the current Android RTC AAR:

```text
rtc_flutter_sdk/android/libs/android-sdk-4.2.1.aar
```

## Main Voice Modes

- `startVoiceRoom` for open voice rooms.
- `startOneToOneVoiceCall` for private 1:1 voice.
- `startGroupVoiceRoom` for group voice rooms.
- `startVoiceRoomWithYoutube` for a voice-only watch room with synced YouTube video state.

Noise cancellation is enabled by default for the voice room helpers.

## Quick Start

```yaml
dependencies:
  funint_rtc_module:
    path: ../funint_rtc_module
```

```dart
final rtc = FunintRtcClient(
  config: FunintRtcConfig.dashboardProject(
    appId: 'client-company-app',
    appKey: 'app_...',
    tokenEndpoint: Uri.parse('https://client.example/api/rtc/token'),
    defaultRoomId: 'support-room-1',
    defaultRtcMode: FunintRtcMode.groupVoice,
  ),
);

await rtc.startGroupVoiceRoom();
```

YouTube voice room:

```dart
await rtc.startVoiceRoomWithYoutube(
  roomId: 'watch-room-1',
  youtubeVideoIdOrUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  youtubeTitle: 'Room video',
);

await rtc.playYoutube(0);
await rtc.pauseYoutube(12.5);
await rtc.seekYoutube(45);
```

Keep the Client API Key on your backend for production apps. The Flutter app
should receive only a short-lived RTC access token.
