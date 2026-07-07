# RTC Client API Integration

This project lets a client integrate their own app with the RTC service, receive short-lived RTC access tokens, and build an Android APK that connects through the provided SDK.

For focused setup guides, see [client-api-handoff.md](client-api-handoff.md) when sharing API access with a client, [api-only-integration.md](api-only-integration.md) for HTTP-only integrations, or [android-aar-sdk-integration.md](android-aar-sdk-integration.md) for Android `.aar` integrations.

## Services

- Backend API and Socket.IO signaling: `https://funint.online`
- Admin endpoints: `Authorization: Bearer <RTC_ADMIN_KEY>`
- Client endpoints: `Authorization: Bearer <RTC_SERVER_SECRET>`

Set these for deployed environments:

```bash
export RTC_ADMIN_KEY="change-this-admin-key"
export RTC_APP_KEY="change-this-default-app-key"
export RTC_API_KEY="change-this-default-server-secret"
export RTC_TOKEN_SECRET="change-this-token-secret"
export RTC_BILLING_RATE_PER_MINUTE="0"
```

## 1. Create An RTC Project

Use the platform admin key to create an RTC project for a customer/client. The response includes SDK credentials (`app_id`, `app_key`) and a backend-only server secret (`server_secret` / `api_key`). Show or store the server secret only once.

```bash
curl -X POST https://funint.online/admin/apps \
  -H "Authorization: Bearer RTC_ADMIN_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Acme Android App",
    "package_name": "com.acme.video",
    "allowed_origins": ["https://acme.example"],
    "metadata": {
      "plan": "development"
    }
  }'
```

Important response fields:

```json
{
  "app": {
    "app_id": "acme-android-app",
    "app_key": "app_...",
    "name": "Acme Android App"
  },
  "server_secret": "rtc_...",
  "api_key": "rtc_..."
}
```

## 2. Client Server Issues RTC Tokens

The app initializes the SDK with `app_id` and `app_key`. The server secret should be used from the client's backend, not hard-coded inside the APK. The Android app should request an RTC token from the client's backend, and that backend should call this RTC Platform API.

Sync or create a user:

```bash
curl -X POST https://funint.online/client/users/sync \
  -H "Authorization: Bearer CLIENT_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "external_user_id": "user-123",
    "name": "Riya",
    "email": "riya@example.com"
  }'
```

Create a room:

```bash
curl -X POST https://funint.online/client/rooms \
  -H "Authorization: Bearer CLIENT_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "room_id": "support-room-1",
    "name": "Support Room 1",
    "room_type": "video",
    "max_participants": 8
  }'
```

Issue an RTC token for the mobile app:

```bash
curl -X POST https://funint.online/client/rtc/token \
  -H "Authorization: Bearer RTC_SERVER_SECRET" \
  -H "Content-Type: application/json" \
  -d '{
    "app_id": "acme-android-app",
    "app_key": "app_...",
    "external_user_id": "user-123",
    "room_id": "support-room-1",
    "role": "publisher",
    "rtc_mode": "video",
    "permissions": ["join", "publish_audio", "publish_video", "chat", "signal"]
  }'
```

Send the returned `access_token` to the Android app.

## 3. Normal Audio Room SDK

Create audio rooms with `room_type: "voice"` and issue tokens with audio permissions only:

```bash
curl -X POST https://funint.online/client/rtc/token \
  -H "Authorization: Bearer CLIENT_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "external_user_id": "user-123",
    "room_id": "support-room-1",
    "role": "publisher",
    "rtc_mode": "voice",
    "permissions": ["join", "publish_audio", "chat", "signal"]
  }'
```

Android audio-only join:

```kotlin
lateinit var rtc: RtcServiceSdk

rtc = RtcServiceSdk(
    context = this,
    config = RtcServiceSdk.Config.audioRoom(
        signalingUrl = "https://funint.online",
        accessToken = tokenFromYourBackend,
        roomId = "support-room-1"
    ),
    listener = object : RtcServiceSdk.Listener {
        override fun onRoomJoined(roomId: String) {
            // The backend accepted the join.
        }

        override fun onRtcConnectionIndicatorChanged(
            indicator: RtcServiceSdk.ConnectionIndicator
        ) {
            // Show connecting, in-room, waiting-for-peer, peer-connected, or failed.
        }

        override fun onRoomError(message: String) {
            // Show or log the room error.
        }
    }
)

rtc.connectAndJoin()
```

The SDK also exposes `rtc.joinAudioRoom(roomId)` when you already created a connected SDK instance.

Flutter mobile apps can use the matching audio-only helper:

```dart
final result = await RtcFlutterSdk.startAudioRoom(
  accessToken: tokenFromYourBackend,
  roomId: 'support-room-1',
  speakerOn: true,
);
```

