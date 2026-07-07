# RTC Android SDK

Standalone Android library build for the RTC Platform SDK.

This project builds the SDK from `../android-app/RtcServiceSdk.kt` and does not include the `Test-rtc` app.

For client app setup with the `.aar` file, Gradle dependencies, runtime permissions, and token flow, see `../docs/android-aar-sdk-integration.md`.

Flutter apps should use `../rtc_flutter_sdk`, which wraps this AAR with a Dart `RtcFlutterSdk` API and an Android MethodChannel plugin.

The main RTC service SDK is voice-first: `startVoiceRoom`, `startOneToOneVoiceCall`,
`startGroupVoiceRoom`, and `startVoiceRoomWithYoutube` all keep camera disabled
and use WebRTC audio processing/noise cancellation by default. YouTube playback
is rendered by the host app; the SDK syncs selected video and playback state
through the RTC room.

## Build

```bash
./gradlew :rtc-default-sdk:assembleRelease
```

Outputs:

```text
rtc-default-sdk/build/outputs/aar/rtc-default-sdk-release.aar
rtc-default-sdk/build/outputs/aar/rtc-default-sdk-release-self-contained.aar
```

Use the self-contained AAR for file-based app integration. It embeds WebRTC and WebRTC native libraries, but keeps Socket.IO, Engine.IO, OkHttp, and Okio external to avoid duplicate-class failures in Firebase/Flutter apps and apps that already use Socket.IO.

Host apps should declare:

```kotlin
implementation(files("libs/rtc-default-sdk-release.aar"))
implementation("io.socket:socket.io-client:2.1.2") {
    exclude(group = "org.json", module = "json")
}
implementation("com.squareup.okhttp3:okhttp:4.12.0")
```

## Runtime Endpoint

Use the deployed signaling URL, App ID/App Key, and an RTC access token returned by your backend. The easiest path is the dashboard-token helper:

```kotlin
import com.rtcone.sdk.RtcDashboardSession

val rtc = RtcDashboardSession.start(
    context = this,
    appId = "client-company-app",
    appKey = "app_...",
    accessToken = tokenFromDashboardOrBackend,
    roomId = "room1",
    listener = object : RtcDashboardSession.Listener {
        override fun onConnected(roomId: String) {
            // Room joined.
        }

        override fun onStatusChanged(status: String) {
            // CONNECTING, IN_ROOM, PEER_CONNECTED, FAILED, etc.
        }

        override fun onError(message: String) {
            // Token, permission, network, or room errors.
        }
    }
)
```

If the token includes `roomId`/`room_id`, the SDK can read it:

```kotlin
val rtc = RtcDashboardSession.start(
    context = this,
    appId = "client-company-app",
    appKey = "app_...",
    accessToken = tokenWithRoomId,
    listener = listener
)
```

The SDK parses `rtc_mode` and `permissions` from the token to choose audio vs video. It also exposes:

```kotlin
RtcDashboardSession.parseToken(token)
RtcDashboardSession.requiredAndroidPermissions(token)
```

Common call controls are available on the session wrapper:

```kotlin
rtc.muteLocalAudio(true)
rtc.setSpeakerphoneOn(true)
rtc.setLocalVideoEnabled(true)
rtc.switchCamera()
rtc.setNoiseCancellationEnabled(true)
rtc.sendMessage("Hello")
rtc.leaveRoom()
rtc.release()
```

Lower-level configuration remains available:

```kotlin
RtcServiceSdk.Config(
    signalingUrl = "https://funint.online",
    accessToken = tokenFromYourBackend,
    roomId = "room1",
    appId = "client-company-app",
    appKey = "app_..."
)
```

For normal voice rooms, use the audio-only helper so the SDK does not create a camera track:

```kotlin
val rtc = RtcServiceSdk(
    context = this,
    config = RtcServiceSdk.Config.audioRoom(
        signalingUrl = "https://funint.online",
        accessToken = tokenFromYourBackend,
        roomId = "room1"
    ),
    listener = object : RtcServiceSdk.Listener {
        override fun onRoomJoined(roomId: String) {
            // The service accepted the room join.
        }

        override fun onRtcConnectionIndicatorChanged(
            indicator: RtcServiceSdk.ConnectionIndicator
        ) {
            // Update connecting/in-room/waiting/connected/failed UI.
        }
    }
)

rtc.connectAndJoin()
```

For dashboard-token integrations that prefer the high-level session API:

```kotlin
val session = RtcDashboardSession.startVoiceRoom(
    context = this,
    accessToken = tokenFromYourBackend,
    roomId = "room1",
    listener = object : RtcDashboardSession.Listener {
        override fun onConnected(roomId: String) {
            // The service accepted the room join.
        }
    }
)
```

