# RTC Flutter SDK

Pure RTC Platform Flutter bridge for Android apps.

This package wraps the fixed Android RTC SDK and exposes it through `RtcFlutterSdk`.
The Android native SDK is loaded from `android/libs/android-sdk-4.2.1.aar`.
Consuming Flutter apps should not declare their own `implementation(files(...))`
dependency for the AAR; they only need to expose this package's `android/libs`
folder as a local Android repository.

## Main RTC Voice Service SDK

The main Flutter integration path is voice-only RTC. Use these helpers for the
core service modes:

```dart
await RtcFlutterSdk.startVoiceRoom(accessToken: token, roomId: 'voice-room-1');
await RtcFlutterSdk.startOneToOneVoiceCall(accessToken: token, roomId: 'call-a-b');
await RtcFlutterSdk.startGroupVoiceRoom(accessToken: token, roomId: 'group-room-1');

await RtcFlutterSdk.startVoiceRoomWithYoutube(
  accessToken: token,
  roomId: 'watch-room-1',
  youtubeVideoIdOrUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
);
```

`startVoiceRoomWithYoutube` joins an audio-only RTC room, keeps camera disabled,
enables WebRTC noise cancellation by default, and syncs the selected YouTube
video/playback state through the RTC signaling room. Render the YouTube player
in your Flutter app UI and drive it from `youtubeStateChanged` events.

## Add To A Flutter App

```yaml
dependencies:
  rtc_flutter_sdk:
    path: ../funint-flutter-rtc-sdk/rtc_flutter_sdk
```

In the Flutter app's `android/build.gradle.kts`, add the SDK AAR folder to
`allprojects.repositories`:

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

Adjust the relative path if your app and `rtc_flutter_sdk` are laid out
differently.

Initialize with the RTC project credentials, issue or receive a short-lived token,
then start the room:

```dart
import 'package:rtc_flutter_sdk/rtc_flutter_sdk.dart';

RtcFlutterSdk.initialize(
  appId: 'client-company-app',
  appKey: 'app_...',
);

final token = await RtcFlutterSdk.issueToken(
  appId: 'client-company-app',
  appKey: 'app_...',
  clientApiKey: internalQaApiKey,
  roomId: 'support-room-1',
  userId: 'agent-42',
  rtcMode: RtcFlutterSdk.voiceCallRtcMode,
);

final result = await RtcFlutterSdk.start(
  accessToken: token.accessToken,
  roomId: token.roomId,
  rtcMode: token.rtcMode,
  speakerOn: true,
);
```

If the token already contains `roomId` or `room_id`, `roomId` can be omitted.
The backend-only server secret must never be shipped in the Flutter app.
Only ship the public app id/app key in production Flutter builds. The
`clientApiKey` flow is for internal QA builds or trusted apps; public apps
should call their own backend token broker.

## Android Requirements

The plugin requests the permissions required by each RTC mode. For voice-only modes,
the important permissions are microphone and audio route control:

```xml
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.RECORD_AUDIO" />
<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
```

Do not add `implementation files("libs/android-sdk-4.2.1.aar")` in the
consuming app. The plugin declares the SDK dependency; the consuming app only
needs the `flatDir` repository above so Android Gradle can resolve the bundled
AAR.

## Voice Room

Use the voice-room helper when the app only needs microphone audio. This starts
the native SDK in `voice` mode and does not request camera permission.

```dart
final result = await RtcFlutterSdk.startVoiceRoom(
  accessToken: dashboardAccessToken,
  roomId: 'support-room-1',
  speakerOn: true,
);
```

## One-To-One Voice Call

Use the voice-call helper for private two-person audio calls. It starts the
native SDK in `voice_call` mode and only requests microphone permissions.

```dart
final result = await RtcFlutterSdk.startOneToOneVoiceCall(
  accessToken: dashboardAccessToken,
  roomId: 'call-user-a-user-b',
  speakerOn: true,
);
```