## 4. One-To-One Voice Calling

Use `rtc_mode: "voice_call"` for private one-to-one voice rooms. The service caps these rooms at two participants and two microphone seats even if a larger capacity is sent by mistake.

```bash
curl -X POST https://funint.online/client/rtc/token \
  -H "Authorization: Bearer CLIENT_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "external_user_id": "caller-123",
    "room_id": "call-user-123-user-456",
    "role": "publisher",
    "rtc_mode": "voice_call",
    "permissions": ["join", "publish_audio", "chat", "signal"]
  }'
```

Android:

```kotlin
val rtc = RtcServiceSdk(
    context = this,
    config = RtcServiceSdk.Config.voiceCall(
        signalingUrl = "https://funint.online",
        accessToken = tokenFromYourBackend,
        roomId = "call-user-123-user-456"
    ),
    listener = object : RtcServiceSdk.Listener {
        override fun onPeerJoined(peerId: String) {
            // Remote caller is available.
        }

        override fun onRemoteStreamForPeer(peerId: String, stream: org.webrtc.MediaStream) {
            // Remote audio stream is connected.
        }
    }
)

rtc.connectAndJoin()
```

High-level Android session helper:

```kotlin
val session = RtcDashboardSession.startOneToOneVoiceCall(
    context = this,
    accessToken = tokenFromYourBackend,
    roomId = "call-user-123-user-456"
)
```

Flutter:

```dart
final result = await RtcFlutterSdk.startOneToOneVoiceCall(
  accessToken: tokenFromYourBackend,
  roomId: 'call-user-123-user-456',
);
```

## 5. Group Voice Chat

Use `rtc_mode: "group_voice"` for audio-only rooms with multiple peers. The SDK creates one WebRTC peer connection per remote participant.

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

```kotlin
val rtc = RtcServiceSdk(
    context = this,
    config = RtcServiceSdk.Config.groupVoiceChat(
        signalingUrl = "https://funint.online",
        accessToken = tokenFromYourBackend,
        roomId = "group-voice-room-1"
    ),
    listener = object : RtcServiceSdk.Listener {
        override fun onRemoteStreamForPeer(peerId: String, stream: org.webrtc.MediaStream) {
            // Handle each participant's remote audio stream.
        }

        override fun onParticipantUpdated(peerId: String, micEnabled: Boolean, cameraEnabled: Boolean) {
            // Update mic badges.
        }
    }
)

rtc.connectAndJoin()
```

High-level Android session helper:

```kotlin
val session = RtcDashboardSession.startGroupVoiceChat(
    context = this,
    accessToken = tokenFromYourBackend,
    roomId = "group-voice-room-1"
)
```

Flutter:

```dart
final result = await RtcFlutterSdk.startGroupVoiceChat(
  accessToken: tokenFromYourBackend,
  roomId: 'group-voice-room-1',
  speakerOn: true,
);
```

## 6. AI Security Foundation

The service blocks synced users whose status is not `active`, records incidents, and exposes security checks/reports over Socket.IO.

```kotlin
rtc.checkSecurity("message or moderation text")
rtc.checkAiSecurity("message or moderation text")
rtc.reportSecurityIncident(
    message = "User is abusing voice room",
    category = "voice_abuse",
    targetUserId = "user-456",
    severity = "high"
)
rtc.reportAiSecurityIncident(message = "User is abusing voice room", category = "voice_abuse")
```

Listen with:

```kotlin
override fun onSecurityChecked(result: org.json.JSONObject) {}
override fun onSecurityIncident(incident: org.json.JSONObject) {}
```

Flutter apps can use the same SDK surface:

```dart
await RtcFlutterSdk.checkSecurity('message or moderation text', category: 'chat');
await RtcFlutterSdk.checkAiSecurity('message or moderation text', category: 'chat');
await RtcFlutterSdk.reportSecurityIncident(
  message: 'User is abusing voice room',
  category: 'voice_abuse',
  targetUserId: 'user-456',
  severity: 'high',
);
await RtcFlutterSdk.reportAiSecurityIncident(
  message: 'User is abusing voice room',
  category: 'voice_abuse',
);

RtcFlutterSdk.events.listen((event) {
  if (event.name == 'securityChecked') {
    final allowed = event.data['allowed'] == true;
  }
  if (event.name == 'securityIncident') {
    final message = event.data['message'];
  }
});
```

Client backends can inspect recent incidents with `GET /client/security/incidents`.

## 7. Video SDK Modes

Video rooms use the same signaling layer as voice, with one peer connection per remote participant:

### One-To-One Video Calling With Beauty Filter

