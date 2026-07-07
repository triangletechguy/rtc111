# Android AAR SDK Integration

This guide shows how to integrate the RTC Android SDK AAR into a client Android app and connect with a short-lived RTC access token.

## Integration Flow

1. The platform admin creates an RTC project.
2. RTC Platform returns App ID, App Key, and a backend-only server secret.
3. The Android app initializes the SDK with App ID and App Key.
4. The Android app asks the client backend for an RTC token.
5. The client backend calls `POST /client/rtc/token` with the server secret.
6. The Android app passes the returned `access_token` to `RtcDashboardSession` or `RtcServiceSdk.Config`.

Do not put the server secret in the APK. The APK may contain App ID/App Key and should only receive short-lived RTC access tokens.

## Build The SDK AAR

From this repository:

```bash
cd rtc-android-sdk
./gradlew :rtc-default-sdk:assembleRelease
```

Outputs:

```text
rtc-android-sdk/rtc-default-sdk/build/outputs/aar/rtc-default-sdk-release.aar
rtc-android-sdk/rtc-default-sdk/build/outputs/aar/rtc-default-sdk-release-self-contained.aar
```

Use `rtc-default-sdk-release-self-contained.aar` when distributing the SDK to an
Android app team. The build also syncs that integration-safe AAR to:

```text
web/public/sdk/android-sdk-4.2.1.aar
rtc_flutter_sdk/android/libs/android-sdk-4.2.1.aar
```

The integration-safe AAR bundles the WebRTC classes and native libraries, but keeps Socket.IO, Engine.IO, OkHttp, and Okio as normal Gradle dependencies. This avoids duplicate-class failures in apps that already resolve `socket.io-client` or `engine.io-client`.

## Upload The SDK AAR To The Dashboard

Admins can replace the downloadable Android SDK AAR from the SDK Center. The
same upload updates the Flutter package's bundled Android AAR:

```text
web/public/sdk/android-sdk-4.2.1.aar
rtc_flutter_sdk/android/libs/android-sdk-4.2.1.aar
```

Server tools can upload the rebuilt AAR directly:

```bash
curl -X PUT https://funint.online/admin/sdk-downloads/android \
  -H "Authorization: Bearer <admin-session-or-RTC_ADMIN_KEY>" \
  -H "Content-Type: application/vnd.android.package-archive" \
  -H "X-SDK-File-Name: android-sdk-4.2.1.aar" \
  --data-binary @web/public/sdk/android-sdk-4.2.1.aar
```

The SDK package exposed by the AAR is:

```kotlin
import com.rtcone.sdk.RtcServiceSdk
import com.rtcone.sdk.RtcDashboardSession
```

`RtcDashboardSession` is the recommended wrapper for file-based app integration because it starts from one dashboard/backend token and exposes the common call controls directly.

## Add The AAR To The Android App

Copy the release AAR into the client Android app:

```text
app/libs/android-sdk-4.2.1.aar
```

In the client app module Gradle file, add the local AAR, Socket.IO, and OkHttp. The release AAR embeds WebRTC and WebRTC native libraries. It deliberately does not embed Socket.IO, Engine.IO, OkHttp, or Okio because many Android and Flutter apps already include those modules through other plugins; embedding them causes duplicate-class build failures such as `Duplicate class io.socket.engineio... found in modules engine.io-client-2.1.0 and rtc-update.aar`.

Kotlin DSL:

```kotlin
android {
    compileSdk = 36

    defaultConfig {
        minSdk = 23
    }
}

dependencies {
    implementation(files("libs/android-sdk-4.2.1.aar"))
    implementation("io.socket:socket.io-client:2.1.2") {
        exclude(group = "org.json", module = "json")
    }
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
}
```

Groovy DSL:

```groovy
android {
    compileSdk 36

    defaultConfig {
        minSdk 23
    }
}

dependencies {
    implementation files("libs/android-sdk-4.2.1.aar")
    implementation("io.socket:socket.io-client:2.1.2") {
        exclude group: "org.json", module: "json"
    }
    implementation "com.squareup.okhttp3:okhttp:4.12.0"
}
```