One-to-one voice calls use a two-person room:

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

Or use the dashboard-token session helper:

```kotlin
val session = RtcDashboardSession.startOneToOneVoiceCall(
    context = this,
    accessToken = tokenFromYourBackend,
    roomId = "call-user-a-user-b",
    listener = listener
)
```

Group voice rooms use one peer connection per remote participant:

```kotlin
val session = RtcDashboardSession.startGroupVoiceChat(
    context = this,
    accessToken = tokenFromYourBackend,
    roomId = "group-voice-room-1",
    listener = listener
)

val rtc = RtcServiceSdk(
    context = this,
    config = RtcServiceSdk.Config.groupVoiceChat(
        signalingUrl = "https://funint.online",
        accessToken = tokenFromYourBackend,
        roomId = "group-voice-room-1"
    ),
    listener = listener
)
```

Video room helpers:

```kotlin
RtcServiceSdk.Config.videoCall(signalingUrl, accessToken, roomId)
RtcServiceSdk.Config.oneToOneVideoCall(signalingUrl, accessToken, roomId)
RtcServiceSdk.Config.groupVideoChat(signalingUrl, accessToken, roomId)
RtcServiceSdk.Config.soloVideoLive(signalingUrl, accessToken, roomId)
RtcServiceSdk.Config.liveVideoPk(signalingUrl, accessToken, roomId)
RtcServiceSdk.Config.screenShare(signalingUrl, accessToken, roomId)
```

One-to-one video calling with a beauty preset:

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

Solo video live with a host beauty preset:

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

Normal group video chat:

```kotlin
val session = RtcDashboardSession.startGroupVideoChat(
    context = this,
    accessToken = tokenFromYourBackend,
    roomId = "group-video-room-1",
    listener = listener
)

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

One-to-one video, solo live, Live PK, screen share, and effects:

```kotlin
rtc.connectAndJoinOneToOneVideoCall(
    roomId = "call-user-a-user-b",
    initialEffects = RtcServiceSdk.VideoEffects.natural().toJson()
)
rtc.connectAndJoinSoloVideoLive(
    roomId = "host-user-a-live",
    initialEffects = RtcServiceSdk.VideoEffects.glam().toJson()
)
val pkSession = RtcDashboardSession.startLiveVideoPk(
    context = this,
    accessToken = tokenFromYourBackend,
    roomId = "pk-room-1",
    listener = listener
)
rtc.startLivePk(opponentUserId = "user-b")
rtc.updateLivePkScore(hostScore = 120, opponentScore = 100)
rtc.startScreenShare(resultData, mediaProjectionCallback)
rtc.stopScreenShare()
val effectCatalog = rtc.getVideoEffectCatalog()
rtc.applyVideoEffectPreset("stage")
rtc.setVideoFilter("soft")
rtc.setAiFilter("portrait")
rtc.setSticker("crown", intensity = 90)
rtc.setFaceDetectionOptions(enabled = true, landmarksEnabled = true, minConfidence = 0.65)
rtc.setBeautyLevels(beautyLevel = 65, smoothingLevel = 55, whiteningLevel = 35)
rtc.setBeautyMakeup(
    lipstick = "rose",
    blush = "peach",
    eyeliner = "soft",
    eyeshadow = "champagne",
    contour = "soft",
    intensity = 85
)
rtc.applyLiveBeautyPreset("glam")
```

The SDK synchronizes screen-share, beauty/filter/sticker/makeup, face-detect, and PK state. Use `setVideoEffectProcessor(...)` or `setCameraCapturer(...)` to plug in the app's native beauty, AI filter, sticker, makeup, and face-detection pipeline without adding UI code to the SDK. Processors can call `reportFaceDetectionResult(result, broadcast = false)` for local face UI updates, or broadcast opt-in `face:detected` results to the room. Default video/live token helpers include `screen_share`; custom backend tokens should include that permission before calling `startScreenShare(...)` or `setScreenShareEnabled(true)`.

High-level screen-share room:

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

Security helpers:

```kotlin
rtc.checkSecurity("message or moderation text")
rtc.checkAiSecurity("message or moderation text")
rtc.reportSecurityIncident(message = "Voice abuse", category = "voice_abuse", severity = "high")
rtc.reportAiSecurityIncident(message = "Voice abuse", category = "voice_abuse", severity = "high")
```

High-level dashboard sessions expose the same helpers:

```kotlin
session.checkSecurity("message or moderation text", category = "chat")
session.checkAiSecurity("message or moderation text", category = "chat")
session.reportSecurityIncident(message = "Voice abuse", category = "voice_abuse", severity = "high")
session.reportAiSecurityIncident(message = "Voice abuse", category = "voice_abuse", severity = "high")
```

For YouTube voice rooms, render YouTube in the host app and use the SDK to sync playback state:

```kotlin
val rtc = RtcServiceSdk(
    context = this,
    config = RtcServiceSdk.Config.voiceRoomWithYoutube(
        signalingUrl = "https://funint.online",
        accessToken = tokenFromYourBackend,
        roomId = "watch-room-1"
    ),
    listener = object : RtcServiceSdk.Listener {
        override fun onYoutubeStateChanged(state: JSONObject) {
            // Update your app's YouTube player.
        }
    }
)

