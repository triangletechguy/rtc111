group = "com.rtcone.flutter"
version = "1.0-SNAPSHOT"

buildscript {
    val kotlinVersion = "2.2.20"

    repositories {
        google()
        mavenCentral()
    }

    dependencies {
        classpath("com.android.tools.build:gradle:8.11.1")
        classpath("org.jetbrains.kotlin:kotlin-gradle-plugin:$kotlinVersion")
    }
}

val androidSdkAar = file("libs/android-sdk-4.2.1.aar")

allprojects {
    repositories {
        google()
        mavenCentral()
        flatDir {
            dirs(androidSdkAar.parentFile)
        }
    }
    configurations.configureEach {
        resolutionStrategy.eachDependency {
            when ("${requested.group}:${requested.name}") {
                "org.jetbrains.kotlin:kotlin-stdlib-jdk8" -> useVersion("2.2.0")
                "org.jetbrains.kotlinx:kotlinx-coroutines-core-jvm" -> useVersion("1.8.0")
                "androidx.customview:customview" -> useVersion("1.1.0")
            }
        }
    }
}

repositories {
    google()
    mavenCentral()
    flatDir {
        dirs(androidSdkAar.parentFile)
    }
}

apply(plugin = "com.android.library")
apply(plugin = "org.jetbrains.kotlin.android")

extensions.configure<com.android.build.gradle.LibraryExtension>("android") {
    namespace = "com.rtcone.flutter"
    compileSdk = 36

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        minSdk = 23
    }
}

extensions.configure<org.jetbrains.kotlin.gradle.dsl.KotlinAndroidProjectExtension>("kotlin") {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

tasks.matching { task ->
    task.name.startsWith("extract") && task.name.endsWith("Annotations")
}.configureEach {
    enabled = false
}

listOf("debug", "release").forEach { variantName ->
    val capitalizedVariant = variantName.replaceFirstChar { it.uppercase() }
    val typedefFile = layout.buildDirectory
        .file("intermediates/annotations_typedef_file/$variantName/extract${capitalizedVariant}Annotations/typedefs.txt")
        .get()
        .asFile

    typedefFile.parentFile.mkdirs()
    if (!typedefFile.exists()) {
        typedefFile.writeText("")
    }
}

dependencies {
    add("api", mapOf("name" to androidSdkAar.nameWithoutExtension, "ext" to "aar"))
    add("implementation", "io.socket:socket.io-client:2.1.2") {
        exclude(group = "org.json", module = "json")
    }
    add("implementation", "com.squareup.okhttp3:okhttp:4.12.0")
}
