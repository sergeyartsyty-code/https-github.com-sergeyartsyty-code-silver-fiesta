plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "com.ivvo.tv"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.ivvo.tv"
        minSdk = 24
        targetSdk = 34
        versionCode = 4
        versionName = "1.3.0"

        // Для работы APK "из коробки" у любого пользователя без входа в Google и без сна:
        // нажмите Deploy (Cloud Run) в Google AI Studio и вставьте сюда постоянный URL вида https://....run.app
        buildConfigField(
            "String",
            "DEFAULT_SERVER_URL",
            "\"https://ais-dev-xvrwhhbunlnrrku4p2uq3b-153567838416.europe-west2.run.app\""
        )
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            // Sign release builds with debug key by default so generated release APKs install directly on phones
            signingConfig = signingConfigs.getByName("debug")
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2024.09.03")
    implementation(composeBom)
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-graphics")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")

    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.activity:activity-compose:1.9.2")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.6")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.8.6")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.6")

    // Native HLS video playback (Media3 / ExoPlayer)
    val media3Version = "1.4.1"
    implementation("androidx.media3:media3-exoplayer:$media3Version")
    implementation("androidx.media3:media3-exoplayer-hls:$media3Version")
    implementation("androidx.media3:media3-ui:$media3Version")

    // HTTP + Server-Sent Events (SSE) for real-time speech-to-speech translation stream
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    implementation("com.squareup.okhttp3:okhttp-sse:4.12.0")

    // Coroutines
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.8.1")
}