Make sure the Android project has `google()` and `mavenCentral()` in its repositories.

For Flutter host apps, use the repository package `rtc_flutter_sdk`. It embeds the Android AAR and provides the Dart `RtcFlutterSdk` API through a MethodChannel, so each app does not need to copy native Kotlin bridge code. Adding an Android AAR alone does not create Dart APIs.

```yaml
dependencies:
  rtc_flutter_sdk:
    path: ../rtc_flutter_sdk
```

Also expose the SDK AAR folder in the Flutter app's `android/build.gradle.kts`:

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

```dart
import 'package:rtc_flutter_sdk/rtc_flutter_sdk.dart';

await RtcFlutterSdk.start(
  appId: 'client-company-app',
  appKey: 'app_...',
  accessToken: dashboardAccessToken,
  roomId: 'support-room-1',
);
```

## Permissions

The AAR manifest declares:

```xml
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.CAMERA" />
<uses-permission android:name="android.permission.RECORD_AUDIO" />
<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
```

The host app still needs to request runtime camera and microphone permissions before starting video or audio.

```kotlin
private val requestRtcPermissions =
    registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { result ->
        val cameraGranted = result[Manifest.permission.CAMERA] == true
        val micGranted = result[Manifest.permission.RECORD_AUDIO] == true

        if (cameraGranted && micGranted) {
            startRtc()
        }
    }

private fun requestPermissionsThenStart() {
    requestRtcPermissions.launch(
        arrayOf(
            Manifest.permission.CAMERA,
            Manifest.permission.RECORD_AUDIO
        )
    )
}
```

Audio-only rooms only require microphone permission at runtime.

## Issue A Token From The Client Backend

The Android app should call the client backend with the user's normal app session. The client backend then calls the RTC platform with its private server secret:

```bash
curl -X POST https://funint.online/client/rtc/token \
  -H "Authorization: Bearer RTC_SERVER_SECRET" \
  -H "Content-Type: application/json" \
  -d '{
    "app_id": "client-company-app",
    "app_key": "app_...",
    "external_user_id": "user-123",
    "room_id": "support-room-1",
    "role": "publisher",
    "rtc_mode": "video",
    "permissions": ["join", "publish_audio", "publish_video", "screen_share", "chat", "signal"]
  }'
```

Important response fields:

```json
{
  "access_token": "JWT_TOKEN",
  "token_type": "Bearer",
  "expires_in": "1h",
  "app_id": "client-company-app",
  "app_key": "app_...",
  "room_id": "support-room-1",
  "user_id": "user-123",
  "rtc_mode": "video",
  "permissions": ["join", "publish_audio", "publish_video", "screen_share", "chat", "signal"]
}
```

Return only `access_token`, App ID/App Key, and the room metadata needed by the Android app. If the dashboard-issued token already includes `room_id`, the SDK can read it from the token. If the token does not include `room_id`, pass the room id from the app UI when creating the SDK.

The token is checked during the Socket.IO/WebRTC signaling connection. If the token expires or is revoked, fetch a fresh token from the client backend and create a new `RtcServiceSdk` instance with the new token.

## Start From A Dashboard Token

The SDK can parse the dashboard/backend token, infer audio vs video from `rtc_mode` and `permissions`, check token expiration, and start the correct room flow with one SDK call.

```kotlin
import com.rtcone.sdk.RtcDashboardSession

private var rtc: RtcDashboardSession? = null

private fun startRtc() {
    val accessToken = tokenFromDashboardOrBackend
    val roomId = "support-room-1"

    rtc = RtcDashboardSession.start(
        context = this,
        appId = "client-company-app",
        appKey = "app_...",
        accessToken = accessToken,
        roomId = roomId,
        listener = object : RtcDashboardSession.Listener {
            override fun onConnected(roomId: String) {
                // The backend accepted the room join.
            }

            override fun onStatusChanged(status: String) {
                // Update connecting/in-room/waiting/connected/failed UI.
            }

            override fun onCameraSwitched(isFrontCamera: Boolean) {
                // Update camera toggle UI.
            }

            override fun onError(message: String) {
                // Missing runtime permissions, expired token, connection errors, etc.
            }
        }
    )
}
```