Use `rtc_mode: "video_call"` for private two-person camera calls. The service caps these rooms to two participants.

```bash
curl -X POST https://funint.online/client/rtc/token \
  -H "Authorization: Bearer CLIENT_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "external_user_id": "caller-123",
    "room_id": "call-user-123-user-456",
    "role": "publisher",
    "rtc_mode": "video_call",
    "permissions": ["join", "publish_audio", "publish_video", "screen_share", "chat", "signal"]
  }'
```

High-level Android session helper:

```kotlin
val session = RtcDashboardSession.startOneToOneVideoCall(
    context = this,
    accessToken = tokenFromYourBackend,
    roomId = "call-user-123-user-456",
    initialEffects = RtcServiceSdk.VideoEffects.natural().toJson()
)

session.applyLiveBeautyPreset("natural")
session.setBeautyLevels(beautyLevel = 65, smoothingLevel = 55, whiteningLevel = 35)
session.setVideoFilter("soft")
```

Manual Android setup:

```kotlin
val rtc = RtcServiceSdk(
    context = this,
    config = RtcServiceSdk.Config.oneToOneVideoCall(
        signalingUrl = "https://funint.online",
        accessToken = tokenFromYourBackend,
        roomId = "call-user-123-user-456"
    ),
    listener = listener
)

rtc.connectAndJoinOneToOneVideoCall(
    initialEffects = RtcServiceSdk.VideoEffects.natural().toJson()
)
```

Flutter:

```dart
final result = await RtcFlutterSdk.startOneToOneVideoCall(
  accessToken: tokenFromYourBackend,
  roomId: 'call-user-123-user-456',
  speakerOn: true,
);

await RtcFlutterSdk.applyLiveBeautyPreset('natural');
await RtcFlutterSdk.setBeautyLevels(
  beautyLevel: 65,
  smoothingLevel: 55,
  whiteningLevel: 35,
);
await RtcFlutterSdk.setVideoFilter('soft');
```

### Normal Group Video Chat

Use `rtc_mode: "group_video"` for multi-person video rooms.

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

```kotlin
val rtc = RtcServiceSdk(
    context = this,
    config = RtcServiceSdk.Config.groupVideoChat(
        signalingUrl = "https://funint.online",
        accessToken = tokenFromYourBackend,
        roomId = "group-video-room-1"
    ),
    listener = object : RtcServiceSdk.Listener {
        override fun onRemoteStreamForPeer(peerId: String, stream: org.webrtc.MediaStream) {}
        override fun onVideoEffectsChanged(peerId: String, effects: org.json.JSONObject) {}
    }
)

rtc.connectAndJoin()
```

High-level Android session helper:

```kotlin
val session = RtcDashboardSession.startGroupVideoChat(
    context = this,
    accessToken = tokenFromYourBackend,
    roomId = "group-video-room-1"
)
```

Flutter:

```dart
final result = await RtcFlutterSdk.startGroupVideoChat(
  accessToken: tokenFromYourBackend,
  roomId: 'group-video-room-1',
  speakerOn: true,
);
```

Available Android helpers:

- `RtcServiceSdk.Config.videoCall(...)` and `rtc.joinVideoCall(...)` for one-to-one video calls.
- `RtcServiceSdk.Config.oneToOneVideoCall(...)` and `rtc.joinOneToOneVideoCall(...)` aliases for private one-to-one video calling.
- `RtcServiceSdk.Config.groupVideoChat(...)` and `rtc.joinGroupVideoChat(...)` for normal group video chat.
- `RtcServiceSdk.Config.soloVideoLive(...)` and `rtc.joinSoloVideoLive(...)` for solo live video.
- `RtcServiceSdk.Config.liveVideoPk(...)` and `rtc.joinLiveVideoPkRoom(...)` for live PK rooms.

Use `rtc_mode` values `video_call`, `group_video`, `solo_live`, or `live_pk` when issuing tokens. One-to-one video rooms are capped to two participants by the service, and the default video token helpers include `screen_share` for screen sharing.

### Solo Video Live

Use `rtc_mode: "solo_live"` when one host is broadcasting a live camera room.

```bash
curl -X POST https://funint.online/client/rtc/token \
  -H "Authorization: Bearer CLIENT_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "external_user_id": "host-123",
    "room_id": "host-user-123-live",
    "role": "host",
    "rtc_mode": "solo_live",
    "permissions": ["join", "publish_audio", "publish_video", "screen_share", "chat", "signal", "live_control"]
  }'
```

High-level Android helper:

```kotlin
val session = RtcDashboardSession.startSoloVideoLive(
    context = this,
    accessToken = tokenFromYourBackend,
    roomId = "host-user-123-live",
    initialEffects = RtcServiceSdk.VideoEffects.glam().toJson()
)

session.applyLiveBeautyPreset("glam")
session.setBeautyLevels(beautyLevel = 75, smoothingLevel = 65, whiteningLevel = 45)
```

