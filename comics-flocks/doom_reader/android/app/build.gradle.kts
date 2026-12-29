import java.util.Base64

plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

val flags = providers.gradleProperty("dart-defines").orNull?.split(",")?.map {
    String(Base64.getDecoder().decode(it))
}.orEmpty()
val manga = "MANGA=true" in flags
val books = "BOOKS=true" in flags

android {
    namespace = "dev.prahabrowser.comicsflocks"
    compileSdk { version = release(37) { minorApiLevel = 2 } }
    ndkVersion = "27.0.12077973"

    compileOptions {
        isCoreLibraryDesugaringEnabled = true
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        // TODO: Specify your own unique Application ID (https://developer.android.com/studio/build/application-id.html).
        applicationId = if (books) "dev.prahabrowser.bookflock" else if (manga) "dev.prahabrowser.mangaflocks" else "dev.prahabrowser.comicsflocks"
        manifestPlaceholders["readerName"] = if (books) "Book Flock" else if (manga) "Manga Flocks" else "Comic Flock"
        manifestPlaceholders["readerIcon"] = if (books) "@drawable/baker_street" else if (manga) "@drawable/straw_hat" else "@drawable/crest"
        // You can update the following values to match your application needs.
        // For more information, see: https://flutter.dev/to/review-gradle-config.
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        // Uses the version code from pubspec.yaml. When using split APKs, 1000 * ABI_VERSION
        // is added automatically by Flutter. (https://developer.android.com/studio/build/configure-apk-splits#configure-APK-versions)
        // You can force using the value of versionCode by specifying the `-P force-version-code-ignoring-abi=true`
        // flag during build.
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    buildTypes {
        release {
            proguardFiles("proguard-rules.pro")
            // TODO: Add your own signing config for the release build.
            // Signing with the debug keys for now, so `flutter run --release` works.
            signingConfig = signingConfigs.getByName("debug")
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

flutter {
    source = "../.."
}

dependencies {
    implementation("info.guardianproject:tor-android:0.4.9.18.1")
    implementation("androidx.webkit:webkit:1.15.0")
    implementation("com.wireguard.android:tunnel:1.0.20260102")
    coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.1.5")
}
