import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

apply(plugin = "com.android.library")
apply(plugin = "org.jetbrains.kotlin.android")

val generatedRtcSdkDir = layout.buildDirectory.dir("generated/source/rtcSdk/main/kotlin")
val sourceRtcSdkFile = rootProject.file("../android-app/RtcServiceSdk.kt")
val localWebRtcJar = rootProject.file("../rtc_flutter_sdk/android/libs/webrtc-android-144.7559.09.jar")
val localMediaRuntimeAar = rootProject.file("../rtc_flutter_sdk/android/libs/funint-media-runtime.aar")

val generateRtcSdkSource by tasks.registering {
    inputs.file(sourceRtcSdkFile)
    outputs.dir(generatedRtcSdkDir)

    doLast {
        val targetDir = generatedRtcSdkDir.get().asFile.resolve("com/rtcone/sdk")
        val targetFile = targetDir.resolve("RtcServiceSdk.kt")

        targetDir.mkdirs()
        targetFile.writeText("package com.rtcone.sdk\n\n" + sourceRtcSdkFile.readText())
    }
}

extensions.configure<com.android.build.gradle.LibraryExtension>("android") {
    namespace = "com.rtcone.sdk"
    compileSdk = 36

    defaultConfig {
        minSdk = 23
        consumerProguardFiles("consumer-rules.pro")
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    sourceSets {
        getByName("main") {
            java.srcDir(generatedRtcSdkDir)
        }
    }
}

extensions.configure<org.jetbrains.kotlin.gradle.dsl.KotlinAndroidProjectExtension>("kotlin") {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

tasks.withType<org.jetbrains.kotlin.gradle.tasks.KotlinCompile>().configureEach {
    dependsOn(generateRtcSdkSource)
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
    add("api", files(localWebRtcJar))
    add("api", "io.socket:socket.io-client:2.1.2") {
        exclude(group = "org.json", module = "json")
    }
}

val bundleSelfContainedReleaseAar by tasks.registering {
    group = "build"
    description = "Builds an integration-safe release AAR with local WebRTC jar/native libs; Socket.IO, Engine.IO, OkHttp, and Okio stay external."

    dependsOn("bundleReleaseAar")

    val releaseAar = layout.buildDirectory.file("outputs/aar/rtc-default-sdk-release.aar")
    val selfContainedAar = layout.buildDirectory.file("outputs/aar/rtc-default-sdk-release-self-contained.aar")
    val runtimeClasspath = configurations.named("releaseRuntimeClasspath")

    inputs.file(releaseAar)
    inputs.files(runtimeClasspath)
    inputs.file(localWebRtcJar)
    inputs.file(localMediaRuntimeAar)
    outputs.file(selfContainedAar)

    doLast {
        val sourceAar = releaseAar.get().asFile
        val targetAar = selfContainedAar.get().asFile
        val workDir = layout.buildDirectory.dir("intermediates/self-contained-aar/release").get().asFile
        val embeddedDir = layout.buildDirectory.dir("intermediates/self-contained-aar/dependencies").get().asFile
        val libsDir = workDir.resolve("libs")

        delete(workDir)
        delete(embeddedDir)

        copy {
            from(zipTree(sourceAar))
            into(workDir)
        }

        libsDir.mkdirs()

        copy {
            from(zipTree(localMediaRuntimeAar))
            include("jni/**")
            into(workDir)
        }

        targetAar.parentFile.mkdirs()
        zipDirectory(workDir, targetAar)
    }
}

val syncReleaseArtifacts by tasks.registering {
    group = "build"
    description = "Copies release AAR outputs to repository integration locations."

    dependsOn("bundleReleaseAar", bundleSelfContainedReleaseAar)

    val releaseAar = layout.buildDirectory.file("outputs/aar/rtc-default-sdk-release.aar")
    val selfContainedAar = layout.buildDirectory.file("outputs/aar/rtc-default-sdk-release-self-contained.aar")
    val downloadPortalAndroidAar = rootProject.file("../web/public/sdk/android-sdk-4.2.1.aar")
    val flutterPackageAndroidAar = rootProject.file("../rtc_flutter_sdk/android/libs/android-sdk-4.2.1.aar")

    inputs.files(releaseAar, selfContainedAar)
    outputs.files(
        downloadPortalAndroidAar,
        flutterPackageAndroidAar
    )

    doLast {
        val selfContained = selfContainedAar.get().asFile

        downloadPortalAndroidAar.parentFile.mkdirs()
        selfContained.copyTo(downloadPortalAndroidAar, overwrite = true)

        flutterPackageAndroidAar.parentFile.mkdirs()
        selfContained.copyTo(flutterPackageAndroidAar, overwrite = true)
    }
}

tasks.matching { it.name == "assembleRelease" }.configureEach {
    finalizedBy(syncReleaseArtifacts)
}

fun zipDirectory(sourceDir: File, targetFile: File) {
    val addedEntries = mutableSetOf<String>()

    ZipOutputStream(targetFile.outputStream().buffered()).use { output ->
        sourceDir.walkTopDown()
            .filter { it.isFile }
            .sortedBy { it.relativeTo(sourceDir).invariantSeparatorsPath }
            .forEach { file ->
                val entryName = file.relativeTo(sourceDir).invariantSeparatorsPath

                if (addedEntries.add(entryName)) {
                    output.putNextEntry(ZipEntry(entryName))
                    file.inputStream().buffered().use { input -> input.copyTo(output) }
                    output.closeEntry()
                }
            }
    }
}
