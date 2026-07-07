package com.rtcone.flutter

import android.Manifest
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.view.View
import com.rtcone.sdk.RtcDashboardSession
import com.rtcone.sdk.RtcServiceSdk
import io.flutter.embedding.engine.plugins.FlutterPlugin
import io.flutter.embedding.engine.plugins.activity.ActivityAware
import io.flutter.embedding.engine.plugins.activity.ActivityPluginBinding
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel
import io.flutter.plugin.common.PluginRegistry
import io.flutter.plugin.common.StandardMessageCodec
import io.flutter.plugin.platform.PlatformView
import io.flutter.plugin.platform.PlatformViewFactory
import java.util.Locale
import org.json.JSONArray
import org.json.JSONObject
import org.webrtc.MediaStream
import org.webrtc.PeerConnection
import org.webrtc.RendererCommon
import org.webrtc.SurfaceViewRenderer

class RtcFlutterSdkPlugin :
    FlutterPlugin,
    MethodChannel.MethodCallHandler,
    ActivityAware,
    PluginRegistry.RequestPermissionsResultListener,
    PluginRegistry.ActivityResultListener {

    private val channelName = "com.rtcone.sdk/rtc_flutter_sdk"
    private val localVideoViewType = "com.rtcone.sdk/rtc_flutter_sdk/local_video_view"
    private val remoteVideoViewType = "com.rtcone.sdk/rtc_flutter_sdk/remote_video_view"
    private val permissionRequestCode = 57041
    private val screenShareRequestCode = 57042
    private val startJoinTimeoutMillis = 15_000L
    private val mainHandler = Handler(Looper.getMainLooper())

    private lateinit var channel: MethodChannel
    private lateinit var appContext: Context

    private var activity: Activity? = null
    private var activityBinding: ActivityPluginBinding? = null
    private var session: RtcDashboardSession? = null
    private var pendingStart: PendingStart? = null
    private var pendingStartJoin: PendingStartJoin? = null
    private var pendingScreenShare: PendingScreenShare? = null
    private var sessionGeneration = 0L
    private var localVideoViewFactory: RtcLocalVideoViewFactory? = null
    private var remoteVideoViewFactory: RtcRemoteVideoViewFactory? = null
    private val roomSdkMethods = setOf(
        "updateRoomProfile",
        "updateRoomSettings",
        "updateRoomMicAmount",
        "setRoomJoinEnabled",
        "setRoomChatEnabled",
        "setPrivateRoomPassword",
        "clearPrivateRoomPassword",
        "setRoomEntryNotificationEnabled",
        "setRoomTheme",
        "setRoomAnnouncement",
        "clearRoomAnnouncement",
        "updateRoomAdmins",
        "kickUserFromRoom",
        "requestKickHistory",
        "editKickHistory",
        "cleanComments",
        "muteUserMic",
        "setChatBan",
        "requestChatBanHistory",
        "editChatBanHistory",
        "likeRoom",
        "shareRoom",
        "blockUser",
        "unblockUser",
        "requestBlockedUsers"
    )

    override fun onAttachedToEngine(binding: FlutterPlugin.FlutterPluginBinding) {
        appContext = binding.applicationContext
        channel = MethodChannel(binding.binaryMessenger, channelName)
        channel.setMethodCallHandler(this)

        localVideoViewFactory = RtcLocalVideoViewFactory { session?.rawSdk() }
            .also { factory ->
                binding.platformViewRegistry.registerViewFactory(localVideoViewType, factory)
            }
        remoteVideoViewFactory = RtcRemoteVideoViewFactory { session?.rawSdk() }
            .also { factory ->
                binding.platformViewRegistry.registerViewFactory(remoteVideoViewType, factory)
            }
    }

    override fun onDetachedFromEngine(binding: FlutterPlugin.FlutterPluginBinding) {
        channel.setMethodCallHandler(null)
        releaseSession(releasePlatformRenderers = true)
    }

    override fun onAttachedToActivity(binding: ActivityPluginBinding) {
        activity = binding.activity
        activityBinding = binding
        binding.addRequestPermissionsResultListener(this)
        binding.addActivityResultListener(this)
    }

    override fun onDetachedFromActivityForConfigChanges() {
        detachActivity()
    }

    override fun onReattachedToActivityForConfigChanges(binding: ActivityPluginBinding) {
        onAttachedToActivity(binding)
    }

    override fun onDetachedFromActivity() {
        detachActivity()
    }

    override fun onMethodCall(call: MethodCall, result: MethodChannel.Result) {
        when (call.method) {
            "start" -> handleStart(call, result)
            "requiredAndroidPermissions" -> handleRequiredPermissions(call, result)
            "parseToken" -> handleParseToken(call, result)
            "muteLocalAudio" -> withSession(result) {
                muteLocalAudio(call.argument<Boolean>("muted") ?: false)
                result.success(null)
            }
            "setSpeakerphoneOn" -> withSession(result) {
                setSpeakerphoneOn(call.argument<Boolean>("enabled") ?: true)
                result.success(null)
            }
            "setLocalVideoEnabled" -> withSession(result) {
                val enabled = call.argument<Boolean>("enabled") ?: true
                setLocalVideoEnabled(enabled)
                if (enabled) {
                    refreshVideoRendererBindings(rawSdk())
                }
                result.success(null)
            }
            "refreshVideoRenderers" -> withSession(result) {
                refreshVideoRendererBindings(rawSdk())
                result.success(null)
            }
            "switchCamera" -> withSession(result) {
                result.success(switchCamera())
            }
            "setNoiseCancellationEnabled" -> withSession(result) {
                result.success(setNoiseCancellationEnabled(call.argument<Boolean>("enabled") ?: true))
            }
            "isNoiseCancellationEnabled" -> withSession(result) {
                result.success(isNoiseCancellationEnabled())
            }
            "enableNoiseCancellation" -> withSession(result) {
                result.success(enableNoiseCancellation())
            }
            "disableNoiseCancellation" -> withSession(result) {
                result.success(disableNoiseCancellation())
            }
            "toggleNoiseCancellation" -> withSession(result) {
                result.success(toggleNoiseCancellation())
            }
            "setVideoEffects" -> withSession(result) {
                setVideoEffects(mapToJsonObject(call.argumentValue("effects") ?: call.arguments))
                result.success(null)
            }
            "setVideoFilter" -> withSession(result) {
                setVideoFilter(call.argument<String>("filter")?.trim().orEmpty())
                result.success(null)
            }
            "setAiFilter" -> withSession(result) {
                setAiFilter(
                    call.argument<String>("aiFilter")?.trim()
                        ?: call.argument<String>("filter")?.trim()
                        ?: ""
                )
                result.success(null)
            }
            "setSticker" -> withSession(result) {
                val sticker = call.argument<String>("sticker")?.trim().orEmpty()
                val intensity = call.intArgument("intensity") ?: call.intArgument("stickerIntensity")
                if (intensity == null) {
                    setSticker(sticker)
                } else {
                    setSticker(sticker, intensity)
                }
                result.success(null)
            }
            "setFaceDetectEnabled" -> withSession(result) {
                setFaceDetectEnabled(call.argument<Boolean>("enabled") ?: true)
                result.success(null)
            }
            "setFaceDetectionOptions" -> withSession(result) {
                setFaceDetectionOptions(
                    enabled = call.argument<Boolean>("enabled") ?: true,
                    landmarksEnabled = call.argument<Boolean>("landmarksEnabled")
                        ?: call.argument<Boolean>("faceLandmarksEnabled")
                        ?: true,
                    contourEnabled = call.argument<Boolean>("contourEnabled")
                        ?: call.argument<Boolean>("faceContourEnabled")
                        ?: false,
                    minConfidence = call.doubleArgument("minConfidence") ?: 0.65,
                    maxFaces = call.intArgument("maxFaces") ?: 1
                )
                result.success(null)
            }
            "setBeautyEnabled" -> withSession(result) {
                val enabled = call.argument<Boolean>("enabled") ?: true
                setBeautyEnabled(
                    enabled = enabled,
                    beautyLevel = call.intArgument("beautyLevel")
                        ?: call.intArgument("level")
                        ?: if (enabled) 65 else 0
                )
                result.success(null)
            }
            "setBeautyLevels" -> withSession(result) {
                setBeautyLevels(
                    beautyLevel = call.intArgument("beautyLevel") ?: 65,
                    smoothingLevel = call.intArgument("smoothingLevel") ?: 55,
                    whiteningLevel = call.intArgument("whiteningLevel") ?: 35,
                    eyeLevel = call.intArgument("eyeLevel") ?: 20,
                    faceSlimLevel = call.intArgument("faceSlimLevel") ?: 20
                )
                result.success(null)
            }
            "setBeautyMakeup" -> withSession(result) {
                setBeautyMakeup(mapToJsonObject(call.argumentValue("makeup") ?: call.arguments))
                result.success(null)
            }
            "setBeautyMakeupPreset" -> withSession(result) {
                setBeautyMakeup(
                    lipstick = call.argument<String>("lipstick")?.trim().orEmpty(),
                    blush = call.argument<String>("blush")?.trim().orEmpty(),
                    eyeliner = call.argument<String>("eyeliner")?.trim().orEmpty(),
                    eyeshadow = call.argument<String>("eyeshadow")?.trim().orEmpty(),
                    eyebrow = call.argument<String>("eyebrow")?.trim().orEmpty(),
                    contour = call.argument<String>("contour")?.trim().orEmpty(),
                    intensity = call.intArgument("intensity") ?: call.intArgument("makeupIntensity") ?: 100
                )
                result.success(null)
            }
            "applyLiveBeautyPreset" -> withSession(result) {
                applyLiveBeautyPreset(call.argument<String>("preset")?.trim()?.takeIf { it.isNotBlank() } ?: "natural")
                result.success(null)
            }
            "applyVideoEffectPreset" -> withSession(result) {
                applyVideoEffectPreset(call.argument<String>("preset")?.trim()?.takeIf { it.isNotBlank() } ?: "natural")
                result.success(null)
            }
            "getVideoEffectCatalog" -> withSession(result) {
                result.success(jsonObjectToMap(getVideoEffectCatalog()))
            }
            "reportFaceDetectionResult" -> withSession(result) {
                reportFaceDetectionResult(
                    result = mapToJsonObject(call.argumentValue("result") ?: call.arguments),
                    broadcast = call.argument<Boolean>("broadcast") ?: false
                )
                result.success(null)
            }
            "clearVideoEffects" -> withSession(result) {
                clearVideoEffects()
                result.success(null)
            }
            "getVideoEffects" -> withSession(result) {
                result.success(jsonObjectToMap(getVideoEffects()))
            }
            "startScreenShare" -> handleStartScreenShare(call, result)
            "stopScreenShare" -> withSession(result) {
                result.success(
                    stopScreenShare(
                        width = call.intArgument("width") ?: 720,
                        height = call.intArgument("height") ?: 1280,
                        fps = call.intArgument("fps") ?: 15
                    )
                )
            }
            "setScreenShareEnabled" -> withSession(result) {
                setScreenShareEnabled(call.argument<Boolean>("enabled") ?: true)
                result.success(null)
            }
            "setVoiceEffects" -> withSession(result) {
                setVoiceEffects(mapToJsonObject(call.arguments))
                result.success(null)
            }
            "setVoiceChangerPreset" -> withSession(result) {
                setVoiceChangerPreset(call.argument<String>("preset")?.trim().orEmpty())
                result.success(null)
            }
            "clearVoiceEffects" -> withSession(result) {
                clearVoiceEffects()
                result.success(null)
            }
            "getVoiceEffects" -> withSession(result) {
                result.success(jsonObjectToMap(getVoiceEffects()))
            }
            "sendMessage" -> withSession(result) {
                sendMessage(
                    text = call.messageText(),
                    replyToMessageId = call.replyToMessageId(),
                    metadata = mapToJsonObject(call.argumentValue("metadata"))
                )
                result.success(null)
            }
            "replyToMessage" -> withSession(result) {
                replyToMessage(
                    messageId = call.replyToMessageId()
                        ?: call.argument<String>("messageId")?.trim().orEmpty(),
                    text = call.messageText(),
                    metadata = mapToJsonObject(call.argumentValue("metadata"))
                )
                result.success(null)
            }
            "sendComment" -> withSession(result) {
                sendComment(
                    text = call.argument<String>("text")
                        ?: call.argument<String>("comment")
                        ?: "",
                    replyToMessageId = call.replyToMessageId(),
                    metadata = mapToJsonObject(call.argumentValue("metadata"))
                )
                result.success(null)
            }
            "replyToComment" -> withSession(result) {
                replyToComment(
                    messageId = call.replyToMessageId()
                        ?: call.argument<String>("messageId")?.trim().orEmpty(),
                    text = call.argument<String>("text")
                        ?: call.argument<String>("comment")
                        ?: "",
                    metadata = mapToJsonObject(call.argumentValue("metadata"))
                )
                result.success(null)
            }
            "sendVoiceMessage" -> withSession(result) {
                sendVoiceMessage(
                    mediaUrl = call.mediaUrl(),
                    durationSeconds = call.doubleArgument("durationSeconds")
                        ?: call.doubleArgument("duration_seconds")
                        ?: 0.0,
                    mimeType = call.argument<String>("mimeType")
                        ?: call.argument<String>("mime_type")
                        ?: "audio/webm",
                    replyToMessageId = call.replyToMessageId(),
                    metadata = mapToJsonObject(call.argumentValue("metadata"))
                )
                result.success(null)
            }
            "sendImageMessage" -> withSession(result) {
                sendImageMessage(
                    mediaUrl = call.mediaUrl(),
                    caption = call.argument<String>("caption")
                        ?: call.argument<String>("text")
                        ?: "",
                    mimeType = call.argument<String>("mimeType")
                        ?: call.argument<String>("mime_type"),
                    replyToMessageId = call.replyToMessageId(),
                    metadata = mapToJsonObject(call.argumentValue("metadata"))
                )
                result.success(null)
            }
            "requestMessageHistory" -> withSession(result) {
                requestMessageHistory(call.intArgument("limit") ?: 50)
                result.success(null)
            }
            "unsendMessage" -> withSession(result) {
                unsendMessage(call.messageId())
                result.success(null)
            }
            "deleteMessage" -> withSession(result) {
                deleteMessage(
                    messageId = call.messageId(),
                    forMe = call.argument<Boolean>("forMe")
                        ?: call.argument<Boolean>("for_me")
                        ?: false
                )
                result.success(null)
            }
            "sendGift" -> withSession(result) {
                sendGift(
                    giftId = call.argument<String>("giftId")
                        ?: call.argument<String>("gift_id")
                        ?: "",
                    name = call.argument<String>("name") ?: "Gift",
                    assetUrl = call.argument<String>("assetUrl")
                        ?: call.argument<String>("asset_url")
                        ?: call.argument<String>("url")
                        ?: "",
                    assetType = call.argument<String>("assetType")
                        ?: call.argument<String>("asset_type")
                        ?: call.argument<String>("format"),
                    quantity = call.intArgument("quantity") ?: 1,
                    receiverUserId = call.argument<String>("receiverUserId")
                        ?: call.argument<String>("receiver_user_id"),
                    metadata = mapToJsonObject(call.argumentValue("metadata"))
                )
                result.success(null)
            }
            in roomSdkMethods -> handleRoomMethodCall(call, result)
            "checkSecurity" -> withSession(result) {
                val text = call.argument<String>("text")
                    ?: call.argument<String>("message")
                    ?: call.argument<String>("content")
                    ?: ""

                if (text.isBlank()) {
                    result.error("RTC_SECURITY_TEXT_MISSING", "Security check text is required", null)
                    return@withSession
                }

                checkSecurity(
                    text = text,
                    category = call.argument<String>("category")?.trim()?.takeIf { it.isNotBlank() }
                        ?: "text"
                )
                result.success(null)
            }
            "reportSecurityIncident" -> withSession(result) {
                val message = call.argument<String>("message")?.trim().orEmpty()

                if (message.isBlank()) {
                    result.error("RTC_SECURITY_REPORT_MISSING", "Security report message is required", null)
                    return@withSession
                }

                reportSecurityIncident(
                    message = message,
                    category = call.argument<String>("category")?.trim()?.takeIf { it.isNotBlank() }
                        ?: "manual_report",
                    targetUserId = call.argument<String>("targetUserId")
                        ?: call.argument<String>("target_user_id"),
                    severity = call.argument<String>("severity"),
                    blocked = call.argument<Boolean>("blocked"),
                    metadata = mapToJsonObject(call.argumentValue("metadata"))
                )
                result.success(null)
            }
            "setYoutubeVideo",
            "selectYoutubeVideo",
            "setYoutubeVideoFile" -> withSession(result) {
                val videoIdOrUrl = call.argument<String>("videoIdOrUrl")?.trim().orEmpty()

                if (videoIdOrUrl.isBlank()) {
                    result.error("RTC_YOUTUBE_VIDEO_MISSING", "YouTube video id or URL is required", null)
                    return@withSession
                }

                setYoutubeVideo(
                    videoIdOrUrl = videoIdOrUrl,
                    title = call.argument<String>("title")?.trim()?.takeIf { it.isNotBlank() },
                    positionSeconds = call.doubleArgument("positionSeconds") ?: 0.0,
                    playbackState = call.argument<String>("playbackState")?.trim()?.takeIf { it.isNotBlank() }
                        ?: "ready"
                )
                result.success(null)
            }
            "playYoutube" -> withSession(result) {
                playYoutube(call.doubleArgument("positionSeconds"))
                result.success(null)
            }
            "pauseYoutube" -> withSession(result) {
                pauseYoutube(call.doubleArgument("positionSeconds"))
                result.success(null)
            }
            "stopYoutube" -> withSession(result) {
                stopYoutube(call.doubleArgument("positionSeconds"))
                result.success(null)
            }
            "seekYoutube" -> withSession(result) {
                val positionSeconds = call.doubleArgument("positionSeconds")

                if (positionSeconds == null) {
                    result.error("RTC_YOUTUBE_POSITION_MISSING", "YouTube seek position is required", null)
                    return@withSession
                }

                seekYoutube(positionSeconds)
                result.success(null)
            }
            "updateYoutubeState",
            "syncYoutubePlayback" -> withSession(result) {
                updateYoutubeState(mapToJsonObject(call.arguments))
                result.success(null)
            }
            "updateLivePkState" -> withSession(result) {
                updateLivePkState(mapToJsonObject(call.arguments))
                result.success(null)
            }
            "startLivePk" -> withSession(result) {
                startLivePk(
                    opponentUserId = call.argument<String>("opponentUserId")
                        ?: call.argument<String>("opponent_user_id"),
                    metadata = mapToJsonObject(call.argumentValue("metadata"))
                )
                result.success(null)
            }
            "updateLivePkScore" -> withSession(result) {
                updateLivePkScore(
                    hostScore = call.argument<Int>("hostScore")
                        ?: call.argument<Int>("host_score")
                        ?: 0,
                    opponentScore = call.argument<Int>("opponentScore")
                        ?: call.argument<Int>("opponent_score")
                        ?: 0,
                    metadata = mapToJsonObject(call.argumentValue("metadata"))
                )
                result.success(null)
            }
            "endLivePk" -> withSession(result) {
                endLivePk(metadata = mapToJsonObject(call.argumentValue("metadata")))
                result.success(null)
            }
            "leaveRoom" -> {
                session?.leaveRoom()
                result.success(null)
            }
            "release" -> {
                releaseSession()
                result.success(null)
            }
            else -> result.notImplemented()
        }
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray
    ): Boolean {
        if (requestCode != permissionRequestCode) {
            return false
        }

        val start = pendingStart ?: return true
        pendingStart = null

        val denied = permissions.filterIndexed { index, _ ->
            grantResults.getOrNull(index) != PackageManager.PERMISSION_GRANTED
        }

        if (denied.isNotEmpty()) {
            val message = "Required RTC permissions were denied: ${denied.joinToString()}"
            start.result.error("RTC_PERMISSION_DENIED", message, denied)
            emitRtcEvent("error", mapOf("message" to message))
            return true
        }

        scheduleRtcStartAfterPermissions(start)
        return true
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?): Boolean {
        if (requestCode != screenShareRequestCode) {
            return false
        }

        handleScreenShareActivityResult(resultCode, data)
        return true
    }

    private fun handleRoomMethodCall(call: MethodCall, result: MethodChannel.Result) {
        withSession(result) {
            when (call.method) {
                "updateRoomProfile" -> updateRoomProfile(
                    name = call.firstString("name"),
                    profilePictureUrl = call.firstString("profilePictureUrl", "profile_picture_url")
                )
                "updateRoomSettings" -> updateRoomSettings(
                    mapToJsonObject(call.argumentValue("settings") ?: call.arguments)
                )
                "updateRoomMicAmount" -> updateRoomMicAmount(
                    call.intArgument("maxMicCount") ?: call.intArgument("micAmount") ?: 8
                )
                "setRoomJoinEnabled" -> setRoomJoinEnabled(call.booleanArgument("enabled", true))
                "setRoomChatEnabled" -> setRoomChatEnabled(call.booleanArgument("enabled", true))
                "setPrivateRoomPassword" -> setPrivateRoomPassword(call.requiredString("password"))
                "clearPrivateRoomPassword" -> clearPrivateRoomPassword()
                "setRoomEntryNotificationEnabled" -> setRoomEntryNotificationEnabled(
                    call.booleanArgument("enabled", true)
                )
                "setRoomTheme" -> setRoomTheme(mapToJsonObject(call.argumentValue("theme") ?: call.arguments))
                "setRoomAnnouncement" -> setRoomAnnouncement(
                    text = call.requiredString("text", "announcement"),
                    pinned = call.booleanArgument("pinned", true)
                )
                "clearRoomAnnouncement" -> clearRoomAnnouncement()
                "updateRoomAdmins" -> updateRoomAdmins(
                    admins = jsonArrayFromAny(call.argumentValue("admins")),
                    superAdmins = jsonArrayFromAny(
                        call.argumentValue("superAdmins") ?: call.argumentValue("super_admins")
                    )
                )
                "kickUserFromRoom" -> kickUserFromRoom(
                    targetUserId = call.targetUserId(),
                    targetSocketId = call.targetSocketId(),
                    reason = call.firstString("reason"),
                    permanent = call.booleanArgument("permanent", false),
                    durationSeconds = call.durationSeconds(),
                    metadata = call.metadataJson()
                )
                "requestKickHistory" -> requestKickHistory()
                "editKickHistory" -> editKickHistory(call.historyId(), call.updatesJson())
                "cleanComments" -> cleanComments(targetUserId = call.targetUserId())
                "muteUserMic" -> muteUserMic(
                    targetUserId = call.targetUserId(),
                    targetSocketId = call.targetSocketId(),
                    enabled = call.booleanArgument("enabled", false)
                )
                "setChatBan" -> setChatBan(
                    targetUserId = call.requiredString("targetUserId", "target_user_id"),
                    enabled = call.booleanArgument("enabled", true),
                    reason = call.firstString("reason"),
                    permanent = call.booleanArgument("permanent", false),
                    durationSeconds = call.durationSeconds(),
                    metadata = call.metadataJson()
                )
                "requestChatBanHistory" -> requestChatBanHistory()
                "editChatBanHistory" -> editChatBanHistory(call.historyId(), call.updatesJson())
                "likeRoom" -> likeRoom()
                "shareRoom" -> shareRoom(call.firstString("target"))
                "blockUser" -> blockUser(
                    blockedUserId = call.blockedUserId(),
                    reason = call.firstString("reason"),
                    metadata = call.metadataJson()
                )
                "unblockUser" -> unblockUser(
                    blockedUserId = call.blockedUserId(),
                    reason = call.firstString("reason"),
                    metadata = call.metadataJson()
                )
                "requestBlockedUsers" -> requestBlockedUsers()
            }

            result.success(null)
        }
    }

    private fun handleStart(call: MethodCall, result: MethodChannel.Result) {
        val accessToken = call.argument<String>("accessToken")?.trim().orEmpty()

        if (accessToken.isBlank()) {
            result.error("RTC_TOKEN_MISSING", "RTC access token is required", null)
            return
        }

        val signalingUrl = call.argument<String>("signalingUrl")
            ?.trim()
            ?.takeIf { it.isNotBlank() }
            ?: RtcDashboardSession.rawDefaultSignalingUrl()
        val appId = call.argument<String>("appId")?.trim()?.takeIf { it.isNotBlank() }
        val appKey = call.argument<String>("appKey")?.trim()?.takeIf { it.isNotBlank() }
        val roomId = call.argument<String>("roomId")?.trim()?.takeIf { it.isNotBlank() }
        val rtcMode = call.argument<String>("rtcMode")?.trim()?.takeIf { it.isNotBlank() }
        val speakerOn = call.argument<Boolean>("speakerOn") ?: true
        val iceServers = parseIceServers(call.argument<Any>("iceServers"))
        val tokenInfo = try {
            RtcDashboardSession.parseToken(accessToken)
        } catch (error: IllegalArgumentException) {
            val message = error.message ?: "Invalid RTC access token"
            result.error("RTC_TOKEN_INVALID", message, null)
            emitRtcEvent("error", mapOf("message" to message))
            return
        }

        try {
            com.rtcone.sdk.RtcServiceSdk.validateProjectCredentials(accessToken, appId, appKey)
        } catch (error: IllegalArgumentException) {
            val message = error.message ?: "Invalid RTC project credentials"
            result.error("RTC_PROJECT_INVALID", message, null)
            emitRtcEvent("error", mapOf("message" to message))
            return
        }

        val requiredPermissions = try {
            (
                RtcDashboardSession.requiredAndroidPermissions(accessToken, rtcMode) +
                    requiredPermissionsForMode(rtcMode ?: tokenInfo.rtcMode)
                ).distinct()
        } catch (error: IllegalArgumentException) {
            val message = error.message ?: "Invalid RTC access token"
            result.error("RTC_TOKEN_INVALID", message, null)
            emitRtcEvent("error", mapOf("message" to message))
            return
        }
        val missingPermissions = requiredPermissions.filter { permission ->
            appContext.checkSelfPermission(permission) != PackageManager.PERMISSION_GRANTED
        }
        val start = PendingStart(
            accessToken = accessToken,
            appId = appId,
            appKey = appKey,
            roomId = roomId,
            rtcMode = rtcMode,
            signalingUrl = signalingUrl,
            speakerOn = speakerOn,
            iceServers = iceServers,
            tokenInfo = tokenInfo,
            requiredPermissions = requiredPermissions,
            result = result
        )

        if (missingPermissions.isNotEmpty()) {
            val currentActivity = activity

            if (currentActivity == null) {
                result.error(
                    "RTC_ACTIVITY_MISSING",
                    "An Android Activity is required to request RTC permissions",
                    missingPermissions
                )
                return
            }

            pendingStart = start
            currentActivity.requestPermissions(
                missingPermissions.toTypedArray(),
                permissionRequestCode
            )
            return
        }

        scheduleRtcStartAfterPermissions(start)
    }

    private fun scheduleRtcStartAfterPermissions(start: PendingStart) {
        mainHandler.postDelayed({
            val stillMissing = start.requiredPermissions.filter { permission ->
                appContext.checkSelfPermission(permission) != PackageManager.PERMISSION_GRANTED
            }

            if (stillMissing.isNotEmpty()) {
                val message = "Required RTC permissions were not granted: ${stillMissing.joinToString()}"
                start.result.error("RTC_PERMISSION_DENIED", message, stillMissing)
                emitRtcEvent("error", mapOf("message" to message))
                return@postDelayed
            }

            startRtcAfterPermissions(start)
        }, 250L)
    }

    private fun handleRequiredPermissions(
        call: MethodCall,
        result: MethodChannel.Result
    ) {
        val accessToken = call.argument<String>("accessToken").orEmpty()
        val rtcMode = call.argument<String>("rtcMode")?.trim()?.takeIf { it.isNotBlank() }

        try {
            result.success(RtcDashboardSession.requiredAndroidPermissions(accessToken, rtcMode))
        } catch (error: IllegalArgumentException) {
            result.error(
                "RTC_TOKEN_INVALID",
                error.message ?: "Invalid RTC access token",
                null
            )
        }
    }

    private fun handleParseToken(call: MethodCall, result: MethodChannel.Result) {
        val accessToken = call.argument<String>("accessToken").orEmpty()

        try {
            result.success(tokenInfoToMap(RtcDashboardSession.parseToken(accessToken)))
        } catch (error: IllegalArgumentException) {
            result.error(
                "RTC_TOKEN_INVALID",
                error.message ?: "Invalid RTC access token",
                null
            )
        }
    }

    private fun handleStartScreenShare(call: MethodCall, result: MethodChannel.Result) {
        val currentSession = session

        if (currentSession == null) {
            result.error("RTC_NOT_STARTED", "RTC session has not been started", null)
            return
        }

        if (pendingScreenShare != null) {
            result.error("RTC_SCREEN_SHARE_PENDING", "A screen share request is already pending", null)
            return
        }

        val currentActivity = activity

        if (currentActivity == null) {
            result.error(
                "RTC_ACTIVITY_MISSING",
                "An Android Activity is required to request screen share permission",
                null
            )
            return
        }

        val manager = currentActivity.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as? MediaProjectionManager

        if (manager == null) {
            result.error(
                "RTC_SCREEN_SHARE_UNAVAILABLE",
                "Android media projection service is unavailable",
                null
            )
            return
        }

        pendingScreenShare = PendingScreenShare(
            width = call.intArgument("width") ?: 720,
            height = call.intArgument("height") ?: 1280,
            fps = call.intArgument("fps") ?: 15,
            result = result
        )
        currentActivity.startActivityForResult(manager.createScreenCaptureIntent(), screenShareRequestCode)
    }

    private fun handleScreenShareActivityResult(resultCode: Int, data: Intent?) {
        val pending = pendingScreenShare ?: return
        pendingScreenShare = null

        if (resultCode != Activity.RESULT_OK || data == null) {
            pending.result.error(
                "RTC_SCREEN_SHARE_CANCELLED",
                "Screen share permission was cancelled",
                null
            )
            emitRtcEvent("localScreenShareStopped", mapOf("enabled" to false))
            return
        }

        val currentSession = session

        if (currentSession == null) {
            pending.result.error("RTC_NOT_STARTED", "RTC session has not been started", null)
            return
        }

        try {
            val projectionCallback = object : MediaProjection.Callback() {
                override fun onStop() {
                    emitRtcEvent("localScreenShareStopped", mapOf("enabled" to false))
                }
            }
            val started = currentSession.startScreenShare(
                mediaProjectionPermissionResultData = data,
                mediaProjectionCallback = projectionCallback,
                width = pending.width,
                height = pending.height,
                fps = pending.fps
            )
            emitRtcEvent(
                if (started) "localScreenShareStarted" else "localScreenShareRejected",
                mapOf("enabled" to started)
            )
            pending.result.success(started)
        } catch (error: Throwable) {
            val message = error.message ?: error.javaClass.simpleName
            pending.result.error("RTC_SCREEN_SHARE_FAILED", message, null)
            emitRtcEvent("error", mapOf("message" to message))
        }
    }

    private fun startRtcAfterPermissions(start: PendingStart) {
        releaseSession()
        val generation = ++sessionGeneration

        try {
            val timeout = Runnable {
                val pending = pendingStartJoin ?: return@Runnable
                if (pending.generation != generation) return@Runnable
                pendingStartJoin = null
                val message = "Timed out waiting for the RTC room to join"
                pending.start.result.error("RTC_JOIN_TIMEOUT", message, null)
                emitRtcEvent("error", mapOf("message" to message))
                releaseSession()
            }

            pendingStartJoin = PendingStartJoin(start, timeout, generation)
            mainHandler.postDelayed(timeout, startJoinTimeoutMillis)

            val nextSession = RtcDashboardSession.start(
                context = appContext,
                accessToken = start.accessToken,
                roomId = start.roomId,
                signalingUrl = start.signalingUrl,
                listener = createListener(generation),
                appId = start.appId,
                appKey = start.appKey,
                rtcMode = start.rtcMode,
                iceServers = start.iceServers
            )

            session = nextSession
            nextSession.setSpeakerphoneOn(start.speakerOn)
            localVideoViewFactory?.attachToSession(nextSession.rawSdk())
            remoteVideoViewFactory?.attachToSession(nextSession.rawSdk())
            refreshVideoRendererBindings(nextSession.rawSdk())
        } catch (error: IllegalArgumentException) {
            val message = error.message ?: "Invalid RTC start request"
            failPendingStartJoin("RTC_START_FAILED", message, generation)
            emitRtcEvent("error", mapOf("message" to message))
        } catch (error: IllegalStateException) {
            val message = error.message ?: "RTC start failed"
            failPendingStartJoin("RTC_START_FAILED", message, generation)
            emitRtcEvent("error", mapOf("message" to message))
        } catch (error: Throwable) {
            val message = error.message ?: error.javaClass.simpleName
            failPendingStartJoin("RTC_START_FAILED", message, generation)
            emitRtcEvent("error", mapOf("message" to message))
        }
    }

    private fun createListener(generation: Long): RtcDashboardSession.Listener {
        fun ifActive(block: () -> Unit) {
            if (generation == sessionGeneration) {
                block()
            }
        }

        return object : RtcDashboardSession.Listener {
            override fun onStatusChanged(status: String) {
                ifActive { emitRtcEvent("statusChanged", mapOf("status" to status)) }
            }

            override fun onConnected(roomId: String) {
                ifActive {
                    completePendingStartJoin(roomId, generation)
                    emitRtcEvent("roomJoined", mapOf("roomId" to roomId))
                    emitRtcEvent("roomReady", mapOf("roomId" to roomId, "ready" to true))
                    emitRtcEvent("connected", mapOf("roomId" to roomId))
                }
            }

            override fun onDisconnected(reason: String) {
                ifActive {
                    failPendingStartJoin(
                        code = "RTC_DISCONNECTED",
                        message = reason.ifBlank { "RTC disconnected before the room joined" },
                        generation = generation
                    )
                    emitRtcEvent("disconnected", mapOf("reason" to reason))
                    emitRtcEvent("roomLeft", mapOf("reason" to reason, "ready" to false))
                }
            }

            override fun onParticipantCountChanged(count: Int) {
                ifActive { emitRtcEvent("participantCountChanged", mapOf("count" to count)) }
            }

            override fun onPeerJoined(peerId: String) {
                ifActive { emitRtcEvent("peerJoined", mapOf("peerId" to peerId)) }
            }

            override fun onPeerLeft(peerId: String) {
                ifActive { emitRtcEvent("peerLeft", mapOf("peerId" to peerId, "reason" to "left")) }
            }

            override fun onParticipantJoined(peerId: String) {
                ifActive { emitRtcEvent("participantJoined", mapOf("peerId" to peerId)) }
            }

            override fun onParticipantLeft(peerId: String, reason: String) {
                ifActive {
                    emitRtcEvent(
                        "participantLeft",
                        mapOf("peerId" to peerId, "reason" to reason)
                    )
                }
            }

            override fun onParticipantUpdated(peerId: String, micEnabled: Boolean, cameraEnabled: Boolean) {
                ifActive {
                    emitRtcEvent(
                        "participantUpdated",
                        mapOf(
                            "peerId" to peerId,
                            "micEnabled" to micEnabled,
                            "cameraEnabled" to cameraEnabled
                        )
                    )
                }
            }

            override fun onRemoteStream(peerId: String, stream: MediaStream) {
                ifActive { emitRtcEvent("remoteStream", mapOf("peerId" to peerId)) }
            }

            override fun onRemoteAudioTrack(peerId: String) {
                ifActive { emitRtcEvent("remoteAudioTrack", mapOf("peerId" to peerId, "enabled" to true)) }
            }

            override fun onRemoteVideoTrack(peerId: String) {
                ifActive {
                    emitRtcEvent("remoteVideoTrack", mapOf("peerId" to peerId, "enabled" to true))
                    emitRtcEvent("remoteStream", mapOf("peerId" to peerId, "video" to true))
                }
            }

            override fun onLocalAudioMuted(muted: Boolean) {
                ifActive { emitRtcEvent("localAudioMuted", mapOf("muted" to muted)) }
            }

            override fun onLocalVideoEnabled(enabled: Boolean) {
                ifActive { emitRtcEvent("localVideoEnabled", mapOf("enabled" to enabled)) }
            }

            override fun onSpeakerphoneChanged(enabled: Boolean) {
                ifActive { emitRtcEvent("speakerphoneChanged", mapOf("enabled" to enabled)) }
            }

            override fun onCameraSwitched(isFrontCamera: Boolean) {
                ifActive {
                    emitRtcEvent(
                        "cameraSwitched",
                        mapOf("isFrontCamera" to isFrontCamera)
                    )
                }
            }

            override fun onNoiseCancellationChanged(enabled: Boolean) {
                ifActive { emitRtcEvent("noiseCancellationChanged", mapOf("enabled" to enabled)) }
            }

            override fun onYoutubeStateChanged(state: JSONObject) {
                ifActive { emitRtcEvent("youtubeStateChanged", jsonObjectToMap(state)) }
            }

            override fun onYoutubeError(message: String) {
                ifActive { emitRtcEvent("youtubeError", mapOf("message" to message)) }
            }

            override fun onLivePkStateChanged(state: JSONObject) {
                ifActive { emitRtcEvent("livePkStateChanged", jsonObjectToMap(state)) }
            }

            override fun onScreenShareStateChanged(peerId: String, enabled: Boolean) {
                ifActive {
                    emitRtcEvent(
                        "screenShareStateChanged",
                        mapOf("peerId" to peerId, "enabled" to enabled)
                    )
                }
            }

            override fun onLocalScreenShareStarted() {
                ifActive { emitRtcEvent("localScreenShareStarted", mapOf("enabled" to true)) }
            }

            override fun onLocalScreenShareStopped() {
                ifActive { emitRtcEvent("localScreenShareStopped", mapOf("enabled" to false)) }
            }

            override fun onVideoEffectsChanged(peerId: String, effects: JSONObject) {
                ifActive {
                    emitRtcEvent(
                        "videoEffectsChanged",
                        mapOf("peerId" to peerId, "effects" to jsonObjectToMap(effects))
                    )
                }
            }

            override fun onLocalVideoEffectsChanged(effects: JSONObject) {
                ifActive { emitRtcEvent("localVideoEffectsChanged", mapOf("effects" to jsonObjectToMap(effects))) }
            }

            override fun onFaceDetectionResult(peerId: String, result: JSONObject) {
                ifActive {
                    emitRtcEvent(
                        "faceDetectionResult",
                        mapOf("peerId" to peerId, "result" to jsonObjectToMap(result))
                    )
                }
            }

            override fun onLocalFaceDetectionResult(result: JSONObject) {
                ifActive { emitRtcEvent("localFaceDetectionResult", mapOf("result" to jsonObjectToMap(result))) }
            }

            override fun onVoiceEffectsChanged(peerId: String, effects: JSONObject) {
                ifActive {
                    emitRtcEvent(
                        "voiceEffectsChanged",
                        mapOf("peerId" to peerId, "effects" to jsonObjectToMap(effects))
                    )
                }
            }

            override fun onLocalVoiceEffectsChanged(effects: JSONObject) {
                ifActive { emitRtcEvent("localVoiceEffectsChanged", mapOf("effects" to jsonObjectToMap(effects))) }
            }

            override fun onMessageHistory(event: JSONObject) {
                ifActive { emitRtcEvent("messageHistory", jsonObjectToMap(event)) }
            }

            override fun onMessageReceived(message: JSONObject) {
                ifActive { emitRtcEvent("messageReceived", mapOf("message" to jsonObjectToMap(message))) }
            }

            override fun onMessageUpdated(message: JSONObject) {
                ifActive { emitRtcEvent("messageUpdated", mapOf("message" to jsonObjectToMap(message))) }
            }

            override fun onMessageBlocked(event: JSONObject) {
                ifActive { emitRtcEvent("messageBlocked", jsonObjectToMap(event)) }
            }

            override fun onMessageError(event: JSONObject) {
                ifActive { emitRtcEvent("messageError", jsonObjectToMap(event)) }
            }

            override fun onCommentReceived(comment: JSONObject) {
                ifActive { emitRtcEvent("commentReceived", mapOf("comment" to jsonObjectToMap(comment))) }
            }

            override fun onCommentCleaned(event: JSONObject) {
                ifActive { emitRtcEvent("commentCleaned", jsonObjectToMap(event)) }
            }

            override fun onGiftHistory(event: JSONObject) {
                ifActive { emitRtcEvent("giftHistory", jsonObjectToMap(event)) }
            }

            override fun onGiftReceived(gift: JSONObject) {
                ifActive { emitRtcEvent("giftReceived", mapOf("gift" to jsonObjectToMap(gift))) }
            }

            override fun onRoomUpdated(room: JSONObject) {
                ifActive { emitRtcEvent("roomUpdated", mapOf("room" to jsonObjectToMap(room))) }
            }

            override fun onRoomEntryNotification(event: JSONObject) {
                ifActive { emitRtcEvent("roomEntryNotification", jsonObjectToMap(event)) }
            }

            override fun onRoomKicked(event: JSONObject) {
                ifActive { emitRtcEvent("roomKicked", jsonObjectToMap(event)) }
            }

            override fun onRoomKickHistory(event: JSONObject) {
                ifActive { emitRtcEvent("roomKickHistory", jsonObjectToMap(event)) }
            }

            override fun onRoomLiked(event: JSONObject) {
                ifActive { emitRtcEvent("roomLiked", jsonObjectToMap(event)) }
            }

            override fun onRoomShared(event: JSONObject) {
                ifActive { emitRtcEvent("roomShared", jsonObjectToMap(event)) }
            }

            override fun onParticipantMicMuted(event: JSONObject) {
                ifActive { emitRtcEvent("participantMicMuted", jsonObjectToMap(event)) }
            }

            override fun onChatBanStateChanged(event: JSONObject) {
                ifActive { emitRtcEvent("chatBanStateChanged", jsonObjectToMap(event)) }
            }

            override fun onChatBanHistory(event: JSONObject) {
                ifActive { emitRtcEvent("chatBanHistory", jsonObjectToMap(event)) }
            }

            override fun onUserBlockUpdated(event: JSONObject) {
                ifActive { emitRtcEvent("userBlockUpdated", jsonObjectToMap(event)) }
            }

            override fun onSecurityChecked(result: JSONObject) {
                ifActive { emitRtcEvent("securityChecked", jsonObjectToMap(result)) }
            }

            override fun onSecurityIncident(incident: JSONObject) {
                ifActive { emitRtcEvent("securityIncident", jsonObjectToMap(incident)) }
            }

            override fun onConnectionStateChanged(state: PeerConnection.PeerConnectionState) {
                ifActive { emitRtcEvent("connectionStateChanged", mapOf("state" to state.name)) }
            }

            override fun onRtcConnectionIndicatorChanged(indicator: RtcServiceSdk.ConnectionIndicator) {
                ifActive { emitRtcEvent("rtcConnectionIndicatorChanged", mapOf("indicator" to indicator.name)) }
            }

            override fun onRoomError(message: String) {
                ifActive {
                    failPendingStartJoin(
                        code = "RTC_JOIN_FAILED",
                        message = message.ifBlank { "RTC room join failed" },
                        generation = generation
                    )
                    emitRtcEvent("roomError", mapOf("message" to message))
                    emitRtcEvent("error", mapOf("message" to message))
                }
            }

            override fun onError(message: String) {
                ifActive {
                    failPendingStartJoin(
                        code = "RTC_JOIN_FAILED",
                        message = message.ifBlank { "RTC room join failed" },
                        generation = generation
                    )
                    emitRtcEvent("error", mapOf("message" to message))
                }
            }
        }
    }

    private fun withSession(
        result: MethodChannel.Result,
        block: RtcDashboardSession.() -> Unit
    ) {
        val currentSession = session

        if (currentSession == null) {
            result.error("RTC_NOT_STARTED", "RTC session has not been started", null)
            return
        }

        try {
            currentSession.block()
        } catch (error: IllegalArgumentException) {
            val message = error.message ?: "Invalid RTC SDK call"
            result.error("RTC_CALL_INVALID", message, null)
            emitRtcEvent("error", mapOf("message" to message))
        } catch (error: IllegalStateException) {
            val message = error.message ?: "RTC SDK call failed"
            result.error("RTC_CALL_FAILED", message, null)
            emitRtcEvent("error", mapOf("message" to message))
        } catch (error: Throwable) {
            val message = error.message ?: error.javaClass.simpleName
            result.error("RTC_CALL_FAILED", message, null)
            emitRtcEvent("error", mapOf("message" to message))
        }
    }

    private fun releaseSession(releasePlatformRenderers: Boolean = false) {
        sessionGeneration += 1
        val currentSession = session
        session = null
        failPendingStartJoin(
            code = "RTC_START_CANCELLED",
            message = "RTC session was released before the room joined"
        )
        localVideoViewFactory?.detachFromSession(releaseRenderer = releasePlatformRenderers)
        remoteVideoViewFactory?.detachFromSession(releaseRenderer = releasePlatformRenderers)
        pendingScreenShare = null
        currentSession?.release()
    }

    private fun refreshVideoRendererBindings(sdk: RtcServiceSdk? = session?.rawSdk()) {
        localVideoViewFactory?.rebindToSession(sdk)
        remoteVideoViewFactory?.rebindToSession(sdk)
    }

    private fun completePendingStartJoin(joinedRoomId: String, generation: Long) {
        if (Looper.myLooper() != Looper.getMainLooper()) {
            mainHandler.post { completePendingStartJoin(joinedRoomId, generation) }
            return
        }

        val pending = pendingStartJoin ?: return
        if (pending.generation != generation) return
        pendingStartJoin = null
        mainHandler.removeCallbacks(pending.timeout)

        val start = pending.start
        start.result.success(
            mapOf(
                "started" to true,
                "appId" to (start.appId ?: start.tokenInfo.appId ?: ""),
                "appKey" to (start.appKey ?: start.tokenInfo.appKey ?: ""),
                "roomId" to joinedRoomId.ifBlank { start.roomId ?: start.tokenInfo.roomId ?: "" },
                "rtcMode" to (start.rtcMode ?: start.tokenInfo.rtcMode ?: ""),
                "signalingUrl" to start.signalingUrl
            )
        )
    }

    private fun failPendingStartJoin(code: String, message: String, generation: Long? = null) {
        if (Looper.myLooper() != Looper.getMainLooper()) {
            mainHandler.post { failPendingStartJoin(code, message, generation) }
            return
        }

        val pending = pendingStartJoin ?: return
        if (generation != null && pending.generation != generation) return
        pendingStartJoin = null
        mainHandler.removeCallbacks(pending.timeout)
        pending.start.result.error(code, message, null)
    }

    private fun detachActivity() {
        activityBinding?.removeRequestPermissionsResultListener(this)
        activityBinding?.removeActivityResultListener(this)
        pendingScreenShare?.result?.error(
            "RTC_SCREEN_SHARE_CANCELLED",
            "Screen share request was cancelled because the Activity detached",
            null
        )
        pendingScreenShare = null
        activityBinding = null
        activity = null
    }

    private fun emitRtcEvent(event: String, payload: Map<String, Any?> = emptyMap()) {
        val data = mutableMapOf<String, Any?>("event" to event)
        data.putAll(payload)

        mainHandler.post {
            if (::channel.isInitialized) {
                channel.invokeMethod("onRtcEvent", data)
            }
        }
    }

    private fun MethodCall.argumentValue(name: String): Any? {
        return (arguments as? Map<*, *>)?.get(name)
    }

    private fun MethodCall.doubleArgument(name: String): Double? {
        return when (val value = argumentValue(name)) {
            is Number -> value.toDouble()
            is String -> value.toDoubleOrNull()
            else -> null
        }
    }

    private fun MethodCall.intArgument(name: String): Int? {
        return when (val value = argumentValue(name)) {
            is Number -> value.toInt()
            is String -> value.toIntOrNull()
            else -> null
        }
    }

    private fun MethodCall.messageText(): String {
        return argument<String>("text")
            ?: argument<String>("message")
            ?: argument<String>("content")
            ?: argument<String>("caption")
            ?: ""
    }

    private fun MethodCall.mediaUrl(): String {
        return argument<String>("mediaUrl")
            ?: argument<String>("media_url")
            ?: argument<String>("url")
            ?: ""
    }

    private fun MethodCall.messageId(): String {
        return argument<String>("messageId")
            ?: argument<String>("message_id")
            ?: argument<String>("id")
            ?: ""
    }

    private fun MethodCall.replyToMessageId(): String? {
        return argument<String>("replyToMessageId")
            ?: argument<String>("reply_to_message_id")
            ?: argument<String>("replyId")
            ?: argument<String>("reply_id")
            ?: argument<String>("parentMessageId")
            ?: argument<String>("parent_message_id")
    }

    private fun MethodCall.firstString(vararg names: String): String? {
        return names.firstNotNullOfOrNull { name ->
            argument<String>(name)?.trim()?.takeIf { it.isNotBlank() }
        }
    }

    private fun MethodCall.requiredString(vararg names: String): String {
        return firstString(*names).orEmpty()
    }

    private fun MethodCall.booleanArgument(name: String, defaultValue: Boolean): Boolean {
        return argument<Boolean>(name) ?: defaultValue
    }

    private fun MethodCall.durationSeconds(): Int {
        return intArgument("durationSeconds") ?: intArgument("duration_seconds") ?: 0
    }

    private fun MethodCall.historyId(): String {
        return requiredString("historyId", "history_id", "id")
    }

    private fun MethodCall.targetUserId(): String? {
        return firstString("targetUserId", "target_user_id")
    }

    private fun MethodCall.targetSocketId(): String? {
        return firstString("targetSocketId", "target_socket_id")
    }

    private fun MethodCall.blockedUserId(): String {
        return requiredString("blockedUserId", "blocked_user_id", "targetUserId", "target_user_id")
    }

    private fun MethodCall.metadataJson(): JSONObject {
        return mapToJsonObject(argumentValue("metadata"))
    }

    private fun MethodCall.updatesJson(): JSONObject {
        return mapToJsonObject(argumentValue("updates") ?: arguments)
    }

    private fun jsonArrayFromAny(raw: Any?): JSONArray {
        return when (raw) {
            null -> JSONArray()
            is JSONArray -> raw
            is Iterable<*> -> JSONArray().also { array ->
                raw.forEach { array.put(toJsonValue(it)) }
            }
            is Array<*> -> JSONArray().also { array ->
                raw.forEach { array.put(toJsonValue(it)) }
            }
            is String -> raw.takeIf { it.isNotBlank() }?.let { JSONArray().put(it) } ?: JSONArray()
            else -> JSONArray().put(toJsonValue(raw))
        }
    }

    private fun mapToJsonObject(raw: Any?): JSONObject {
        val json = JSONObject()
        val map = raw as? Map<*, *> ?: return json

        map.forEach { (key, value) ->
            key?.toString()?.let { json.put(it, toJsonValue(value)) }
        }

        return json
    }

    private fun toJsonValue(value: Any?): Any? {
        return when (value) {
            null -> JSONObject.NULL
            is Map<*, *> -> mapToJsonObject(value)
            is Iterable<*> -> {
                val array = JSONArray()
                value.forEach { array.put(toJsonValue(it)) }
                array
            }
            is Array<*> -> {
                val array = JSONArray()
                value.forEach { array.put(toJsonValue(it)) }
                array
            }
            else -> value
        }
    }

    private fun jsonObjectToMap(json: JSONObject): Map<String, Any?> {
        val map = mutableMapOf<String, Any?>()
        val keys = json.keys()

        while (keys.hasNext()) {
            val key = keys.next()
            map[key] = fromJsonValue(json.opt(key))
        }

        return map
    }

    private fun jsonArrayToList(array: JSONArray): List<Any?> {
        return List(array.length()) { index ->
            fromJsonValue(array.opt(index))
        }
    }

    private fun fromJsonValue(value: Any?): Any? {
        return when (value) {
            null, JSONObject.NULL -> null
            is JSONObject -> jsonObjectToMap(value)
            is JSONArray -> jsonArrayToList(value)
            else -> value
        }
    }

    private fun requiredPermissionsForMode(rtcMode: String?): List<String> {
        val normalizedMode = normalizeRtcModeAlias(rtcMode)
        val permissions = mutableListOf(Manifest.permission.RECORD_AUDIO)

        if (requiresCameraPermission(normalizedMode)) {
            permissions.add(Manifest.permission.CAMERA)
        }

        return permissions.distinct()
    }

    private fun requiresCameraPermission(normalizedRtcMode: String): Boolean {
        return normalizedRtcMode.contains("video") ||
            normalizedRtcMode.contains("live") ||
            normalizedRtcMode.contains("screen") ||
            normalizedRtcMode == "live_pk"
    }

    private fun normalizeRtcModeAlias(rtcMode: String?): String {
        return when (val normalized = rtcMode.orEmpty().trim().lowercase(Locale.US).replace("-", "_")) {
            "audio",
            "audio_room",
            "normal_audio",
            "normal_audio_room",
            "voice_room",
            "music",
            "music_room" -> "voice"
            "one_to_one_audio",
            "one_to_one_audio_room",
            "one_to_one_voice_room" -> "voice_call"
            "one_to_one_video",
            "one_to_one_video_call",
            "one_to_one_video_room" -> "video_call"
            "group_audio",
            "group_audio_room",
            "group_voice_room",
            "group_voice_chat" -> "group_voice"
            "group_video_room",
            "group_video_chat" -> "group_video"
            "youtube_room",
            "youtube_audio",
            "youtube_audio_room",
            "youtube_music",
            "youtube_music_room",
            "youtube_voice",
            "youtube_voice_room",
            "voice_youtube_room",
            "voice_room_with_youtube",
            "youtube_watch_party",
            "shared_youtube_voice_room" -> "youtube"
            "pk_live",
            "live_video_pk" -> "live_pk"
            "solo_live" -> "solo_video_live"
            else -> normalized
        }
    }

    private fun tokenInfoToMap(
        tokenInfo: com.rtcone.sdk.RtcServiceSdk.AccessTokenInfo
    ): Map<String, Any?> {
        return mapOf(
            "appId" to tokenInfo.appId,
            "appKey" to tokenInfo.appKey,
            "roomId" to tokenInfo.roomId,
            "userId" to tokenInfo.userId,
            "externalUserId" to tokenInfo.externalUserId,
            "role" to tokenInfo.role,
            "rtcMode" to tokenInfo.rtcMode,
            "permissions" to tokenInfo.permissions,
            "issuedAtEpochSeconds" to tokenInfo.issuedAtEpochSeconds,
            "expiresAtEpochSeconds" to tokenInfo.expiresAtEpochSeconds,
            "issuer" to tokenInfo.issuer,
            "subject" to tokenInfo.subject,
            "tokenId" to tokenInfo.tokenId,
            "isExpired" to tokenInfo.isExpired()
        )
    }

    private fun parseIceServers(raw: Any?): List<PeerConnection.IceServer>? {
        val entries = raw as? Iterable<*> ?: return null
        val servers = mutableListOf<PeerConnection.IceServer>()

        entries.forEach { entry ->
            val map = entry as? Map<*, *> ?: return@forEach
            val urls = when (val value = map["urls"] ?: map["url"]) {
                is Iterable<*> -> value.mapNotNull { it?.toString()?.trim()?.takeIf(String::isNotBlank) }
                is Array<*> -> value.mapNotNull { it?.toString()?.trim()?.takeIf(String::isNotBlank) }
                null -> emptyList()
                else -> listOfNotNull(value.toString().trim().takeIf(String::isNotBlank))
            }
            val username = (map["username"] ?: map["user"])?.toString()?.trim().orEmpty()
            val credential = (
                map["credential"] ?:
                    map["password"] ?:
                    map["credentialPassword"]
                )?.toString()?.trim().orEmpty()

            urls.forEach { url ->
                val builder = PeerConnection.IceServer.builder(url)
                if (username.isNotBlank()) builder.setUsername(username)
                if (credential.isNotBlank()) builder.setPassword(credential)
                servers.add(builder.createIceServer())
            }
        }

        return servers.takeIf { it.isNotEmpty() }
    }

    private data class PendingStart(
        val accessToken: String,
        val appId: String?,
        val appKey: String?,
        val roomId: String?,
        val rtcMode: String?,
        val signalingUrl: String,
        val speakerOn: Boolean,
        val iceServers: List<PeerConnection.IceServer>?,
        val tokenInfo: com.rtcone.sdk.RtcServiceSdk.AccessTokenInfo,
        val requiredPermissions: List<String>,
        val result: MethodChannel.Result
    )

    private data class PendingStartJoin(
        val start: PendingStart,
        val timeout: Runnable,
        val generation: Long
    )

    private data class PendingScreenShare(
        val width: Int,
        val height: Int,
        val fps: Int,
        val result: MethodChannel.Result
    )
}