## One-To-One Video Call With Beauty Filter

Use the video-call helper for private two-person camera calls. It starts the
native SDK in `video_call` mode and requests microphone plus camera permissions.

```dart
final result = await RtcFlutterSdk.startOneToOneVideoCall(
  accessToken: dashboardAccessToken,
  roomId: 'call-user-a-user-b',
  speakerOn: true,
);

await RtcFlutterSdk.applyLiveBeautyPreset('natural');
await RtcFlutterSdk.setBeautyLevels(
  beautyLevel: 65,
  smoothingLevel: 55,
  whiteningLevel: 35,
);
await RtcFlutterSdk.setVideoFilter('soft');
await RtcFlutterSdk.setAiFilter('portrait');
await RtcFlutterSdk.setSticker('cat_ears', intensity: 100);
await RtcFlutterSdk.setFaceDetectionOptions(
  enabled: true,
  landmarksEnabled: true,
  minConfidence: 0.65,
);
await RtcFlutterSdk.setBeautyMakeupPreset(
  lipstick: 'rose',
  blush: 'peach',
  eyeliner: 'soft',
  eyeshadow: 'champagne',
  intensity: 85,
);
```

## Video Effects, AI Filters, Stickers, Face Detect, Beauty, And Makeup

Use the catalog to build a live-effects panel, or apply preset maps directly.
The native SDK keeps the renderer pluggable, so apps can attach ML Kit,
Banuba, DeepAR, or a custom GL pipeline behind this state contract.

```dart
final catalog = await RtcFlutterSdk.getVideoEffectCatalog();

await RtcFlutterSdk.setVideoEffects(RtcVideoEffects.cute());
await RtcFlutterSdk.applyVideoEffectPreset('stage');
await RtcFlutterSdk.setVideoFilter('glow');
await RtcFlutterSdk.setAiFilter('spotlight');
await RtcFlutterSdk.setSticker('heart_glasses', intensity: 100);
await RtcFlutterSdk.setBeautyMakeup(
  RtcVideoEffects.makeup(lipstick: 'berry', blush: 'rose', contour: 'soft'),
);

await RtcFlutterSdk.reportFaceDetectionResult({
  'faces': [
    {'x': 0.32, 'y': 0.18, 'width': 0.28, 'height': 0.38, 'confidence': 0.94},
  ],
});
```

## Group Voice Chat

Use the group voice helper for multi-person audio rooms. It starts the native SDK
in `group_voice` mode and only requests microphone permissions.

```dart
final result = await RtcFlutterSdk.startGroupVoiceChat(
  accessToken: dashboardAccessToken,
  roomId: 'group-voice-room-1',
  speakerOn: true,
);
```

## Group Video Chat

Use the group video helper for multi-person camera rooms. It starts the native
SDK in `group_video` mode and requests microphone plus camera permissions.

```dart
final result = await RtcFlutterSdk.startGroupVideoChat(
  accessToken: dashboardAccessToken,
  roomId: 'group-video-room-1',
  speakerOn: true,
);
```

## Solo Video Live

Use the solo live helper for a single-host camera broadcast room. It starts the
native SDK in `solo_live` mode and supports the same beauty/filter controls.

```dart
final result = await RtcFlutterSdk.startSoloVideoLive(
  accessToken: dashboardAccessToken,
  roomId: 'host-user-a-live',
  speakerOn: true,
);

await RtcFlutterSdk.applyLiveBeautyPreset('glam');
await RtcFlutterSdk.setBeautyLevels(
  beautyLevel: 75,
  smoothingLevel: 65,
  whiteningLevel: 45,
);
```

## Live Video PK

Use the Live PK helper for host-versus-host camera rooms. It starts the native
SDK in `live_pk` mode and exposes PK state controls.

