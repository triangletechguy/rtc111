-keep class com.rtcone.sdk.** { *; }
-keep class io.socket.** { *; }
-keep class org.webrtc.** { *; }
-keep class org.jni_zero.** { *; }
-keep @org.jni_zero.CalledByNative class * { *; }
-keep @org.jni_zero.CalledByNativeUnchecked class * { *; }
-keepclasseswithmembers class * {
    @org.jni_zero.CalledByNative *;
}
-keepclasseswithmembers class * {
    @org.jni_zero.CalledByNativeUnchecked *;
}
