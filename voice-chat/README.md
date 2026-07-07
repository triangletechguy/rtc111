# Voice Palace - Flutter Voice Chat App

This is an original Hapi-style voice chat Flutter UI starter. It is not a clone of Hapi assets/brand, but the flow is similar: splash, login, Mine/Popular tabs, 12-seat voice room, profile, wallet, settings and RTC test layer.

## What is included

- Splash screen
- Login screen
- Register screen
- Landing home screen
- Mine and Popular tabs
- Popular room list
- 12-seat voice room screen
- Seat lock / take seat UI
- Mic mute/unmute UI
- Gift button and chat feed UI
- Profile screen
- Wallet screen
- Settings screen
- RTC-ready service layer
- AndroidManifest with microphone, camera and internet permissions

## Important

This project includes Android platform files. If your local Flutter/Android Studio still says `AndroidManifest.xml could not be found` or Gradle wrapper is missing, run this once in the project root:

```bash
flutter create . --platforms=android --org com.rtccloud --project-name voice_chat_flutter_app
```

Then run:

```bash
flutter pub get
flutter run
```

On Windows you can also double click:

```text
tools/fix_android_platform.bat
```

## RTC integration point

Replace this file with your real RTC SDK/API implementation:

```text
lib/services/rtc/mock_rtc_service.dart
```

Config file:

```text
lib/services/rtc/rtc_config.dart
```

Current flow:

1. `VoiceRoomScreen` asks RTC service for a room token.
2. RTC service joins the room.
3. User can mute/unmute mic.
4. User can take/switch a seat.
5. User can send a demo gift.

For your own RTC platform, connect these methods:

- `createRoomToken`
- `joinRoom`
- `leaveRoom`
- `muteLocalMic`
- `switchSeat`
- `sendGift`

## Play Store preparation

Before upload:

1. Change app name in `android/app/src/main/AndroidManifest.xml`.
2. Change package name/applicationId in `android/app/build.gradle`.
3. Add real app launcher icon.
4. Add privacy policy.
5. Add runtime permissions for microphone/camera if your RTC SDK requires it.
6. Configure signing key in Android.
7. Build release APK/AAB:

```bash
flutter build appbundle --release
```

## Folder structure

```text
lib/
  app.dart
  main.dart
  core/
  models/
  services/rtc/
  screens/
    auth/
    home/
    room/
    profile/
    settings/
    splash/
    wallet/
  widgets/
```