If the token contains `roomId`/`room_id`, the app can omit the explicit room id:

```kotlin
rtc = RtcDashboardSession.start(
    context = this,
    accessToken = tokenWithRoomId,
    listener = listener
)
```

Apps that want to request only the permissions required by a token can ask the SDK:

```kotlin
val permissions = RtcDashboardSession.requiredAndroidPermissions(accessToken)
```

The same session object exposes the common controls needed by call screens:

```kotlin
rtc?.muteLocalAudio(true)
rtc?.setSpeakerphoneOn(true)
rtc?.setLocalVideoEnabled(true)
rtc?.switchCamera()
val noiseCancellationOn = rtc?.enableNoiseCancellation()
val noiseCancellationEnabled = rtc?.toggleNoiseCancellation()
rtc?.setVoiceChangerPreset("deep")
rtc?.clearVoiceEffects()
rtc?.sendMessage("Hello")
rtc?.leaveRoom()
rtc?.release()
```

Use `RtcServiceSdk` directly only when the host app needs lower-level media hooks such as direct renderer attachment, screen sharing, custom video effects, or all room/chat/moderation callbacks.

## Start A Video Room Manually

Create or reference two `SurfaceViewRenderer` views for local and remote video. Then initialize the SDK with the signaling URL, token, room id, and listener callbacks.

```kotlin
import com.rtcone.sdk.RtcServiceSdk
import org.webrtc.MediaStream
import org.webrtc.SurfaceViewRenderer

private var rtc: RtcServiceSdk? = null

private lateinit var localRenderer: SurfaceViewRenderer
private lateinit var remoteRenderer: SurfaceViewRenderer

private fun startRtc() {
    val accessToken = tokenFromYourBackend
    val roomId = "support-room-1"

    val nextRtc = RtcServiceSdk(
        context = this,
        config = RtcServiceSdk.Config.videoCall(
            signalingUrl = "https://funint.online",
            accessToken = accessToken,
            roomId = roomId
        ),
        listener = object : RtcServiceSdk.Listener {
            override fun onConnected(socketId: String) {
                // Signaling socket connected.
            }

            override fun onRoomJoined(roomId: String) {
                // The backend accepted the room join.
            }

            override fun onLocalStream(stream: MediaStream) {
                // Local media is ready.
            }

            override fun onRemoteStream(stream: MediaStream) {
                // Remote media is attached by the SDK when renderers are provided.
            }

            override fun onRtcConnectionIndicatorChanged(
                indicator: RtcServiceSdk.ConnectionIndicator
            ) {
                // Update UI for CONNECTING, IN_ROOM, PEER_CONNECTED, FAILED, etc.
            }

            override fun onError(message: String) {
                // Show or log the connection error.
            }
        }
    )

    rtc = nextRtc
    nextRtc.attachRenderers(localRenderer, remoteRenderer)
    nextRtc.connectAndJoinVideoCall(
        roomId = roomId,
        initialEffects = RtcServiceSdk.VideoEffects.natural().toJson()
    )
}
```

## Start A Voice Room

For voice rooms, issue a token with audio permissions and use the voice room config so the SDK does not create a camera track.

```kotlin
val rtc = RtcServiceSdk(
    context = this,
    config = RtcServiceSdk.Config.voiceRoom(
        signalingUrl = "https://funint.online",
        accessToken = tokenFromYourBackend,
        roomId = "voice-room-1"
    ),
    listener = listener
)

rtc.connectAndJoin()
```

Token request example:

```bash
curl -X POST https://funint.online/client/rtc/token \
  -H "Authorization: Bearer CLIENT_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "external_user_id": "user-123",
    "room_id": "voice-room-1",
    "role": "publisher",
    "rtc_mode": "voice",
    "permissions": ["join", "publish_audio", "chat", "signal"]
  }'
```

## Start A Group Voice Chat

For multi-person voice rooms, issue a `group_voice` token. This keeps the
session audio-only while allowing more than two participants.

