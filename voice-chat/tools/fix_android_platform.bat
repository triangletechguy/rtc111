@echo off
echo Generating Flutter Android platform files...
flutter create . --platforms=android --org com.rtccloud --project-name voice_chat_flutter_app
flutter pub get
echo Done. Now run: flutter run
pause