private fun RtcDashboardSession.Companion.rawDefaultSignalingUrl(): String {
    return com.rtcone.sdk.RtcServiceSdk.DEFAULT_SIGNALING_URL
}

private class RtcLocalVideoViewFactory(
    private val sdkProvider: () -> RtcServiceSdk?
) : PlatformViewFactory(StandardMessageCodec.INSTANCE) {
    private val activeViews = mutableSetOf<RtcLocalVideoPlatformView>()

    override fun create(context: Context, viewId: Int, args: Any?): PlatformView {
        val creationParams = args as? Map<*, *>
        return RtcLocalVideoPlatformView(
            context = context,
            creationParams = creationParams,
            onDispose = { activeViews.remove(it) }
        ).also { view ->
            activeViews.add(view)
            view.attachTo(sdkProvider())
        }
    }

    fun attachToSession(sdk: RtcServiceSdk?) {
        activeViews.toList().forEach { view -> view.attachTo(sdk) }
    }

    fun rebindToSession(sdk: RtcServiceSdk?) {
        activeViews.toList().forEach { view -> view.rebindTo(sdk) }
    }

    fun detachFromSession(releaseRenderer: Boolean) {
        activeViews.toList().forEach { view ->
            view.detachFromSdk(releaseRenderer = releaseRenderer)
        }
    }
}