```dart
final result = await RtcFlutterSdk.startLiveVideoPk(
  accessToken: dashboardAccessToken,
  roomId: 'pk-room-1',
  speakerOn: true,
);

await RtcFlutterSdk.startLivePk(opponentUserId: 'user-b');
await RtcFlutterSdk.updateLivePkScore(hostScore: 120, opponentScore: 100);
await RtcFlutterSdk.endLivePk();
```

## Screen Share

Use the screen-share helper for rooms where a participant publishes an Android
screen-capture track. The plugin asks Android for MediaProjection permission
when `startScreenShare()` is called.

```dart
final result = await RtcFlutterSdk.startScreenShareRoom(
  accessToken: dashboardAccessToken,
  roomId: 'screen-share-room-1',
  speakerOn: true,
);

final started = await RtcFlutterSdk.startScreenShare();
final stopped = await RtcFlutterSdk.stopScreenShare();
```

## YouTube Room

Render YouTube with your app's own player widget and use the SDK to sync playback
state with every participant in the audio-only room.

```dart
await RtcFlutterSdk.startVoiceRoomWithYoutube(
  accessToken: dashboardAccessToken,
  roomId: 'watch-room-1',
  noiseCancellationEnabled: true,
);

RtcFlutterSdk.events.listen((event) {
  if (event.name == 'youtubeStateChanged') {
    final videoId = event.data['videoId'];
    final playbackState = event.data['playbackState'];
    final positionSeconds = event.data['positionSeconds'];
  }
});

await RtcFlutterSdk.selectYoutubeVideo(
  'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  title: 'Room video',
);
await RtcFlutterSdk.playYoutube(0.0);
await RtcFlutterSdk.pauseYoutube(12.5);
await RtcFlutterSdk.seekYoutube(45.0);
```

## Events

```dart
RtcFlutterSdk.events.listen((event) {
  switch (event.name) {
    case 'connected':
      break;
    case 'roomJoined':
      final roomId = event.data['roomId'];
      break;
    case 'roomReady':
      final ready = event.data['ready'] == true;
      break;
    case 'statusChanged':
      break;
    case 'participantCountChanged':
      break;
    case 'noiseCancellationChanged':
      final enabled = event.data['enabled'] == true;
      break;
    case 'localScreenShareStarted':
      break;
    case 'localScreenShareStopped':
      break;
    case 'screenShareStateChanged':
      final enabled = event.data['enabled'] == true;
      break;
    case 'localVideoEffectsChanged':
      final effects = event.data['effects'];
      break;
    case 'videoEffectsChanged':
      final peerId = event.data['peerId'];
      final effects = event.data['effects'];
      break;
    case 'localFaceDetectionResult':
      final result = event.data['result'];
      break;
    case 'faceDetectionResult':
      final peerId = event.data['peerId'];
      final result = event.data['result'];
      break;
    case 'messageHistory':
      final messages = event.data['messages'];
      break;
    case 'messageReceived':
      final message = event.data['message'];
      break;
    case 'messageUpdated':
      final message = event.data['message'];
      break;
    case 'messageBlocked':
      final reason = event.data['security']?['reason'];
      break;
    case 'commentReceived':
      final comment = event.data['comment'];
      break;
    case 'giftReceived':
      final gift = event.data['gift'];
      break;
    case 'securityChecked':
      final allowed = event.data['allowed'] == true;
      break;
    case 'securityIncident':
      final message = event.data['message'];
      break;
    case 'livePkStateChanged':
      final status = event.data['status'];
      break;
    case 'error':
      break;
  }
});
```

Room actions such as messages, gifts, moderation, and synchronized controls
should wait for `roomReady`, `roomJoined`, or `connected` before sending.

## Controls

