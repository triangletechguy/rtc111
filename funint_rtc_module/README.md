# Funint RTC Module

Reusable high-level Flutter module for integrating several mobile apps with the
Funint.online RTC SDK.

This package wraps the lower-level `rtc_flutter_sdk` plugin. The plugin bundles
the fixed native Android RTC SDK from `rtc_flutter_sdk/android/libs/android-sdk-4.2.1.aar`,
so each Flutter app can depend on this package without copying native bridge
code. The host app must expose the SDK AAR folder as a local Android repository.

## What This Module Provides

- One reusable package for multiple Flutter apps.
- Dashboard credential configuration with `appId` and `appKey`.
- Token provider helpers:
  - app backend endpoint, recommended for production;
  - `/rtc-token` demo endpoint;
  - trusted/internal `/client/rtc/token` API-key endpoint.
- Unique user id generation per app client.
- RTC start/leave/audio controls.
- Voice room, 1:1 voice call, group voice, and YouTube voice-room helpers.
- Message, emoji, game invite, gift, like, and share helpers.
- Typed activity stream for UI feeds.

## Package Layout

```text
funint_rtc_module/
  lib/funint_rtc_module.dart
  lib/src/
rtc_flutter_sdk/
  android/libs/android-sdk-4.2.1.aar
  lib/rtc_flutter_sdk.dart
```

`rtc_flutter_sdk` is the Flutter plugin bridge. `funint_rtc_module` is the
reusable app integration module.

## Add To A Flutter App

```yaml
dependencies:
  funint_rtc_module:
    path: ../funint_rtc_module
```

Run:

```bash
flutter pub get
```

In the Flutter app's `android/build.gradle.kts`, add:

```kotlin
allprojects {
    repositories {
        google()
        mavenCentral()
        flatDir {
            dirs(rootProject.file("../../rtc_flutter_sdk/android/libs"))
        }
    }
}
```

Adjust the relative path for your workspace layout.

## Production Setup With Your Backend

The admin dashboard gives:

```text
RTC_APP_ID=<client_app_id>
RTC_APP_KEY=<client_app_key>
RTC_CLIENT_API_KEY=<backend_only_api_key>
```

Do not put `RTC_CLIENT_API_KEY` into a public APK. Store it on your backend and
return only short-lived access tokens to the mobile app.

Flutter app:

```dart
import 'package:funint_rtc_module/funint_rtc_module.dart';

final rtc = FunintRtcClient(
  config: FunintRtcConfig.dashboardProject(
    appId: 'client-company-app',
    appKey: 'app_...',
    tokenEndpoint: Uri.parse('https://client.example/api/rtc/token'),
    defaultRoomId: 'support-room-1',
    defaultRtcMode: FunintRtcMode.groupVoice,
    userIdPrefix: 'client-app',
  ),
);

await rtc.startGroupVoiceRoom();
await rtc.sendMessage('Hello');
await rtc.sendEmoji('<3');
await rtc.sendGameInvite(text: 'RTC game invite', gameId: 'room-game');
await rtc.leaveRoom();
```

Your backend endpoint should call Funint.online:

```http
POST https://funint.online/client/rtc/token
Authorization: Bearer RTC_CLIENT_API_KEY
Content-Type: application/json
```

## Demo Setup With App ID And App Key

Use this only for demos/testing where `/rtc-token` is enabled:

```dart
final rtc = FunintRtcClient(
  config: FunintRtcConfig.demo(
    appId: 'voice-demo-app',
    appKey: 'rtc_app_ad8d0e8593b340af8c1b05e877d53541',
    defaultRoomId: 'voice-demo-room',
    defaultRtcMode: FunintRtcMode.voiceCall,
    userIdPrefix: 'voice-demo',
  ),
);

await rtc.startRoom();
```

## Trusted/Internal API-Key Setup

Use this only when the mobile app is trusted/internal and you accept that the
API key can be extracted from the APK:

```dart
final rtc = FunintRtcClient(
  config: FunintRtcConfig.trustedClientApi(
    appId: 'client-company-app',
    appKey: 'app_...',
    clientApiKey: 'rtc_...',
    defaultRoomId: 'support-room-1',
    defaultRtcMode: FunintRtcMode.voiceCall,
  ),
);
```

For public production apps, use `FunintRtcConfig.dashboardProject` with
`tokenEndpoint`, or call `FunintRtcConfig.backendEndpoint` directly.

## YouTube Voice Room

The RTC media stays voice-only. Render the YouTube player in your Flutter UI and
use the module to sync the selected video/playback state through the room.

```dart
await rtc.startVoiceRoomWithYoutube(
  roomId: 'watch-room-1',
  youtubeVideoIdOrUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  youtubeTitle: 'Room video',
);

rtc.events.listen((event) {
  if (event.name == 'youtubeStateChanged') {
    final videoId = event.data['videoId'];
    final playbackState = event.data['playbackState'];
    final positionSeconds = event.data['positionSeconds'];
  }
});

await rtc.selectYoutubeVideo(
  'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  title: 'Room video',
);
await rtc.playYoutube(0);
await rtc.pauseYoutube(12.5);
await rtc.seekYoutube(45);
```

## Listen For Events

```dart
final subscription = rtc.activities.listen((activity) {
  print(activity.text);
});
```

Examples:

```text
Message: Hello
Emoji: <3
Game: RTC game invite
Gift: Room Gift
Microphone muted.
```

Raw SDK events are also available:

```dart
rtc.events.listen((event) {
  print('${event.name}: ${event.data}');
});
```

## Two-App / Two-Device Test

1. Install an app using this module on two emulators or phones.
2. Configure both with the same `appId`, `appKey`, and `roomId`.
3. Let each app generate its own unique `userId`.
4. Start RTC on both.
5. Send a message/emoji/game invite from device A.
6. Confirm device B receives `Message:`, `Emoji:`, and `Game:` activity.

Do not use the same `userId` on both devices.

## Android Requirements

Do not add an `implementation(files(...))` AAR dependency in each app. The
Flutter SDK plugin declares the dependency; the app only exposes the local
repository path above so Android Gradle can resolve `android-sdk-4.2.1.aar`.

This SDK uses WebSocket signaling plus WebRTC media only. It does not use Agora.

Required permissions:

```xml
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
<uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />
<uses-permission android:name="android.permission.RECORD_AUDIO" />
<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
<uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />
<uses-permission android:name="android.permission.CAMERA" />
```

`ACCESS_NETWORK_STATE` is required for WebRTC startup on newer Android
emulators/devices.