private class RtcRemoteVideoViewFactory(
    private val sdkProvider: () -> RtcServiceSdk?
) : PlatformViewFactory(StandardMessageCodec.INSTANCE) {
    private val activeViews = mutableSetOf<RtcRemoteVideoPlatformView>()

    override fun create(context: Context, viewId: Int, args: Any?): PlatformView {
        val creationParams = args as? Map<*, *>
        return RtcRemoteVideoPlatformView(
            context = context,
            creationParams = creationParams,
            onDispose = { activeViews.remove(it) }
        ).also { view ->
            activeViews.add(view)
            view.attachTo(sdkProvider())
        }
    }

    fun attachToSession(sdk: RtcServiceSdk?) {
        activeViews.toList().forEach { view -> view.attachTo(sdk) }
    }

    fun rebindToSession(sdk: RtcServiceSdk?) {
        activeViews.toList().forEach { view -> view.rebindTo(sdk) }
    }

    fun detachFromSession(releaseRenderer: Boolean) {
        activeViews.toList().forEach { view ->
            view.detachFromSdk(releaseRenderer = releaseRenderer)
        }
    }
}

private class RtcLocalVideoPlatformView(
    context: Context,
    creationParams: Map<*, *>?,
    private val onDispose: (RtcLocalVideoPlatformView) -> Unit
) : PlatformView {
    private val renderer = RtcSurfaceVideoRenderer(
        context = context,
        mirror = creationParams.booleanParam("mirror", defaultValue = true),
        fit = creationParams.stringParam("fit", defaultValue = "cover")
    )
    private var attachedSdk: RtcServiceSdk? = null
    private var rendererInitialized = false
    private var disposed = false

    override fun getView(): View = renderer

    fun attachTo(sdk: RtcServiceSdk?) {
        if (disposed) return
        if (attachedSdk === sdk) return

        detachFromSdk(releaseRenderer = false)
        val nextSdk = sdk ?: return

        nextSdk.attachLocalRenderer(renderer, !rendererInitialized)
        attachedSdk = nextSdk
        rendererInitialized = true
    }

    fun rebindTo(sdk: RtcServiceSdk?) {
        attachTo(sdk)
        val currentSdk = attachedSdk ?: return
        currentSdk.detachLocalVideoSink(renderer)
        currentSdk.attachLocalVideoSink(renderer)
    }

    fun detachFromSdk(releaseRenderer: Boolean = false) {
        val currentSdk = attachedSdk

        if (currentSdk != null) {
            currentSdk.detachLocalRenderer(renderer, releaseRenderer)
        } else if (releaseRenderer && rendererInitialized) {
            try {
                renderer.release()
            } catch (_: Throwable) {
            }
        }

        if (releaseRenderer) {
            rendererInitialized = false
        }
        attachedSdk = null
    }

    override fun dispose() {
        if (disposed) return
        disposed = true
        detachFromSdk(releaseRenderer = true)
        onDispose(this)
    }
}

