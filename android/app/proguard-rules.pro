# Keep OkHttp and Media3 classes intact for release builds
-dontwarn okhttp3.**
-dontwarn okio.**
-keepattributes Signature, InnerClasses, EnclosingMethod
-keep class com.ivvo.tv.data.** { *; }
