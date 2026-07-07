# RTC Cloud Android SDK 4.2.1

Platform: Mobile
Release: Stable
Updated: Jul 2026

Use this AAR for Android RTC voice-room integration. It supports standard voice
rooms, private 1:1 voice calls, group voice rooms, YouTube voice rooms, WebRTC
signaling, and voice noise cancellation.

Quick start:

```kotlin
val session = RtcDashboardSession.startGroupVoiceRoom(
    context = this,
    accessToken = tokenFromYourBackend,
    roomId = "support-room-1",
)
```

For Flutter apps, use the Flutter SDK package instead. It bundles this AAR at
`rtc_flutter_sdk/android/libs/android-sdk-4.2.1.aar`.