Manual Android setup:

```kotlin
rtc.connectAndJoinSoloVideoLive(
    roomId = "host-user-123-live",
    initialEffects = RtcServiceSdk.VideoEffects.glam().toJson()
)
```

Flutter:

```dart
final result = await RtcFlutterSdk.startSoloVideoLive(
  accessToken: tokenFromYourBackend,
  roomId: 'host-user-123-live',
  speakerOn: true,
);

await RtcFlutterSdk.applyLiveBeautyPreset('glam');
await RtcFlutterSdk.setBeautyLevels(
  beautyLevel: 75,
  smoothingLevel: 65,
  whiteningLevel: 45,
);
```

Web SDK:

```js
const token = await issueSoloVideoLiveToken({
  externalUserId: "host-123",
  roomId: "host-user-123-live",
});

await rtcClient.joinSoloVideoLive("host-user-123-live", {
  micEnabled: true,
  cameraEnabled: true,
  videoEffects: createGlamBeautyEffects(),
});
```

## 8. Live Video PK

Use `rtc_mode: "live_pk"` for host-versus-host video PK rooms. Tokens need video publishing and `live_control` permission for hosts that update PK state.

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

Start with the high-level Android helper:

```kotlin
val session = RtcDashboardSession.startLiveVideoPk(
    context = this,
    accessToken = tokenFromYourBackend,
    roomId = "pk-room-1"
)

session.startLivePk(opponentUserId = "user-456")
session.updateLivePkScore(hostScore = 120, opponentScore = 100)
session.endLivePk()
```

Manual SDK setup uses the same mode:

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

Live PK state is synchronized through the room:

```kotlin
rtc.startLivePk(opponentUserId = "user-456")
rtc.updateLivePkScore(hostScore = 120, opponentScore = 100)
rtc.endLivePk()
```

Listen with:

```kotlin
override fun onLivePkStateChanged(state: org.json.JSONObject) {}
```

Flutter:

```dart
final result = await RtcFlutterSdk.startLiveVideoPk(
  accessToken: tokenFromYourBackend,
  roomId: 'pk-room-1',
);

await RtcFlutterSdk.startLivePk(opponentUserId: 'user-456');
await RtcFlutterSdk.updateLivePkScore(hostScore: 120, opponentScore: 100);
await RtcFlutterSdk.endLivePk();
```

## 9. Screen Share

Use `rtc_mode: "screen_share"` for rooms where clients can publish a screen track. Tokens must include `screen_share` before a participant can enable sharing.

```bash
curl -X POST https://funint.online/client/rtc/token \
  -H "Authorization: Bearer CLIENT_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "external_user_id": "presenter-123",
    "room_id": "screen-share-room-1",
    "role": "publisher",
    "rtc_mode": "screen_share",
    "permissions": ["join", "publish_audio", "publish_video", "screen_share", "chat", "signal"]
  }'
```

Android apps can start screen share with Android `MediaProjection` permission data:

```kotlin
val session = RtcDashboardSession.startScreenShareRoom(
    context = this,
    accessToken = tokenFromYourBackend,
    roomId = "screen-share-room-1"
)

session.startScreenShare(
    mediaProjectionPermissionResultData = resultData,
    mediaProjectionCallback = mediaProjectionCallback
)
session.stopScreenShare()
```

Manual SDK setup uses the same mode:

```kotlin
val rtc = RtcServiceSdk(
    context = this,
    config = RtcServiceSdk.Config.screenShare(
        signalingUrl = "https://funint.online",
        accessToken = tokenFromYourBackend,
        roomId = "screen-share-room-1"
    ),
    listener = listener
)

rtc.startScreenShare(
    mediaProjectionPermissionResultData = resultData,
    mediaProjectionCallback = mediaProjectionCallback
)
rtc.stopScreenShare()
```

Flutter:

```dart
final result = await RtcFlutterSdk.startScreenShareRoom(
  accessToken: tokenFromYourBackend,
  roomId: 'screen-share-room-1',
);

final started = await RtcFlutterSdk.startScreenShare();
final stopped = await RtcFlutterSdk.stopScreenShare();
```

Web SDK:

```js
const token = await issueScreenShareToken({
  externalUserId: "presenter-123",
  roomId: "screen-share-room-1",
});

await rtcClient.joinVideoRoom("screen-share-room-1", {
  micEnabled: true,
  cameraEnabled: true,
});
const displayStream = await rtcClient.startScreenShare();
await rtcClient.stopScreenShare();
```