```dart
await RtcFlutterSdk.muteLocalAudio(true);
await RtcFlutterSdk.setSpeakerphoneOn(true);
await RtcFlutterSdk.setLocalVideoEnabled(true);
await RtcFlutterSdk.switchCamera();
await RtcFlutterSdk.startScreenShare();
await RtcFlutterSdk.stopScreenShare();
final noiseCancellationOn = await RtcFlutterSdk.setNoiseCancellationEnabled(true);
final noiseCancellationEnabled = await RtcFlutterSdk.toggleNoiseCancellation();
final noiseCancellationOff = await RtcFlutterSdk.disableNoiseCancellation();
await RtcFlutterSdk.applyLiveBeautyPreset('natural');
await RtcFlutterSdk.setBeautyEnabled(true, level: 65);
await RtcFlutterSdk.setVideoFilter('soft');
await RtcFlutterSdk.setAiFilter('portrait');
await RtcFlutterSdk.clearVideoEffects();
await RtcFlutterSdk.setVoiceChangerPreset('deep');
await RtcFlutterSdk.setVoiceChangerPreset('robot');
await RtcFlutterSdk.clearVoiceEffects();
await RtcFlutterSdk.sendMessage('Hello');
await RtcFlutterSdk.replyToMessage('msg-id', 'Reply');
await RtcFlutterSdk.sendComment('Nice stream');
await RtcFlutterSdk.sendVoiceMessage(
  mediaUrl: 'https://cdn.example/voice.webm',
  durationSeconds: 3.5,
  mimeType: 'audio/webm',
);
await RtcFlutterSdk.sendImageMessage(
  mediaUrl: 'https://cdn.example/photo.webp',
  caption: 'Look',
  mimeType: 'image/webp',
);
await RtcFlutterSdk.unsendMessage('msg-id');
await RtcFlutterSdk.deleteMessage('msg-id', forMe: true);
await RtcFlutterSdk.sendGift(
  giftId: 'rose',
  name: 'Rose',
  assetUrl: 'https://cdn.example/rose.svga',
  assetType: 'svga',
);
await RtcFlutterSdk.updateRoomProfile(name: 'Late Night Live');
await RtcFlutterSdk.updateRoomMicAmount(6);
await RtcFlutterSdk.setRoomJoinEnabled(true);
await RtcFlutterSdk.setRoomChatEnabled(true);
await RtcFlutterSdk.setPrivateRoomPassword('123456');
await RtcFlutterSdk.setRoomTheme({'primary': '#ff4081'});
await RtcFlutterSdk.setRoomAnnouncement('Be kind. No spam.');
await RtcFlutterSdk.updateRoomAdmins(
  admins: ['mod-user-id'],
  superAdmins: ['super-admin-id'],
);
await RtcFlutterSdk.kickUserFromRoom(
  targetUserId: 'bad-user',
  reason: 'spam',
  durationSeconds: 600,
);
await RtcFlutterSdk.requestKickHistory();
await RtcFlutterSdk.cleanComments();
await RtcFlutterSdk.muteUserMic(targetUserId: 'user-123', enabled: false);
await RtcFlutterSdk.setChatBan(targetUserId: 'user-123', reason: 'spam');
await RtcFlutterSdk.blockUser(blockedUserId: 'user-456');
await RtcFlutterSdk.requestBlockedUsers();
await RtcFlutterSdk.checkSecurity('Hello', category: 'chat');
await RtcFlutterSdk.checkAiSecurity('Hello', category: 'chat');
await RtcFlutterSdk.reportSecurityIncident(
  message: 'Voice abuse',
  category: 'voice_abuse',
  severity: 'high',
);
await RtcFlutterSdk.reportAiSecurityIncident(
  message: 'Voice abuse',
  category: 'voice_abuse',
  severity: 'high',
);
await RtcFlutterSdk.leaveRoom();
await RtcFlutterSdk.release();
```

The plugin requests the Android microphone and camera permissions required by the token before starting the native SDK.

## Build SDK File

From the repository root:

```bash
./scripts/build_flutter_sdk_aar.sh
```

The release bridge AAR is written to `dist/funint-flutter-sdk-release.aar`.