```kotlin
val session = RtcDashboardSession.startGroupVoiceChat(
    context = this,
    accessToken = tokenFromYourBackend,
    roomId = "group-voice-room-1",
    listener = listener
)
```

Manual SDK setup uses the same canonical mode:

```kotlin
val rtc = RtcServiceSdk(
    context = this,
    config = RtcServiceSdk.Config.groupVoiceChat(
        signalingUrl = "https://funint.online",
        accessToken = tokenFromYourBackend,
        roomId = "group-voice-room-1"
    ),
    listener = listener
)

rtc.connectAndJoin()
```

Token request example:

```bash
curl -X POST https://funint.online/client/rtc/token \
  -H "Authorization: Bearer CLIENT_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "external_user_id": "speaker-123",
    "room_id": "group-voice-room-1",
    "role": "publisher",
    "rtc_mode": "group_voice",
    "permissions": ["join", "publish_audio", "chat", "signal"]
  }'
```

## Start A One-To-One Voice Call

For private voice calls, issue a `voice_call` token. The backend keeps this room
to two participants and two microphone seats.

```kotlin
val session = RtcDashboardSession.startOneToOneVoiceCall(
    context = this,
    accessToken = tokenFromYourBackend,
    roomId = "call-user-a-user-b",
    listener = listener
)
```

Manual SDK setup uses the same mode:

```kotlin
val rtc = RtcServiceSdk(
    context = this,
    config = RtcServiceSdk.Config.voiceCall(
        signalingUrl = "https://funint.online",
        accessToken = tokenFromYourBackend,
        roomId = "call-user-a-user-b"
    ),
    listener = listener
)

rtc.connectAndJoin()
```

## Start A One-To-One Video Call With Beauty Filter

For private video calls, issue a `video_call` token. The backend keeps this room
to two participants and the SDK requests microphone plus camera permissions.

```kotlin
val session = RtcDashboardSession.startOneToOneVideoCall(
    context = this,
    accessToken = tokenFromYourBackend,
    roomId = "call-user-a-user-b",
    listener = listener,
    initialEffects = RtcServiceSdk.VideoEffects.natural().toJson()
)

session.applyLiveBeautyPreset("natural")
session.setBeautyLevels(beautyLevel = 65, smoothingLevel = 55, whiteningLevel = 35)
session.setVideoFilter("soft")
```

Manual SDK setup uses the same mode:

```kotlin
val rtc = RtcServiceSdk(
    context = this,
    config = RtcServiceSdk.Config.oneToOneVideoCall(
        signalingUrl = "https://funint.online",
        accessToken = tokenFromYourBackend,
        roomId = "call-user-a-user-b"
    ),
    listener = listener
)

rtc.connectAndJoinOneToOneVideoCall(
    initialEffects = RtcServiceSdk.VideoEffects.natural().toJson()
)
```

## Start A Solo Video Live Room

For a single-host live broadcast room, issue a `solo_live` token. Hosts usually
publish microphone and camera tracks and can apply the same beauty/filter state
used by other video modes.

```kotlin
val session = RtcDashboardSession.startSoloVideoLive(
    context = this,
    accessToken = tokenFromYourBackend,
    roomId = "host-user-a-live",
    listener = listener,
    initialEffects = RtcServiceSdk.VideoEffects.glam().toJson()
)

session.applyLiveBeautyPreset("glam")
session.setBeautyLevels(beautyLevel = 75, smoothingLevel = 65, whiteningLevel = 45)
```

Manual SDK setup uses the same mode:

```kotlin
val rtc = RtcServiceSdk(
    context = this,
    config = RtcServiceSdk.Config.soloVideoLive(
        signalingUrl = "https://funint.online",
        accessToken = tokenFromYourBackend,
        roomId = "host-user-a-live"
    ),
    listener = listener
)

rtc.connectAndJoinSoloVideoLive(
    initialEffects = RtcServiceSdk.VideoEffects.glam().toJson()
)
```

## Start A Normal Group Video Chat

For multi-person video rooms, issue a `group_video` token. The SDK starts local
microphone and camera tracks and creates one peer connection per remote
participant.