If the app owns its own Android screen capturer, pass it directly with `rtc.startScreenShare(screenCapturer)`. The legacy state-only helpers `rtc.setScreenShareEnabled(true)` / `false` remain available when an app replaces tracks itself. The backend broadcasts `screen:state` to every participant.

## 10. Video Effects, AI Filters, Stickers, Face Detect, Beauty, And Makeup SDK

The SDK exposes a BuzzCast-style live effects contract: filter, AI filter, AR sticker, sticker intensity, face-detection options, retouch levels, reshape levels, and makeup state. The signaling service synchronizes this state so clients and admin panels can see the active look:

```kotlin
rtc.setVideoEffects(
    org.json.JSONObject()
        .put("preset", "glam")
        .put("filter", "soft")
        .put("aiFilter", "portrait")
        .put("sticker", "crown")
        .put("stickerIntensity", 90)
        .put("faceDetectEnabled", true)
        .put("faceLandmarksEnabled", true)
        .put("beautyEnabled", true)
        .put("beautyLevel", 65)
        .put("smoothingLevel", 50)
        .put("whiteningLevel", 35)
        .put("makeupIntensity", 85)
)
```

Convenience helpers:

```kotlin
val catalog = rtc.getVideoEffectCatalog()
rtc.applyVideoEffectPreset("cute") // none, natural, glam, cute, stage, sticker
rtc.setVideoFilter("soft")
rtc.setAiFilter("portrait")
rtc.setSticker("crown", intensity = 90)
rtc.setFaceDetectionOptions(
    enabled = true,
    landmarksEnabled = true,
    contourEnabled = false,
    minConfidence = 0.65,
    maxFaces = 1
)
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
rtc.clearVideoEffects()
```

Flutter:

```dart
final catalog = await RtcFlutterSdk.getVideoEffectCatalog();
await RtcFlutterSdk.applyVideoEffectPreset('stage');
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

Web:

```js
rtcClient.setVideoEffects(createCuteBeautyEffects());
rtcClient.applyVideoEffectPreset("glam");
rtcClient.setSticker("heart_glasses", 100);
rtcClient.setFaceDetectionOptions({ enabled: true, landmarksEnabled: true });
rtcClient.setBeautyMakeupPreset({ lipstick: "rose", blush: "peach", intensity: 85 });
```

The SDK synchronizes this live-effects state and exposes `setVideoEffectProcessor(...)` plus `setCameraCapturer(...)` so the host app can plug in its native beauty, makeup, sticker, AI-filter, and face-detection pipeline without UI code in the SDK. Native processors can call `reportFaceDetectionResult(result, broadcast = false)` for local UI updates, or pass `broadcast = true` to emit opt-in `face:detected` updates to the room.

## 11. Messages, Comments, Gifts, And Moderation SDK

Messages/comments are sent through the signaling SDK, run through the backend AI security filter, and support replies, unsend/delete, voice, and image payloads. Reply messages include `replyToMessageId` plus a compact `replyTo` snapshot in delivered events.

```kotlin
rtc.sendMessage("Hello room", metadata = org.json.JSONObject().put("source", "composer"))
rtc.replyToMessage(messageId = "msg-id", text = "Reply text")
rtc.sendComment("Nice stream")
rtc.replyToComment(messageId = "comment-id", text = "Reply comment")
rtc.sendVoiceMessage(
    mediaUrl = "https://cdn.example/voice.webm",
    durationSeconds = 4.2,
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
```

Flutter:

```dart
await RtcFlutterSdk.sendMessage('Hello room');
await RtcFlutterSdk.replyToMessage('msg-id', 'Reply text');
await RtcFlutterSdk.sendVoiceMessage(
  mediaUrl: 'https://cdn.example/voice.m4a',
  durationSeconds: 3.8,
  mimeType: 'audio/mp4',
);
await RtcFlutterSdk.sendImageMessage(
  mediaUrl: 'https://cdn.example/photo.webp',
  caption: 'Look',
  mimeType: 'image/webp',
);
await RtcFlutterSdk.unsendMessage('msg-id');
await RtcFlutterSdk.deleteMessage('msg-id', forMe: true);
```

Web:

```js
await rtcClient.sendMessage({ text: "Hello room" });
await rtcClient.replyToMessage("msg-id", { text: "Reply text" });
await rtcClient.sendVoiceMessage({
  mediaUrl: "https://cdn.example/voice.webm",
  durationSeconds: 4.2,
  mimeType: "audio/webm",
});
await rtcClient.sendImageMessage({
  mediaUrl: "https://cdn.example/photo.webp",
  caption: "Look",
  mimeType: "image/webp",
});
await rtcClient.unsendMessage("msg-id");
await rtcClient.deleteMessage("msg-id", { forMe: true });
```

Gift sending accepts animated/static assets including `svga`, `svg`, `png`, `jpg`, `jpeg`, `webp`, `gif`, `json`, and `lottie`. The SDK accepts either asset extension URLs or common MIME values such as `image/webp`:

```kotlin
rtc.sendGift(
    giftId = "rose",
    name = "Rose",
    assetUrl = "https://cdn.example/gifts/rose.svga",
    assetType = "svga",
    quantity = 1
)
```

```dart
await RtcFlutterSdk.sendGift(
  giftId: 'rose',
  name: 'Rose',
  assetUrl: 'https://cdn.example/gifts/rose.svga',
  assetType: 'svga',
  quantity: 1,
);
```

```js
await rtcClient.sendGift({
  giftId: "rose",
  name: "Rose",
  assetUrl: "https://cdn.example/gifts/rose.webp",
  format: "webp",
});
```

Message events: `messageHistory`, `messageReceived`, `messageUpdated`, `messageBlocked`, `messageError`, `commentReceived`, `commentCleaned`, `giftHistory`, and `giftReceived`.

Room settings/admin/moderation helpers are SDK-only; host apps decide how to render controls. Comments and comment replies use `sendComment(...)` and `replyToComment(...)` from the message SDK above.

```kotlin
rtc.updateRoomProfile(name = "Late Night Live", profilePictureUrl = "https://cdn.example/room.webp")
rtc.updateRoomSettings(org.json.JSONObject().put("maxParticipants", 500))
rtc.updateRoomMicAmount(6)
rtc.setRoomJoinEnabled(true)
rtc.setRoomChatEnabled(true)
rtc.setPrivateRoomPassword("123456")
rtc.clearPrivateRoomPassword()
rtc.setRoomTheme(org.json.JSONObject().put("primary", "#ff4081"))
rtc.setRoomAnnouncement("Be kind. No spam.")
rtc.clearRoomAnnouncement()
rtc.updateRoomAdmins(
    admins = org.json.JSONArray().put("mod-user-id"),
    superAdmins = org.json.JSONArray().put("super-admin-id")
)
rtc.setRoomEntryNotificationEnabled(true)
rtc.likeRoom()
rtc.shareRoom("copy_link")
```

```dart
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
```

```js
rtcClient.updateRoomProfile({ name: "Late Night Live", profilePictureUrl: "https://cdn.example/room.webp" });
rtcClient.updateRoomMicAmount(6);
rtcClient.setRoomJoinEnabled(true);
rtcClient.setRoomChatEnabled(true);
rtcClient.setPrivateRoomPassword("123456");
rtcClient.setRoomTheme({ primary: "#ff4081" });
rtcClient.setRoomAnnouncement("Be kind. No spam.");
rtcClient.updateRoomAdmins({ admins: ["mod-user-id"], superAdmins: ["super-admin-id"] });
```

Admin/owner moderation:

```kotlin
rtc.kickUserFromRoom(targetUserId = "bad-user", reason = "spam", durationSeconds = 600)
rtc.kickUserFromRoom(targetUserId = "bad-user", reason = "serious abuse", permanent = true)
rtc.requestKickHistory()
rtc.editKickHistory("history-id", org.json.JSONObject().put("reason", "appeal accepted").put("active", false))
rtc.cleanComments()
rtc.muteUserMic(targetUserId = "user-123", enabled = false)
rtc.setChatBan(targetUserId = "user-123", enabled = true, reason = "spam")
rtc.requestChatBanHistory()
rtc.blockUser(blockedUserId = "user-456")
rtc.unblockUser(blockedUserId = "user-456")
rtc.requestBlockedUsers()
```

Room events: `roomUpdated`, `roomEntryNotification`, `roomKicked`, `roomKickHistory`, `roomLiked`, `roomShared`, `participantMicMuted`, `chatBanStateChanged`, `chatBanHistory`, and `userBlockUpdated`. Native Android listeners use the same names with `on...` callbacks, for example `onRoomUpdated`, `onRoomKicked`, and `onUserBlockUpdated`.

## 12. YouTube Room SDK

Create or token a room with `rtc_mode: "youtube"` and include `youtube_control` for hosts/admins:

```bash
curl -X POST https://funint.online/client/rtc/token \
  -H "Authorization: Bearer CLIENT_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "external_user_id": "host-123",
    "room_id": "watch-room-1",
    "role": "publisher",
    "rtc_mode": "youtube",
    "permissions": ["join", "publish_audio", "chat", "signal", "youtube_control"]
  }'
