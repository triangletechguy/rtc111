# Funint Flutter RTC SDK Integration Guide

This guide covers the current integration workflow for Flutter mobile apps using
Funint.online dashboard credentials and the bundled Android RTC AAR.

## What You Need

- Dashboard App ID, for example `client-company-app`
- Dashboard App Key, for example `rtc_app_...`
- A backend token endpoint for production apps
- Optional Client API Key for trusted/internal builds only
- The Flutter SDK package in this repository

The native Android SDK file is already bundled here:

```text
rtc_flutter_sdk/android/libs/android-sdk-4.2.1.aar
```

Do not copy old AAR files into each Flutter app and do not add app-level
`implementation(files(...))` lines for the RTC AAR. The Flutter plugin declares
the SDK dependency; the host app only needs a local repository path to the
bundled AAR folder.

## Add The Module

In the Flutter app:

```yaml
dependencies:
  funint_rtc_module:
    path: ../funint_rtc_module
```

Then run:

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

## Production Token Flow

Public mobile apps should not ship the Client API Key. Your app sends its room
request to your backend, and your backend calls Funint.online:

```http
POST https://funint.online/client/rtc/token
Authorization: Bearer RTC_CLIENT_API_KEY
Content-Type: application/json
```

Flutter setup:

```dart
import 'package:funint_rtc_module/funint_rtc_module.dart';

final rtc = FunintRtcClient(
  config: FunintRtcConfig.dashboardProject(
    appId: 'client-company-app',
    appKey: 'rtc_app_...',
    tokenEndpoint: Uri.parse('https://client.example/api/rtc/token'),
    defaultRoomId: 'support-room-1',
    defaultRtcMode: FunintRtcMode.groupVoice,
    userIdPrefix: 'client-app',
  ),
);

await rtc.startGroupVoiceRoom();
await rtc.sendMessage('Hello');
await rtc.leaveRoom();
```

## Trusted/Internal Testing

For internal QA apps only, you can use the dashboard Client API Key directly:

```dart
final rtc = FunintRtcClient(
  config: FunintRtcConfig.dashboardProject(
    appId: 'client-company-app',
    appKey: 'rtc_app_...',
    clientApiKey: 'rtc_secret_...',
    defaultRoomId: 'qa-room-1',
    defaultRtcMode: FunintRtcMode.voiceCall,
  ),
);

await rtc.startOneToOneVoiceCall();
```

## Voice Room Modes

```dart
await rtc.startVoiceRoom(roomId: 'voice-room-1');
await rtc.startOneToOneVoiceCall(roomId: 'call-user-a-user-b');
await rtc.startGroupVoiceRoom(roomId: 'group-voice-room-1');
```

These modes are voice-only and do not request camera permission.

## YouTube Voice Room

Render the YouTube player in your Flutter UI. The RTC SDK keeps the room
voice-only and syncs selected video/playback state through WebSocket signaling.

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

## Android Permissions

Add the permissions your app uses:

```xml
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
<uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />
<uses-permission android:name="android.permission.RECORD_AUDIO" />
<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
<uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />
```

Only add camera permission if the app uses video modes:

```xml
<uses-permission android:name="android.permission.CAMERA" />
```

## Verification Checklist

- `rtc_flutter_sdk/android/libs/android-sdk-4.2.1.aar` exists.
- The app depends on `funint_rtc_module` or `rtc_flutter_sdk`.
- The app does not add old root or app-level RTC AAR files.
- Dashboard `appId` and `appKey` match the project.
- Public apps fetch short-lived RTC access tokens from their own backend.
- Internal apps using `clientApiKey` are not distributed publicly.
- Two devices use unique `userId` values in the same room.

Funint RTC uses WebSocket signaling plus WebRTC media. Do not add Agora SDKs for
this integration.