```kotlin
val session = RtcDashboardSession.startGroupVideoChat(
    context = this,
    accessToken = tokenFromYourBackend,
    roomId = "group-video-room-1",
    listener = listener
)
```

Manual SDK setup uses the same canonical mode:

```kotlin
val rtc = RtcServiceSdk(
    context = this,
    config = RtcServiceSdk.Config.groupVideoChat(
        signalingUrl = "https://funint.online",
        accessToken = tokenFromYourBackend,
        roomId = "group-video-room-1"
    ),
    listener = listener
)

rtc.connectAndJoin()
```

Token request example:

```bash
curl -X POST https://funint.online/client/rtc/token \
  -H "Authorization: Bearer CLIENT_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "external_user_id": "viewer-123",
    "room_id": "group-video-room-1",
    "role": "publisher",
    "rtc_mode": "group_video",
    "permissions": ["join", "publish_audio", "publish_video", "screen_share", "chat", "signal"]
  }'
```

## Start A Live Video PK Room

For host-versus-host video PK rooms, issue a `live_pk` token. Hosts that update
PK state need `live_control` permission.

```kotlin
val session = RtcDashboardSession.startLiveVideoPk(
    context = this,
    accessToken = tokenFromYourBackend,
    roomId = "pk-room-1",
    listener = listener
)

session.startLivePk(opponentUserId = "user-b")
session.updateLivePkScore(hostScore = 120, opponentScore = 100)
session.endLivePk()
```

Manual SDK setup uses the same canonical mode:

```kotlin
val rtc = RtcServiceSdk(
    context = this,
    config = RtcServiceSdk.Config.liveVideoPk(
        signalingUrl = "https://funint.online",
        accessToken = tokenFromYourBackend,
        roomId = "pk-room-1"
    ),
    listener = listener
)

rtc.connectAndJoinLivePkRoom()
```

Token request example:

```bash
curl -X POST https://funint.online/client/rtc/token \
  -H "Authorization: Bearer CLIENT_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "external_user_id": "host-123",
    "room_id": "pk-room-1",
    "role": "host",
    "rtc_mode": "live_pk",
    "permissions": ["join", "publish_audio", "publish_video", "screen_share", "chat", "signal", "live_control"]
  }'
```

## Start A YouTube Voice Room

For YouTube voice rooms, render the YouTube player in the host app and use the SDK to
sync playback state through signaling. The room stays audio-only for RTC media
and does not request camera permission.

```kotlin
val rtc = RtcServiceSdk(
    context = this,
    config = RtcServiceSdk.Config.voiceRoomWithYoutube(
        signalingUrl = "https://funint.online",
        accessToken = tokenFromYourBackend,
        roomId = "watch-room-1"
    ),
    listener = object : RtcServiceSdk.Listener {
        override fun onYoutubeStateChanged(state: org.json.JSONObject) {
            // Apply videoId/videoUrl, playbackState, and positionSeconds to your player.
        }

        override fun onYoutubeError(message: String) {
            // Show or log the YouTube sync error.
        }
    }
)

rtc.connectAndJoin()
rtc.selectYoutubeVideo("https://www.youtube.com/watch?v=dQw4w9WgXcQ", title = "Room video")
rtc.playYoutube(positionSeconds = 0.0)
rtc.pauseYoutube(positionSeconds = 12.5)
rtc.seekYoutube(positionSeconds = 45.0)
```

## Common Controls