private class RtcRemoteVideoPlatformView(
    context: Context,
    creationParams: Map<*, *>?,
    private val onDispose: (RtcRemoteVideoPlatformView) -> Unit
) : PlatformView {
    private val renderer = RtcSurfaceVideoRenderer(
        context = context,
        mirror = creationParams.booleanParam("mirror", defaultValue = false),
        fit = creationParams.stringParam("fit", defaultValue = "cover")
    )
    private var attachedSdk: RtcServiceSdk? = null
    private var rendererInitialized = false
    private var disposed = false

    override fun getView(): View = renderer

    fun attachTo(sdk: RtcServiceSdk?) {
        if (disposed) return
        if (attachedSdk === sdk) return

        detachFromSdk(releaseRenderer = false)
        val nextSdk = sdk ?: return

        nextSdk.attachRemoteRenderer(renderer, !rendererInitialized)
        attachedSdk = nextSdk
        rendererInitialized = true
    }

    fun rebindTo(sdk: RtcServiceSdk?) {
        attachTo(sdk)
        val currentSdk = attachedSdk ?: return
        currentSdk.detachRemoteVideoSink(renderer)
        currentSdk.attachRemoteVideoSink(renderer)
    }

    fun detachFromSdk(releaseRenderer: Boolean = false) {
        val currentSdk = attachedSdk

        if (currentSdk != null) {
            currentSdk.detachRemoteRenderer(renderer, releaseRenderer)
        } else if (releaseRenderer && rendererInitialized) {
            try {
                renderer.release()
            } catch (_: Throwable) {
            }
        }

        if (releaseRenderer) {
            rendererInitialized = false
        }
        attachedSdk = null
    }

    override fun dispose() {
        if (disposed) return
        disposed = true
        detachFromSdk(releaseRenderer = true)
        onDispose(this)
    }
}

private class RtcSurfaceVideoRenderer(
    context: Context,
    mirror: Boolean,
    fit: String
) : SurfaceViewRenderer(context) {
    init {
        setMirror(mirror)
        setEnableHardwareScaler(true)
        setScalingType(
            when (fit.lowercase(Locale.US)) {
                "contain" -> RendererCommon.ScalingType.SCALE_ASPECT_FIT
                else -> RendererCommon.ScalingType.SCALE_ASPECT_FILL
            }
        )
        holder.setFormat(android.graphics.PixelFormat.OPAQUE)
        if (mirror) {
            setZOrderMediaOverlay(true)
        }
    }
}

private fun Map<*, *>?.booleanParam(name: String, defaultValue: Boolean): Boolean {
    val value = this?.get(name) ?: return defaultValue
    return when (value) {
        is Boolean -> value
        is String -> value.toBooleanStrictOrNull() ?: defaultValue
        else -> defaultValue
    }
}

private fun Map<*, *>?.stringParam(name: String, defaultValue: String): String {
    return this?.get(name)?.toString()?.takeIf { it.isNotBlank() } ?: defaultValue
}