```

Android apps render YouTube with their own player view and use the SDK to synchronize playback:

```kotlin
rtc = RtcServiceSdk(
    context = this,
    config = RtcServiceSdk.Config.youtubeRoom(
        signalingUrl = "https://funint.online",
        accessToken = tokenFromYourBackend,
        roomId = "watch-room-1"
    ),
    listener = object : RtcServiceSdk.Listener {
        override fun onYoutubeStateChanged(state: org.json.JSONObject) {
            // Read videoId, playbackState, and positionSeconds, then update your player.
        }
    }
)

rtc.connectAndJoin()
rtc.setYoutubeVideo("https://www.youtube.com/watch?v=dQw4w9WgXcQ", title = "Room video")
rtc.playYoutube(positionSeconds = 0.0)
rtc.pauseYoutube(positionSeconds = 12.5)
rtc.seekYoutube(positionSeconds = 45.0)
```

High-level Android session integrations can use the wrapper API:

```kotlin
val session = RtcDashboardSession.startYoutubeRoom(
    context = this,
    accessToken = tokenFromYourBackend,
    roomId = "watch-room-1",
    listener = object : RtcDashboardSession.Listener {
        override fun onYoutubeStateChanged(state: org.json.JSONObject) {
            // Read videoId, videoUrl, playbackState, and positionSeconds.
        }
    }
)

session.setYoutubeVideo("https://www.youtube.com/watch?v=dQw4w9WgXcQ", title = "Room video")
session.playYoutube(positionSeconds = 0.0)
```

Flutter mobile integrations use the same audio-only YouTube room mode:

```dart
await RtcFlutterSdk.startYoutubeRoom(
  accessToken: tokenFromYourBackend,
  roomId: 'watch-room-1',
);

RtcFlutterSdk.events.listen((event) {
  if (event.name == 'youtubeStateChanged') {
    // Read event.data['videoId'], event.data['playbackState'], and event.data['positionSeconds'].
  }
});

await RtcFlutterSdk.setYoutubeVideo(
  'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  title: 'Room video',
);
await RtcFlutterSdk.playYoutube(0.0);
```

The backend broadcasts `youtube:state` to every participant in the room. Late joiners receive the latest state with `room:joined`.

## 13. Noise Cancellation Button

Android and web SDKs expose a direct toggle:

```kotlin
val on = rtc.enableNoiseCancellation()
val off = rtc.disableNoiseCancellation()
val enabled = rtc.toggleNoiseCancellation()
val current = rtc.isNoiseCancellationEnabled()
```

High-level Android session integrations can use the same button API:

```kotlin
val actual = session.setNoiseCancellationEnabled(true)
val enabled = session.toggleNoiseCancellation()
```

Flutter mobile apps can bind a button directly:

```dart
final actual = await RtcFlutterSdk.setNoiseCancellationEnabled(true);
final enabled = await RtcFlutterSdk.toggleNoiseCancellation();
final off = await RtcFlutterSdk.disableNoiseCancellation();

RtcFlutterSdk.events.listen((event) {
  if (event.name == 'noiseCancellationChanged') {
    final enabled = event.data['enabled'] == true;
  }
});
```

Browser SDK clients can use the same button pattern:

```js
const actual = await rtcClient.enableNoiseCancellation();
const enabled = await rtcClient.toggleNoiseCancellation();
const current = rtcClient.getNoiseCancellationEnabled();
rtcClient.addEventListener("noise-cancellation-changed", (event) => {
  console.log(event.detail.enabled);
});
```

The Android SDK creates WebRTC audio sources with echo cancellation, auto gain control, high-pass filtering, and noise suppression constraints. If the user toggles while already connected, the SDK replaces the local audio track and renegotiates with the peer.

Room state includes `noiseCancellationEnabled` / `noise_cancellation_enabled` for each participant.

## 14. Voice Change SDK

Voice changer controls use the same SDK state-sync layer as video effects:

```kotlin
rtc.setVoiceChangerPreset("deep")
rtc.setVoiceChangerPreset("chipmunk")
rtc.setVoiceChangerPreset("robot")
rtc.clearVoiceEffects()
```

High-level Android sessions expose the same API:

```kotlin
session.setVoiceChangerPreset("broadcast")
session.clearVoiceEffects()
```

Flutter mobile apps can bind a segmented control or button directly:

```dart
await RtcFlutterSdk.setVoiceChangerPreset('robot');
await RtcFlutterSdk.clearVoiceEffects();

