package com.rtcone.sdk

import android.content.Context
import android.content.Intent
import android.media.projection.MediaProjection
import org.json.JSONArray
import org.json.JSONObject
import org.webrtc.MediaStream
import org.webrtc.PeerConnection
import org.webrtc.VideoCapturer

class RtcDashboardSession private constructor(
    private val sdk: RtcServiceSdk
) {
    interface Listener {
        fun onStatusChanged(status: String) {}
        fun onConnected(roomId: String) {}
        fun onDisconnected(reason: String) {}
        fun onParticipantCountChanged(count: Int) {}
        fun onPeerJoined(peerId: String) {}
        fun onPeerLeft(peerId: String) {}
        fun onParticipantJoined(peerId: String) {}
        fun onParticipantLeft(peerId: String, reason: String) {}
        fun onParticipantUpdated(peerId: String, micEnabled: Boolean, cameraEnabled: Boolean) {}
        fun onRemoteStream(peerId: String, stream: MediaStream) {}
        fun onRemoteAudioTrack(peerId: String) {}
        fun onRemoteVideoTrack(peerId: String) {}
        fun onLocalAudioMuted(muted: Boolean) {}
        fun onLocalVideoEnabled(enabled: Boolean) {}
        fun onSpeakerphoneChanged(enabled: Boolean) {}
        fun onCameraSwitched(isFrontCamera: Boolean) {}
        fun onNoiseCancellationChanged(enabled: Boolean) {}
        fun onYoutubeStateChanged(state: JSONObject) {}
        fun onYoutubeError(message: String) {}
        fun onLivePkStateChanged(state: JSONObject) {}
        fun onScreenShareStateChanged(peerId: String, enabled: Boolean) {}
        fun onLocalScreenShareStarted() {}
        fun onLocalScreenShareStopped() {}
        fun onVideoEffectsChanged(peerId: String, effects: JSONObject) {}
        fun onLocalVideoEffectsChanged(effects: JSONObject) {}
        fun onFaceDetectionResult(peerId: String, result: JSONObject) {}
        fun onLocalFaceDetectionResult(result: JSONObject) {}
        fun onVoiceEffectsChanged(peerId: String, effects: JSONObject) {}
        fun onLocalVoiceEffectsChanged(effects: JSONObject) {}
        fun onMessageHistory(event: JSONObject) {}
        fun onMessageReceived(message: JSONObject) {}
        fun onMessageUpdated(message: JSONObject) {}
        fun onMessageBlocked(event: JSONObject) {}
        fun onMessageError(event: JSONObject) {}
        fun onCommentReceived(comment: JSONObject) {}
        fun onCommentCleaned(event: JSONObject) {}
        fun onGiftHistory(event: JSONObject) {}
        fun onGiftReceived(gift: JSONObject) {}
        fun onRoomUpdated(room: JSONObject) {}
        fun onRoomEntryNotification(event: JSONObject) {}
        fun onRoomKicked(event: JSONObject) {}
        fun onRoomKickHistory(event: JSONObject) {}
        fun onRoomLiked(event: JSONObject) {}
        fun onRoomShared(event: JSONObject) {}
        fun onParticipantMicMuted(event: JSONObject) {}
        fun onChatBanStateChanged(event: JSONObject) {}
        fun onChatBanHistory(event: JSONObject) {}
        fun onUserBlockUpdated(event: JSONObject) {}
        fun onSecurityChecked(result: JSONObject) {}
        fun onSecurityIncident(incident: JSONObject) {}
        fun onConnectionStateChanged(state: PeerConnection.PeerConnectionState) {}
        fun onRtcConnectionIndicatorChanged(indicator: RtcServiceSdk.ConnectionIndicator) {}
        fun onRoomError(message: String) {
            onError(message)
        }
        fun onError(message: String) {}
    }

    fun leaveRoom() {
        sdk.leaveRoom()
    }

    fun release() {
        sdk.release()
    }

    fun muteLocalAudio(muted: Boolean) {
        sdk.muteLocalAudio(muted)
    }

    fun setSpeakerphoneOn(enabled: Boolean) {
        sdk.setSpeakerphoneOn(enabled)
    }

    fun setLocalVideoEnabled(enabled: Boolean) {
        sdk.setLocalVideoEnabled(enabled)
    }

    fun switchCamera(): Boolean {
        return sdk.switchCamera()
    }

    fun setNoiseCancellationEnabled(enabled: Boolean): Boolean {
        return sdk.setNoiseCancellationEnabled(enabled)
    }

    fun isNoiseCancellationEnabled(): Boolean {
        return sdk.isNoiseCancellationEnabled()
    }

    fun enableNoiseCancellation(): Boolean {
        return sdk.enableNoiseCancellation()
    }

    fun disableNoiseCancellation(): Boolean {
        return sdk.disableNoiseCancellation()
    }

    fun toggleNoiseCancellation(): Boolean {
        return sdk.toggleNoiseCancellation()
    }

    fun setVideoEffects(effects: JSONObject) {
        sdk.setVideoEffects(effects)
    }

    fun setVideoEffects(effects: RtcServiceSdk.VideoEffects) {
        sdk.setVideoEffects(effects)
    }

    fun setVideoFilter(filter: String) {
        sdk.setVideoFilter(filter)
    }

    fun setAiFilter(aiFilter: String) {
        sdk.setAiFilter(aiFilter)
    }

    fun setSticker(sticker: String) {
        sdk.setSticker(sticker)
    }

    fun setSticker(sticker: String, intensity: Int) {
        sdk.setSticker(sticker, intensity)
    }

    fun setFaceDetectEnabled(enabled: Boolean) {
        sdk.setFaceDetectEnabled(enabled)
    }

    fun setFaceDetectionOptions(
        enabled: Boolean = true,
        landmarksEnabled: Boolean = true,
        contourEnabled: Boolean = false,
        minConfidence: Double = 0.65,
        maxFaces: Int = 1
    ) {
        sdk.setFaceDetectionOptions(
            enabled = enabled,
            landmarksEnabled = landmarksEnabled,
            contourEnabled = contourEnabled,
            minConfidence = minConfidence,
            maxFaces = maxFaces
        )
    }

    fun setBeautyEnabled(enabled: Boolean, beautyLevel: Int = if (enabled) 65 else 0) {
        sdk.setBeautyEnabled(enabled, beautyLevel)
    }

    fun setBeautyLevels(
        beautyLevel: Int = 65,
        smoothingLevel: Int = 55,
        whiteningLevel: Int = 35,
        eyeLevel: Int = 20,
        faceSlimLevel: Int = 20
    ) {
        sdk.setBeautyLevels(
            beautyLevel = beautyLevel,
            smoothingLevel = smoothingLevel,
            whiteningLevel = whiteningLevel,
            eyeLevel = eyeLevel,
            faceSlimLevel = faceSlimLevel
        )
    }

    fun setBeautyMakeup(makeup: JSONObject) {
        sdk.setBeautyMakeup(makeup)
    }

    fun setBeautyMakeup(
        lipstick: String = "",
        blush: String = "",
        eyeliner: String = "",
        eyeshadow: String = "",
        eyebrow: String = "",
        contour: String = "",
        intensity: Int = 100
    ) {
        sdk.setBeautyMakeup(
            lipstick = lipstick,
            blush = blush,
            eyeliner = eyeliner,
            eyeshadow = eyeshadow,
            eyebrow = eyebrow,
            contour = contour,
            intensity = intensity
        )
    }

    fun applyLiveBeautyPreset(preset: String = "natural") {
        sdk.applyLiveBeautyPreset(preset)
    }

    fun applyVideoEffectPreset(preset: String = "natural") {
        sdk.applyVideoEffectPreset(preset)
    }

    fun getVideoEffectCatalog(): JSONObject {
        return sdk.getVideoEffectCatalog()
    }

    fun reportFaceDetectionResult(result: JSONObject, broadcast: Boolean = false) {
        sdk.reportFaceDetectionResult(result, broadcast)
    }

    fun clearVideoEffects() {
        sdk.clearVideoEffects()
    }

    fun getVideoEffects(): JSONObject {
        return sdk.getVideoEffects()
    }

    fun setScreenShareEnabled(enabled: Boolean) {
        sdk.setScreenShareEnabled(enabled)
    }

    fun startScreenShare(
        mediaProjectionPermissionResultData: Intent,
        mediaProjectionCallback: MediaProjection.Callback,
        width: Int = 640,
        height: Int = 480,
        fps: Int = 15
    ): Boolean {
        return sdk.startScreenShare(
            mediaProjectionPermissionResultData = mediaProjectionPermissionResultData,
            mediaProjectionCallback = mediaProjectionCallback,
            width = width,
            height = height,
            fps = fps
        )
    }

    fun startScreenShare(
        screenCapturer: VideoCapturer,
        width: Int = 640,
        height: Int = 480,
        fps: Int = 15
    ): Boolean {
        return sdk.startScreenShare(
            screenCapturer = screenCapturer,
            width = width,
            height = height,
            fps = fps
        )
    }

    fun stopScreenShare(
        width: Int = 640,
        height: Int = 480,
        fps: Int = 15
    ): Boolean {
        return sdk.stopScreenShare(width = width, height = height, fps = fps)
    }

    fun setVoiceEffects(effects: JSONObject) {
        sdk.setVoiceEffects(effects)
    }

    fun setVoiceEffects(effects: RtcServiceSdk.VoiceEffects) {
        sdk.setVoiceEffects(effects)
    }

    fun setVoiceChangerPreset(preset: String) {
        sdk.setVoiceChangerPreset(preset)
    }

    fun clearVoiceEffects() {
        sdk.clearVoiceEffects()
    }

    fun getVoiceEffects(): JSONObject {
        return sdk.getVoiceEffects()
    }

    fun sendMessage(text: String, replyToMessageId: String? = null, metadata: JSONObject? = null) {
        sdk.sendMessage(text, replyToMessageId, metadata)
    }

    fun replyToMessage(messageId: String, text: String, metadata: JSONObject? = null) {
        sdk.replyToMessage(messageId, text, metadata)
    }

    fun sendComment(text: String, replyToMessageId: String? = null, metadata: JSONObject? = null) {
        sdk.sendComment(text, replyToMessageId, metadata)
    }

    fun replyToComment(messageId: String, text: String, metadata: JSONObject? = null) {
        sdk.replyToComment(messageId, text, metadata)
    }

    fun sendVoiceMessage(
        mediaUrl: String,
        durationSeconds: Double = 0.0,
        mimeType: String = "audio/webm",
        replyToMessageId: String? = null,
        metadata: JSONObject? = null
    ) {
        sdk.sendVoiceMessage(mediaUrl, durationSeconds, mimeType, replyToMessageId, metadata)
    }

    fun sendImageMessage(
        mediaUrl: String,
        caption: String = "",
        mimeType: String? = null,
        replyToMessageId: String? = null,
        metadata: JSONObject? = null
    ) {
        sdk.sendImageMessage(mediaUrl, caption, mimeType, replyToMessageId, metadata)
    }

    fun requestMessageHistory(limit: Int = 50) {
        sdk.requestMessageHistory(limit)
    }

    fun unsendMessage(messageId: String) {
        sdk.unsendMessage(messageId)
    }

    fun deleteMessage(messageId: String, forMe: Boolean = false) {
        sdk.deleteMessage(messageId, forMe)
    }

    fun sendGift(
        giftId: String,
        name: String,
        assetUrl: String,
        assetType: String? = null,
        quantity: Int = 1,
        receiverUserId: String? = null,
        metadata: JSONObject? = null
    ) {
        sdk.sendGift(giftId, name, assetUrl, assetType, quantity, receiverUserId, metadata)
    }

    fun updateRoomProfile(name: String? = null, profilePictureUrl: String? = null) {
        sdk.updateRoomProfile(name, profilePictureUrl)
    }

    fun updateRoomSettings(settings: JSONObject) {
        sdk.updateRoomSettings(settings)
    }

    fun updateRoomMicAmount(maxMicCount: Int) {
        sdk.updateRoomMicAmount(maxMicCount)
    }

    fun setRoomJoinEnabled(enabled: Boolean) {
        sdk.updateRoomSettings(JSONObject().put("joinEnabled", enabled))
    }

    fun setRoomChatEnabled(enabled: Boolean) {
        sdk.updateRoomSettings(JSONObject().put("chatEnabled", enabled))
    }

    fun setPrivateRoomPassword(password: String) {
        sdk.setPrivateRoomPassword(password)
    }

    fun clearPrivateRoomPassword() {
        sdk.clearPrivateRoomPassword()
    }

    fun setRoomEntryNotificationEnabled(enabled: Boolean) {
        sdk.setRoomEntryNotificationEnabled(enabled)
    }

    fun setRoomTheme(theme: JSONObject) {
        sdk.setRoomTheme(theme)
    }

    fun setRoomAnnouncement(text: String, pinned: Boolean = true) {
        sdk.setRoomAnnouncement(text, pinned)
    }

    fun clearRoomAnnouncement() {
        sdk.setRoomAnnouncement("", false)
    }

    fun updateRoomAdmins(admins: JSONArray = JSONArray(), superAdmins: JSONArray = JSONArray()) {
        sdk.updateRoomAdmins(admins, superAdmins)
    }

    fun kickUserFromRoom(
        targetUserId: String? = null,
        targetSocketId: String? = null,
        reason: String? = null,
        permanent: Boolean = false,
        durationSeconds: Int = 0,
        metadata: JSONObject? = null
    ) {
        sdk.kickUserFromRoom(targetUserId, targetSocketId, reason, permanent, durationSeconds, metadata)
    }

    fun requestKickHistory() {
        sdk.requestKickHistory()
    }

    fun editKickHistory(historyId: String, updates: JSONObject) {
        sdk.editKickHistory(historyId, updates)
    }

    fun cleanComments(targetUserId: String? = null) {
        sdk.cleanComments(targetUserId)
    }

    fun muteUserMic(targetUserId: String? = null, targetSocketId: String? = null, enabled: Boolean = false) {
        sdk.muteUserMic(targetUserId, targetSocketId, enabled)
    }

    fun setChatBan(
        targetUserId: String,
        enabled: Boolean = true,
        reason: String? = null,
        permanent: Boolean = false,
        durationSeconds: Int = 0,
        metadata: JSONObject? = null
    ) {
        sdk.setChatBan(targetUserId, enabled, reason, permanent, durationSeconds, metadata)
    }

    fun requestChatBanHistory() {
        sdk.requestChatBanHistory()
    }

    fun editChatBanHistory(historyId: String, updates: JSONObject) {
        sdk.editChatBanHistory(historyId, updates)
    }

    fun likeRoom() {
        sdk.likeRoom()
    }

    fun shareRoom(target: String? = null) {
        sdk.shareRoom(target)
    }

    fun blockUser(blockedUserId: String, reason: String? = null, metadata: JSONObject? = null) {
        sdk.blockUser(blockedUserId, reason, metadata)
    }

    fun unblockUser(blockedUserId: String, reason: String? = null, metadata: JSONObject? = null) {
        sdk.unblockUser(blockedUserId, reason, metadata)
    }

    fun requestBlockedUsers() {
        sdk.requestBlockedUsers()
    }

    fun checkSecurity(text: String, category: String = "text") {
        sdk.checkSecurity(text, category)
    }

    fun checkAiSecurity(text: String, category: String = "text") {
        sdk.checkAiSecurity(text, category)
    }

    fun reportSecurityIncident(
        message: String,
        category: String = "manual_report",
        targetUserId: String? = null,
        severity: String? = null,
        blocked: Boolean? = null,
        metadata: JSONObject? = null
    ) {
        sdk.reportSecurityIncident(
            message = message,
            category = category,
            targetUserId = targetUserId,
            severity = severity,
            blocked = blocked,
            metadata = metadata
        )
    }

    fun reportAiSecurityIncident(
        message: String,
        category: String = "manual_report",
        targetUserId: String? = null,
        severity: String? = null,
        blocked: Boolean? = null,
        metadata: JSONObject? = null
    ) {
        sdk.reportAiSecurityIncident(
            message = message,
            category = category,
            targetUserId = targetUserId,
            severity = severity,
            blocked = blocked,
            metadata = metadata
        )
    }

    fun setYoutubeVideo(
        videoIdOrUrl: String,
        title: String? = null,
        positionSeconds: Double = 0.0,
        playbackState: String = "ready"
    ) {
        sdk.setYoutubeVideo(videoIdOrUrl, title, positionSeconds, playbackState)
    }

    fun selectYoutubeVideo(
        videoIdOrUrl: String,
        title: String? = null,
        positionSeconds: Double = 0.0,
        playbackState: String = "ready"
    ) {
        sdk.selectYoutubeVideo(videoIdOrUrl, title, positionSeconds, playbackState)
    }

    fun setYoutubeVideoFile(
        videoIdOrUrl: String,
        title: String? = null,
        positionSeconds: Double = 0.0,
        playbackState: String = "ready"
    ) {
        sdk.setYoutubeVideoFile(videoIdOrUrl, title, positionSeconds, playbackState)
    }

    fun playYoutube(positionSeconds: Double? = null) {
        sdk.playYoutube(positionSeconds)
    }

    fun pauseYoutube(positionSeconds: Double? = null) {
        sdk.pauseYoutube(positionSeconds)
    }

    fun stopYoutube(positionSeconds: Double? = null) {
        sdk.stopYoutube(positionSeconds)
    }

    fun seekYoutube(positionSeconds: Double) {
        sdk.seekYoutube(positionSeconds)
    }

    fun updateYoutubeState(payload: JSONObject) {
        sdk.updateYoutubeState(payload)
    }

    fun syncYoutubePlayback(payload: JSONObject) {
        sdk.syncYoutubePlayback(payload)
    }

    fun updateLivePkState(payload: JSONObject) {
        sdk.updateLivePkState(payload)
    }

    fun startLivePk(opponentUserId: String? = null, metadata: JSONObject? = null) {
        sdk.startLivePk(opponentUserId, metadata)
    }

    fun updateLivePkScore(hostScore: Int, opponentScore: Int, metadata: JSONObject? = null) {
        sdk.updateLivePkScore(hostScore, opponentScore, metadata)
    }

    fun endLivePk(metadata: JSONObject? = null) {
        sdk.endLivePk(metadata)
    }

    fun rawSdk(): RtcServiceSdk {
        return sdk
    }

    companion object {
        @JvmStatic
        fun parseToken(accessToken: String): RtcServiceSdk.AccessTokenInfo {
            return RtcServiceSdk.parseAccessToken(accessToken)
        }

        @JvmStatic
        fun requiredAndroidPermissions(accessToken: String): List<String> {
            return RtcServiceSdk.requiredAndroidPermissionsForToken(accessToken)
        }

        @JvmStatic
        fun requiredAndroidPermissions(accessToken: String, rtcMode: String?): List<String> {
            return RtcServiceSdk.requiredAndroidPermissionsForToken(accessToken, rtcMode)
        }

        @JvmStatic
        @JvmOverloads
        fun start(
            context: Context,
            accessToken: String,
            roomId: String? = null,
            signalingUrl: String = RtcServiceSdk.DEFAULT_SIGNALING_URL,
            listener: Listener = object : Listener {},
            appId: String? = null,
            appKey: String? = null,
            rtcMode: String? = null,
            iceServers: List<PeerConnection.IceServer>? = null,
            initialEffects: JSONObject? = null
        ): RtcDashboardSession {
            val config = RtcServiceSdk.Config.dashboardToken(
                accessToken = accessToken,
                roomId = roomId,
                signalingUrl = signalingUrl,
                appId = appId,
                appKey = appKey,
                iceServers = iceServers ?: RtcServiceSdk.defaultIceServers(),
                rtcMode = rtcMode
            )
            val bridge = DashboardListener(config.roomId, listener)
            val sdk = RtcServiceSdk(context.applicationContext, config, bridge)
            val session = RtcDashboardSession(sdk)

            sdk.start(initialEffects)
            return session
        }

        @JvmStatic
        @JvmOverloads
        fun startAudioRoom(
            context: Context,
            accessToken: String,
            roomId: String? = null,
            signalingUrl: String = RtcServiceSdk.DEFAULT_SIGNALING_URL,
            listener: Listener = object : Listener {},
            appId: String? = null,
            appKey: String? = null
        ): RtcDashboardSession {
            return start(
                context = context,
                accessToken = accessToken,
                roomId = roomId,
                signalingUrl = signalingUrl,
                listener = listener,
                appId = appId,
                appKey = appKey,
                rtcMode = "voice"
            )
        }

        @JvmStatic
        @JvmOverloads
        fun startVoiceRoom(
            context: Context,
            accessToken: String,
            roomId: String? = null,
            signalingUrl: String = RtcServiceSdk.DEFAULT_SIGNALING_URL,
            listener: Listener = object : Listener {},
            appId: String? = null,
            appKey: String? = null
        ): RtcDashboardSession {
            return startAudioRoom(
                context = context,
                accessToken = accessToken,
                roomId = roomId,
                signalingUrl = signalingUrl,
                listener = listener,
                appId = appId,
                appKey = appKey
            )
        }

        @JvmStatic
        @JvmOverloads
        fun startVoiceCall(
            context: Context,
            accessToken: String,
            roomId: String? = null,
            signalingUrl: String = RtcServiceSdk.DEFAULT_SIGNALING_URL,
            listener: Listener = object : Listener {},
            appId: String? = null,
            appKey: String? = null
        ): RtcDashboardSession {
            return start(
                context = context,
                accessToken = accessToken,
                roomId = roomId,
                signalingUrl = signalingUrl,
                listener = listener,
                appId = appId,
                appKey = appKey,
                rtcMode = "voice_call"
            )
        }

        @JvmStatic
        @JvmOverloads
        fun startOneToOneVoiceCall(
            context: Context,
            accessToken: String,
            roomId: String? = null,
            signalingUrl: String = RtcServiceSdk.DEFAULT_SIGNALING_URL,
            listener: Listener = object : Listener {},
            appId: String? = null,
            appKey: String? = null
        ): RtcDashboardSession {
            return startVoiceCall(
                context = context,
                accessToken = accessToken,
                roomId = roomId,
                signalingUrl = signalingUrl,
                listener = listener,
                appId = appId,
                appKey = appKey
            )
        }

        @JvmStatic
        @JvmOverloads
        fun startGroupVoiceRoom(
            context: Context,
            accessToken: String,
            roomId: String? = null,
            signalingUrl: String = RtcServiceSdk.DEFAULT_SIGNALING_URL,
            listener: Listener = object : Listener {},
            appId: String? = null,
            appKey: String? = null
        ): RtcDashboardSession {
            return start(
                context = context,
                accessToken = accessToken,
                roomId = roomId,
                signalingUrl = signalingUrl,
                listener = listener,
                appId = appId,
                appKey = appKey,
                rtcMode = "group_voice"
            )
        }

        @JvmStatic
        @JvmOverloads
        fun startGroupVoiceChat(
            context: Context,
            accessToken: String,
            roomId: String? = null,
            signalingUrl: String = RtcServiceSdk.DEFAULT_SIGNALING_URL,
            listener: Listener = object : Listener {},
            appId: String? = null,
            appKey: String? = null
        ): RtcDashboardSession {
            return startGroupVoiceRoom(
                context = context,
                accessToken = accessToken,
                roomId = roomId,
                signalingUrl = signalingUrl,
                listener = listener,
                appId = appId,
                appKey = appKey
            )
        }

        @JvmStatic
        @JvmOverloads
        fun startGroupVideoRoom(
            context: Context,
            accessToken: String,
            roomId: String? = null,
            signalingUrl: String = RtcServiceSdk.DEFAULT_SIGNALING_URL,
            listener: Listener = object : Listener {},
            appId: String? = null,
            appKey: String? = null,
            initialEffects: JSONObject? = null
        ): RtcDashboardSession {
            return start(
                context = context,
                accessToken = accessToken,
                roomId = roomId,
                signalingUrl = signalingUrl,
                listener = listener,
                appId = appId,
                appKey = appKey,
                rtcMode = "group_video",
                initialEffects = initialEffects
            )
        }

        @JvmStatic
        @JvmOverloads
        fun startVideoCall(
            context: Context,
            accessToken: String,
            roomId: String? = null,
            signalingUrl: String = RtcServiceSdk.DEFAULT_SIGNALING_URL,
            listener: Listener = object : Listener {},
            appId: String? = null,
            appKey: String? = null,
            initialEffects: JSONObject? = null
        ): RtcDashboardSession {
            return start(
                context = context,
                accessToken = accessToken,
                roomId = roomId,
                signalingUrl = signalingUrl,
                listener = listener,
                appId = appId,
                appKey = appKey,
                rtcMode = "video_call",
                initialEffects = initialEffects
            )
        }

        @JvmStatic
        @JvmOverloads
        fun startOneToOneVideoCall(
            context: Context,
            accessToken: String,
            roomId: String? = null,
            signalingUrl: String = RtcServiceSdk.DEFAULT_SIGNALING_URL,
            listener: Listener = object : Listener {},
            appId: String? = null,
            appKey: String? = null,
            initialEffects: JSONObject? = null
        ): RtcDashboardSession {
            return startVideoCall(
                context = context,
                accessToken = accessToken,
                roomId = roomId,
                signalingUrl = signalingUrl,
                listener = listener,
                appId = appId,
                appKey = appKey,
                initialEffects = initialEffects
            )
        }

        @JvmStatic
        @JvmOverloads
        fun startGroupVideoChat(
            context: Context,
            accessToken: String,
            roomId: String? = null,
            signalingUrl: String = RtcServiceSdk.DEFAULT_SIGNALING_URL,
            listener: Listener = object : Listener {},
            appId: String? = null,
            appKey: String? = null,
            initialEffects: JSONObject? = null
        ): RtcDashboardSession {
            return startGroupVideoRoom(
                context = context,
                accessToken = accessToken,
                roomId = roomId,
                signalingUrl = signalingUrl,
                listener = listener,
                appId = appId,
                appKey = appKey,
                initialEffects = initialEffects
            )
        }

        @JvmStatic
        @JvmOverloads
        fun startSoloVideoLive(
            context: Context,
            accessToken: String,
            roomId: String? = null,
            signalingUrl: String = RtcServiceSdk.DEFAULT_SIGNALING_URL,
            listener: Listener = object : Listener {},
            appId: String? = null,
            appKey: String? = null,
            initialEffects: JSONObject? = null
        ): RtcDashboardSession {
            return start(
                context = context,
                accessToken = accessToken,
                roomId = roomId,
                signalingUrl = signalingUrl,
                listener = listener,
                appId = appId,
                appKey = appKey,
                rtcMode = "solo_live",
                initialEffects = initialEffects
            )
        }

        @JvmStatic
        @JvmOverloads
        fun startSoloLive(
            context: Context,
            accessToken: String,
            roomId: String? = null,
            signalingUrl: String = RtcServiceSdk.DEFAULT_SIGNALING_URL,
            listener: Listener = object : Listener {},
            appId: String? = null,
            appKey: String? = null,
            initialEffects: JSONObject? = null
        ): RtcDashboardSession {
            return startSoloVideoLive(
                context = context,
                accessToken = accessToken,
                roomId = roomId,
                signalingUrl = signalingUrl,
                listener = listener,
                appId = appId,
                appKey = appKey,
                initialEffects = initialEffects
            )
        }

        @JvmStatic
        @JvmOverloads
        fun startScreenShareRoom(
            context: Context,
            accessToken: String,
            roomId: String? = null,
            signalingUrl: String = RtcServiceSdk.DEFAULT_SIGNALING_URL,
            listener: Listener = object : Listener {},
            appId: String? = null,
            appKey: String? = null
        ): RtcDashboardSession {
            return start(
                context = context,
                accessToken = accessToken,
                roomId = roomId,
                signalingUrl = signalingUrl,
                listener = listener,
                appId = appId,
                appKey = appKey,
                rtcMode = "screen_share"
            )
        }

        @JvmStatic
        @JvmOverloads
        fun startScreenShareSession(
            context: Context,
            accessToken: String,
            roomId: String? = null,
            signalingUrl: String = RtcServiceSdk.DEFAULT_SIGNALING_URL,
            listener: Listener = object : Listener {},
            appId: String? = null,
            appKey: String? = null
        ): RtcDashboardSession {
            return startScreenShareRoom(
                context = context,
                accessToken = accessToken,
                roomId = roomId,
                signalingUrl = signalingUrl,
                listener = listener,
                appId = appId,
                appKey = appKey
            )
        }

        @JvmStatic
        @JvmOverloads
        fun startLivePkRoom(
            context: Context,
            accessToken: String,
            roomId: String? = null,
            signalingUrl: String = RtcServiceSdk.DEFAULT_SIGNALING_URL,
            listener: Listener = object : Listener {},
            appId: String? = null,
            appKey: String? = null
        ): RtcDashboardSession {
            return start(
                context = context,
                accessToken = accessToken,
                roomId = roomId,
                signalingUrl = signalingUrl,
                listener = listener,
                appId = appId,
                appKey = appKey,
                rtcMode = "live_pk"
            )
        }

        @JvmStatic
        @JvmOverloads
        fun startLiveVideoPk(
            context: Context,
            accessToken: String,
            roomId: String? = null,
            signalingUrl: String = RtcServiceSdk.DEFAULT_SIGNALING_URL,
            listener: Listener = object : Listener {},
            appId: String? = null,
            appKey: String? = null
        ): RtcDashboardSession {
            return startLivePkRoom(
                context = context,
                accessToken = accessToken,
                roomId = roomId,
                signalingUrl = signalingUrl,
                listener = listener,
                appId = appId,
                appKey = appKey
            )
        }

        @JvmStatic
        @JvmOverloads
        fun startYoutubeRoom(
            context: Context,
            accessToken: String,
            roomId: String? = null,
            signalingUrl: String = RtcServiceSdk.DEFAULT_SIGNALING_URL,
            listener: Listener = object : Listener {},
            appId: String? = null,
            appKey: String? = null
        ): RtcDashboardSession {
            return start(
                context = context,
                accessToken = accessToken,
                roomId = roomId,
                signalingUrl = signalingUrl,
                listener = listener,
                appId = appId,
                appKey = appKey,
                rtcMode = "youtube"
            )
        }

        @JvmStatic
        @JvmOverloads
        fun startYoutubeVoiceRoom(
            context: Context,
            accessToken: String,
            roomId: String? = null,
            signalingUrl: String = RtcServiceSdk.DEFAULT_SIGNALING_URL,
            listener: Listener = object : Listener {},
            appId: String? = null,
            appKey: String? = null
        ): RtcDashboardSession {
            return startYoutubeRoom(
                context = context,
                accessToken = accessToken,
                roomId = roomId,
                signalingUrl = signalingUrl,
                listener = listener,
                appId = appId,
                appKey = appKey
            )
        }

        @JvmStatic
        @JvmOverloads
        fun startVoiceRoomWithYoutube(
            context: Context,
            accessToken: String,
            roomId: String? = null,
            signalingUrl: String = RtcServiceSdk.DEFAULT_SIGNALING_URL,
            listener: Listener = object : Listener {},
            appId: String? = null,
            appKey: String? = null
        ): RtcDashboardSession {
            return startYoutubeVoiceRoom(
                context = context,
                accessToken = accessToken,
                roomId = roomId,
                signalingUrl = signalingUrl,
                listener = listener,
                appId = appId,
                appKey = appKey
            )
        }
    }

    private class DashboardListener(
        private val configuredRoomId: String,
        private val listener: Listener
    ) : RtcServiceSdk.Listener {
        override fun onConnected(socketId: String) {
            listener.onStatusChanged("CONNECTED")
        }

        override fun onDisconnected(reason: String) {
            listener.onStatusChanged("DISCONNECTED")
            listener.onDisconnected(reason)
        }

        override fun onJoiningRoom(roomId: String) {
            listener.onStatusChanged("JOINING_ROOM")
        }

        override fun onRoomJoined(roomId: String) {
            listener.onStatusChanged("IN_ROOM")
            listener.onConnected(roomId.ifBlank { configuredRoomId })
        }

        override fun onRoomLeft(roomId: String) {
            listener.onStatusChanged("DISCONNECTED")
            listener.onDisconnected("left")
        }

        override fun onRoomState(participantCount: Int) {
            listener.onParticipantCountChanged(participantCount)
        }

        override fun onPeerJoined(peerId: String) {
            listener.onPeerJoined(peerId)
        }

        override fun onPeerLeft(peerId: String) {
            listener.onPeerLeft(peerId)
        }

        override fun onParticipantJoined(peerId: String) {
            listener.onParticipantJoined(peerId)
        }

        override fun onParticipantLeft(peerId: String, reason: String) {
            listener.onParticipantLeft(peerId, reason)
        }

        override fun onParticipantUpdated(peerId: String, micEnabled: Boolean, cameraEnabled: Boolean) {
            listener.onParticipantUpdated(peerId, micEnabled, cameraEnabled)
        }

        override fun onRemoteStreamForPeer(peerId: String, stream: MediaStream) {
            listener.onRemoteStream(peerId, stream)
        }

        override fun onRemoteAudioTrack(peerId: String) {
            listener.onRemoteAudioTrack(peerId)
        }

        override fun onRemoteVideoTrack(peerId: String) {
            listener.onRemoteVideoTrack(peerId)
        }

        override fun onLocalAudioMuted(muted: Boolean) {
            listener.onLocalAudioMuted(muted)
        }

        override fun onLocalVideoEnabled(enabled: Boolean) {
            listener.onLocalVideoEnabled(enabled)
        }

        override fun onSpeakerphoneChanged(enabled: Boolean) {
            listener.onSpeakerphoneChanged(enabled)
        }

        override fun onCameraSwitched(isFrontCamera: Boolean) {
            listener.onCameraSwitched(isFrontCamera)
        }

        override fun onNoiseCancellationChanged(enabled: Boolean) {
            listener.onNoiseCancellationChanged(enabled)
        }

        override fun onYoutubeStateChanged(state: JSONObject) {
            listener.onYoutubeStateChanged(state)
        }

        override fun onYoutubeError(message: String) {
            listener.onYoutubeError(message)
        }

        override fun onLivePkStateChanged(state: JSONObject) {
            listener.onLivePkStateChanged(state)
        }

        override fun onScreenShareStateChanged(peerId: String, enabled: Boolean) {
            listener.onScreenShareStateChanged(peerId, enabled)
        }

        override fun onLocalScreenShareStarted() {
            listener.onLocalScreenShareStarted()
        }

        override fun onLocalScreenShareStopped() {
            listener.onLocalScreenShareStopped()
        }

        override fun onVideoEffectsChanged(peerId: String, effects: JSONObject) {
            listener.onVideoEffectsChanged(peerId, effects)
        }

        override fun onLocalVideoEffectsChanged(effects: JSONObject) {
            listener.onLocalVideoEffectsChanged(effects)
        }

        override fun onFaceDetectionResult(peerId: String, result: JSONObject) {
            listener.onFaceDetectionResult(peerId, result)
        }

        override fun onLocalFaceDetectionResult(result: JSONObject) {
            listener.onLocalFaceDetectionResult(result)
        }

        override fun onVoiceEffectsChanged(peerId: String, effects: JSONObject) {
            listener.onVoiceEffectsChanged(peerId, effects)
        }

        override fun onLocalVoiceEffectsChanged(effects: JSONObject) {
            listener.onLocalVoiceEffectsChanged(effects)
        }

        override fun onMessageHistory(event: JSONObject) {
            listener.onMessageHistory(event)
        }

        override fun onMessageReceived(message: JSONObject) {
            listener.onMessageReceived(message)
        }

        override fun onMessageUpdated(message: JSONObject) {
            listener.onMessageUpdated(message)
        }

        override fun onMessageBlocked(event: JSONObject) {
            listener.onMessageBlocked(event)
        }

        override fun onMessageError(event: JSONObject) {
            listener.onMessageError(event)
        }

        override fun onCommentReceived(comment: JSONObject) {
            listener.onCommentReceived(comment)
        }

        override fun onCommentCleaned(event: JSONObject) {
            listener.onCommentCleaned(event)
        }

        override fun onGiftHistory(event: JSONObject) {
            listener.onGiftHistory(event)
        }

        override fun onGiftReceived(gift: JSONObject) {
            listener.onGiftReceived(gift)
        }

        override fun onRoomUpdated(room: JSONObject) {
            listener.onRoomUpdated(room)
        }

        override fun onRoomEntryNotification(event: JSONObject) {
            listener.onRoomEntryNotification(event)
        }

        override fun onRoomKicked(event: JSONObject) {
            listener.onRoomKicked(event)
        }

        override fun onRoomKickHistory(event: JSONObject) {
            listener.onRoomKickHistory(event)
        }

        override fun onRoomLiked(event: JSONObject) {
            listener.onRoomLiked(event)
        }

        override fun onRoomShared(event: JSONObject) {
            listener.onRoomShared(event)
        }

        override fun onParticipantMicMuted(event: JSONObject) {
            listener.onParticipantMicMuted(event)
        }

        override fun onChatBanStateChanged(event: JSONObject) {
            listener.onChatBanStateChanged(event)
        }

        override fun onChatBanHistory(event: JSONObject) {
            listener.onChatBanHistory(event)
        }

        override fun onUserBlockUpdated(event: JSONObject) {
            listener.onUserBlockUpdated(event)
        }

        override fun onSecurityChecked(result: JSONObject) {
            listener.onSecurityChecked(result)
        }

        override fun onSecurityIncident(incident: JSONObject) {
            listener.onSecurityIncident(incident)
        }

        override fun onConnectionStateChanged(state: PeerConnection.PeerConnectionState) {
            listener.onStatusChanged(state.name)
            listener.onConnectionStateChanged(state)
        }

        override fun onRtcConnectionIndicatorChanged(indicator: RtcServiceSdk.ConnectionIndicator) {
            listener.onStatusChanged(indicator.name)
            listener.onRtcConnectionIndicatorChanged(indicator)
        }

        override fun onRoomError(message: String) {
            listener.onRoomError(message)
        }

        override fun onError(message: String) {
            listener.onError(message)
        }
    }
}