```kotlin
rtc?.muteLocalAudio(true)
rtc?.muteLocalAudio(false)

rtc?.setLocalVideoEnabled(false)
rtc?.setLocalVideoEnabled(true)

rtc?.setSpeakerphoneOn(true)
val noiseCancellationOn = rtc?.enableNoiseCancellation()
val noiseCancellationOff = rtc?.disableNoiseCancellation()
val noiseCancellationEnabled = rtc?.toggleNoiseCancellation()
rtc?.setVoiceChangerPreset("robot")
rtc?.clearVoiceEffects()

rtc?.applyLiveBeautyPreset("natural")
rtc?.applyVideoEffectPreset("cute")
val effectCatalog = rtc?.getVideoEffectCatalog()
rtc?.setBeautyEnabled(true, beautyLevel = 65)
rtc?.setBeautyLevels(beautyLevel = 65, smoothingLevel = 55, whiteningLevel = 35)
rtc?.setVideoFilter("soft")
rtc?.setAiFilter("portrait")
rtc?.setSticker("cat_ears", intensity = 100)
rtc?.setFaceDetectionOptions(enabled = true, landmarksEnabled = true, minConfidence = 0.65)
rtc?.setBeautyMakeup(
    lipstick = "rose",
    blush = "peach",
    eyeliner = "soft",
    eyeshadow = "champagne",
    contour = "soft",
    intensity = 85
)
rtc?.clearVideoEffects()

rtc?.sendMessage("Hello")
rtc?.replyToMessage("msg-id", "Reply")
rtc?.sendComment("Nice stream")
rtc?.sendVoiceMessage("https://cdn.example/voice.webm", durationSeconds = 3.5, mimeType = "audio/webm")
rtc?.sendImageMessage("https://cdn.example/photo.webp", caption = "Look", mimeType = "image/webp")
rtc?.requestMessageHistory(limit = 50)
rtc?.unsendMessage("msg-id")
rtc?.deleteMessage("msg-id", forMe = true)
rtc?.sendGift(
    giftId = "rose",
    name = "Rose",
    assetUrl = "https://cdn.example/rose.svga",
    assetType = "svga",
    quantity = 1
)
rtc?.leaveRoom()
```

For screen share, issue a `screen_share` token and have the host app request Android `MediaProjection` permission, then pass the result data into the SDK:

```kotlin
val session = RtcDashboardSession.startScreenShareRoom(
    context = this,
    accessToken = tokenFromYourBackend,
    roomId = "screen-share-room-1",
    listener = listener
)

session.startScreenShare(resultData, mediaProjectionCallback)
session.stopScreenShare()
```

The token must include `screen_share` permission for screen sharing.

## Lifecycle

Release the SDK when the call screen is closed:

```kotlin
override fun onDestroy() {
    rtc?.leaveRoom()
    rtc?.release()
    rtc = null
    super.onDestroy()
}
```

If the user leaves the room but stays on the screen, call `leaveRoom()`. If the screen is finished or a new token is needed, call `release()` and create a new SDK instance.

## Troubleshooting

- `Access token must be provided`: the Android app passed a blank token. Fetch `access_token` from the client backend before creating `RtcServiceSdk`.
- `RTC token is required`: the SDK could not authenticate the signaling socket. Confirm the token is passed as `accessToken`.
- `Invalid or expired RTC token`: request a new token from the client backend. Tokens currently expire after `1h`.
- `RTC token room does not match saved token`: the token was issued for a different `room_id` than the SDK `roomId`.
- `Connect before joining a room`: call `connectAndJoin()` or wait for `onConnected()` before calling `joinRoom()`.
- `Video is disabled in this SDK config`: the SDK was created with an audio-only config. Use `RtcServiceSdk.Config.videoCall(...)` for camera or screen share.
- No remote video: confirm both users joined the same room, both tokens include `signal`, and publishers include `publish_video` for video rooms.
- Duplicate Socket.IO/Engine.IO classes: use the current integration-safe AAR. It should contain `libs/android-*.jar`, but not `libs/socket.io-client-*.jar` or `libs/engine.io-client-*.jar`. Then keep only normal Gradle dependencies for `io.socket:socket.io-client`.
- Duplicate Okio/OkHttp classes: use the current integration-safe AAR. It should not contain `libs/okhttp-*.jar` or `libs/okio-*.jar`.
- Build cannot find `io.socket.*` classes: add `implementation("io.socket:socket.io-client:2.1.2")` in the app module.
- Build cannot find `okhttp3.*` classes: add `implementation("com.squareup.okhttp3:okhttp:4.12.0")` in the app module.

## Related Docs

- Full client API and SDK flow: [client-api.md](client-api.md)
- Android SDK source README: [../rtc-android-sdk/README.md](../rtc-android-sdk/README.md)