RtcFlutterSdk.events.listen((event) {
  if (event.name == 'localVoiceEffectsChanged') {
    final preset = event.data['effects']?['preset'];
  }
});
```

Browser SDK clients can use:

```js
rtcClient.setVoiceChangerPreset("echo");
rtcClient.clearVoiceEffects();
```

Room state includes `voiceEffects` / `voice_effects` for each participant, and the backend broadcasts `voice:effects` when it changes. The current Android implementation exposes the preset contract and processor hook; host apps can attach their native DSP pipeline through that state.

## 15. Android Video SDK Usage

Add the built SDK AAR to the client Android app, then connect using the token returned by the client's backend.

```kotlin
lateinit var rtc: RtcServiceSdk

rtc = RtcServiceSdk(
    context = this,
    config = RtcServiceSdk.Config(
        signalingUrl = "https://funint.online",
        accessToken = tokenFromYourBackend,
        roomId = "support-room-1",
        enableAudio = true,
        enableVideo = true
    ),
    listener = object : RtcServiceSdk.Listener {
        override fun onConnected(socketId: String) {
            // Connected to signaling.
        }

        override fun onRoomJoined(roomId: String) {
            // The backend accepted the join.
        }

        override fun onRemoteStream(stream: org.webrtc.MediaStream) {
            // Attach stream to your renderer.
        }

        override fun onError(message: String) {
            // Show or log the error.
        }
    }
)

rtc.attachRenderers(localRenderer, remoteRenderer)
rtc.connectAndJoin()
```

## 15. Company Billing And RTC Indicators

Billing is calculated from RTC sessions recorded by `POST /client/rtc/session/start`, `POST /client/rtc/session/end`, and Socket.IO room joins/leaves. No payment gateway is connected.

Platform admin company summary:

```bash
curl https://funint.online/admin/billing/companies \
  -H "Authorization: Bearer RTC_ADMIN_KEY"
```

Single app billing detail:

```bash
curl https://funint.online/admin/apps/acme-android-app/billing \
  -H "Authorization: Bearer RTC_ADMIN_KEY"
```

Client app usage:

```bash
curl https://funint.online/client/billing/usage \
  -H "Authorization: Bearer CLIENT_API_KEY"
```

Responses include `used_seconds`, `used_minutes`, `billable_minutes`, `active_sessions`, `estimated_amount`, and `payment_gateway: false`. Set `RTC_BILLING_RATE_PER_MINUTE` to calculate estimated bills; keep it at `0` if you only need minute totals.

Web SDK helpers:

```js
const adminBilling = await getAdminBilling();
const appBilling = await getAdminAppBilling({ appId: "acme-android-app" });
const clientUsage = await getClientBillingUsage();
```

The Web SDK emits `rtc-connection-indicator` with indicators such as `connecting`, `in_room`, `waiting_for_peer`, `peer_connecting`, `peer_connected`, `reconnecting`, `failed`, and `disconnected`.

```js
rtcClient.on("rtc-connection-indicator", ({ indicator, peerState }) => {
  console.log(indicator, peerState);
});
```

## 16. Build SDK And APK

Build the reusable RTC Android SDK:

```bash
cd rtc-android-sdk
./gradlew :rtc-default-sdk:assembleRelease
```

Output:

```text
web/public/sdk/android-sdk-4.2.1.aar
```

Publish the rebuilt AAR to the SDK Center with an admin session:

```bash
curl -X PUT https://funint.online/admin/sdk-downloads/android \
  -H "Authorization: Bearer <admin-session-or-RTC_ADMIN_KEY>" \
  -H "Content-Type: application/vnd.android.package-archive" \
  -H "X-SDK-File-Name: android-sdk-4.2.1.aar" \
  --data-binary @web/public/sdk/android-sdk-4.2.1.aar
```

After the client Android project imports this AAR and fetches RTC tokens from its backend, the client can build their APK with their normal Android build command:

```bash
./gradlew assembleRelease
```

## API Summary

Admin endpoints require:

```http
Authorization: Bearer <RTC_ADMIN_KEY>
```

- `GET /admin/apps`
- `POST /admin/apps`
- `GET /admin/billing/companies`
- `GET /admin/apps/:appId`
- `GET /admin/apps/:appId/billing`
- `POST /admin/apps/:appId/keys`
- `POST /admin/apps/:appId/keys/:keyId/revoke`

Client endpoints require:

```http
Authorization: Bearer <RTC_SERVER_SECRET>
```

- `GET /client/me`
- `POST /client/users/sync`
- `GET /client/rooms`
- `POST /client/rooms`
- `GET /client/rooms/:roomId`
- `POST /client/rtc/token`
- `GET /client/rtc/tokens`
- `POST /client/rtc/token/verify`
- `POST /client/rtc/token/revoke`
- `POST /client/rtc/session/start`
- `POST /client/rtc/session/end`
- `GET /client/billing/usage`

Socket.IO clients authenticate with:

```json
{
  "auth": {
    "token": "RTC_ACCESS_TOKEN"
  }
}
```