rtc.connectAndJoin()
rtc.selectYoutubeVideo("https://www.youtube.com/watch?v=dQw4w9WgXcQ", title = "Room video")
rtc.playYoutube(positionSeconds = 0.0)
rtc.pauseYoutube(positionSeconds = 12.5)
rtc.seekYoutube(positionSeconds = 45.0)
```

The high-level dashboard-token wrapper exposes the same room mode:

```kotlin
val session = RtcDashboardSession.startVoiceRoomWithYoutube(
    context = this,
    accessToken = tokenFromYourBackend,
    roomId = "watch-room-1"
)

session.selectYoutubeVideo("https://www.youtube.com/watch?v=dQw4w9WgXcQ", title = "Room video")
session.playYoutube(positionSeconds = 0.0)
```

Noise cancellation can be attached to a button:

```kotlin
val on = rtc.enableNoiseCancellation()
val off = rtc.disableNoiseCancellation()
val enabled = rtc.toggleNoiseCancellation()
val current = rtc.isNoiseCancellationEnabled()
```

The high-level session wrapper exposes the same control:

```kotlin
val actual = session.setNoiseCancellationEnabled(true)
val enabled = session.toggleNoiseCancellation()
```

Voice changer presets are SDK state controls and are broadcast to every room participant:

```kotlin
rtc.setVoiceChangerPreset("deep")
rtc.setVoiceChangerPreset("chipmunk")
rtc.setVoiceChangerPreset("robot")
rtc.clearVoiceEffects()

session.setVoiceChangerPreset("broadcast")
session.clearVoiceEffects()
```

Messages, comments, gifts, and room moderation are SDK calls, not UI:

```kotlin
rtc.sendMessage("Hello")
rtc.replyToMessage("msg-id", "Reply")
rtc.sendComment("Nice")
rtc.replyToComment("comment-id", "Reply comment")
rtc.sendVoiceMessage(
    mediaUrl = "https://cdn.example/voice.webm",
    durationSeconds = 3.5,
    mimeType = "audio/webm",
    replyToMessageId = "msg-id"
)
rtc.sendImageMessage(
    mediaUrl = "https://cdn.example/photo.webp",
    caption = "Look",
    mimeType = "image/webp"
)
rtc.requestMessageHistory(limit = 50)
rtc.unsendMessage("msg-id")
rtc.deleteMessage("msg-id", forMe = true)
rtc.sendGift(
    giftId = "rose",
    name = "Rose",
    assetUrl = "https://cdn.example/rose.svga",
    assetType = "svga",
    quantity = 1
)

rtc.updateRoomProfile(name = "Live Room", profilePictureUrl = "https://cdn.example/room.webp")
rtc.updateRoomMicAmount(6)
rtc.setPrivateRoomPassword("123456")
rtc.setRoomTheme(JSONObject().put("primary", "#ff4081"))
rtc.setRoomAnnouncement("Welcome")
rtc.updateRoomAdmins(admins = JSONArray().put("mod-user-id"))
rtc.kickUserFromRoom(targetUserId = "bad-user", reason = "spam", durationSeconds = 600)
rtc.cleanComments()
rtc.muteUserMic(targetUserId = "user-123")
rtc.setChatBan(targetUserId = "user-123", enabled = true)
rtc.blockUser("user-456")
rtc.unblockUser("user-456")
rtc.likeRoom()
rtc.shareRoom("copy_link")
```

Company-wise billing is handled by the backend/admin API from recorded RTC sessions, not by the Android UI or a payment gateway. Use `GET /admin/billing/companies`, `GET /admin/apps/:appId/billing`, or `GET /client/billing/usage`; set `RTC_BILLING_RATE_PER_MINUTE` only when estimated currency totals are needed.

Do not put the client API key inside the APK. The expected flow is:

1. Your backend calls `POST /client/rtc/token` with its client API key.
2. Your backend returns the short-lived `access_token` to the Android app.
3. The Android app passes that token to `RtcServiceSdk.Config`.

See `../docs/client-api.md` for the full API flow.
