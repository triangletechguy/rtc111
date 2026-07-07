import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaRecorder
import android.media.projection.MediaProjection
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.util.Log
import io.socket.client.Ack
import io.socket.client.IO
import io.socket.client.Socket
import java.io.File
import java.net.URLEncoder
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec
import org.json.JSONArray
import org.json.JSONObject
import org.webrtc.AudioSource
import org.webrtc.AudioTrack
import org.webrtc.Camera1Enumerator
import org.webrtc.Camera2Enumerator
import org.webrtc.CameraEnumerator
import org.webrtc.CameraVideoCapturer
import org.webrtc.DataChannel
import org.webrtc.EglBase
import org.webrtc.IceCandidate
import org.webrtc.MediaConstraints
import org.webrtc.MediaStream
import org.webrtc.MediaStreamTrack
import org.webrtc.PeerConnection
import org.webrtc.PeerConnectionFactory
import org.webrtc.RtpReceiver
import org.webrtc.RtpTransceiver
import org.webrtc.ScreenCapturerAndroid
import org.webrtc.SessionDescription
import org.webrtc.SdpObserver
import org.webrtc.SoftwareVideoDecoderFactory
import org.webrtc.SoftwareVideoEncoderFactory
import org.webrtc.SurfaceTextureHelper
import org.webrtc.SurfaceViewRenderer
import org.webrtc.VideoCapturer
import org.webrtc.VideoSource
import org.webrtc.VideoSink
import org.webrtc.VideoTrack
import org.webrtc.audio.AudioDeviceModule
import org.webrtc.audio.AudioProcessingComponentOptions
import org.webrtc.audio.AudioProcessingMode
import org.webrtc.audio.AudioProcessingOptions
import org.webrtc.audio.JavaAudioDeviceModule
import java.nio.charset.Charset
import java.util.Locale
import java.util.UUID

class RtcServiceSdk(
    private val context: Context,
    private val config: Config,
    private val listener: Listener
) {

    data class Config(
        val signalingUrl: String,
        val accessToken: String,
        val roomId: String,
        val enableAudio: Boolean = true,
        val enableVideo: Boolean = true,
        val enableNoiseCancellation: Boolean = true,
        val videoWidth: Int = 640,
        val videoHeight: Int = 480,
        val videoFps: Int = 15,
        val rtcMode: String = if (enableVideo) "video" else "voice",
        val iceServers: List<PeerConnection.IceServer> = RtcServiceSdk.defaultIceServers(),
        val appId: String? = null,
        val appKey: String? = null
    ) {
        init {
            RtcServiceSdk.validateProjectCredentials(accessToken, appId, appKey)
        }

        companion object {
            fun voiceRoom(
                signalingUrl: String,
                accessToken: String,
                roomId: String,
                iceServers: List<PeerConnection.IceServer> = RtcServiceSdk.defaultIceServers()
            ): Config = audioRoom(signalingUrl, accessToken, roomId, iceServers)

            fun audioRoom(
                signalingUrl: String,
                accessToken: String,
                roomId: String,
                iceServers: List<PeerConnection.IceServer> = RtcServiceSdk.defaultIceServers()
            ): Config = Config(
                signalingUrl = signalingUrl,
                accessToken = accessToken,
                roomId = roomId,
                enableAudio = true,
                enableVideo = false,
                enableNoiseCancellation = true,
                rtcMode = "voice",
                iceServers = iceServers
            )

            fun voiceCall(
                signalingUrl: String,
                accessToken: String,
                roomId: String,
                iceServers: List<PeerConnection.IceServer> = RtcServiceSdk.defaultIceServers()
            ): Config = Config(
                signalingUrl = signalingUrl,
                accessToken = accessToken,
                roomId = roomId,
                enableAudio = true,
                enableVideo = false,
                enableNoiseCancellation = true,
                rtcMode = "voice_call",
                iceServers = iceServers
            )

            fun oneToOneVoiceCall(
                signalingUrl: String,
                accessToken: String,
                roomId: String,
                iceServers: List<PeerConnection.IceServer> = RtcServiceSdk.defaultIceServers()
            ): Config = voiceCall(signalingUrl, accessToken, roomId, iceServers)

            fun groupVoice(
                signalingUrl: String,
                accessToken: String,
                roomId: String,
                iceServers: List<PeerConnection.IceServer> = RtcServiceSdk.defaultIceServers()
            ): Config = Config(
                signalingUrl = signalingUrl,
                accessToken = accessToken,
                roomId = roomId,
                enableAudio = true,
                enableVideo = false,
                enableNoiseCancellation = true,
                rtcMode = "group_voice",
                iceServers = iceServers
            )

            fun groupVoiceChat(
                signalingUrl: String,
                accessToken: String,
                roomId: String,
                iceServers: List<PeerConnection.IceServer> = RtcServiceSdk.defaultIceServers()
            ): Config = groupVoice(signalingUrl, accessToken, roomId, iceServers)

            fun youtubeRoom(
                signalingUrl: String,
                accessToken: String,
                roomId: String,
                iceServers: List<PeerConnection.IceServer> = RtcServiceSdk.defaultIceServers()
            ): Config = Config(
                signalingUrl = signalingUrl,
                accessToken = accessToken,
                roomId = roomId,
                enableAudio = true,
                enableVideo = false,
                enableNoiseCancellation = true,
                rtcMode = "youtube",
                iceServers = iceServers
            )

            fun youtubeVoiceRoom(
                signalingUrl: String,
                accessToken: String,
                roomId: String,
                iceServers: List<PeerConnection.IceServer> = RtcServiceSdk.defaultIceServers()
            ): Config = youtubeRoom(signalingUrl, accessToken, roomId, iceServers)

            fun voiceRoomWithYoutube(
                signalingUrl: String,
                accessToken: String,
                roomId: String,
                iceServers: List<PeerConnection.IceServer> = RtcServiceSdk.defaultIceServers()
            ): Config = youtubeRoom(signalingUrl, accessToken, roomId, iceServers)

            fun videoCall(
                signalingUrl: String,
                accessToken: String,
                roomId: String,
                iceServers: List<PeerConnection.IceServer> = RtcServiceSdk.defaultIceServers()
            ): Config = Config(
                signalingUrl = signalingUrl,
                accessToken = accessToken,
                roomId = roomId,
                enableAudio = true,
                enableVideo = true,
                rtcMode = "video_call",
                iceServers = iceServers
            )

            fun oneToOneVideoCall(
                signalingUrl: String,
                accessToken: String,
                roomId: String,
                iceServers: List<PeerConnection.IceServer> = RtcServiceSdk.defaultIceServers()
            ): Config = videoCall(signalingUrl, accessToken, roomId, iceServers)

            fun groupVideo(
                signalingUrl: String,
                accessToken: String,
                roomId: String,
                iceServers: List<PeerConnection.IceServer> = RtcServiceSdk.defaultIceServers()
            ): Config = Config(
                signalingUrl = signalingUrl,
                accessToken = accessToken,
                roomId = roomId,
                enableAudio = true,
                enableVideo = true,
                rtcMode = "group_video",
                iceServers = iceServers
            )

            fun groupVideoChat(
                signalingUrl: String,
                accessToken: String,
                roomId: String,
                iceServers: List<PeerConnection.IceServer> = RtcServiceSdk.defaultIceServers()
            ): Config = groupVideo(signalingUrl, accessToken, roomId, iceServers)

            fun soloVideoLive(
                signalingUrl: String,
                accessToken: String,
                roomId: String,
                iceServers: List<PeerConnection.IceServer> = RtcServiceSdk.defaultIceServers()
            ): Config = videoCall(signalingUrl, accessToken, roomId, iceServers)

            fun livePk(
                signalingUrl: String,
                accessToken: String,
                roomId: String,
                iceServers: List<PeerConnection.IceServer> = RtcServiceSdk.defaultIceServers()
            ): Config = Config(
                signalingUrl = signalingUrl,
                accessToken = accessToken,
                roomId = roomId,
                enableAudio = true,
                enableVideo = true,
                rtcMode = "live_pk",
                iceServers = iceServers
            )

            fun liveVideoPk(
                signalingUrl: String,
                accessToken: String,
                roomId: String,
                iceServers: List<PeerConnection.IceServer> = RtcServiceSdk.defaultIceServers()
            ): Config = livePk(signalingUrl, accessToken, roomId, iceServers)

            fun screenShare(
                signalingUrl: String,
                accessToken: String,
                roomId: String,
                iceServers: List<PeerConnection.IceServer> = RtcServiceSdk.defaultIceServers()
            ): Config = Config(
                signalingUrl = signalingUrl,
                accessToken = accessToken,
                roomId = roomId,
                enableAudio = true,
                enableVideo = true,
                rtcMode = "screen_share",
                iceServers = iceServers
            )

            fun dashboardToken(
                accessToken: String,
                roomId: String? = null,
                signalingUrl: String = RtcServiceSdk.DEFAULT_SIGNALING_URL,
                iceServers: List<PeerConnection.IceServer> = RtcServiceSdk.defaultIceServers(),
                appId: String? = null,
                appKey: String? = null,
                rtcMode: String? = null
            ): Config {
                val tokenInfo = RtcServiceSdk.parseAccessToken(accessToken)
                val resolvedRoomId = roomId?.takeIf { it.isNotBlank() }
                    ?: tokenInfo.roomId?.takeIf { it.isNotBlank() }
                    ?: throw IllegalArgumentException("Room id is required when the RTC token does not include roomId")
                val resolvedRtcMode = rtcMode?.trim()?.takeIf { it.isNotBlank() }
                    ?: tokenInfo.rtcMode

                val enableVideo = RtcServiceSdk.shouldEnableVideo(tokenInfo, resolvedRtcMode)
                val enableAudio = RtcServiceSdk.shouldEnableAudio(tokenInfo)

                return Config(
                    signalingUrl = signalingUrl,
                    accessToken = accessToken,
                    roomId = resolvedRoomId,
                    enableAudio = enableAudio,
                    enableVideo = enableVideo,
                    enableNoiseCancellation = enableAudio,
                    rtcMode = resolvedRtcMode ?: if (enableVideo) "video" else "voice",
                    iceServers = iceServers,
                    appId = appId,
                    appKey = appKey
                )
            }
        }
    }

    data class AccessTokenInfo(
        val rawToken: String,
        val appId: String?,
        val appKey: String?,
        val roomId: String?,
        val userId: String?,
        val externalUserId: String?,
        val role: String?,
        val rtcMode: String?,
        val permissions: List<String>,
        val issuedAtEpochSeconds: Long?,
        val expiresAtEpochSeconds: Long?,
        val issuer: String?,
        val subject: String?,
        val tokenId: String?,
        val claims: JSONObject
    ) {
        fun isExpired(nowMillis: Long = System.currentTimeMillis(), skewSeconds: Long = 30): Boolean {
            val expiresAt = expiresAtEpochSeconds ?: return false
            return nowMillis >= (expiresAt - skewSeconds).coerceAtLeast(0) * 1000
        }

        fun hasPermission(permission: String): Boolean {
            return permissions.any { it.equals(permission, ignoreCase = true) }
        }
    }

    data class VideoEffects(
        val preset: String = "none",
        val filter: String = "none",
        val aiFilter: String = "none",
        val sticker: String = "",
        val effectPackId: String = "",
        val filterIntensity: Int = 100,
        val stickerIntensity: Int = 100,
        val faceDetectEnabled: Boolean = false,
        val faceLandmarksEnabled: Boolean = false,
        val faceContourEnabled: Boolean = false,
        val beautyEnabled: Boolean = false,
        val beautyLevel: Int = 0,
        val smoothingLevel: Int = 0,
        val whiteningLevel: Int = 0,
        val eyeLevel: Int = 0,
        val faceSlimLevel: Int = 0,
        val makeupIntensity: Int = 100,
        val faceDetection: JSONObject = JSONObject(),
        val makeup: JSONObject = JSONObject()
    ) {
        fun toJson(): JSONObject {
            return JSONObject()
                .put("preset", preset.ifBlank { "none" })
                .put("filter", filter.ifBlank { "none" })
                .put("aiFilter", aiFilter.ifBlank { "none" })
                .put("sticker", sticker)
                .put("effectPackId", effectPackId)
                .put("filterIntensity", clamp(filterIntensity))
                .put("stickerIntensity", clamp(stickerIntensity))
                .put("faceDetectEnabled", faceDetectEnabled)
                .put("faceLandmarksEnabled", faceLandmarksEnabled)
                .put("faceContourEnabled", faceContourEnabled)
                .put("beautyEnabled", beautyEnabled)
                .put("beautyLevel", clamp(beautyLevel))
                .put("smoothingLevel", clamp(smoothingLevel))
                .put("whiteningLevel", clamp(whiteningLevel))
                .put("eyeLevel", clamp(eyeLevel))
                .put("faceSlimLevel", clamp(faceSlimLevel))
                .put("makeupIntensity", clamp(makeupIntensity))
                .put("faceDetection", JSONObject(faceDetection.toString()))
                .put("makeup", JSONObject(makeup.toString()))
        }

        companion object {
            fun natural(
                beautyLevel: Int = 65,
                smoothingLevel: Int = 55,
                whiteningLevel: Int = 35,
                eyeLevel: Int = 20,
                faceSlimLevel: Int = 20
            ): VideoEffects = VideoEffects(
                preset = "natural",
                filter = "soft",
                aiFilter = "portrait",
                faceDetectEnabled = true,
                faceLandmarksEnabled = true,
                beautyEnabled = true,
                beautyLevel = beautyLevel,
                smoothingLevel = smoothingLevel,
                whiteningLevel = whiteningLevel,
                eyeLevel = eyeLevel,
                faceSlimLevel = faceSlimLevel
            )

            fun glam(
                lipstick: String = "rose",
                blush: String = "peach",
                beautyLevel: Int = 75
            ): VideoEffects = VideoEffects(
                preset = "glam",
                filter = "glow",
                aiFilter = "portrait",
                faceDetectEnabled = true,
                faceLandmarksEnabled = true,
                beautyEnabled = true,
                beautyLevel = beautyLevel,
                smoothingLevel = 65,
                whiteningLevel = 45,
                eyeLevel = 35,
                faceSlimLevel = 30,
                makeupIntensity = 85,
                makeup = JSONObject()
                    .put("lipstick", lipstick)
                    .put("blush", blush)
                    .put("eyeliner", "soft")
                    .put("eyeshadow", "champagne")
                    .put("contour", "soft")
            )

            fun sticker(sticker: String, filter: String = "soft"): VideoEffects = natural()
                .copy(preset = "sticker", filter = filter, sticker = sticker, stickerIntensity = 100)

            fun cute(sticker: String = "cat_ears"): VideoEffects = natural(
                beautyLevel = 70,
                smoothingLevel = 60,
                whiteningLevel = 40,
                eyeLevel = 35,
                faceSlimLevel = 25
            ).copy(
                preset = "cute",
                filter = "pink",
                aiFilter = "anime_soft",
                sticker = sticker,
                stickerIntensity = 100,
                makeup = JSONObject()
                    .put("blush", "pink")
                    .put("lipstick", "tint")
            )

            fun stage(): VideoEffects = glam(
                lipstick = "berry",
                blush = "rose",
                beautyLevel = 80
            ).copy(
                preset = "stage",
                filter = "vivid",
                aiFilter = "spotlight",
                effectPackId = "live_stage",
                filterIntensity = 90,
                makeupIntensity = 90
            )

            fun preset(name: String): VideoEffects {
                return when (normalizePreset(name)) {
                    "natural" -> natural()
                    "glam" -> glam()
                    "cute" -> cute()
                    "stage" -> stage()
                    "sticker" -> sticker("crown")
                    else -> VideoEffects()
                }
            }

            fun catalog(): JSONObject = JSONObject()
                .put("filters", JSONArray()
                    .put(catalogItem("none", "None", "basic"))
                    .put(catalogItem("soft", "Soft", "beauty"))
                    .put(catalogItem("glow", "Glow", "beauty"))
                    .put(catalogItem("pink", "Pink", "beauty"))
                    .put(catalogItem("vivid", "Vivid", "live"))
                    .put(catalogItem("mono", "Mono", "classic"))
                )
                .put("aiFilters", JSONArray()
                    .put(catalogItem("none", "None", "basic"))
                    .put(catalogItem("portrait", "Portrait", "beauty"))
                    .put(catalogItem("anime_soft", "Anime Soft", "ai"))
                    .put(catalogItem("spotlight", "Spotlight", "live"))
                    .put(catalogItem("cinematic", "Cinematic", "ai"))
                )
                .put("stickers", JSONArray()
                    .put(catalogItem("", "None", "basic"))
                    .put(catalogItem("crown", "Crown", "live"))
                    .put(catalogItem("cat_ears", "Cat Ears", "cute"))
                    .put(catalogItem("heart_glasses", "Heart Glasses", "cute"))
                    .put(catalogItem("party_hat", "Party Hat", "live"))
                )
                .put("beautyControls", JSONArray()
                    .put(catalogItem("beautyLevel", "Beauty", "retouch"))
                    .put(catalogItem("smoothingLevel", "Smooth", "retouch"))
                    .put(catalogItem("whiteningLevel", "Whiten", "retouch"))
                    .put(catalogItem("eyeLevel", "Eyes", "reshape"))
                    .put(catalogItem("faceSlimLevel", "Slim Face", "reshape"))
                )
                .put("makeup", JSONArray()
                    .put(catalogItem("lipstick", "Lipstick", "makeup"))
                    .put(catalogItem("blush", "Blush", "makeup"))
                    .put(catalogItem("eyeliner", "Eyeliner", "makeup"))
                    .put(catalogItem("eyeshadow", "Eyeshadow", "makeup"))
                    .put(catalogItem("eyebrow", "Eyebrow", "makeup"))
                    .put(catalogItem("contour", "Contour", "makeup"))
                )
                .put("presets", JSONArray()
                    .put(presetItem("none", VideoEffects().toJson()))
                    .put(presetItem("natural", natural().toJson()))
                    .put(presetItem("glam", glam().toJson()))
                    .put(presetItem("cute", cute().toJson()))
                    .put(presetItem("stage", stage().toJson()))
                    .put(presetItem("sticker", sticker("crown").toJson()))
                )

            fun makeup(
                lipstick: String = "",
                blush: String = "",
                eyeliner: String = "",
                eyeshadow: String = "",
                eyebrow: String = "",
                contour: String = "",
                intensity: Int = 100
            ): JSONObject {
                return JSONObject()
                    .put("lipstick", lipstick)
                    .put("blush", blush)
                    .put("eyeliner", eyeliner)
                    .put("eyeshadow", eyeshadow)
                    .put("eyebrow", eyebrow)
                    .put("contour", contour)
                    .put("intensity", clamp(intensity))
            }

            fun normalizePreset(name: String): String {
                return when (name.trim().lowercase(Locale.US)) {
                    "natural", "soft", "beauty" -> "natural"
                    "glam", "makeup" -> "glam"
                    "cute", "sticker_cute" -> "cute"
                    "stage", "live", "idol" -> "stage"
                    "sticker", "ar" -> "sticker"
                    "clear", "off", "none" -> "none"
                    else -> "natural"
                }
            }

            private fun clamp(level: Int): Int = level.coerceIn(0, 100)

            private fun catalogItem(id: String, name: String, category: String): JSONObject {
                return JSONObject()
                    .put("id", id)
                    .put("name", name)
                    .put("category", category)
            }

            private fun presetItem(id: String, effects: JSONObject): JSONObject {
                return JSONObject()
                    .put("id", id)
                    .put("name", id.replaceFirstChar { char ->
                        if (char.isLowerCase()) char.titlecase(Locale.US) else char.toString()
                    })
                    .put("effects", effects)
            }
        }
    }

    data class VoiceEffects(
        val preset: String = "none",
        val enabled: Boolean = false,
        val pitchSemitones: Double = 0.0,
        val formantShift: Double = 0.0,
        val robotLevel: Int = 0,
        val echoLevel: Int = 0,
        val reverbLevel: Int = 0
    ) {
        fun toJson(): JSONObject {
            val normalizedPreset = normalizePreset(preset)

            return JSONObject()
                .put("preset", normalizedPreset)
                .put("enabled", enabled && normalizedPreset != "none")
                .put("pitchSemitones", clampPitch(pitchSemitones))
                .put("formantShift", clampFormant(formantShift))
                .put("robotLevel", clampLevel(robotLevel))
                .put("echoLevel", clampLevel(echoLevel))
                .put("reverbLevel", clampLevel(reverbLevel))
        }

        companion object {
            fun preset(preset: String): VoiceEffects {
                return when (normalizePreset(preset)) {
                    "deep" -> VoiceEffects(
                        preset = "deep",
                        enabled = true,
                        pitchSemitones = -5.0,
                        formantShift = -0.35
                    )
                    "chipmunk" -> VoiceEffects(
                        preset = "chipmunk",
                        enabled = true,
                        pitchSemitones = 5.0,
                        formantShift = 0.35
                    )
                    "robot" -> VoiceEffects(
                        preset = "robot",
                        enabled = true,
                        robotLevel = 85
                    )
                    "echo" -> VoiceEffects(
                        preset = "echo",
                        enabled = true,
                        echoLevel = 55,
                        reverbLevel = 35
                    )
                    "broadcast" -> VoiceEffects(
                        preset = "broadcast",
                        enabled = true,
                        pitchSemitones = -1.0,
                        reverbLevel = 18
                    )
                    else -> VoiceEffects()
                }
            }

            fun normalizePreset(preset: String): String {
                return when (preset.trim().lowercase(Locale.US)) {
                    "deep", "male", "low" -> "deep"
                    "chipmunk", "child", "high" -> "chipmunk"
                    "robot", "robotic" -> "robot"
                    "echo", "reverb" -> "echo"
                    "broadcast", "studio", "radio" -> "broadcast"
                    else -> "none"
                }
            }

            fun clampPitch(value: Double): Double = value.coerceIn(-12.0, 12.0)

            fun clampFormant(value: Double): Double = value.coerceIn(-1.0, 1.0)

            fun clampLevel(value: Int): Int = value.coerceIn(0, 100)
        }
    }

    interface VideoEffectProcessor {
        fun onVideoEffectsChanged(effects: JSONObject)
        fun onFaceDetectionOptionsChanged(options: JSONObject) {}
    }

    interface VoiceEffectProcessor {
        fun onVoiceEffectsChanged(effects: JSONObject)
    }

    enum class ConnectionIndicator {
        DISCONNECTED,
        CONNECTING,
        CONNECTED,
        JOINING_ROOM,
        IN_ROOM,
        WAITING_FOR_PEER,
        PEER_CONNECTING,
        PEER_CONNECTED,
        RECONNECTING,
        FAILED
    }

    interface Listener {
        fun onConnected(socketId: String) {}
        fun onDisconnected(reason: String) {}
        fun onJoiningRoom(roomId: String) {}
        fun onRoomJoined(roomId: String) {}
        fun onRoomLeft(roomId: String) {}
        fun onRoomFull() {}
        fun onRoomError(message: String) {}
        fun onRoomState(participantCount: Int) {}
        fun onRoomUpdated(room: JSONObject) {}
        fun onRoomEntryNotification(event: JSONObject) {}
        fun onRoomKicked(event: JSONObject) {}
        fun onRoomKickHistory(event: JSONObject) {}
        fun onRoomLiked(event: JSONObject) {}
        fun onRoomShared(event: JSONObject) {}
        fun onWaitingForPeer() {}
        fun onPeerJoined(peerId: String) {}
        fun onPeerLeft(peerId: String) {}
        fun onParticipantJoined(peerId: String) {}
        fun onParticipantLeft(peerId: String, reason: String) {}
        fun onParticipantUpdated(peerId: String, micEnabled: Boolean, cameraEnabled: Boolean) {}
        fun onParticipantMicMuted(event: JSONObject) {}
        fun onMessageHistory(event: JSONObject) {}
        fun onMessageReceived(message: JSONObject) {}
        fun onMessageUpdated(message: JSONObject) {}
        fun onMessageBlocked(event: JSONObject) {}
        fun onMessageError(event: JSONObject) {}
        fun onCommentReceived(comment: JSONObject) {}
        fun onCommentCleaned(event: JSONObject) {}
        fun onGiftHistory(event: JSONObject) {}
        fun onGiftReceived(gift: JSONObject) {}
        fun onChatBanStateChanged(event: JSONObject) {}
        fun onChatBanHistory(event: JSONObject) {}
        fun onUserBlockUpdated(event: JSONObject) {}
        fun onYoutubeStateChanged(state: JSONObject) {}
        fun onYoutubeError(message: String) {}
        fun onSecurityChecked(result: JSONObject) {}
        fun onSecurityIncident(incident: JSONObject) {}
        fun onScreenShareStateChanged(peerId: String, enabled: Boolean) {}
        fun onVideoEffectsChanged(peerId: String, effects: JSONObject) {}
        fun onFaceDetectionResult(peerId: String, result: JSONObject) {}
        fun onLocalFaceDetectionResult(result: JSONObject) {}
        fun onVoiceEffectsChanged(peerId: String, effects: JSONObject) {}
        fun onLocalScreenShareStarted() {}
        fun onLocalScreenShareStopped() {}
        fun onLocalVideoEffectsChanged(effects: JSONObject) {}
        fun onLocalVoiceEffectsChanged(effects: JSONObject) {}
        fun onLivePkStateChanged(state: JSONObject) {}
        fun onLocalStream(stream: MediaStream) {}
        fun onRemoteStream(stream: MediaStream) {}
        fun onRemoteStreamForPeer(peerId: String, stream: MediaStream) {}
        fun onRemoteAudioTrack(peerId: String) {}
        fun onRemoteVideoTrack(peerId: String) {}
        fun onLocalAudioMuted(muted: Boolean) {}
        fun onNoiseCancellationChanged(enabled: Boolean) {}
        fun onLocalVideoEnabled(enabled: Boolean) {}
        fun onCameraSwitched(isFrontCamera: Boolean) {}
        fun onLocalMediaStateChanged(micEnabled: Boolean, cameraEnabled: Boolean, speakerEnabled: Boolean) {}
        fun onSpeakerphoneChanged(enabled: Boolean) {}
        fun onConnectionStateChanged(state: PeerConnection.PeerConnectionState) {}
        fun onRtcConnectionIndicatorChanged(indicator: ConnectionIndicator) {}
        fun onError(message: String) {}
    }

    private val eglBase = EglBase.create()
    private val pendingIceCandidatesByPeer = mutableMapOf<String, MutableList<IceCandidate>>()
    private val peerConnections = mutableMapOf<String, PeerConnection>()
    private val peersWithPendingLocalOffer = mutableSetOf<String>()
    private val peersWithPendingRecovery = mutableSetOf<String>()
    private val knownRtcPeerIds = mutableSetOf<String>()
    private val remoteVideoTracksByPeer = mutableMapOf<String, MutableSet<VideoTrack>>()
    private val remoteAudioTracksByPeer = mutableMapOf<String, MutableSet<AudioTrack>>()
    private val syntheticRemoteAudioStreamsByPeer = mutableMapOf<String, MediaStream>()
    private val remoteVideoLock = Any()
    private val mainHandler = Handler(Looper.getMainLooper())
    private val iceRestartAttemptsByPeer = mutableMapOf<String, Int>()
    private val peerConnectionFailureCounts = mutableMapOf<String, Int>()
    private var pendingRoomReconnect = false
    private var roomReconnectAttempts = 0
    private var activeRemoteVideoPeerId: String? = null
    private var activeRemoteVideoTrack: VideoTrack? = null
    private val videoCaptureFormats = listOf(
        VideoCaptureFormat(640, 480, 15),
        VideoCaptureFormat(640, 360, 15),
        VideoCaptureFormat(320, 240, 15),
        VideoCaptureFormat(960, 540, 15),
        VideoCaptureFormat(1280, 720, 15)
    )

    private var socket: Socket? = null
    private val signalingTransportProfiles = listOf(
        SignalingTransportProfile(arrayOf("websocket"), allowUpgrade = false),
        SignalingTransportProfile(arrayOf("polling", "websocket"), allowUpgrade = true),
        SignalingTransportProfile(arrayOf("polling"), allowUpgrade = false)
    )
    private var signalingTransportProfileIndex = 0
    private var audioDeviceModule: AudioDeviceModule? = null
    private var audioFocusRequest: AudioFocusRequest? = null
    private val audioFocusChangeListener = AudioManager.OnAudioFocusChangeListener { }
    private var peerConnectionFactory: PeerConnectionFactory? = null
    private var peerConnection: PeerConnection? = null
    private var localStream: MediaStream? = null
    private var remotePeerId: String? = null
    private var localRenderer: SurfaceViewRenderer? = null
    private var remoteRenderer: SurfaceViewRenderer? = null
    private var localVideoSink: VideoSink? = null
    private var remoteVideoSink: VideoSink? = null
    private var surfaceTextureHelper: SurfaceTextureHelper? = null
    private var videoCapturer: VideoCapturer? = null
    private var videoSource: VideoSource? = null
    private var audioSource: AudioSource? = null
    private var videoTrack: VideoTrack? = null
    private var audioTrack: AudioTrack? = null
    private val emulatorLikeDevice by lazy { isEmulatorLikeDevice() }
    private var forceRelayIce = false
    private var micEnabled = config.enableAudio
    private var cameraEnabled = false
    private var noiseCancellationEnabled = config.enableNoiseCancellation
    private var speakerEnabled = true
    private var screenShareEnabled = false
    private var videoEffects = createDefaultVideoEffects()
    private var voiceEffects = createDefaultVoiceEffects()
    private var currentRoomId: String? = null
    private var joiningRoomId: String? = null
    private var autoJoinRoomId: String? = null
    private var pendingLeaveRoomId: String? = null
    private var connectionIndicator = ConnectionIndicator.DISCONNECTED
    private var videoEffectProcessor: VideoEffectProcessor? = null
    private var voiceEffectProcessor: VoiceEffectProcessor? = null

    private class SignalingTransportProfile(
        val transports: Array<String>,
        val allowUpgrade: Boolean
    )

    private data class CapturedVideoTrack(
        val capturer: VideoCapturer,
        val source: VideoSource,
        val textureHelper: SurfaceTextureHelper,
        val track: VideoTrack
    )

    private data class VideoCaptureFormat(
        val width: Int,
        val height: Int,
        val fps: Int
    )

    private inline fun safeRtcCall(block: () -> Unit) {
        try {
            block()
        } catch (_: Throwable) {
        }
    }

    private fun isPeerConnectionActive(peerId: String, connection: PeerConnection): Boolean {
        if (peerConnections[peerId] !== connection) return false

        return !isPeerConnectionClosed(connection)
    }

    private fun isPeerConnectionClosed(connection: PeerConnection): Boolean {
        return try {
            connection.signalingState() == PeerConnection.SignalingState.CLOSED ||
                connection.connectionState() == PeerConnection.PeerConnectionState.CLOSED ||
                connection.iceConnectionState() == PeerConnection.IceConnectionState.CLOSED
        } catch (_: Throwable) {
            true
        }
    }

    private fun peerConnectionNeedsReset(connection: PeerConnection): Boolean {
        return try {
            isPeerConnectionClosed(connection) ||
                connection.connectionState() == PeerConnection.PeerConnectionState.FAILED ||
                connection.iceConnectionState() == PeerConnection.IceConnectionState.FAILED
        } catch (_: Throwable) {
            true
        }
    }

    private fun isClosedStateError(error: String?): Boolean {
        return error?.contains("closed", ignoreCase = true) == true
    }

    fun attachRenderers(
        localRenderer: SurfaceViewRenderer?,
        remoteRenderer: SurfaceViewRenderer?,
        initializeRenderers: Boolean = true
    ) {
        attachLocalRenderer(localRenderer, initializeRenderers)
        attachRemoteRenderer(remoteRenderer, initializeRenderers)
    }

    @JvmOverloads
    fun attachLocalRenderer(
        renderer: SurfaceViewRenderer?,
        initializeRenderer: Boolean = true
    ) {
        val previousRenderer = localRenderer

        if (previousRenderer === renderer) {
            return
        }

        previousRenderer?.let { safeRtcCall { detachLocalVideoSink(it) } }
        localRenderer = renderer

        renderer?.let {
            if (initializeRenderer) {
                try {
                    it.init(eglBase.eglBaseContext, null)
                } catch (error: Throwable) {
                    localRenderer = null
                    listener.onError(error.message ?: "Unable to initialize local video renderer")
                    return
                }
            }
            safeRtcCall { attachLocalVideoSink(it) }
        }
    }

    @JvmOverloads
    fun attachRemoteRenderer(
        renderer: SurfaceViewRenderer?,
        initializeRenderer: Boolean = true
    ) {
        val previousRenderer = remoteRenderer

        if (previousRenderer === renderer) {
            return
        }

        previousRenderer?.let { safeRtcCall { detachRemoteVideoSink(it) } }
        remoteRenderer = renderer

        renderer?.let { rendererView ->
            if (initializeRenderer) {
                try {
                    rendererView.init(eglBase.eglBaseContext, null)
                } catch (error: Throwable) {
                    remoteRenderer = null
                    listener.onError(error.message ?: "Unable to initialize remote video renderer")
                    return
                }
            }
            safeRtcCall { attachRemoteVideoSink(rendererView) }
        }
    }

    fun attachLocalVideoSink(sink: VideoSink?) {
        val previousSink = localVideoSink

        if (previousSink === sink) {
            return
        }

        previousSink?.let { previous ->
            safeRtcCall { videoTrack?.removeSink(previous) }
        }
        localVideoSink = sink
        sink?.let { next ->
            safeRtcCall { videoTrack?.addSink(next) }
        }
    }

    fun attachRemoteVideoSink(sink: VideoSink?) {
        val previousSink: VideoSink?
        val currentTrack: VideoTrack?

        synchronized(remoteVideoLock) {
            previousSink = remoteVideoSink

            if (previousSink === sink) {
                return
            }

            remoteVideoSink = sink
            currentTrack = activeRemoteVideoTrack
        }

        previousSink?.let { previous ->
            currentTrack?.let { track ->
                safeRtcCall { track.removeSink(previous) }
            }
        }
        sink?.let { nextSink ->
            currentTrack?.let { track ->
                safeRtcCall { track.addSink(nextSink) }
            }
        }
    }

    @JvmOverloads
    fun detachRenderers(releaseRenderers: Boolean = false) {
        localRenderer?.let { detachLocalRenderer(it, releaseRenderers) }
        remoteRenderer?.let { detachRemoteRenderer(it, releaseRenderers) }
    }

    @JvmOverloads
    fun detachLocalRenderer(
        renderer: SurfaceViewRenderer,
        releaseRenderer: Boolean = false
    ) {
        if (localRenderer !== renderer) {
            return
        }

        safeRtcCall { detachLocalVideoSink(renderer) }
        localRenderer = null

        if (releaseRenderer) {
            safeRtcCall { renderer.release() }
        }
    }

    @JvmOverloads
    fun detachRemoteRenderer(
        renderer: SurfaceViewRenderer,
        releaseRenderer: Boolean = false
    ) {
        if (remoteRenderer !== renderer) {
            return
        }

        safeRtcCall { detachRemoteVideoSink(renderer) }
        remoteRenderer = null

        if (releaseRenderer) {
            safeRtcCall { renderer.release() }
        }
    }

    fun detachLocalVideoSink(sink: VideoSink) {
        if (localVideoSink !== sink) {
            return
        }

        safeRtcCall { videoTrack?.removeSink(sink) }
        localVideoSink = null
    }

    fun detachRemoteVideoSink(sink: VideoSink) {
        if (remoteVideoSink !== sink) {
            return
        }

        safeRtcCall { removeRemoteVideoSink(sink) }
        remoteVideoSink = null
    }

    fun accessTokenInfo(): AccessTokenInfo {
        return parseAccessToken(config.accessToken)
    }

    fun requiredAndroidPermissions(): List<String> {
        return requiredAndroidPermissions(config)
    }

    fun missingRequiredAndroidPermissions(): List<String> {
        return requiredAndroidPermissionsForCurrentState().filter { permission ->
            context.checkSelfPermission(permission) != PackageManager.PERMISSION_GRANTED
        }
    }

    fun hasRequiredAndroidPermissions(): Boolean {
        return missingRequiredAndroidPermissions().isEmpty()
    }

    private fun requiredAndroidPermissionsForCurrentState(): List<String> {
        return requiredAndroidPermissions().filterNot { permission ->
            permission == Manifest.permission.CAMERA && !cameraEnabled
        }
    }

    @JvmOverloads
    fun start(initialEffects: JSONObject? = null) {
        val roomId = config.roomId

        if (roomId.isBlank()) {
            listener.onRoomError("Room id is required")
            return
        }

        when (RtcServiceSdk.normalizeRtcMode(config.rtcMode)) {
            "voice",
            "audio",
            "voice_call",
            "one_to_one_voice",
            "one_to_one_voice_call",
            "group_voice",
            "group_voice_chat",
            "youtube",
            "youtube_room" -> connectAndJoin(roomId)
            "solo_video_live",
            "solo_live" -> connectAndJoinSoloVideoLive(roomId, initialEffects)
            "live_pk",
            "pk" -> connectAndJoinLivePkRoom(roomId, initialEffects)
            else -> {
                if (config.enableVideo) {
                    connectAndJoinVideoCall(roomId, initialEffects)
                } else {
                    connectAndJoin(roomId)
                }
            }
        }
    }

    fun connect() {
        if (config.accessToken.isBlank()) {
            listener.onError("Access token must be provided by host app code (not UI)")
            return
        }

        if (socket?.connected() == true) {
            listener.onConnected(socket?.id().orEmpty())
            return
        }

        signalingTransportProfileIndex = 0
        updateConnectionIndicator(ConnectionIndicator.CONNECTING)
        connectSocketWithTransportProfile(signalingTransportProfileIndex)
    }

    private fun connectSocketWithTransportProfile(profileIndex: Int) {
        val profile = signalingTransportProfiles.getOrNull(profileIndex) ?: signalingTransportProfiles.first()
        val options = IO.Options().apply {
            auth = mapOf("token" to config.accessToken)
            transports = profile.transports
            upgrade = profile.allowUpgrade
            rememberUpgrade = false
            forceNew = true
            multiplex = false
            reconnection = true
            reconnectionAttempts = 5
            reconnectionDelay = 1_000L
            reconnectionDelayMax = 5_000L
            randomizationFactor = 0.5
            timeout = 20_000L
            query = "token=${URLEncoder.encode(config.accessToken, "UTF-8")}"
            extraHeaders = mapOf("Authorization" to listOf("Bearer ${config.accessToken}"))
        }

        socket?.off()
        socket?.disconnect()
        socket = IO.socket(config.signalingUrl, options).also { socket ->
            bindSocketEvents(socket)
            socket.connect()
        }
    }

    fun connectAndJoin(roomId: String = config.roomId) {
        if (roomId.isBlank()) {
            listener.onRoomError("Room id is required")
            return
        }

        if (!ensureLocalMediaStarted()) {
            return
        }

        autoJoinRoomId = roomId

        if (socket?.connected() == true) {
            autoJoinRoomId = null
            joinRoom(roomId)
            return
        }

        connect()
    }

    fun connectAndJoinVideoCall(roomId: String = config.roomId, initialEffects: JSONObject? = null) {
        prepareVideoRoom(initialEffects)
        connectAndJoin(roomId)
    }

    fun connectAndJoinOneToOneVideoCall(roomId: String = config.roomId, initialEffects: JSONObject? = null) {
        connectAndJoinVideoCall(roomId, initialEffects)
    }

    fun connectAndJoinSoloVideoLive(roomId: String = config.roomId, initialEffects: JSONObject? = null) {
        prepareVideoRoom(initialEffects)
        connectAndJoin(roomId)
    }

    fun connectAndJoinLivePkRoom(roomId: String = config.roomId, initialEffects: JSONObject? = null) {
        prepareVideoRoom(initialEffects)
        connectAndJoin(roomId)
    }

    fun joinAudioRoom(roomId: String = config.roomId) {
        cameraEnabled = false
        videoTrack?.setEnabled(false)
        listener.onLocalVideoEnabled(false)
        emitMediaState()
        joinRoom(roomId)
    }

    fun joinVoiceCall(roomId: String = config.roomId) {
        joinAudioRoom(roomId)
    }

    fun joinOneToOneVoiceCall(roomId: String = config.roomId) {
        joinAudioRoom(roomId)
    }

    fun joinGroupVoiceRoom(roomId: String = config.roomId) {
        joinAudioRoom(roomId)
    }

    fun joinGroupVoiceChat(roomId: String = config.roomId) {
        joinGroupVoiceRoom(roomId)
    }

    fun joinYoutubeRoom(roomId: String = config.roomId) {
        joinAudioRoom(roomId)
    }

    fun joinVideoRoom(roomId: String = config.roomId, initialEffects: JSONObject? = null) {
        prepareVideoRoom(initialEffects)
        joinRoom(roomId)
    }

    fun joinVideoCall(roomId: String = config.roomId, initialEffects: JSONObject? = null) {
        joinVideoRoom(roomId, initialEffects)
    }

    fun joinOneToOneVideoCall(roomId: String = config.roomId, initialEffects: JSONObject? = null) {
        joinVideoCall(roomId, initialEffects)
    }

    fun joinGroupVideoRoom(roomId: String = config.roomId, initialEffects: JSONObject? = null) {
        joinVideoRoom(roomId, initialEffects)
    }

    fun joinGroupVideoChat(roomId: String = config.roomId, initialEffects: JSONObject? = null) {
        joinGroupVideoRoom(roomId, initialEffects)
    }

    fun joinSoloVideoLive(roomId: String = config.roomId, initialEffects: JSONObject? = null) {
        joinVideoRoom(roomId, initialEffects)
    }

    fun joinLivePkRoom(roomId: String = config.roomId, initialEffects: JSONObject? = null) {
        joinVideoRoom(roomId, initialEffects)
    }

    fun joinLiveVideoPkRoom(roomId: String = config.roomId, initialEffects: JSONObject? = null) {
        joinLivePkRoom(roomId, initialEffects)
    }

    fun joinRoom(roomId: String = config.roomId) {
        if (roomId.isBlank()) {
            listener.onRoomError("Room id is required")
            return
        }

        if (socket?.connected() != true) {
            listener.onError("Connect before joining a room")
            return
        }

        if (!ensureLocalMediaStarted()) {
            return
        }

        joiningRoomId = roomId
        updateConnectionIndicator(ConnectionIndicator.JOINING_ROOM)
        val normalizedRtcMode = RtcServiceSdk.normalizeRtcMode(config.rtcMode)
        val joinPayload = JSONObject()
            .put("roomId", roomId)
            .put("rtcMode", config.rtcMode)
            .put("rtc_mode", config.rtcMode)
            .put("micEnabled", micEnabled)
            .put("cameraEnabled", cameraEnabled)
            .put("noiseCancellationEnabled", noiseCancellationEnabled)
            .put("screenShareEnabled", screenShareEnabled)
            .put("videoEffects", videoEffects)
            .put("voiceEffects", voiceEffects)
            .put("speakerEnabled", speakerEnabled)

        if (normalizedRtcMode == "voice_call" || normalizedRtcMode == "video_call") {
            joinPayload
                .put("maxParticipants", 2)
                .put("max_participants", 2)
                .put("maxMicCount", 2)
                .put("max_mic_count", 2)
        }

        socket?.emit(
            "room:join",
            joinPayload
        )
        listener.onJoiningRoom(roomId)
    }

    fun startLocalMedia() {
        ensureLocalMediaStarted()
    }

    private fun ensureLocalMediaStarted(): Boolean {
        if (localStream != null) {
            localStream?.let { listener.onLocalStream(it) }
            return true
        }

        val missingPermissions = missingRequiredAndroidPermissions()

        if (missingPermissions.isNotEmpty()) {
            listener.onError("Missing Android runtime permissions: ${missingPermissions.joinToString(", ")}")
            return false
        }

        val factory = try {
            getPeerConnectionFactory()
        } catch (error: Throwable) {
            listener.onError(error.message ?: "Unable to initialize RTC audio engine")
            return false
        }

        val stream = try {
            factory.createLocalMediaStream("local-${UUID.randomUUID()}")
        } catch (error: Throwable) {
            listener.onError(error.message ?: "Unable to create local media stream")
            return false
        }

        if (config.enableAudio) {
            val audio = try {
                createLocalAudioTrack(factory)
            } catch (error: Throwable) {
                listener.onError(error.message ?: "Unable to start microphone capture")
                return false
            }
            try {
                stream.addTrack(audio)
            } catch (error: Throwable) {
                listener.onError(error.message ?: "Unable to attach microphone track")
                audio.dispose()
                stream.dispose()
                return false
            }
        }

        if (config.enableVideo && cameraEnabled) {
            val video = createLocalVideoTrack(factory)

            if (video == null) {
                listener.onError("Unable to start camera capture")
                return false
            }

            try {
                stream.addTrack(video)
            } catch (error: Throwable) {
                listener.onError(error.message ?: "Unable to attach camera track")
                video.dispose()
                stream.dispose()
                return false
            }
        }

        localStream = stream
        listener.onLocalStream(stream)
        return true
    }

    fun leaveRoom() {
        val roomId = currentRoomId ?: joiningRoomId ?: pendingLeaveRoomId ?: config.roomId
        val shouldNotifyRoomLeft = currentRoomId != null || joiningRoomId != null || socket?.connected() != true
        socket?.emit("room:leave")
        closePeerConnection()

        currentRoomId = null
        joiningRoomId = null
        autoJoinRoomId = null
        pendingLeaveRoomId = null

        updateConnectionIndicator(
            if (socket?.connected() == true) ConnectionIndicator.CONNECTED else ConnectionIndicator.DISCONNECTED
        )

        if (shouldNotifyRoomLeft) {
            listener.onRoomLeft(roomId)
        }
    }

    fun muteLocalAudio(muted: Boolean) {
        micEnabled = !muted
        audioTrack?.setEnabled(micEnabled)
        audioDeviceModule?.setMicrophoneMute(muted)
        peerConnections.values.forEach { connection ->
            safeRtcCall { connection.setAudioRecording(micEnabled) }
        }
        emitMediaState()
        listener.onLocalAudioMuted(muted)
    }

    fun setNoiseCancellationEnabled(enabled: Boolean): Boolean {
        val changed = noiseCancellationEnabled != enabled
        noiseCancellationEnabled = enabled

        if (localStream != null && config.enableAudio) {
            if (changed) {
                replaceLocalAudioTrack()
            } else {
                audioTrack?.let { applyAudioProcessingOptions(it) }
            }
        }

        emitMediaState()
        listener.onNoiseCancellationChanged(enabled)
        return noiseCancellationEnabled
    }

    fun isNoiseCancellationEnabled(): Boolean {
        return noiseCancellationEnabled
    }

    fun enableNoiseCancellation(): Boolean {
        return setNoiseCancellationEnabled(true)
    }

    fun disableNoiseCancellation(): Boolean {
        return setNoiseCancellationEnabled(false)
    }

    fun toggleNoiseCancellation(): Boolean {
        val enabled = !noiseCancellationEnabled
        setNoiseCancellationEnabled(enabled)
        return enabled
    }

    fun setLocalVideoEnabled(enabled: Boolean) {
        if (enabled && !config.enableVideo) {
            listener.onError("Video is disabled in this SDK config")
            return
        }

        cameraEnabled = enabled

        if (enabled && videoTrack == null) {
            val factory = try {
                getPeerConnectionFactory()
            } catch (error: Throwable) {
                cameraEnabled = false
                listener.onError(error.message ?: "Unable to initialize RTC video engine")
                emitMediaState()
                listener.onLocalVideoEnabled(false)
                return
            }
            val track = try {
                createLocalVideoTrack(factory)
            } catch (error: Throwable) {
                cameraEnabled = false
                disposeLocalVideoCapture()
                listener.onError(error.message ?: "Unable to start camera capture")
                emitMediaState()
                listener.onLocalVideoEnabled(false)
                return
            }

            if (track == null) {
                cameraEnabled = false
                emitMediaState()
                listener.onLocalVideoEnabled(false)
                return
            }

            track.let {
                val stream = localStream

                if (stream != null) {
                    try {
                        stream.addTrack(it)
                        peerConnections.values.forEach { connection ->
                            ensureVideoTransceiver(connection, it, stream.id)
                        }
                        peerConnections.keys.toList().forEach { createOffer(it) }
                    } catch (error: Throwable) {
                        cameraEnabled = false
                        disposeLocalVideoCapture()
                        listener.onError(error.message ?: "Unable to attach camera track")
                        emitMediaState()
                        listener.onLocalVideoEnabled(false)
                        return
                    }
                }
            }
        }

        videoTrack?.setEnabled(enabled)
        if (enabled) {
            val stream = localStream
            val track = videoTrack

            if (stream != null && track != null) {
                try {
                    if (stream.videoTracks.none { it === track }) {
                        stream.addTrack(track)
                    }
                    peerConnections.values.forEach { connection ->
                        ensureVideoTransceiver(connection, track, stream.id)
                    }
                } catch (error: Throwable) {
                    cameraEnabled = false
                    listener.onError(error.message ?: "Unable to publish camera track")
                    emitMediaState()
                    listener.onLocalVideoEnabled(false)
                    return
                }
            }
        }
        emitMediaState()
        listener.onLocalVideoEnabled(enabled)
    }

    fun switchCamera(): Boolean {
        if (!config.enableVideo) {
            listener.onError("Video is disabled in this SDK config")
            return false
        }

        val cameraCapturer = videoCapturer as? CameraVideoCapturer

        if (cameraCapturer == null) {
            listener.onError("No camera capturer is available")
            return false
        }

        cameraCapturer.switchCamera(object : CameraVideoCapturer.CameraSwitchHandler {
            override fun onCameraSwitchDone(isFrontCamera: Boolean) {
                listener.onCameraSwitched(isFrontCamera)
            }

            override fun onCameraSwitchError(error: String?) {
                listener.onError(error ?: "Unable to switch camera")
            }
        })

        return true
    }

    fun setScreenShareEnabled(enabled: Boolean) {
        screenShareEnabled = enabled
        emitScreenShareState(enabled)
    }

    fun startScreenShare(
        mediaProjectionPermissionResultData: Intent,
        mediaProjectionCallback: MediaProjection.Callback,
        width: Int = config.videoWidth,
        height: Int = config.videoHeight,
        fps: Int = config.videoFps
    ): Boolean {
        return startScreenShare(
            ScreenCapturerAndroid(mediaProjectionPermissionResultData, mediaProjectionCallback),
            width,
            height,
            fps
        )
    }

    fun startScreenShare(
        screenCapturer: VideoCapturer,
        width: Int = config.videoWidth,
        height: Int = config.videoHeight,
        fps: Int = config.videoFps
    ): Boolean {
        if (!config.enableVideo) {
            listener.onError("Video is disabled in this SDK config")
            return false
        }

        cameraEnabled = true
        val replaced = replaceLocalVideoTrack(screenCapturer, width, height, fps)

        if (replaced) {
            screenShareEnabled = true
            emitScreenShareState(true)
            listener.onLocalScreenShareStarted()
        }

        return replaced
    }

    fun stopScreenShare(
        width: Int = config.videoWidth,
        height: Int = config.videoHeight,
        fps: Int = config.videoFps
    ): Boolean {
        if (!screenShareEnabled) {
            return true
        }

        val cameraCapturer = createCameraCapturer()

        if (cameraCapturer == null) {
            listener.onError("No camera capturer is available")
            return false
        }

        val replaced = replaceLocalVideoTrack(cameraCapturer, width, height, fps)

        if (replaced) {
            screenShareEnabled = false
            emitScreenShareState(false)
            listener.onLocalScreenShareStopped()
        }

        return replaced
    }

    fun setCameraCapturer(
        capturer: VideoCapturer,
        width: Int = config.videoWidth,
        height: Int = config.videoHeight,
        fps: Int = config.videoFps
    ): Boolean {
        if (!config.enableVideo) {
            listener.onError("Video is disabled in this SDK config")
            return false
        }

        cameraEnabled = true
        val replaced = replaceLocalVideoTrack(capturer, width, height, fps)

        if (replaced && screenShareEnabled) {
            screenShareEnabled = false
            emitScreenShareState(false)
            listener.onLocalScreenShareStopped()
        }

        return replaced
    }

    fun setVideoEffectProcessor(processor: VideoEffectProcessor?) {
        videoEffectProcessor = processor
        processor?.onVideoEffectsChanged(JSONObject(videoEffects.toString()))
        processor?.onFaceDetectionOptionsChanged(createFaceDetectionOptions(videoEffects))
    }

    fun setVideoEffects(effects: JSONObject) {
        videoEffects = mergeJsonObjects(videoEffects, effects)
        val effectsSnapshot = JSONObject(videoEffects.toString())
        videoEffectProcessor?.onVideoEffectsChanged(effectsSnapshot)
        videoEffectProcessor?.onFaceDetectionOptionsChanged(createFaceDetectionOptions(effectsSnapshot))
        socket?.emit("video:effects", videoEffects)
        emitMediaState()
        listener.onLocalVideoEffectsChanged(JSONObject(effectsSnapshot.toString()))
    }

    fun setVideoEffects(effects: VideoEffects) {
        setVideoEffects(effects.toJson())
    }

    fun setVideoFilter(filter: String) {
        setVideoEffects(JSONObject().put("filter", filter.ifBlank { "none" }))
    }

    fun setAiFilter(aiFilter: String) {
        setVideoEffects(JSONObject().put("aiFilter", aiFilter.ifBlank { "none" }))
    }

    fun setSticker(sticker: String) {
        setVideoEffects(JSONObject().put("sticker", sticker))
    }

    fun setSticker(sticker: String, intensity: Int) {
        setVideoEffects(
            JSONObject()
                .put("sticker", sticker)
                .put("stickerIntensity", clampEffectLevel(intensity))
        )
    }

    fun setFaceDetectEnabled(enabled: Boolean) {
        setVideoEffects(JSONObject().put("faceDetectEnabled", enabled))
    }

    fun setFaceDetectionOptions(
        enabled: Boolean = true,
        landmarksEnabled: Boolean = true,
        contourEnabled: Boolean = false,
        minConfidence: Double = 0.65,
        maxFaces: Int = 1
    ) {
        val options = JSONObject()
            .put("enabled", enabled)
            .put("landmarksEnabled", landmarksEnabled)
            .put("contourEnabled", contourEnabled)
            .put("minConfidence", minConfidence.coerceIn(0.0, 1.0))
            .put("maxFaces", maxFaces.coerceIn(1, 8))

        setVideoEffects(
            JSONObject()
                .put("faceDetectEnabled", enabled)
                .put("faceLandmarksEnabled", landmarksEnabled)
                .put("faceContourEnabled", contourEnabled)
                .put("faceDetection", options)
        )
    }

    fun setBeautyEnabled(enabled: Boolean, beautyLevel: Int = if (enabled) 65 else 0) {
        setVideoEffects(
            JSONObject()
                .put("beautyEnabled", enabled)
                .put("beautyLevel", clampEffectLevel(beautyLevel))
        )
    }

    fun setBeautyLevels(
        beautyLevel: Int = 65,
        smoothingLevel: Int = 55,
        whiteningLevel: Int = 35,
        eyeLevel: Int = 20,
        faceSlimLevel: Int = 20
    ) {
        setVideoEffects(
            JSONObject()
                .put("beautyEnabled", true)
                .put("faceDetectEnabled", true)
                .put("beautyLevel", clampEffectLevel(beautyLevel))
                .put("smoothingLevel", clampEffectLevel(smoothingLevel))
                .put("whiteningLevel", clampEffectLevel(whiteningLevel))
                .put("eyeLevel", clampEffectLevel(eyeLevel))
                .put("faceSlimLevel", clampEffectLevel(faceSlimLevel))
        )
    }

    fun setBeautyMakeup(makeup: JSONObject) {
        setVideoEffects(
            JSONObject()
                .put("beautyEnabled", true)
                .put("faceDetectEnabled", true)
                .put("makeup", JSONObject(makeup.toString()))
        )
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
        setVideoEffects(
            JSONObject()
                .put("beautyEnabled", true)
                .put("faceDetectEnabled", true)
                .put("faceLandmarksEnabled", true)
                .put("makeupIntensity", clampEffectLevel(intensity))
                .put(
                    "makeup",
                    VideoEffects.makeup(
                        lipstick = lipstick,
                        blush = blush,
                        eyeliner = eyeliner,
                        eyeshadow = eyeshadow,
                        eyebrow = eyebrow,
                        contour = contour,
                        intensity = intensity
                    )
                )
        )
    }

    fun applyLiveBeautyPreset(preset: String = "natural") {
        applyVideoEffectPreset(preset)
    }

    fun applyVideoEffectPreset(preset: String = "natural") {
        setVideoEffects(VideoEffects.preset(preset))
    }

    fun getVideoEffectCatalog(): JSONObject {
        return VideoEffects.catalog()
    }

    fun reportFaceDetectionResult(result: JSONObject, broadcast: Boolean = false) {
        val payload = JSONObject(result.toString())
            .put("enabled", videoEffects.optBoolean("faceDetectEnabled", false))
            .put("updatedAt", System.currentTimeMillis())

        listener.onLocalFaceDetectionResult(JSONObject(payload.toString()))

        if (broadcast) {
            socket?.emit("face:detected", payload)
        }
    }

    fun clearVideoEffects() {
        videoEffects = createDefaultVideoEffects()
        val effectsSnapshot = JSONObject(videoEffects.toString())
        videoEffectProcessor?.onVideoEffectsChanged(effectsSnapshot)
        videoEffectProcessor?.onFaceDetectionOptionsChanged(createFaceDetectionOptions(effectsSnapshot))
        socket?.emit("video:effects", videoEffects)
        emitMediaState()
        listener.onLocalVideoEffectsChanged(JSONObject(effectsSnapshot.toString()))
    }

    fun getVideoEffects(): JSONObject {
        return JSONObject(videoEffects.toString())
    }

    fun setVoiceEffectProcessor(processor: VoiceEffectProcessor?) {
        voiceEffectProcessor = processor
        processor?.onVoiceEffectsChanged(JSONObject(voiceEffects.toString()))
    }

    fun setVoiceEffects(effects: JSONObject) {
        voiceEffects = mergeVoiceEffects(voiceEffects, effects)
        voiceEffectProcessor?.onVoiceEffectsChanged(JSONObject(voiceEffects.toString()))
        socket?.emit("voice:effects", voiceEffects)
        emitMediaState()
        listener.onLocalVoiceEffectsChanged(JSONObject(voiceEffects.toString()))
    }

    fun setVoiceEffects(effects: VoiceEffects) {
        setVoiceEffects(effects.toJson())
    }

    fun setVoiceChangerPreset(preset: String) {
        setVoiceEffects(VoiceEffects.preset(preset))
    }

    fun clearVoiceEffects() {
        voiceEffects = createDefaultVoiceEffects()
        voiceEffectProcessor?.onVoiceEffectsChanged(JSONObject(voiceEffects.toString()))
        socket?.emit("voice:effects", voiceEffects)
        emitMediaState()
        listener.onLocalVoiceEffectsChanged(JSONObject(voiceEffects.toString()))
    }

    fun getVoiceEffects(): JSONObject {
        return JSONObject(voiceEffects.toString())
    }

    fun setSpeakerphoneOn(enabled: Boolean) {
        speakerEnabled = enabled
        audioDeviceModule?.setSpeakerMute(false)
        configureAudioForCall()
        emitMediaState()
        listener.onSpeakerphoneChanged(enabled)
    }

    fun setYoutubeVideo(
        videoIdOrUrl: String,
        title: String? = null,
        positionSeconds: Double = 0.0,
        playbackState: String = "ready"
    ) {
        val payload = JSONObject()
            .put("positionSeconds", positionSeconds)
            .put("playbackState", playbackState)

        if (videoIdOrUrl.startsWith("http://") || videoIdOrUrl.startsWith("https://")) {
            payload.put("videoUrl", videoIdOrUrl)
        } else {
            payload.put("videoId", videoIdOrUrl)
        }

        title?.takeIf { it.isNotBlank() }?.let { payload.put("title", it) }
        updateYoutubeState(payload)
    }

    fun selectYoutubeVideo(
        videoIdOrUrl: String,
        title: String? = null,
        positionSeconds: Double = 0.0,
        playbackState: String = "ready"
    ) {
        setYoutubeVideo(videoIdOrUrl, title, positionSeconds, playbackState)
    }

    fun setYoutubeVideoFile(
        videoIdOrUrl: String,
        title: String? = null,
        positionSeconds: Double = 0.0,
        playbackState: String = "ready"
    ) {
        setYoutubeVideo(videoIdOrUrl, title, positionSeconds, playbackState)
    }

    fun playYoutube(positionSeconds: Double? = null) {
        updateYoutubeState(
            JSONObject()
                .put("playbackState", "playing")
                .apply {
                    positionSeconds?.let { put("positionSeconds", it) }
                }
        )
    }

    fun pauseYoutube(positionSeconds: Double? = null) {
        updateYoutubeState(
            JSONObject()
                .put("playbackState", "paused")
                .apply {
                    positionSeconds?.let { put("positionSeconds", it) }
                }
        )
    }

    fun stopYoutube(positionSeconds: Double? = null) {
        updateYoutubeState(
            JSONObject()
                .put("playbackState", "stopped")
                .apply {
                    positionSeconds?.let { put("positionSeconds", it) }
                }
        )
    }

    fun seekYoutube(positionSeconds: Double) {
        updateYoutubeState(JSONObject().put("positionSeconds", positionSeconds))
    }

    fun updateYoutubeState(payload: JSONObject) {
        socket?.emit("youtube:update", payload)
    }

    fun syncYoutubePlayback(payload: JSONObject) {
        updateYoutubeState(payload)
    }

    fun updateLivePkState(payload: JSONObject) {
        socket?.emit("live:pk:update", payload)
    }

    fun startLivePk(opponentUserId: String? = null, metadata: JSONObject? = null) {
        val payload = JSONObject()
            .put("status", if (opponentUserId.isNullOrBlank()) "matching" else "active")

        opponentUserId?.takeIf { it.isNotBlank() }?.let { payload.put("opponentUserId", it) }
        metadata?.let { payload.put("metadata", it) }
        updateLivePkState(payload)
    }

    fun updateLivePkScore(hostScore: Int, opponentScore: Int, metadata: JSONObject? = null) {
        val payload = JSONObject()
            .put("status", "active")
            .put("hostScore", hostScore)
            .put("opponentScore", opponentScore)

        metadata?.let { payload.put("metadata", it) }
        updateLivePkState(payload)
    }

    fun endLivePk(metadata: JSONObject? = null) {
        val payload = JSONObject().put("status", "ended")

        metadata?.let { payload.put("metadata", it) }
        updateLivePkState(payload)
    }

    fun checkSecurity(text: String, category: String = "text") {
        socket?.emit(
            "security:check",
            JSONObject()
                .put("text", text)
                .put("category", category)
        )
    }

    fun checkAiSecurity(text: String, category: String = "text") {
        checkSecurity(text, category)
    }

    fun reportSecurityIncident(
        message: String,
        category: String = "manual_report",
        targetUserId: String? = null,
        severity: String? = null,
        blocked: Boolean? = null,
        metadata: JSONObject? = null
    ) {
        val payload = JSONObject()
            .put("message", message)
            .put("category", category)

        targetUserId?.takeIf { it.isNotBlank() }?.let { payload.put("targetUserId", it) }
        severity?.takeIf { it.isNotBlank() }?.let { payload.put("severity", it) }
        blocked?.let { payload.put("blocked", it) }
        metadata?.let { payload.put("metadata", it) }

        socket?.emit("security:report", payload)
    }

    fun reportAiSecurityIncident(
        message: String,
        category: String = "manual_report",
        targetUserId: String? = null,
        severity: String? = null,
        blocked: Boolean? = null,
        metadata: JSONObject? = null
    ) {
        reportSecurityIncident(message, category, targetUserId, severity, blocked, metadata)
    }

    fun sendMessage(text: String, replyToMessageId: String? = null, metadata: JSONObject? = null) {
        if (text.isBlank()) {
            throw IllegalArgumentException("Message text is required")
        }

        val payload = JSONObject()
            .put("kind", "message")
            .put("text", text)

        replyToMessageId?.takeIf { it.isNotBlank() }?.let { payload.put("replyToMessageId", it) }
        metadata?.let { payload.put("metadata", it) }
        emitMessageEvent("message:send", payload)
    }

    fun replyToMessage(messageId: String, text: String, metadata: JSONObject? = null) {
        sendMessage(text, messageId, metadata)
    }

    fun sendComment(text: String, replyToMessageId: String? = null, metadata: JSONObject? = null) {
        if (text.isBlank()) {
            throw IllegalArgumentException("Comment text is required")
        }

        val payload = JSONObject().put("text", text)

        replyToMessageId?.takeIf { it.isNotBlank() }?.let { payload.put("replyToMessageId", it) }
        metadata?.let { payload.put("metadata", it) }
        emitMessageEvent("comment:send", payload)
    }

    fun replyToComment(messageId: String, text: String, metadata: JSONObject? = null) {
        sendComment(text, messageId, metadata)
    }

    fun sendVoiceMessage(
        mediaUrl: String,
        durationSeconds: Double = 0.0,
        mimeType: String = "audio/webm",
        replyToMessageId: String? = null,
        metadata: JSONObject? = null
    ) {
        if (mediaUrl.isBlank()) {
            throw IllegalArgumentException("Voice message media URL is required")
        }

        val payload = JSONObject()
            .put("kind", "voice")
            .put("mediaUrl", mediaUrl)
            .put("durationSeconds", durationSeconds)
            .put("mimeType", mimeType)

        replyToMessageId?.takeIf { it.isNotBlank() }?.let { payload.put("replyToMessageId", it) }
        metadata?.let { payload.put("metadata", it) }
        emitMessageEvent("message:send", payload)
    }

    fun sendImageMessage(
        mediaUrl: String,
        caption: String = "",
        mimeType: String? = null,
        replyToMessageId: String? = null,
        metadata: JSONObject? = null
    ) {
        if (mediaUrl.isBlank()) {
            throw IllegalArgumentException("Image message media URL is required")
        }

        val payload = JSONObject()
            .put("kind", "image")
            .put("mediaUrl", mediaUrl)
            .put("text", caption)

        mimeType?.takeIf { it.isNotBlank() }?.let { payload.put("mimeType", it) }
        replyToMessageId?.takeIf { it.isNotBlank() }?.let { payload.put("replyToMessageId", it) }
        metadata?.let { payload.put("metadata", it) }
        emitMessageEvent("message:send", payload)
    }

    fun requestMessageHistory(limit: Int = 50) {
        val payload = JSONObject().put("limit", limit)

        requireJoinedSocket("requesting message history").emit(
            "message:list",
            payload,
            Ack { args ->
                val response = args.firstJSONObjectOrNull() ?: return@Ack
                response.ackErrorMessage()?.let { message ->
                    listener.onMessageError(JSONObject().put("error", message))
                    return@Ack
                }
                listener.onMessageHistory(response)
            }
        )
    }

    fun unsendMessage(messageId: String) {
        if (messageId.isBlank()) {
            throw IllegalArgumentException("Message id is required")
        }

        emitMessageEvent("message:unsend", JSONObject().put("messageId", messageId))
    }

    fun deleteMessage(messageId: String, forMe: Boolean = false) {
        if (messageId.isBlank()) {
            throw IllegalArgumentException("Message id is required")
        }

        emitMessageEvent(
            "message:delete",
            JSONObject()
                .put("messageId", messageId)
                .put("forMe", forMe)
        )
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
        if (giftId.isBlank()) {
            throw IllegalArgumentException("Gift id is required")
        }

        if (assetUrl.isBlank()) {
            throw IllegalArgumentException("Gift asset URL is required")
        }

        val normalizedAssetType = normalizeGiftAssetType(assetType, assetUrl)
        val payload = JSONObject()
            .put("giftId", giftId)
            .put("name", name.ifBlank { "Gift" })
            .put("assetUrl", assetUrl)
            .put("assetType", normalizedAssetType)
            .put("quantity", quantity)

        receiverUserId?.takeIf { it.isNotBlank() }?.let { payload.put("receiverUserId", it) }
        metadata?.let { payload.put("metadata", it) }
        requireJoinedSocket("sending a gift").emit(
            "gift:send",
            payload,
            Ack { args ->
                val response = args.firstJSONObjectOrNull() ?: return@Ack
                response.ackErrorMessage()?.let { message ->
                    listener.onError(message)
                    return@Ack
                }

                response.optJSONObject("gift")?.let { gift ->
                    listener.onGiftReceived(gift)
                }
            }
        )
    }

    fun updateRoomProfile(name: String? = null, profilePictureUrl: String? = null) {
        val payload = JSONObject()

        name?.takeIf { it.isNotBlank() }?.let { payload.put("name", it) }
        profilePictureUrl?.takeIf { it.isNotBlank() }?.let { payload.put("profilePictureUrl", it) }
        socket?.emit("room:profile:update", payload)
    }

    fun updateRoomSettings(settings: JSONObject) {
        socket?.emit("room:settings:update", settings)
    }

    fun updateRoomMicAmount(maxMicCount: Int) {
        updateRoomSettings(JSONObject().put("maxMicCount", maxMicCount))
    }

    fun setPrivateRoomPassword(password: String) {
        updateRoomSettings(
            JSONObject()
                .put("privacyType", "private")
                .put("password", password)
        )
    }

    fun clearPrivateRoomPassword() {
        updateRoomSettings(
            JSONObject()
                .put("privacyType", "public")
                .put("clearPassword", true)
        )
    }

    fun setRoomEntryNotificationEnabled(enabled: Boolean) {
        updateRoomSettings(JSONObject().put("entryNotificationsEnabled", enabled))
    }

    fun setRoomTheme(theme: JSONObject) {
        socket?.emit("room:theme:update", JSONObject().put("theme", theme))
    }

    fun setRoomAnnouncement(text: String, pinned: Boolean = true) {
        socket?.emit(
            "room:announcement:update",
            JSONObject()
                .put("text", text)
                .put("pinned", pinned)
        )
    }

    fun updateRoomAdmins(admins: JSONArray = JSONArray(), superAdmins: JSONArray = JSONArray()) {
        socket?.emit(
            "room:admins:update",
            JSONObject()
                .put("admins", admins)
                .put("superAdmins", superAdmins)
        )
    }

    fun kickUserFromRoom(
        targetUserId: String? = null,
        targetSocketId: String? = null,
        reason: String? = null,
        permanent: Boolean = false,
        durationSeconds: Int = 0,
        metadata: JSONObject? = null
    ) {
        val payload = JSONObject()
            .put("permanent", permanent)
            .put("durationSeconds", durationSeconds)

        targetUserId?.takeIf { it.isNotBlank() }?.let { payload.put("targetUserId", it) }
        targetSocketId?.takeIf { it.isNotBlank() }?.let { payload.put("targetSocketId", it) }
        reason?.takeIf { it.isNotBlank() }?.let { payload.put("reason", it) }
        metadata?.let { payload.put("metadata", it) }
        socket?.emit("room:kick", payload)
    }

    fun requestKickHistory() {
        socket?.emit("room:kick:history:list", JSONObject())
    }

    fun editKickHistory(historyId: String, updates: JSONObject) {
        socket?.emit("room:kick:history:update", JSONObject(updates.toString()).put("id", historyId))
    }

    fun cleanComments(targetUserId: String? = null) {
        val payload = JSONObject()

        targetUserId?.takeIf { it.isNotBlank() }?.let { payload.put("targetUserId", it) }
        socket?.emit("room:comments:clean", payload)
    }

    fun muteUserMic(targetUserId: String? = null, targetSocketId: String? = null, enabled: Boolean = false) {
        val payload = JSONObject().put("enabled", enabled)

        targetUserId?.takeIf { it.isNotBlank() }?.let { payload.put("targetUserId", it) }
        targetSocketId?.takeIf { it.isNotBlank() }?.let { payload.put("targetSocketId", it) }
        socket?.emit("participant:mic:mute", payload)
    }

    fun setChatBan(
        targetUserId: String,
        enabled: Boolean = true,
        reason: String? = null,
        permanent: Boolean = false,
        durationSeconds: Int = 0,
        metadata: JSONObject? = null
    ) {
        val payload = JSONObject()
            .put("targetUserId", targetUserId)
            .put("enabled", enabled)
            .put("permanent", permanent)
            .put("durationSeconds", durationSeconds)

        reason?.takeIf { it.isNotBlank() }?.let { payload.put("reason", it) }
        metadata?.let { payload.put("metadata", it) }
        socket?.emit("chat:ban", payload)
    }

    fun requestChatBanHistory() {
        socket?.emit("chat:ban:history:list", JSONObject())
    }

    fun editChatBanHistory(historyId: String, updates: JSONObject) {
        socket?.emit("chat:ban:history:update", JSONObject(updates.toString()).put("id", historyId))
    }

    fun likeRoom() {
        socket?.emit("room:like", JSONObject())
    }

    fun shareRoom(target: String? = null) {
        val payload = JSONObject()

        target?.takeIf { it.isNotBlank() }?.let { payload.put("target", it) }
        socket?.emit("room:share", payload)
    }

    fun blockUser(blockedUserId: String, reason: String? = null, metadata: JSONObject? = null) {
        val payload = JSONObject().put("blockedUserId", blockedUserId)

        reason?.takeIf { it.isNotBlank() }?.let { payload.put("reason", it) }
        metadata?.let { payload.put("metadata", it) }
        socket?.emit("user:block", payload)
    }

    fun unblockUser(blockedUserId: String, reason: String? = null, metadata: JSONObject? = null) {
        val payload = JSONObject().put("blockedUserId", blockedUserId)

        reason?.takeIf { it.isNotBlank() }?.let { payload.put("reason", it) }
        metadata?.let { payload.put("metadata", it) }
        socket?.emit("user:unblock", payload)
    }

    fun requestBlockedUsers() {
        socket?.emit("user:block:list", JSONObject())
    }

    fun disconnect() {
        val currentSocket = socket
        socket = null
        currentSocket?.off()
        currentSocket?.disconnect()
        currentRoomId = null
        joiningRoomId = null
        autoJoinRoomId = null
        pendingLeaveRoomId = null
        closePeerConnection()
        updateConnectionIndicator(ConnectionIndicator.DISCONNECTED)
    }

    fun release() {
        disconnect()

        try {
            videoCapturer?.stopCapture()
        } catch (_: InterruptedException) {
            Thread.currentThread().interrupt()
        }

        safeRtcCall { videoCapturer?.dispose() }
        videoCapturer = null

        detachRenderers(releaseRenderers = true)
        localVideoSink?.let { detachLocalVideoSink(it) }
        remoteVideoSink?.let { detachRemoteVideoSink(it) }

        safeRtcCall { videoTrack?.dispose() }
        videoTrack = null

        safeRtcCall { audioTrack?.dispose() }
        audioTrack = null

        safeRtcCall { videoSource?.dispose() }
        videoSource = null

        safeRtcCall { audioSource?.dispose() }
        audioSource = null

        safeRtcCall { surfaceTextureHelper?.dispose() }
        surfaceTextureHelper = null

        safeRtcCall { localStream?.dispose() }
        localStream = null

        safeRtcCall { peerConnectionFactory?.dispose() }
        peerConnectionFactory = null

        safeRtcCall { audioDeviceModule?.release() }
        audioDeviceModule = null
        abandonAudioFocus()

        safeRtcCall { eglBase.release() }
    }

    private fun retrySocketTransportAfterConnectError(failedSocket: Socket): Boolean {
        if (socket !== failedSocket) {
            return true
        }

        val nextProfileIndex = signalingTransportProfileIndex + 1
        if (nextProfileIndex >= signalingTransportProfiles.size) {
            return false
        }

        signalingTransportProfileIndex = nextProfileIndex
        failedSocket.off()
        failedSocket.disconnect()
        socket = null
        updateConnectionIndicator(ConnectionIndicator.CONNECTING)
        mainHandler.post { connectSocketWithTransportProfile(nextProfileIndex) }
        return true
    }

    private fun bindSocketEvents(socket: Socket) {
        socket.on(Socket.EVENT_CONNECT) {
            if (this.socket !== socket) {
                return@on
            }
            updateConnectionIndicator(ConnectionIndicator.CONNECTED)
            Log.i(LOG_TAG, "Socket connected id=${socket.id()} transportProfile=$signalingTransportProfileIndex")
            listener.onConnected(socket.id())

            autoJoinRoomId?.let { roomId ->
                autoJoinRoomId = null
                joinRoom(roomId)
            }
        }

        socket.on(Socket.EVENT_DISCONNECT) { args ->
            if (this.socket !== socket) {
                return@on
            }
            val reason = args.firstOrNull()?.toString() ?: "disconnected"
            val previousRoomId = currentRoomId
                ?: joiningRoomId
                ?: config.roomId.takeIf { it.isNotBlank() }
            currentRoomId = null
            joiningRoomId = null
            pendingLeaveRoomId = null
            if (reason != "io client disconnect" && reason != "client namespace disconnect") {
                autoJoinRoomId = previousRoomId
            }
            updateConnectionIndicator(ConnectionIndicator.DISCONNECTED)
            Log.i(LOG_TAG, "Socket disconnected reason=$reason")
            if (reason.contains("transport", ignoreCase = true) && retrySocketTransportAfterConnectError(socket)) {
                return@on
            }
            listener.onDisconnected(reason)
        }

        socket.on(Socket.EVENT_CONNECT_ERROR) { args ->
            if (retrySocketTransportAfterConnectError(socket)) {
                return@on
            }
            Log.w(LOG_TAG, "Socket connect_error message=${socketErrorMessage(args, "Unable to connect")}")
            updateConnectionIndicator(ConnectionIndicator.FAILED)
            listener.onError(socketErrorMessage(args, "Unable to connect"))
        }

        socket.on("room:error") { args ->
            joiningRoomId = null
            updateConnectionIndicator(if (currentRoomId == null) ConnectionIndicator.CONNECTED else ConnectionIndicator.IN_ROOM)
            listener.onRoomError(socketErrorMessage(args, "Unable to join room"))
        }

        socket.on("room:full") { args ->
            joiningRoomId = null
            updateConnectionIndicator(if (currentRoomId == null) ConnectionIndicator.CONNECTED else ConnectionIndicator.IN_ROOM)
            val payload = args.firstOrNull() as? JSONObject
            listener.onRoomFull()
            payload?.optString("message")?.takeIf { it.isNotBlank() }?.let { listener.onRoomError(it) }
        }

        socket.on("room:joined") { args ->
            val payload = args.firstOrNull() as? JSONObject
            val room = payload?.optJSONObject("room")
            val participant = payload?.optJSONObject("participant")
            val state = payload?.optJSONObject("state")
            val roomId = room?.optString("id")?.takeIf { it.isNotBlank() }
                ?: participant?.optString("roomId")?.takeIf { it.isNotBlank() }
                ?: joiningRoomId
                ?: config.roomId

            currentRoomId = roomId
            joiningRoomId = null
            pendingLeaveRoomId = null
            pendingRoomReconnect = false
            roomReconnectAttempts = 0
            knownRtcPeerIds.clear()
            remotePeerId = null
            updateConnectionIndicator(ConnectionIndicator.IN_ROOM)
            Log.i(LOG_TAG, "Room joined roomId=$roomId local=${socket.id()}")
            listener.onRoomJoined(roomId)
            state?.let { listener.onRoomState(it.optInt("participantCount")) }
        }

        socket.on("room:left") { args ->
            if (currentRoomId == null && joiningRoomId == null && pendingLeaveRoomId == null) {
                return@on
            }

            val roomId = (args.firstOrNull() as? JSONObject)?.optString("roomId")
                ?: pendingLeaveRoomId
                ?: currentRoomId
                ?: config.roomId
            currentRoomId = null
            joiningRoomId = null
            pendingLeaveRoomId = null
            knownRtcPeerIds.clear()
            updateConnectionIndicator(if (socket.connected()) ConnectionIndicator.CONNECTED else ConnectionIndicator.DISCONNECTED)
            Log.i(LOG_TAG, "Room left roomId=$roomId")
            listener.onRoomLeft(roomId)
        }

        socket.on("room:state") { args ->
            val state = args.firstOrNull() as? JSONObject ?: return@on
            listener.onRoomState(state.optInt("participantCount"))
        }

        socket.on("room:updated") { args ->
            val room = args.firstOrNull() as? JSONObject ?: return@on
            listener.onRoomUpdated(room)
        }

        socket.on("room:profile") { args ->
            val room = args.firstOrNull() as? JSONObject ?: return@on
            listener.onRoomUpdated(room)
        }

        socket.on("room:settings") { args ->
            val room = args.firstOrNull() as? JSONObject ?: return@on
            listener.onRoomUpdated(room)
        }

        socket.on("room:theme") { args ->
            val room = args.firstOrNull() as? JSONObject ?: return@on
            listener.onRoomUpdated(room)
        }

        socket.on("room:announcement") { args ->
            val event = args.firstOrNull() as? JSONObject ?: return@on
            listener.onRoomUpdated(JSONObject().put("announcement", event))
        }

        socket.on("room:admins") { args ->
            val room = args.firstOrNull() as? JSONObject ?: return@on
            listener.onRoomUpdated(room)
        }

        socket.on("room:entry") { args ->
            val event = args.firstOrNull() as? JSONObject ?: return@on
            listener.onRoomEntryNotification(event)
        }

        socket.on("room:kicked") { args ->
            val event = args.firstOrNull() as? JSONObject ?: return@on
            listener.onRoomKicked(event)
        }

        socket.on("room:kick:history") { args ->
            val event = args.firstOrNull() as? JSONObject ?: return@on
            listener.onRoomKickHistory(event)
        }

        socket.on("room:like") { args ->
            val event = args.firstOrNull() as? JSONObject ?: return@on
            listener.onRoomLiked(event)
        }

        socket.on("room:share") { args ->
            val event = args.firstOrNull() as? JSONObject ?: return@on
            listener.onRoomShared(event)
        }

        socket.on("participant:updated") { args ->
            val participant = args.firstOrNull() as? JSONObject ?: return@on
            val peerId = participantSocketId(participant)

            if (peerId.isBlank() || peerId == socket.id()) {
                return@on
            }

            listener.onParticipantUpdated(
                peerId,
                participant.optBoolean("micEnabled"),
                participant.optBoolean("cameraEnabled")
            )
        }

        socket.on("participant:mic:muted") { args ->
            val event = args.firstOrNull() as? JSONObject ?: return@on
            listener.onParticipantMicMuted(event)
        }

        socket.on("message:history") { args ->
            val event = args.firstOrNull() as? JSONObject ?: return@on
            listener.onMessageHistory(event)
        }

        socket.on("message:received") { args ->
            val message = args.firstOrNull() as? JSONObject ?: return@on
            listener.onMessageReceived(message)
        }

        socket.on("message:updated") { args ->
            val message = args.firstOrNull() as? JSONObject ?: return@on
            listener.onMessageUpdated(message)
        }

        socket.on("message:unsent") { args ->
            val message = args.firstOrNull() as? JSONObject ?: return@on
            listener.onMessageUpdated(message)
        }

        socket.on("message:deleted") { args ->
            val message = args.firstOrNull() as? JSONObject ?: return@on
            listener.onMessageUpdated(message)
        }

        socket.on("message:blocked") { args ->
            val event = args.firstOrNull() as? JSONObject ?: return@on
            listener.onMessageBlocked(event)
        }

        socket.on("message:error") { args ->
            val event = args.firstOrNull() as? JSONObject ?: return@on
            listener.onMessageError(event)
        }

        socket.on("comment:received") { args ->
            val comment = args.firstOrNull() as? JSONObject ?: return@on
            listener.onCommentReceived(comment)
        }

        socket.on("comment:cleaned") { args ->
            val event = args.firstOrNull() as? JSONObject ?: return@on
            listener.onCommentCleaned(event)
        }

        socket.on("gift:history") { args ->
            val event = args.firstOrNull() as? JSONObject ?: return@on
            listener.onGiftHistory(event)
        }

        socket.on("gift:received") { args ->
            val gift = args.firstOrNull() as? JSONObject ?: return@on
            listener.onGiftReceived(gift)
        }

        socket.on("chat:ban") { args ->
            val event = args.firstOrNull() as? JSONObject ?: return@on
            listener.onChatBanStateChanged(event)
        }

        socket.on("chat:ban:history") { args ->
            val event = args.firstOrNull() as? JSONObject ?: return@on
            listener.onChatBanHistory(event)
        }

        socket.on("user:block:updated") { args ->
            val event = args.firstOrNull() as? JSONObject ?: return@on
            listener.onUserBlockUpdated(event)
        }

        socket.on("user:block:history") { args ->
            val event = args.firstOrNull() as? JSONObject ?: return@on
            listener.onUserBlockUpdated(event)
        }

        socket.on("user:block:error") { args ->
            listener.onError(socketErrorMessage(args, "Unable to update user block"))
        }

        socket.on("existing-users") { args ->
            val users = parseExistingUserPeerIds(args)
            Log.i(LOG_TAG, "existing-users count=${users.size} local=${socket.id()}")

            if (users.isEmpty()) {
                updateConnectionIndicator(ConnectionIndicator.WAITING_FOR_PEER)
                listener.onWaitingForPeer()
                return@on
            }

            updateConnectionIndicator(ConnectionIndicator.PEER_CONNECTING)
            users.forEach { peerId ->
                if (peerId.isBlank() || peerId == socket.id()) {
                    return@forEach
                }
                remotePeerId = peerId
                if (rememberRtcPeer(peerId, "existing-users")) {
                    listener.onPeerJoined(peerId)
                    listener.onParticipantJoined(peerId)
                }
                createOfferIfThisPeerShouldInitiate(peerId)
            }
        }

        socket.on("user-joined") { args ->
            val peerId = peerIdFromValue(args.firstOrNull()) ?: return@on
            if (peerId.isBlank() || peerId == socket.id()) {
                return@on
            }
            remotePeerId = peerId
            updateConnectionIndicator(ConnectionIndicator.PEER_CONNECTING)
            if (rememberRtcPeer(peerId, "user-joined")) {
                listener.onPeerJoined(peerId)
                listener.onParticipantJoined(peerId)
            }
            createOfferIfThisPeerShouldInitiate(peerId)
        }

        socket.on("participant:joined") { args ->
            val payload = args.firstOrNull() as? JSONObject ?: return@on
            val participant = payload.optJSONObject("participant") ?: payload
            val peerId = participantSocketId(participant)

            if (peerId.isNotBlank() && peerId != socket.id()) {
                remotePeerId = peerId
                updateConnectionIndicator(ConnectionIndicator.PEER_CONNECTING)
                if (rememberRtcPeer(peerId, "participant:joined")) {
                    listener.onPeerJoined(peerId)
                    listener.onParticipantJoined(peerId)
                }
                listener.onParticipantUpdated(
                    peerId,
                    participant.optBoolean("micEnabled"),
                    participant.optBoolean("cameraEnabled")
                )
                createOfferIfThisPeerShouldInitiate(peerId)
            }
        }

        socket.on("user-left") { args ->
            val peerId = peerIdFromValue(args.firstOrNull()) ?: return@on

            if (peerId.isBlank() || peerId == socket.id()) {
                return@on
            }

            knownRtcPeerIds.remove(peerId)
            closePeerConnection(peerId)
            updateConnectionIndicator(if (peerConnections.isEmpty()) ConnectionIndicator.WAITING_FOR_PEER else ConnectionIndicator.PEER_CONNECTED)
            listener.onPeerLeft(peerId)
            listener.onParticipantLeft(peerId, "left")
        }

        socket.on("participant:left") { args ->
            val payload = args.firstOrNull() as? JSONObject ?: return@on
            val participant = payload.optJSONObject("participant") ?: payload
            val peerId = participantSocketId(participant)
            if (peerId.isNotBlank() && peerId != socket.id()) {
                knownRtcPeerIds.remove(peerId)
                closePeerConnection(peerId)
                updateConnectionIndicator(if (peerConnections.isEmpty()) ConnectionIndicator.WAITING_FOR_PEER else ConnectionIndicator.PEER_CONNECTED)
                listener.onPeerLeft(peerId)
                listener.onParticipantLeft(
                    peerId,
                    payload.optString("reason")
                )
            }
        }

        socket.on("youtube:state") { args ->
            val state = args.firstOrNull() as? JSONObject ?: return@on
            listener.onYoutubeStateChanged(state)
        }

        socket.on("youtube:error") { args ->
            listener.onYoutubeError(socketErrorMessage(args, "Unable to update YouTube room"))
        }

        socket.on("screen:state") { args ->
            val payload = args.firstOrNull() as? JSONObject ?: return@on
            val participant = payload.optJSONObject("participant")
            listener.onScreenShareStateChanged(
                participant?.optString("socketId").orEmpty(),
                payload.optBoolean("screenShareEnabled")
            )
        }

        socket.on("video:effects") { args ->
            val payload = args.firstOrNull() as? JSONObject ?: return@on
            val participant = payload.optJSONObject("participant")
            val effects = payload.optJSONObject("effects") ?: JSONObject()
            listener.onVideoEffectsChanged(participant?.optString("socketId").orEmpty(), effects)
        }

        socket.on("face:detected") { args ->
            val payload = args.firstOrNull() as? JSONObject ?: return@on
            val participant = payload.optJSONObject("participant")
            val result = payload.optJSONObject("result") ?: payload
            listener.onFaceDetectionResult(participant?.optString("socketId").orEmpty(), result)
        }

        socket.on("voice:effects") { args ->
            val payload = args.firstOrNull() as? JSONObject ?: return@on
            val participant = payload.optJSONObject("participant")
            val effects = payload.optJSONObject("effects") ?: JSONObject()
            listener.onVoiceEffectsChanged(participant?.optString("socketId").orEmpty(), effects)
        }

        socket.on("live:pk:state") { args ->
            val state = args.firstOrNull() as? JSONObject ?: return@on
            listener.onLivePkStateChanged(state)
        }

        socket.on("security:checked") { args ->
            val result = args.firstOrNull() as? JSONObject ?: return@on
            listener.onSecurityChecked(result)
        }

        socket.on("security:incident") { args ->
            val incident = args.firstOrNull() as? JSONObject ?: return@on
            listener.onSecurityIncident(incident)
        }

        socket.on("signal:error") { args ->
            val message = socketErrorMessage(args, "Unable to send signal")
            val peerId = socketErrorPeerId(args)
            Log.w(LOG_TAG, "signal:error message=$message")
            if (
                peerId.isNotBlank() &&
                message.contains("Target peer is not in the same room", ignoreCase = true)
            ) {
                Log.i(LOG_TAG, "Dropping stale signaling peer=$peerId")
                closePeerConnection(peerId)
                if (knownRtcPeerIds.isEmpty() && currentRoomId != null) {
                    updateConnectionIndicator(ConnectionIndicator.WAITING_FOR_PEER)
                    listener.onWaitingForPeer()
                }
                return@on
            }
            listener.onError(message)
        }

        socket.on("signal") { args ->
            val envelope = args.firstOrNull() as? JSONObject ?: return@on
            val from = signalSenderId(envelope)
            val data = envelope.optJSONObject("data")

            if (from.isBlank() || data == null) {
                Log.w(LOG_TAG, "Ignoring signal without sender or data")
                return@on
            }

            Log.i(LOG_TAG, "Signal received type=${data.optString("type")} from=$from")
            if (rememberRtcPeer(from, "signal")) {
                remotePeerId = from
                updateConnectionIndicator(ConnectionIndicator.PEER_CONNECTING)
                listener.onPeerJoined(from)
                listener.onParticipantJoined(from)
            }
            handleSignal(from, data)
        }
    }

    private fun socketErrorMessage(args: Array<Any>, fallback: String): String {
        val event = args.firstOrNull() as? JSONObject

        return event?.optString("message")?.takeIf { it.isNotBlank() }
            ?: event?.optString("error")?.takeIf { it.isNotBlank() }
            ?: args.firstOrNull()?.takeUnless { it is JSONObject }?.toString()?.takeIf { it.isNotBlank() }
            ?: fallback
    }

    private fun socketErrorPeerId(args: Array<Any>): String {
        val event = args.firstOrNull() as? JSONObject ?: return ""

        return event.optString("to").takeIf { it.isNotBlank() }
            ?: event.optString("peerId").takeIf { it.isNotBlank() }
            ?: event.optString("peer_id").takeIf { it.isNotBlank() }
            ?: event.optString("target").takeIf { it.isNotBlank() }
            ?: event.optString("targetPeerId").takeIf { it.isNotBlank() }
            ?: event.optString("target_peer_id").takeIf { it.isNotBlank() }
            ?: ""
    }

    private fun parseExistingUserPeerIds(args: Array<Any>): List<String> {
        fun fromJSONArray(array: JSONArray): List<String> {
            val peerIds = mutableListOf<String>()

            for (index in 0 until array.length()) {
                peerIdFromValue(array.opt(index))?.let { peerIds.add(it) }
            }

            return peerIds
        }

        fun fromJSONObject(payload: JSONObject): List<String> {
            listOf("users", "peerIds", "peer_ids", "socketIds", "socket_ids", "participants").forEach { key ->
                payload.optJSONArray(key)?.let { return fromJSONArray(it) }
            }

            return listOfNotNull(peerIdFromValue(payload))
        }

        val first = args.firstOrNull()
        val peerIds = when (first) {
            is JSONArray -> fromJSONArray(first)
            is JSONObject -> fromJSONObject(first)
            is Collection<*> -> first.mapNotNull { peerIdFromValue(it) }
            is Array<*> -> first.mapNotNull { peerIdFromValue(it) }
            null -> emptyList()
            else -> args.mapNotNull { peerIdFromValue(it) }
        }

        return peerIds
            .map { it.trim() }
            .filter { it.isNotBlank() }
            .distinct()
    }

    private fun peerIdFromValue(value: Any?): String? {
        return when (value) {
            is JSONObject -> participantSocketId(value).takeIf { it.isNotBlank() }
            is JSONArray -> null
            null -> null
            else -> value.toString().trim().takeIf { it.isNotBlank() && !it.startsWith("[") && !it.startsWith("{") }
        }
    }

    private fun participantSocketId(participant: JSONObject?): String {
        val payload = participant?.optJSONObject("participant") ?: participant ?: return ""

        return payload.optString("socketId").takeIf { it.isNotBlank() }
            ?: payload.optString("socket_id").takeIf { it.isNotBlank() }
            ?: payload.optString("peerId").takeIf { it.isNotBlank() }
            ?: payload.optString("peer_id").takeIf { it.isNotBlank() }
            ?: ""
    }

    private fun signalSenderId(envelope: JSONObject): String {
        return envelope.optString("from").takeIf { it.isNotBlank() }
            ?: envelope.optString("fromSocketId").takeIf { it.isNotBlank() }
            ?: envelope.optString("from_socket_id").takeIf { it.isNotBlank() }
            ?: envelope.optString("socketId").takeIf { it.isNotBlank() }
            ?: envelope.optString("socket_id").takeIf { it.isNotBlank() }
            ?: envelope.optJSONObject("participant")?.let { participant ->
                participantSocketId(participant).takeIf { it.isNotBlank() }
            }
            ?: ""
    }

    private fun rememberRtcPeer(peerId: String, source: String): Boolean {
        val localSocketId = socket?.id().orEmpty()
        if (peerId.isBlank() || peerId == localSocketId) {
            return false
        }

        val isNewPeer = knownRtcPeerIds.add(peerId)
        Log.i(
            LOG_TAG,
            if (isNewPeer) {
                "Peer discovered source=$source peer=$peerId local=$localSocketId"
            } else {
                "Peer already known source=$source peer=$peerId local=$localSocketId"
            }
        )
        return isNewPeer
    }

    private fun requireJoinedSocket(action: String): Socket {
        val activeSocket = socket ?: throw IllegalStateException("RTC socket is not connected")

        if (!activeSocket.connected() || currentRoomId.isNullOrBlank()) {
            throw IllegalStateException("Join a room before $action")
        }

        return activeSocket
    }

    private fun emitMessageEvent(eventName: String, payload: JSONObject) {
        requireJoinedSocket("sending room messages").emit(
            eventName,
            payload,
            Ack { args ->
                val response = args.firstJSONObjectOrNull() ?: return@Ack

                if (response.optBoolean("allowed", true) == false) {
                    listener.onMessageBlocked(response)
                    return@Ack
                }

                response.ackErrorMessage()?.let { message ->
                    listener.onMessageError(JSONObject().put("error", message))
                    return@Ack
                }

                response.optJSONObject("message")?.let { message ->
                    if (eventName == "message:unsend" || eventName == "message:delete") {
                        listener.onMessageUpdated(message)
                    } else if (message.optString("kind") == "comment") {
                        listener.onCommentReceived(message)
                    } else {
                        listener.onMessageReceived(message)
                    }
                }
            }
        )
    }

    private fun Array<out Any?>.firstJSONObjectOrNull(): JSONObject? {
        return firstOrNull() as? JSONObject
    }

    private fun JSONObject.ackErrorMessage(): String? {
        return optString("error").takeIf { it.isNotBlank() }
            ?: optString("message").takeIf { it.isNotBlank() && !has("gift") && !has("message") && !has("messages") }
            ?: optJSONObject("security")?.optString("reason")?.takeIf { it.isNotBlank() }
    }

    private fun normalizeGiftAssetType(assetType: String?, assetUrl: String): String {
        fun normalize(rawValue: String): String {
            val raw = rawValue.trim().lowercase(Locale.US)
            val mapped = when (raw) {
                "image/svg+xml" -> "svg"
                "image/png" -> "png"
                "image/jpeg",
                "image/jpg" -> "jpg"
                "image/webp" -> "webp"
                "image/gif" -> "gif"
                "application/json" -> "json"
                "application/x-svga",
                "application/svga" -> "svga"
                else -> raw
            }
            val extension = if (mapped.contains(".")) {
                mapped.substringBefore("?").substringBefore("#").substringAfterLast(".")
            } else {
                mapped.removePrefix("image/")
            }
            val normalized = if (extension == "jpeg") "jpg" else extension
            return if (normalized in setOf("svga", "svg", "png", "jpg", "webp", "gif", "json", "lottie")) {
                normalized
            } else {
                ""
            }
        }

        return normalize(assetType.orEmpty()).ifBlank { normalize(assetUrl) }.ifBlank { "png" }
    }

    private fun createOffer(peerId: String, iceRestart: Boolean = false) {
        if (peerId.isBlank()) {
            return
        }

        if (!peersWithPendingLocalOffer.add(peerId)) {
            Log.i(LOG_TAG, "Offer already pending peer=$peerId")
            return
        }

        val connection = createPeerConnection(peerId)
        val signalingState = connection.signalingState()
        Log.i(LOG_TAG, "Creating offer peer=$peerId iceRestart=$iceRestart signalingState=$signalingState")

        if (!isPeerConnectionActive(peerId, connection) || signalingState != PeerConnection.SignalingState.STABLE) {
            peersWithPendingLocalOffer.remove(peerId)
            Log.w(LOG_TAG, "Skip offer peer=$peerId active=${isPeerConnectionActive(peerId, connection)} signalingState=$signalingState")
            return
        }

        if (iceRestart) {
            safeRtcCall { connection.restartIce() }
        }

        connection.createOffer(object : EmptySdpObserver() {
            override fun onCreateSuccess(description: SessionDescription?) {
                if (description == null) {
                    peersWithPendingLocalOffer.remove(peerId)
                    listener.onError("Offer creation returned an empty description")
                    return
                }

                if (
                    !isPeerConnectionActive(peerId, connection) ||
                    connection.signalingState() != PeerConnection.SignalingState.STABLE
                ) {
                    peersWithPendingLocalOffer.remove(peerId)
                    return
                }

                connection.setLocalDescription(object : EmptySdpObserver() {
                    override fun onSetSuccess() {
                        peersWithPendingLocalOffer.remove(peerId)
                        if (!isPeerConnectionActive(peerId, connection)) {
                            return
                        }
                        Log.i(LOG_TAG, "Local offer set peer=$peerId")
                        emitSignal(
                            peerId,
                            JSONObject()
                                .put("type", "offer")
                                .put("sdp", description.description)
                        )
                    }

                    override fun onSetFailure(error: String?) {
                        peersWithPendingLocalOffer.remove(peerId)
                        if (!isPeerConnectionActive(peerId, connection) || isClosedStateError(error)) {
                            return
                        }
                        Log.w(LOG_TAG, "Set local offer failed peer=$peerId error=$error")
                        listener.onError(error ?: "Unable to set local offer")
                    }
                }, description)
            }

            override fun onCreateFailure(error: String?) {
                peersWithPendingLocalOffer.remove(peerId)
                if (!isPeerConnectionActive(peerId, connection) || isClosedStateError(error)) {
                    return
                }
                Log.w(LOG_TAG, "Create offer failed peer=$peerId error=$error")
                listener.onError(error ?: "Unable to create offer")
            }
        }, createSdpMediaConstraints(iceRestart))
    }

    private fun createAnswer(peerId: String) {
        val connection = peerConnections[peerId] ?: return

        if (
            !isPeerConnectionActive(peerId, connection) ||
            connection.signalingState() != PeerConnection.SignalingState.HAVE_REMOTE_OFFER
        ) {
            Log.w(LOG_TAG, "Skip answer peer=$peerId signalingState=${connection.signalingState()}")
            return
        }

        localStream?.let { stream ->
            attachLocalTracksToPeerConnection(connection, stream)
        }

        Log.i(LOG_TAG, "Creating answer peer=$peerId")
        connection.createAnswer(object : EmptySdpObserver() {
            override fun onCreateSuccess(description: SessionDescription?) {
                if (description == null) {
                    if (!isPeerConnectionActive(peerId, connection)) {
                        return
                    }
                    listener.onError("Answer creation returned an empty description")
                    return
                }

                if (
                    !isPeerConnectionActive(peerId, connection) ||
                    connection.signalingState() != PeerConnection.SignalingState.HAVE_REMOTE_OFFER
                ) {
                    return
                }

                connection.setLocalDescription(object : EmptySdpObserver() {
                    override fun onSetSuccess() {
                        if (!isPeerConnectionActive(peerId, connection)) {
                            return
                        }
                        Log.i(LOG_TAG, "Local answer set peer=$peerId")
                        emitSignal(
                            peerId,
                            JSONObject()
                                .put("type", "answer")
                                .put("sdp", description.description)
                        )
                    }

                    override fun onSetFailure(error: String?) {
                        if (!isPeerConnectionActive(peerId, connection) || isClosedStateError(error)) {
                            return
                        }
                        Log.w(LOG_TAG, "Set local answer failed peer=$peerId error=$error")
                        listener.onError(error ?: "Unable to set local answer")
                    }
                }, description)
            }

            override fun onCreateFailure(error: String?) {
                if (!isPeerConnectionActive(peerId, connection) || isClosedStateError(error)) {
                    return
                }
                Log.w(LOG_TAG, "Create answer failed peer=$peerId error=$error")
                listener.onError(error ?: "Unable to create answer")
            }
        }, createSdpMediaConstraints())
    }

    private fun handleSignal(peerId: String, signal: JSONObject) {
        val signalType = signal.optString("type")
        Log.i(LOG_TAG, "Handle signal type=$signalType peer=$peerId")

        when (signalType) {
            "offer" -> {
                peerConnections[peerId]?.let { existingConnection ->
                    if (
                        peerConnectionNeedsReset(existingConnection) ||
                        existingConnection.signalingState() != PeerConnection.SignalingState.STABLE
                    ) {
                        Log.i(LOG_TAG, "Reset peer before remote offer peer=$peerId state=${existingConnection.signalingState()}")
                        closePeerConnection(peerId)
                    }
                }

                val connection = createPeerConnection(peerId, attachLocalTracks = false)
                if (
                    !isPeerConnectionActive(peerId, connection) ||
                    connection.signalingState() != PeerConnection.SignalingState.STABLE
                ) {
                    Log.w(LOG_TAG, "Skip remote offer peer=$peerId signalingState=${connection.signalingState()}")
                    return
                }
                val description = SessionDescription(
                    SessionDescription.Type.OFFER,
                    signal.getString("sdp")
                )

                connection.setRemoteDescription(object : EmptySdpObserver() {
                    override fun onSetSuccess() {
                        if (!isPeerConnectionActive(peerId, connection)) {
                            return
                        }
                        Log.i(LOG_TAG, "Remote offer set peer=$peerId")
                        localStream?.let { stream ->
                            Log.i(LOG_TAG, "Attach local tracks before answer peer=$peerId")
                            attachLocalTracksToPeerConnection(connection, stream)
                        }
                        flushPendingIceCandidates(peerId, connection)
                        createAnswer(peerId)
                    }

                    override fun onSetFailure(error: String?) {
                        if (!isPeerConnectionActive(peerId, connection) || isClosedStateError(error)) {
                            return
                        }
                        Log.w(LOG_TAG, "Set remote offer failed peer=$peerId error=$error")
                        listener.onError(error ?: "Unable to set remote offer")
                    }
                }, description)
            }

            "answer" -> {
                val connection = peerConnections[peerId] ?: return
                if (
                    !isPeerConnectionActive(peerId, connection) ||
                    connection.signalingState() != PeerConnection.SignalingState.HAVE_LOCAL_OFFER
                ) {
                    Log.w(LOG_TAG, "Skip remote answer peer=$peerId signalingState=${connection.signalingState()}")
                    return
                }
                val description = SessionDescription(
                    SessionDescription.Type.ANSWER,
                    signal.getString("sdp")
                )

                connection.setRemoteDescription(object : EmptySdpObserver() {
                    override fun onSetSuccess() {
                        if (!isPeerConnectionActive(peerId, connection)) {
                            return
                        }
                        Log.i(LOG_TAG, "Remote answer set peer=$peerId")
                        flushPendingIceCandidates(peerId, connection)
                    }

                    override fun onSetFailure(error: String?) {
                        if (!isPeerConnectionActive(peerId, connection) || isClosedStateError(error)) {
                            return
                        }
                        Log.w(LOG_TAG, "Set remote answer failed peer=$peerId error=$error")
                        listener.onError(error ?: "Unable to set remote answer")
                    }
                }, description)
            }

            "ice" -> {
                val connection = peerConnections[peerId]?.takeUnless { isPeerConnectionClosed(it) }
                val candidate = IceCandidate(
                    signal.getString("sdpMid"),
                    signal.getInt("sdpMLineIndex"),
                    signal.getString("candidate")
                )

                if (connection?.remoteDescription != null) {
                    Log.i(LOG_TAG, "Add ICE candidate peer=$peerId")
                    connection.addIceCandidate(candidate)
                } else {
                    Log.i(LOG_TAG, "Queue ICE candidate peer=$peerId")
                    getPendingIceCandidates(peerId).add(candidate)
                }
            }

            "restart-request" -> {
                val reason = signal.optString("reason")
                if (
                    reason.contains("ice", ignoreCase = true) ||
                    reason.contains("peer", ignoreCase = true) ||
                    reason.contains("relay", ignoreCase = true) ||
                    reason.contains("failed", ignoreCase = true)
                ) {
                    Log.i(LOG_TAG, "Remote requested ICE recovery peer=$peerId reason=$reason")
                }
                Log.i(LOG_TAG, "Restart requested peer=$peerId reason=$reason relayOnly=${shouldUseRelayOnlyIce()}")
                if (shouldInitiateOffer(peerId)) {
                    rebuildPeerConnectionForRecovery(peerId, "remote requested restart")
                }
            }

            else -> Log.w(LOG_TAG, "Unknown signal type=$signalType peer=$peerId")
        }
    }

    private fun createPeerConnection(
        peerId: String,
        attachLocalTracks: Boolean = true
    ): PeerConnection {
        startLocalMedia()

        peerConnections[peerId]?.let { existingConnection ->
            if (!peerConnectionNeedsReset(existingConnection)) {
                Log.i(LOG_TAG, "Reusing PeerConnection peer=$peerId state=${existingConnection.connectionState()}")
                if (attachLocalTracks) {
                    localStream?.let { stream -> attachLocalTracksToPeerConnection(existingConnection, stream) }
                }
                return existingConnection
            }
            Log.i(LOG_TAG, "Closing stale PeerConnection peer=$peerId state=${existingConnection.connectionState()}")
            closePeerConnection(peerId)
        }

        remotePeerId = peerId
        updateConnectionIndicator(ConnectionIndicator.PEER_CONNECTING)

        val rtcConfiguration = createRtcConfiguration()
        val connection = getPeerConnectionFactory().createPeerConnection(
            rtcConfiguration,
            object : PeerConnection.Observer {
                override fun onSignalingChange(state: PeerConnection.SignalingState?) {
                    Log.i(LOG_TAG, "Signaling state peer=$peerId state=$state")
                }

                override fun onIceConnectionChange(state: PeerConnection.IceConnectionState?) {
                    Log.i(LOG_TAG, "ICE connection state peer=$peerId state=$state")
                    when (state) {
                        PeerConnection.IceConnectionState.CONNECTED,
                        PeerConnection.IceConnectionState.COMPLETED -> {
                            iceRestartAttemptsByPeer.remove(peerId)
                            peerConnectionFailureCounts.remove(peerId)
                            peersWithPendingRecovery.remove(peerId)
                            roomReconnectAttempts = 0
                            updateConnectionIndicator(ConnectionIndicator.PEER_CONNECTED)
                        }
                        PeerConnection.IceConnectionState.FAILED -> handlePeerConnectionFailed(peerId)
                        PeerConnection.IceConnectionState.DISCONNECTED -> {
                            updateConnectionIndicator(ConnectionIndicator.RECONNECTING)
                            scheduleIceRestart(peerId, "ice disconnected")
                        }
                        PeerConnection.IceConnectionState.CLOSED -> updateConnectionIndicator(
                            if (currentRoomId == null) ConnectionIndicator.CONNECTED else ConnectionIndicator.IN_ROOM
                        )
                        else -> {}
                    }
                }
                override fun onIceConnectionReceivingChange(receiving: Boolean) {}
                override fun onIceGatheringChange(state: PeerConnection.IceGatheringState?) {
                    Log.i(LOG_TAG, "ICE gathering state peer=$peerId state=$state")
                }

                override fun onIceCandidate(candidate: IceCandidate?) {
                    candidate ?: return
                    Log.i(LOG_TAG, "Local ICE candidate peer=$peerId ${iceCandidateSummary(candidate)}")

                    emitSignal(
                        peerId,
                        JSONObject()
                            .put("type", "ice")
                            .put("sdpMid", candidate.sdpMid)
                            .put("sdpMLineIndex", candidate.sdpMLineIndex)
                            .put("candidate", candidate.sdp)
                    )
                }

                override fun onIceCandidatesRemoved(candidates: Array<out IceCandidate>?) {}
                override fun onAddStream(stream: MediaStream?) {
                    stream ?: return
                    Log.i(LOG_TAG, "Remote stream added peer=$peerId stream=${stream.id}")
                    attachRemoteStream(peerId, stream)
                }

                override fun onRemoveStream(stream: MediaStream?) {}
                override fun onDataChannel(dataChannel: DataChannel?) {}
                override fun onRenegotiationNeeded() {}

                override fun onAddTrack(receiver: RtpReceiver?, streams: Array<out MediaStream>?) {
                    Log.i(LOG_TAG, "Remote track added peer=$peerId kind=${receiver?.track()?.kind()}")
                    streams?.firstOrNull()?.let { attachRemoteStream(peerId, it) }
                }

                override fun onTrack(transceiver: RtpTransceiver?) {
                    val track = transceiver?.receiver?.track()
                    Log.i(LOG_TAG, "Remote transceiver track peer=$peerId kind=${track?.kind()}")

                    when (track) {
                        is AudioTrack -> attachRemoteAudioTrack(peerId, track)
                        is VideoTrack -> attachRemoteVideoTrack(peerId, track)
                    }
                }

                override fun onConnectionChange(newState: PeerConnection.PeerConnectionState?) {
                    Log.i(LOG_TAG, "Peer connection state peer=$peerId state=$newState")
                    when (newState) {
                        PeerConnection.PeerConnectionState.CONNECTED -> {
                            iceRestartAttemptsByPeer.remove(peerId)
                            peerConnectionFailureCounts.remove(peerId)
                            peersWithPendingRecovery.remove(peerId)
                            roomReconnectAttempts = 0
                            updateConnectionIndicator(ConnectionIndicator.PEER_CONNECTED)
                        }
                        PeerConnection.PeerConnectionState.CONNECTING -> updateConnectionIndicator(ConnectionIndicator.PEER_CONNECTING)
                        PeerConnection.PeerConnectionState.FAILED -> handlePeerConnectionFailed(peerId)
                        PeerConnection.PeerConnectionState.DISCONNECTED -> {
                            updateConnectionIndicator(ConnectionIndicator.RECONNECTING)
                            scheduleIceRestart(peerId, "peer disconnected")
                        }
                        PeerConnection.PeerConnectionState.CLOSED -> updateConnectionIndicator(
                            if (currentRoomId == null) ConnectionIndicator.CONNECTED else ConnectionIndicator.IN_ROOM
                        )
                        else -> {}
                    }
                    if (
                        newState != PeerConnection.PeerConnectionState.FAILED &&
                        newState != PeerConnection.PeerConnectionState.CLOSED
                    ) {
                        newState?.let { listener.onConnectionStateChanged(it) }
                    }
                }
            }
        ) ?: throw IllegalStateException("Unable to create PeerConnection")

        Log.i(LOG_TAG, "Created PeerConnection peer=$peerId relayOnly=${shouldUseRelayOnlyIce()}")
        configurePeerConnectionAudio(connection)
        if (attachLocalTracks) {
            localStream?.let { stream -> attachLocalTracksToPeerConnection(connection, stream) }
        }

        peerConnections[peerId] = connection
        if (peerConnection == null) {
            peerConnection = connection
        }
        return connection
    }

    private fun createRtcConfiguration(): PeerConnection.RTCConfiguration {
        val relayOnly = shouldUseRelayOnlyIce()
        return PeerConnection.RTCConfiguration(config.iceServers).apply {
            sdpSemantics = PeerConnection.SdpSemantics.UNIFIED_PLAN
            iceTransportsType = if (relayOnly) {
                PeerConnection.IceTransportsType.RELAY
            } else {
                PeerConnection.IceTransportsType.ALL
            }
            continualGatheringPolicy = PeerConnection.ContinualGatheringPolicy.GATHER_CONTINUALLY
            tcpCandidatePolicy = PeerConnection.TcpCandidatePolicy.ENABLED
            candidateNetworkPolicy = PeerConnection.CandidateNetworkPolicy.ALL
            bundlePolicy = PeerConnection.BundlePolicy.MAXBUNDLE
            iceCandidatePoolSize = 10
            pruneTurnPorts = false
            turnPortPrunePolicy = PeerConnection.PortPrunePolicy.NO_PRUNE
            presumeWritableWhenFullyRelayed = true
            surfaceIceCandidatesOnIceTransportTypeChanged = true
            disableIPv6OnWifi = true
            maxIPv6Networks = 0
            audioJitterBufferFastAccelerate = true
        }
    }

    private fun shouldUseRelayOnlyIce(): Boolean {
        return false
    }

    private fun configurePeerConnectionAudio(connection: PeerConnection) {
        safeRtcCall { connection.setAudioPlayout(true) }
        safeRtcCall { connection.setAudioRecording(config.enableAudio && micEnabled) }
    }

    private fun attachLocalTracksToPeerConnection(connection: PeerConnection, stream: MediaStream) {
        if (config.enableAudio) {
            val localAudioTrack = stream.audioTracks.firstOrNull() ?: audioTrack
            ensureAudioTransceiver(connection, localAudioTrack, stream.id)
        }

        if (config.enableVideo) {
            val localVideoTrack = stream.videoTracks.firstOrNull() ?: videoTrack
            ensureVideoTransceiver(connection, localVideoTrack, stream.id)
        }
    }

    private fun ensureAudioTransceiver(
        connection: PeerConnection,
        localAudioTrack: AudioTrack?,
        streamId: String?
    ): RtpTransceiver? {
        val streamIds = streamId?.takeIf { it.isNotBlank() }?.let { listOf(it) }.orEmpty()
        val existing = findTransceiverForMediaType(
            connection,
            MediaStreamTrack.MediaType.MEDIA_TYPE_AUDIO
        )

        if (existing != null) {
            safeRtcCall { existing.setDirection(RtpTransceiver.RtpTransceiverDirection.SEND_RECV) }
            localAudioTrack?.let { track ->
                safeRtcCall { existing.sender?.setStreams(streamIds) }
                safeRtcCall { existing.sender?.setTrack(track, false) }
            }
            return existing
        }

        return if (localAudioTrack != null) {
            connection.addTransceiver(
                localAudioTrack,
                RtpTransceiver.RtpTransceiverInit(
                    RtpTransceiver.RtpTransceiverDirection.SEND_RECV,
                    streamIds
                )
            )
        } else {
            connection.addTransceiver(
                MediaStreamTrack.MediaType.MEDIA_TYPE_AUDIO,
                RtpTransceiver.RtpTransceiverInit(
                    RtpTransceiver.RtpTransceiverDirection.RECV_ONLY,
                    streamIds
                )
            )
        }
    }

    private fun ensureVideoTransceiver(
        connection: PeerConnection,
        localVideoTrack: VideoTrack?,
        streamId: String?
    ): RtpTransceiver? {
        val streamIds = streamId?.takeIf { it.isNotBlank() }?.let { listOf(it) }.orEmpty()
        val existing = findTransceiverForMediaType(
            connection,
            MediaStreamTrack.MediaType.MEDIA_TYPE_VIDEO
        )

        if (existing != null) {
            val direction = if (localVideoTrack != null) {
                RtpTransceiver.RtpTransceiverDirection.SEND_RECV
            } else {
                RtpTransceiver.RtpTransceiverDirection.RECV_ONLY
            }
            safeRtcCall { existing.setDirection(direction) }
            localVideoTrack?.let { track ->
                safeRtcCall { existing.sender?.setStreams(streamIds) }
                safeRtcCall { existing.sender?.setTrack(track, false) }
            }
            return existing
        }

        return if (localVideoTrack != null) {
            connection.addTransceiver(
                localVideoTrack,
                RtpTransceiver.RtpTransceiverInit(
                    RtpTransceiver.RtpTransceiverDirection.SEND_RECV,
                    streamIds
                )
            )
        } else {
            connection.addTransceiver(
                MediaStreamTrack.MediaType.MEDIA_TYPE_VIDEO,
                RtpTransceiver.RtpTransceiverInit(
                    RtpTransceiver.RtpTransceiverDirection.RECV_ONLY,
                    streamIds
                )
            )
        }
    }

    private fun findTransceiverForMediaType(
        connection: PeerConnection,
        mediaType: MediaStreamTrack.MediaType
    ): RtpTransceiver? {
        return connection.transceivers.firstOrNull { transceiver ->
            !transceiver.isStopped && transceiver.mediaType == mediaType
        }
    }

    private fun findTransceiverForTrack(
        connection: PeerConnection,
        track: MediaStreamTrack
    ): RtpTransceiver? {
        return connection.transceivers.firstOrNull { transceiver ->
            !transceiver.isStopped &&
                (transceiver.sender?.track() == track || transceiver.receiver?.track() == track)
        }
    }

    private fun attachRemoteStream(peerId: String, stream: MediaStream) {
        stream.audioTracks.forEach { attachRemoteAudioTrack(peerId, it, emitSyntheticStream = false) }
        stream.videoTracks.forEach { attachRemoteVideoTrack(peerId, it) }
        listener.onRemoteStream(stream)
        listener.onRemoteStreamForPeer(peerId, stream)
    }

    private fun attachRemoteAudioTrack(
        peerId: String,
        track: AudioTrack,
        emitSyntheticStream: Boolean = true
    ) {
        val isNewTrack = synchronized(remoteVideoLock) {
            remoteAudioTracksByPeer.getOrPut(peerId) { mutableSetOf() }.add(track)
        }
        safeRtcCall { track.setEnabled(true) }
        audioDeviceModule?.setSpeakerMute(false)
        configureAudioForCall()
        listener.onRemoteAudioTrack(peerId)

        if (emitSyntheticStream && isNewTrack) {
            getOrCreateSyntheticRemoteAudioStream(peerId, track)?.let { stream ->
                listener.onRemoteStream(stream)
                listener.onRemoteStreamForPeer(peerId, stream)
            }
        }
    }

    private fun getOrCreateSyntheticRemoteAudioStream(peerId: String, track: AudioTrack): MediaStream? {
        return try {
            var stream = synchronized(remoteVideoLock) {
                syntheticRemoteAudioStreamsByPeer[peerId]
            }

            if (stream == null) {
                val createdStream = getPeerConnectionFactory()
                    .createLocalMediaStream("remote-audio-${UUID.randomUUID()}")
                stream = synchronized(remoteVideoLock) {
                    syntheticRemoteAudioStreamsByPeer.getOrPut(peerId) { createdStream }
                }
                if (stream !== createdStream) {
                    safeRtcCall { createdStream.dispose() }
                }
            }

            if (stream.audioTracks.none { it === track }) {
                stream.addTrack(track)
            }
            stream
        } catch (error: Throwable) {
            Log.w(LOG_TAG, "Unable to create synthetic remote audio stream peer=$peerId", error)
            null
        }
    }

    private fun handlePeerConnectionFailed(peerId: String) {
        val failures = (peerConnectionFailureCounts[peerId] ?: 0) + 1
        peerConnectionFailureCounts[peerId] = failures
        Log.w(LOG_TAG, "Peer connection failed peer=$peerId failures=$failures relayOnly=${shouldUseRelayOnlyIce()}")

        if (failures == 1) {
            if (rebuildPeerConnectionForRecovery(peerId, "peer connection failed; rebuilding ICE")) {
                scheduleRoomReconnectIfPeerStillFailed(peerId, "peer connection failed after ICE rebuild")
                return
            }
        }

        if (failures >= 3 && scheduleRoomReconnect("peer connection failed")) {
            return
        }

        if (restartIceForPeer(peerId, "peer connection failed")) {
            scheduleRoomReconnectIfPeerStillFailed(peerId, "peer connection failed after ICE restart")
            return
        }

        if (scheduleRoomReconnect("peer connection failed")) {
            return
        }

        closePeerConnection(peerId)
        updateConnectionIndicator(
            when {
                currentRoomId == null -> ConnectionIndicator.CONNECTED
                peerConnections.isEmpty() -> ConnectionIndicator.WAITING_FOR_PEER
                else -> ConnectionIndicator.PEER_CONNECTED
            }
        )
    }

    private fun attachRemoteVideoTrack(peerId: String, track: VideoTrack) {
        val sinkToAttach: VideoSink?
        var oldTrackToDetach: VideoTrack? = null

        synchronized(remoteVideoLock) {
            val tracks = remoteVideoTracksByPeer.getOrPut(peerId) { mutableSetOf() }
            tracks.add(track)

            if (activeRemoteVideoTrack == null) {
                activeRemoteVideoPeerId = peerId
                activeRemoteVideoTrack = track
                sinkToAttach = remoteVideoSink
            } else if (activeRemoteVideoPeerId == peerId && activeRemoteVideoTrack !== track) {
                oldTrackToDetach = activeRemoteVideoTrack
                activeRemoteVideoTrack = track
                sinkToAttach = remoteVideoSink
            } else {
                sinkToAttach = null
            }
        }

        sinkToAttach?.let { sink ->
            oldTrackToDetach?.let { oldTrack ->
                safeRtcCall { oldTrack.removeSink(sink) }
            }
            safeRtcCall { track.addSink(sink) }
        }
        safeRtcCall { track.setEnabled(true) }
        listener.onRemoteVideoTrack(peerId)
    }

    private fun removeRemoteVideoSink(sink: VideoSink) {
        val track = synchronized(remoteVideoLock) {
            activeRemoteVideoTrack
        } ?: return

        safeRtcCall { track.removeSink(sink) }
    }

    private fun removeRemoteVideoTracksForPeer(peerId: String) {
        val sink: VideoSink?
        val oldActiveTrack: VideoTrack?
        val nextActiveTrack: VideoTrack?
        val shouldUpdateSink: Boolean

        synchronized(remoteVideoLock) {
            remoteAudioTracksByPeer.remove(peerId)?.forEach { track ->
                safeRtcCall { track.setEnabled(false) }
            }
            syntheticRemoteAudioStreamsByPeer.remove(peerId)?.let { stream ->
                safeRtcCall { stream.dispose() }
            }
            val removedTracks = remoteVideoTracksByPeer.remove(peerId).orEmpty()
            sink = remoteVideoSink
            oldActiveTrack = if (activeRemoteVideoPeerId == peerId) activeRemoteVideoTrack else null

            if (activeRemoteVideoPeerId == peerId) {
                val nextEntry = remoteVideoTracksByPeer.entries.firstOrNull { it.value.isNotEmpty() }
                activeRemoteVideoPeerId = nextEntry?.key
                activeRemoteVideoTrack = nextEntry?.value?.firstOrNull()
                nextActiveTrack = activeRemoteVideoTrack
            } else {
                nextActiveTrack = null
            }

            shouldUpdateSink = removedTracks.isNotEmpty() || oldActiveTrack != null
        }

        if (!shouldUpdateSink) return

        sink?.let { activeSink ->
            oldActiveTrack?.let { track ->
                safeRtcCall { track.removeSink(activeSink) }
            }
            if (nextActiveTrack != null && nextActiveTrack !== oldActiveTrack) {
                safeRtcCall { nextActiveTrack.addSink(activeSink) }
            }
        }
    }

    private fun clearRemoteVideoTracks() {
        val sink: VideoSink?
        val tracks: List<VideoTrack>
        val audioTracks: List<AudioTrack>
        val syntheticAudioStreams: List<MediaStream>

        synchronized(remoteVideoLock) {
            sink = remoteVideoSink
            tracks = remoteVideoTracksByPeer.values.flatten()
            audioTracks = remoteAudioTracksByPeer.values.flatten()
            syntheticAudioStreams = syntheticRemoteAudioStreamsByPeer.values.toList()
            remoteAudioTracksByPeer.clear()
            syntheticRemoteAudioStreamsByPeer.clear()
            remoteVideoTracksByPeer.clear()
            activeRemoteVideoPeerId = null
            activeRemoteVideoTrack = null
        }

        audioTracks.forEach { track ->
            safeRtcCall { track.setEnabled(false) }
        }
        syntheticAudioStreams.forEach { stream ->
            safeRtcCall { stream.dispose() }
        }

        val activeSink = sink ?: return
        tracks.forEach { track ->
            safeRtcCall { track.removeSink(activeSink) }
        }
    }

    private fun createSdpMediaConstraints(iceRestart: Boolean = false): MediaConstraints {
        return MediaConstraints().apply {
            mandatory.add(MediaConstraints.KeyValuePair("OfferToReceiveAudio", "true"))
            mandatory.add(
                MediaConstraints.KeyValuePair(
                    "OfferToReceiveVideo",
                    config.enableVideo.toString()
                )
            )
            if (iceRestart) {
                optional.add(MediaConstraints.KeyValuePair("IceRestart", "true"))
            }
        }
    }

    private fun flushPendingIceCandidates(peerId: String, connection: PeerConnection) {
        val candidates = getPendingIceCandidates(peerId).toList()
        if (candidates.isNotEmpty()) {
            Log.i(LOG_TAG, "Flush ICE candidates peer=$peerId count=${candidates.size}")
        }
        candidates.forEach { connection.addIceCandidate(it) }
        pendingIceCandidatesByPeer.remove(peerId)
    }

    private fun emitSignal(peerId: String, data: JSONObject) {
        val activeSocket = socket ?: run {
            Log.w(LOG_TAG, "Drop signal type=${data.optString("type")} reason=no-socket peer=$peerId")
            return
        }

        if (peerId.isBlank() || peerId == activeSocket.id()) {
            Log.w(LOG_TAG, "Drop signal type=${data.optString("type")} reason=invalid-peer peer=$peerId local=${activeSocket.id()}")
            return
        }

        Log.i(LOG_TAG, "Emit signal type=${data.optString("type")} to=$peerId local=${activeSocket.id()}")
        activeSocket.emit(
            "signal",
            JSONObject()
                .put("to", peerId)
                .put("data", data)
        )
    }

    private fun iceCandidateSummary(candidate: IceCandidate): String {
        val sdp = candidate.sdp
        val type = Regex("\\btyp\\s+(\\S+)").find(sdp)?.groupValues?.getOrNull(1) ?: "unknown"
        val protocol = Regex("\\b(udp|tcp)\\b", RegexOption.IGNORE_CASE)
            .find(sdp)
            ?.value
            ?.lowercase(Locale.US)
            ?: "unknown"
        val address = sdp.split(' ').getOrNull(4).orEmpty()
        val port = sdp.split(' ').getOrNull(5).orEmpty()

        return "mid=${candidate.sdpMid} type=$type protocol=$protocol address=$address port=$port"
    }

    private fun shouldInitiateOffer(peerId: String): Boolean {
        val localSocketId = socket?.id().orEmpty()

        return localSocketId.isNotBlank() &&
            peerId.isNotBlank() &&
            peerId != localSocketId &&
            localSocketId > peerId
    }

    private fun createOfferIfThisPeerShouldInitiate(peerId: String) {
        if (peerId.isBlank() || peerId == socket?.id()) {
            Log.w(LOG_TAG, "Skip offer decision invalid peer=$peerId local=${socket?.id()}")
            return
        }

        peerConnections[peerId]?.let { existingConnection ->
            if (!peerConnectionNeedsReset(existingConnection)) {
                return
            }
            closePeerConnection(peerId)
        }

        if (peersWithPendingLocalOffer.contains(peerId)) {
            Log.i(LOG_TAG, "Skip offer decision already pending peer=$peerId")
            return
        }

        val shouldInitiate = shouldInitiateOffer(peerId)
        Log.i(LOG_TAG, "Offer decision peer=$peerId local=${socket?.id()} initiate=$shouldInitiate")
        if (shouldInitiate) {
            createOffer(peerId)
        }
    }

    private fun scheduleIceRestart(peerId: String, reason: String) {
        mainHandler.postDelayed({
            val connection = peerConnections[peerId] ?: return@postDelayed
            val stillDisconnected = try {
                connection.connectionState() == PeerConnection.PeerConnectionState.DISCONNECTED ||
                    connection.iceConnectionState() == PeerConnection.IceConnectionState.DISCONNECTED
            } catch (_: Throwable) {
                false
            }

            if (stillDisconnected) {
                restartIceForPeer(peerId, reason)
            }
        }, 1500L)
    }

    private fun scheduleRoomReconnectIfPeerStillFailed(peerId: String, reason: String) {
        mainHandler.postDelayed({
            val stillUnhealthy = try {
                val connection = peerConnections[peerId]
                if (connection == null) {
                    true
                } else {
                    when (connection.connectionState()) {
                        PeerConnection.PeerConnectionState.CONNECTED -> false
                        else -> true
                    } || when (connection.iceConnectionState()) {
                    PeerConnection.IceConnectionState.CONNECTED,
                    PeerConnection.IceConnectionState.COMPLETED -> false
                        else -> true
                    }
                }
            } catch (_: Throwable) {
                false
            }

            if (stillUnhealthy) {
                Log.w(LOG_TAG, "Peer still unhealthy after recovery peer=$peerId reason=$reason")
                scheduleRoomReconnect(reason)
            }
        }, 8000L)
    }

    private fun restartIceForPeer(peerId: String, reason: String): Boolean {
        val connection = peerConnections[peerId] ?: return requestPeerConnectionRestart(peerId, reason)

        if (peerConnectionNeedsReset(connection)) {
            return rebuildPeerConnectionForRecovery(peerId, reason)
        }

        if (connection.signalingState() != PeerConnection.SignalingState.STABLE) {
            updateConnectionIndicator(ConnectionIndicator.RECONNECTING)
            mainHandler.postDelayed({
                val retryConnection = peerConnections[peerId] ?: return@postDelayed
                if (peerConnectionNeedsReset(retryConnection)) {
                    rebuildPeerConnectionForRecovery(peerId, reason)
                } else if (retryConnection.signalingState() == PeerConnection.SignalingState.STABLE) {
                    restartIceForPeer(peerId, reason)
                }
            }, 750L)
            return true
        }

        val attempts = iceRestartAttemptsByPeer[peerId] ?: 0
        if (attempts >= 2) {
            return rebuildPeerConnectionForRecovery(peerId, reason)
        }

        if (!shouldInitiateOffer(peerId)) {
            iceRestartAttemptsByPeer[peerId] = attempts + 1
            return requestPeerConnectionRestart(peerId, reason)
        }

        iceRestartAttemptsByPeer[peerId] = attempts + 1
        updateConnectionIndicator(ConnectionIndicator.RECONNECTING)
        createOffer(peerId, iceRestart = true)
        return true
    }

    private fun requestPeerConnectionRestart(peerId: String, reason: String): Boolean {
        if (peerId.isBlank() || peerId == socket?.id()) {
            return false
        }

        updateConnectionIndicator(ConnectionIndicator.RECONNECTING)
        emitSignal(
            peerId,
            JSONObject()
                .put("type", "restart-request")
                .put("reason", reason)
        )
        return true
    }

    private fun rebuildPeerConnectionForRecovery(peerId: String, reason: String): Boolean {
        if (peerId.isBlank() || peerId == socket?.id()) {
            return false
        }

        if (roomReconnectAttempts >= 2) {
            return false
        }

        if (!peersWithPendingRecovery.add(peerId)) {
            return true
        }

        updateConnectionIndicator(ConnectionIndicator.RECONNECTING)
        closePeerConnection(peerId)
        remotePeerId = peerId

        return try {
            if (shouldInitiateOffer(peerId)) {
                createOffer(peerId)
            } else {
                requestPeerConnectionRestart(peerId, reason)
            }
            true
        } finally {
            peersWithPendingRecovery.remove(peerId)
        }
    }

    private fun scheduleRoomReconnect(reason: String): Boolean {
        val roomId = currentRoomId?.takeIf { it.isNotBlank() }
            ?: joiningRoomId?.takeIf { it.isNotBlank() }
            ?: config.roomId.takeIf { it.isNotBlank() }
            ?: return false

        val activeSocket = socket ?: return false
        if (pendingRoomReconnect) {
            return true
        }

        if (roomReconnectAttempts >= 2) {
            return false
        }

        pendingRoomReconnect = true
        roomReconnectAttempts += 1
        updateConnectionIndicator(ConnectionIndicator.RECONNECTING)

        mainHandler.postDelayed({
            pendingRoomReconnect = false
            closePeerConnection()
            currentRoomId = null
            joiningRoomId = roomId

            if (!activeSocket.connected()) {
                autoJoinRoomId = roomId
                activeSocket.connect()
                return@postDelayed
            }

            activeSocket.emit("room:leave")
            mainHandler.postDelayed({
                if (socket === activeSocket && activeSocket.connected()) {
                    joinRoom(roomId)
                } else {
                    autoJoinRoomId = roomId
                    socket?.connect()
                }
            }, 300L)
        }, if (reason.contains("failed", ignoreCase = true)) 500L else 1000L)

        return true
    }

    private fun emitMediaState() {
        if (socket?.connected() == true && currentRoomId != null) {
            socket?.emit(
                "media:state",
                JSONObject()
                    .put("micEnabled", micEnabled)
                    .put("cameraEnabled", cameraEnabled)
                    .put("noiseCancellationEnabled", noiseCancellationEnabled)
                    .put("screenShareEnabled", screenShareEnabled)
                    .put("videoEffects", videoEffects)
                    .put("voiceEffects", voiceEffects)
                    .put("speakerEnabled", speakerEnabled)
            )
        }
        listener.onLocalMediaStateChanged(micEnabled, cameraEnabled, speakerEnabled)
    }

    private fun closePeerConnection(peerId: String? = null) {
        if (peerId == null) {
            clearRemoteVideoTracks()
            peerConnections.values.toList().forEach { connection ->
                connection.close()
                connection.dispose()
            }
            peerConnections.clear()
            peerConnection = null
            remotePeerId = null
            knownRtcPeerIds.clear()
            peersWithPendingLocalOffer.clear()
            peersWithPendingRecovery.clear()
            pendingIceCandidatesByPeer.clear()
            iceRestartAttemptsByPeer.clear()
            peerConnectionFailureCounts.clear()
            return
        }

        knownRtcPeerIds.remove(peerId)
        peerConnections.remove(peerId)?.let { connection ->
            connection.close()
            connection.dispose()
        }
        removeRemoteVideoTracksForPeer(peerId)
        peersWithPendingLocalOffer.remove(peerId)
        peersWithPendingRecovery.remove(peerId)
        pendingIceCandidatesByPeer.remove(peerId)
        iceRestartAttemptsByPeer.remove(peerId)
        peerConnectionFailureCounts.remove(peerId)

        if (remotePeerId == peerId) {
            remotePeerId = peerConnections.keys.firstOrNull()
            peerConnection = remotePeerId?.let { peerConnections[it] }
        }
    }

    private fun getPeerConnectionFactory(): PeerConnectionFactory {
        peerConnectionFactory?.let { return it }

        initializePeerConnectionFactory(context)
        configureAudioForCall()

        val encoderFactory = SoftwareVideoEncoderFactory()
        val decoderFactory = SoftwareVideoDecoderFactory()
        val audioModule = createAudioDeviceModule()

        return PeerConnectionFactory.builder()
            .setAudioDeviceModule(audioModule)
            .setVideoEncoderFactory(encoderFactory)
            .setVideoDecoderFactory(decoderFactory)
            .createPeerConnectionFactory()
            .also { peerConnectionFactory = it }
    }

    private fun createCameraCapturer(): VideoCapturer? {
        val enumerators = buildList {
            try {
                add(Camera1Enumerator(false))
            } catch (_: Throwable) {
            }

            try {
                if (Camera2Enumerator.isSupported(context)) {
                    add(Camera2Enumerator(context))
                }
            } catch (_: Throwable) {
            }
        }
        var lastError: String? = null

        enumerators.forEach { enumerator ->
            val deviceNames = try {
                enumerator.deviceNames
            } catch (error: Throwable) {
                lastError = error.message ?: "Unable to list Android camera devices"
                return@forEach
            }

            val frontFacingNames = mutableListOf<String>()
            val otherNames = mutableListOf<String>()

            deviceNames.forEach { deviceName ->
                try {
                    if (enumerator.isFrontFacing(deviceName)) {
                        frontFacingNames.add(deviceName)
                    } else {
                        otherNames.add(deviceName)
                    }
                } catch (_: Throwable) {
                    otherNames.add(deviceName)
                }
            }

            (frontFacingNames + otherNames).forEach { deviceName ->
                try {
                    enumerator.createCapturer(deviceName, null)?.let { return it }
                } catch (error: Throwable) {
                    lastError = error.message ?: "Unable to create Android camera capturer"
                }
            }
        }

        listener.onError(lastError ?: "No Android camera capturer is available")
        return null
    }

    private fun createAudioDeviceModule(): AudioDeviceModule {
        audioDeviceModule?.let { return it }

        return JavaAudioDeviceModule.builder(context)
            .setAudioSource(preferredAudioSource())
            .setAudioAttributes(createCallAudioAttributes())
            .setUseHardwareAcousticEchoCanceler(false)
            .setUseHardwareNoiseSuppressor(false)
            .setAudioRecordErrorCallback(object : JavaAudioDeviceModule.AudioRecordErrorCallback {
                override fun onWebRtcAudioRecordInitError(errorMessage: String) {
                    listener.onError("Microphone init failed: $errorMessage")
                }

                override fun onWebRtcAudioRecordStartError(
                    errorCode: JavaAudioDeviceModule.AudioRecordStartErrorCode,
                    errorMessage: String
                ) {
                    listener.onError("Microphone start failed: $errorMessage")
                }

                override fun onWebRtcAudioRecordError(errorMessage: String) {
                    listener.onError("Microphone failed: $errorMessage")
                }
            })
            .setAudioTrackErrorCallback(object : JavaAudioDeviceModule.AudioTrackErrorCallback {
                override fun onWebRtcAudioTrackInitError(errorMessage: String) {
                    listener.onError("Speaker init failed: $errorMessage")
                }

                override fun onWebRtcAudioTrackStartError(
                    errorCode: JavaAudioDeviceModule.AudioTrackStartErrorCode,
                    errorMessage: String
                ) {
                    listener.onError("Speaker start failed: $errorMessage")
                }

                override fun onWebRtcAudioTrackError(errorMessage: String) {
                    listener.onError("Speaker failed: $errorMessage")
                }
            })
            .createAudioDeviceModule()
            .also { audioDeviceModule = it }
    }

    private fun preferredAudioSource(): Int {
        return if (emulatorLikeDevice) {
            MediaRecorder.AudioSource.MIC
        } else {
            MediaRecorder.AudioSource.VOICE_COMMUNICATION
        }
    }

    private fun createCallAudioAttributes(): AudioAttributes {
        return AudioAttributes.Builder()
            .setUsage(
                if (emulatorLikeDevice) {
                    AudioAttributes.USAGE_MEDIA
                } else {
                    AudioAttributes.USAGE_VOICE_COMMUNICATION
                }
            )
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
            .build()
    }

    private fun createLocalAudioTrack(factory: PeerConnectionFactory): AudioTrack {
        configureAudioForCall()
        audioDeviceModule?.setMicrophoneMute(!micEnabled)
        audioDeviceModule?.setSpeakerMute(false)

        val source = factory.createAudioSource(createAudioConstraints())
        val track = factory.createAudioTrack("audio-${UUID.randomUUID()}", source)

        audioSource = source
        audioTrack = track
        applyAudioProcessingOptions(track)
        track.setEnabled(micEnabled)
        return track
    }

    private fun applyAudioProcessingOptions(track: AudioTrack): Boolean {
        if (setAudioProcessingOptions(track, preferSoftwareNoiseSuppression = true)) {
            return true
        }

        return setAudioProcessingOptions(track, preferSoftwareNoiseSuppression = false)
    }

    private fun setAudioProcessingOptions(
        track: AudioTrack,
        preferSoftwareNoiseSuppression: Boolean
    ): Boolean {
        return try {
            track.setAudioProcessingOptions(
                createAudioProcessingOptions(preferSoftwareNoiseSuppression)
            ).isSuccess()
        } catch (_: Throwable) {
            false
        }
    }

    private fun createAudioProcessingOptions(
        preferSoftwareNoiseSuppression: Boolean
    ): AudioProcessingOptions {
        val noiseMode = if (preferSoftwareNoiseSuppression) {
            AudioProcessingMode.SOFTWARE
        } else {
            AudioProcessingMode.AUTOMATIC
        }

        return AudioProcessingOptions(
            AudioProcessingComponentOptions(true, AudioProcessingMode.AUTOMATIC),
            AudioProcessingComponentOptions(noiseCancellationEnabled, noiseMode),
            AudioProcessingComponentOptions(true, AudioProcessingMode.AUTOMATIC),
            AudioProcessingComponentOptions(noiseCancellationEnabled, AudioProcessingMode.AUTOMATIC)
        )
    }

    private fun replaceLocalAudioTrack() {
        val stream = localStream ?: return
        val oldTrack = audioTrack
        val oldSource = audioSource
        val nextTrack = createLocalAudioTrack(getPeerConnectionFactory())

        oldTrack?.let { stream.removeTrack(it) }
        stream.addTrack(nextTrack)
        peerConnections.values.forEach { connection ->
            ensureAudioTransceiver(connection, nextTrack, stream.id)
        }

        oldTrack?.dispose()
        oldSource?.dispose()
        peerConnections.keys.toList().forEach { createOffer(it) }
    }

    private fun prepareVideoRoom(initialEffects: JSONObject?) {
        cameraEnabled = true
        initialEffects?.let {
            videoEffects = mergeJsonObjects(videoEffects, it)
            val effectsSnapshot = JSONObject(videoEffects.toString())
            videoEffectProcessor?.onVideoEffectsChanged(effectsSnapshot)
            videoEffectProcessor?.onFaceDetectionOptionsChanged(createFaceDetectionOptions(effectsSnapshot))
            listener.onLocalVideoEffectsChanged(JSONObject(effectsSnapshot.toString()))
        }
    }

    private fun emitScreenShareState(enabled: Boolean) {
        socket?.emit(
            "screen:state",
            JSONObject()
                .put("enabled", enabled)
                .put("screenShareEnabled", enabled)
        )
        emitMediaState()
    }

    private fun createAudioConstraints(): MediaConstraints {
        return MediaConstraints().apply {
            mandatory.add(MediaConstraints.KeyValuePair("googEchoCancellation", "true"))
            mandatory.add(MediaConstraints.KeyValuePair("googAutoGainControl", "true"))
            mandatory.add(MediaConstraints.KeyValuePair("googHighpassFilter", noiseCancellationEnabled.toString()))
            mandatory.add(MediaConstraints.KeyValuePair("googNoiseSuppression", noiseCancellationEnabled.toString()))
        }
    }

    private fun getPendingIceCandidates(peerId: String): MutableList<IceCandidate> {
        return pendingIceCandidatesByPeer.getOrPut(peerId) { mutableListOf() }
    }

    private fun createDefaultVideoEffects(): JSONObject {
        return VideoEffects().toJson()
    }

    private fun createDefaultVoiceEffects(): JSONObject {
        return VoiceEffects().toJson()
    }

    private fun mergeJsonObjects(base: JSONObject, updates: JSONObject): JSONObject {
        val merged = JSONObject(base.toString())
        val keys = updates.keys()

        while (keys.hasNext()) {
            val key = keys.next()
            val value = when (key) {
                "beautyLevel",
                "smoothingLevel",
                "whiteningLevel",
                "eyeLevel",
                "faceSlimLevel",
                "filterIntensity",
                "stickerIntensity",
                "makeupIntensity" -> clampEffectLevel(updates.optInt(key, merged.optInt(key)))
                "makeup", "faceDetection" -> (updates.optJSONObject(key) ?: JSONObject())
                else -> updates.opt(key)
            }

            merged.put(key, value)
        }

        return merged
    }

    private fun clampEffectLevel(level: Int): Int = level.coerceIn(0, 100)

    private fun createFaceDetectionOptions(effects: JSONObject): JSONObject {
        val explicitOptions = effects.optJSONObject("faceDetection") ?: JSONObject()
        return JSONObject(explicitOptions.toString())
            .put("enabled", effects.optBoolean("faceDetectEnabled", explicitOptions.optBoolean("enabled", false)))
            .put(
                "landmarksEnabled",
                effects.optBoolean("faceLandmarksEnabled", explicitOptions.optBoolean("landmarksEnabled", false))
            )
            .put(
                "contourEnabled",
                effects.optBoolean("faceContourEnabled", explicitOptions.optBoolean("contourEnabled", false))
            )
    }

    private fun mergeVoiceEffects(base: JSONObject, updates: JSONObject): JSONObject {
        val preset = VoiceEffects.normalizePreset(
            updates.optString("preset", base.optString("preset", "none"))
        )
        val presetChanged = updates.has("preset")
        val merged = JSONObject(VoiceEffects.preset(preset).toJson().toString())
        val baseKeys = base.keys()

        if (!presetChanged) {
            while (baseKeys.hasNext()) {
                val key = baseKeys.next()
                merged.put(key, base.opt(key))
            }
        }

        val updateKeys = updates.keys()

        while (updateKeys.hasNext()) {
            val key = updateKeys.next()
            val value = when (key) {
                "preset" -> preset
                "enabled" -> updates.optBoolean(key, preset != "none")
                "pitchSemitones", "pitch_semitones" ->
                    VoiceEffects.clampPitch(updates.optDouble(key, merged.optDouble("pitchSemitones", 0.0)))
                "formantShift", "formant_shift" ->
                    VoiceEffects.clampFormant(updates.optDouble(key, merged.optDouble("formantShift", 0.0)))
                "robotLevel", "robot_level" ->
                    VoiceEffects.clampLevel(updates.optInt(key, merged.optInt("robotLevel", 0)))
                "echoLevel", "echo_level" ->
                    VoiceEffects.clampLevel(updates.optInt(key, merged.optInt("echoLevel", 0)))
                "reverbLevel", "reverb_level" ->
                    VoiceEffects.clampLevel(updates.optInt(key, merged.optInt("reverbLevel", 0)))
                else -> updates.opt(key)
            }

            when (key) {
                "pitch_semitones" -> merged.put("pitchSemitones", value)
                "formant_shift" -> merged.put("formantShift", value)
                "robot_level" -> merged.put("robotLevel", value)
                "echo_level" -> merged.put("echoLevel", value)
                "reverb_level" -> merged.put("reverbLevel", value)
                else -> merged.put(key, value)
            }
        }

        val normalizedPreset = VoiceEffects.normalizePreset(merged.optString("preset", preset))

        return JSONObject()
            .put("preset", normalizedPreset)
            .put("enabled", merged.optBoolean("enabled", normalizedPreset != "none") && normalizedPreset != "none")
            .put("pitchSemitones", VoiceEffects.clampPitch(merged.optDouble("pitchSemitones", 0.0)))
            .put("formantShift", VoiceEffects.clampFormant(merged.optDouble("formantShift", 0.0)))
            .put("robotLevel", VoiceEffects.clampLevel(merged.optInt("robotLevel", 0)))
            .put("echoLevel", VoiceEffects.clampLevel(merged.optInt("echoLevel", 0)))
            .put("reverbLevel", VoiceEffects.clampLevel(merged.optInt("reverbLevel", 0)))
    }

    private fun createLocalVideoTrack(factory: PeerConnectionFactory): VideoTrack? {
        videoTrack?.let { return it }

        val captureFormats = buildList {
            add(VideoCaptureFormat(config.videoWidth, config.videoHeight, config.videoFps))
            videoCaptureFormats.forEach { format ->
                if (none { it == format }) {
                    add(format)
                }
            }
        }
        var lastError: String? = null
        var capturedTrack: CapturedVideoTrack? = null

        for (format in captureFormats) {
            val capturer = createCameraCapturer() ?: return null
            val nextTrack = createCapturedVideoTrack(
                factory = factory,
                capturer = capturer,
                width = format.width,
                height = format.height,
                fps = format.fps,
                reportErrors = false
            )

            if (nextTrack != null) {
                capturedTrack = nextTrack
                break
            }

            lastError = "Camera failed at ${format.width}x${format.height}@${format.fps}"
        }

        val readyTrack = capturedTrack

        if (readyTrack == null) {
            listener.onError(lastError ?: "Unable to start camera capture")
            return null
        }

        videoCapturer = readyTrack.capturer
        surfaceTextureHelper = readyTrack.textureHelper
        videoSource = readyTrack.source

        return readyTrack.track.also { track ->
            videoTrack = track
            track.setEnabled(cameraEnabled)
            localVideoSink?.let { sink ->
                safeRtcCall { track.addSink(sink) }
            }
        }
    }

    private fun replaceLocalVideoTrack(
        capturer: VideoCapturer,
        width: Int,
        height: Int,
        fps: Int
    ): Boolean {
        val factory = getPeerConnectionFactory()
        val stream = ensureLocalStream(factory)
        val capturedTrack = createCapturedVideoTrack(factory, capturer, width, height, fps) ?: return false

        val oldCapturer = videoCapturer
        val oldSource = videoSource
        val oldTextureHelper = surfaceTextureHelper
        val oldTrack = videoTrack
        val nextTrack = capturedTrack.track

        nextTrack.setEnabled(cameraEnabled)
        localVideoSink?.let { sink ->
            safeRtcCall { nextTrack.addSink(sink) }
        }

        oldTrack?.let { track ->
            localVideoSink?.let { sink ->
                safeRtcCall { track.removeSink(sink) }
            }
            safeRtcCall { stream.removeTrack(track) }
        }
        stream.addTrack(nextTrack)

        videoCapturer = capturedTrack.capturer
        videoSource = capturedTrack.source
        surfaceTextureHelper = capturedTrack.textureHelper
        videoTrack = nextTrack

        var needsRenegotiation = false
        peerConnections.values.forEach { connection ->
            val sender = connection.senders.firstOrNull { it.track()?.kind() == "video" }

            if (sender == null) {
                connection.addTrack(nextTrack, listOf(stream.id))
                needsRenegotiation = true
            } else if (!sender.setTrack(nextTrack, false)) {
                needsRenegotiation = true
            }
        }

        disposeCapturedVideo(oldCapturer, oldSource, oldTextureHelper, oldTrack)

        if (needsRenegotiation) {
            peerConnections.keys.toList().forEach { createOffer(it) }
        }

        listener.onLocalStream(stream)
        listener.onLocalVideoEnabled(cameraEnabled)
        return true
    }

    private fun ensureLocalStream(factory: PeerConnectionFactory): MediaStream {
        localStream?.let { return it }

        val stream = factory.createLocalMediaStream("local-${UUID.randomUUID()}")

        if (config.enableAudio && audioTrack == null) {
            stream.addTrack(createLocalAudioTrack(factory))
        }

        localStream = stream
        listener.onLocalStream(stream)
        return stream
    }

    private fun disposeLocalVideoCapture() {
        val currentTrack = videoTrack

        currentTrack?.let { track ->
            localVideoSink?.let { sink ->
                try {
                    track.removeSink(sink)
                } catch (_: Throwable) {
                }
            }

            localStream?.let { stream ->
                try {
                    stream.removeTrack(track)
                } catch (_: Throwable) {
                }
            }
        }

        disposeCapturedVideo(videoCapturer, videoSource, surfaceTextureHelper, currentTrack)
        videoCapturer = null
        videoSource = null
        surfaceTextureHelper = null
        videoTrack = null
    }

    private fun createCapturedVideoTrack(
        factory: PeerConnectionFactory,
        capturer: VideoCapturer,
        width: Int,
        height: Int,
        fps: Int,
        reportErrors: Boolean = true
    ): CapturedVideoTrack? {
        val textureHelper = try {
            SurfaceTextureHelper.create(
                if (capturer.isScreencast) "RtcServiceScreenCaptureThread" else "RtcServiceCameraCaptureThread",
                eglBase.eglBaseContext
            )
        } catch (error: Throwable) {
            if (reportErrors) {
                listener.onError(error.message ?: "Unable to initialize video capture thread")
            }
            return null
        }
        val source = try {
            factory.createVideoSource(capturer.isScreencast)
        } catch (error: Throwable) {
            if (reportErrors) {
                listener.onError(error.message ?: "Unable to initialize video source")
            }
            try {
                textureHelper.dispose()
            } catch (_: Throwable) {
            }
            return null
        }

        try {
            capturer.initialize(textureHelper, context, source.capturerObserver)
            capturer.startCapture(width, height, fps)
        } catch (error: Throwable) {
            if (reportErrors) {
                listener.onError(error.message ?: "Unable to start video capture at ${width}x${height}@${fps}")
            }
            disposeCapturedVideo(capturer, source, textureHelper, null)
            return null
        }

        val track = try {
            factory.createVideoTrack("video-${UUID.randomUUID()}", source)
        } catch (error: Throwable) {
            if (reportErrors) {
                listener.onError(error.message ?: "Unable to create video track")
            }
            disposeCapturedVideo(capturer, source, textureHelper, null)
            return null
        }
        return CapturedVideoTrack(capturer, source, textureHelper, track)
    }

    private fun disposeCapturedVideo(
        capturer: VideoCapturer?,
        source: VideoSource?,
        textureHelper: SurfaceTextureHelper?,
        track: VideoTrack?
    ) {
        try {
            capturer?.stopCapture()
        } catch (_: InterruptedException) {
            Thread.currentThread().interrupt()
        } catch (_: Throwable) {
        }

        try {
            capturer?.dispose()
        } catch (_: Throwable) {
        }

        try {
            track?.dispose()
        } catch (_: Throwable) {
        }

        try {
            source?.dispose()
        } catch (_: Throwable) {
        }

        try {
            textureHelper?.dispose()
        } catch (_: Throwable) {
        }
    }

    private fun configureAudioForCall() {
        val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return

        try {
            requestAudioFocus(audioManager)
            audioManager.mode = if (emulatorLikeDevice) {
                AudioManager.MODE_NORMAL
            } else {
                AudioManager.MODE_IN_COMMUNICATION
            }
            audioManager.isSpeakerphoneOn = speakerEnabled
            audioManager.isMicrophoneMute = !micEnabled
            audioDeviceModule?.setMicrophoneMute(!micEnabled)
            audioDeviceModule?.setSpeakerMute(false)
        } catch (error: Throwable) {
            listener.onError(error.message ?: "Unable to configure Android audio route")
        }
    }

    private fun requestAudioFocus(audioManager: AudioManager) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val request = AudioFocusRequest.Builder(
                    if (emulatorLikeDevice) {
                        AudioManager.AUDIOFOCUS_GAIN
                    } else {
                        AudioManager.AUDIOFOCUS_GAIN_TRANSIENT
                    }
                )
                    .setAudioAttributes(createCallAudioAttributes())
                    .setAcceptsDelayedFocusGain(false)
                    .setOnAudioFocusChangeListener(audioFocusChangeListener)
                    .build()
                audioFocusRequest = request
                audioManager.requestAudioFocus(request)
            } else {
                @Suppress("DEPRECATION")
                audioManager.requestAudioFocus(
                    audioFocusChangeListener,
                    if (emulatorLikeDevice) AudioManager.STREAM_MUSIC else AudioManager.STREAM_VOICE_CALL,
                    if (emulatorLikeDevice) AudioManager.AUDIOFOCUS_GAIN else AudioManager.AUDIOFOCUS_GAIN_TRANSIENT
                )
            }
        } catch (error: Throwable) {
            listener.onError(error.message ?: "Unable to request Android audio focus")
        }
    }

    private fun abandonAudioFocus() {
        val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                audioFocusRequest?.let { audioManager.abandonAudioFocusRequest(it) }
            } else {
                @Suppress("DEPRECATION")
                audioManager.abandonAudioFocus(audioFocusChangeListener)
            }
            audioFocusRequest = null
            audioManager.mode = AudioManager.MODE_NORMAL
        } catch (_: Throwable) {
        }
    }

    private fun isEmulatorLikeDevice(): Boolean {
        val buildInfo = listOf(
            Build.BRAND,
            Build.DEVICE,
            Build.FINGERPRINT,
            Build.HARDWARE,
            Build.MANUFACTURER,
            Build.MODEL,
            Build.PRODUCT,
            Build.SUPPORTED_ABIS.joinToString(" ")
        ).joinToString(" ").lowercase(Locale.US)
        val runtimeInfo = listOf(
            systemProperty("init.svc.ldinit"),
            systemProperty("ro.kernel.qemu"),
            systemProperty("ro.boot.qemu"),
            systemProperty("ro.boot.container"),
            systemProperty("ro.product.cpu.abilist")
        ).joinToString(" ").lowercase(Locale.US)

        if (
            File("/system/bin/ldinit").exists() ||
            File("/system/bin/ldinit64").exists()
        ) {
            return true
        }

        if (Build.SUPPORTED_ABIS.any { it.contains("x86", ignoreCase = true) }) {
            return true
        }

        return listOf(
            "android sdk built for x86",
            "bluestacks",
            "emulator",
            "generic",
            "genymotion",
            "ldplayer",
            "leidian",
            "memu",
            "nox",
            "sdk_gphone",
            "vbox"
        ).any { marker -> buildInfo.contains(marker) || runtimeInfo.contains(marker) }
    }

    private fun systemProperty(name: String): String {
        return try {
            Class.forName("android.os.SystemProperties")
                .getMethod("get", String::class.java)
                .invoke(null, name) as? String ?: ""
        } catch (_: Throwable) {
            ""
        }
    }

    private fun updateConnectionIndicator(indicator: ConnectionIndicator) {
        if (connectionIndicator == indicator) {
            return
        }

        connectionIndicator = indicator
        listener.onRtcConnectionIndicatorChanged(indicator)
    }

    private open class EmptySdpObserver : SdpObserver {
        override fun onCreateSuccess(description: SessionDescription?) {}
        override fun onSetSuccess() {}
        override fun onCreateFailure(error: String?) {}
        override fun onSetFailure(error: String?) {}
    }

    companion object {
        private const val LOG_TAG = "RtcServiceSdk"
        const val DEFAULT_SIGNALING_URL = "https://funint.online"
        const val DEFAULT_APP_ID = "test000"
        const val DEFAULT_APP_KEY = "rtc_app_47e10be169ed47b88166aef86510dab6"

        @Volatile
        private var factoryInitialized = false

        @JvmStatic
        fun defaultIceServers(): List<PeerConnection.IceServer> {
            val openRelayStaticUsername = "${System.currentTimeMillis() / 1000L + 3600L}:funint"
            val openRelayStaticCredential = hmacSha1Base64(
                openRelayStaticUsername,
                "openrelayprojectsecret"
            )

            fun openRelayStaticTurn(url: String): PeerConnection.IceServer {
                return PeerConnection.IceServer.builder(url)
                    .setUsername(openRelayStaticUsername)
                    .setPassword(openRelayStaticCredential)
                    .createIceServer()
            }

            return listOf(
                PeerConnection.IceServer.builder("stun:openrelay.metered.ca:80").createIceServer(),
                PeerConnection.IceServer.builder("stun:stun.l.google.com:19302").createIceServer(),
                PeerConnection.IceServer.builder("stun:stun1.l.google.com:19302").createIceServer(),
                PeerConnection.IceServer.builder("stun:stun2.l.google.com:19302").createIceServer(),
                PeerConnection.IceServer.builder("stun:stun3.l.google.com:19302").createIceServer(),
                PeerConnection.IceServer.builder("stun:stun4.l.google.com:19302").createIceServer(),
                openRelayStaticTurn("turn:staticauth.openrelay.metered.ca:80"),
                openRelayStaticTurn("turn:staticauth.openrelay.metered.ca:80?transport=tcp"),
                openRelayStaticTurn("turn:staticauth.openrelay.metered.ca:443"),
                openRelayStaticTurn("turn:staticauth.openrelay.metered.ca:443?transport=tcp"),
                openRelayStaticTurn("turns:staticauth.openrelay.metered.ca:443"),
                openRelayStaticTurn("turns:staticauth.openrelay.metered.ca:443?transport=tcp")
            )
        }

        private fun hmacSha1Base64(message: String, secret: String): String {
            val mac = Mac.getInstance("HmacSHA1")
            mac.init(SecretKeySpec(secret.toByteArray(Charsets.UTF_8), "HmacSHA1"))
            return Base64.encodeToString(
                mac.doFinal(message.toByteArray(Charsets.UTF_8)),
                Base64.NO_WRAP
            )
        }

        @JvmStatic
        fun parseAccessToken(accessToken: String): AccessTokenInfo {
            val parts = accessToken.split(".")

            if (parts.size < 2 || parts[1].isBlank()) {
                throw IllegalArgumentException("RTC access token must be a JWT")
            }

            val payloadBytes = Base64.decode(parts[1], Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
            val payload = JSONObject(payloadBytes.toString(Charset.forName("UTF-8")))

            return AccessTokenInfo(
                rawToken = accessToken,
                appId = payload.optNullableString("appId", "app_id"),
                appKey = payload.optNullableString("appKey", "app_key"),
                roomId = payload.optNullableString("roomId", "room_id"),
                userId = payload.optNullableString("userId", "user_id", "sub"),
                externalUserId = payload.optNullableString("externalUserId", "external_user_id"),
                role = payload.optNullableString("role"),
                rtcMode = payload.optNullableString("rtcMode", "rtc_mode"),
                permissions = payload.optStringList("permissions"),
                issuedAtEpochSeconds = payload.optNullableLong("iat"),
                expiresAtEpochSeconds = payload.optNullableLong("exp"),
                issuer = payload.optNullableString("iss"),
                subject = payload.optNullableString("sub"),
                tokenId = payload.optNullableString("jti", "tokenId", "token_id"),
                claims = payload
            )
        }

        @JvmStatic
        fun validateProjectCredentials(
            accessToken: String,
            expectedAppId: String? = null,
            expectedAppKey: String? = null
        ) {
            val tokenInfo = parseAccessToken(accessToken)
            val normalizedExpectedAppId = expectedAppId?.trim()?.takeIf { it.isNotBlank() }
            val normalizedExpectedAppKey = expectedAppKey?.trim()?.takeIf { it.isNotBlank() }
            val tokenAppId = tokenInfo.appId?.trim()?.takeIf { it.isNotBlank() }
            val tokenAppKey = tokenInfo.appKey?.trim()?.takeIf { it.isNotBlank() }

            if (
                normalizedExpectedAppId != null &&
                tokenAppId != null &&
                tokenAppId != normalizedExpectedAppId
            ) {
                throw IllegalArgumentException(
                    "RTC access token app_id \"$tokenAppId\" does not match initialized App ID \"$normalizedExpectedAppId\""
                )
            }

            if (
                normalizedExpectedAppKey != null &&
                tokenAppKey != null &&
                tokenAppKey != normalizedExpectedAppKey
            ) {
                throw IllegalArgumentException("RTC access token app_key does not match the initialized App Key")
            }
        }

        @JvmStatic
        fun requiredAndroidPermissions(config: Config): List<String> {
            return buildList {
                if (config.enableAudio) {
                    add(Manifest.permission.RECORD_AUDIO)
                }

                if (config.enableVideo) {
                    add(Manifest.permission.CAMERA)
                }
            }.distinct()
        }

        @JvmStatic
        fun requiredAndroidPermissionsForToken(accessToken: String): List<String> {
            val tokenInfo = parseAccessToken(accessToken)
            return requiredAndroidPermissionsForToken(accessToken, tokenInfo.rtcMode)
        }

        @JvmStatic
        fun requiredAndroidPermissionsForToken(
            accessToken: String,
            rtcMode: String?
        ): List<String> {
            val tokenInfo = parseAccessToken(accessToken)
            return buildList {
                if (shouldEnableAudio(tokenInfo)) {
                    add(Manifest.permission.RECORD_AUDIO)
                }

                if (shouldEnableVideo(tokenInfo, rtcMode)) {
                    add(Manifest.permission.CAMERA)
                }
            }.distinct()
        }

        @JvmStatic
        @JvmOverloads
        fun fromDashboardToken(
            context: Context,
            accessToken: String,
            roomId: String,
            listener: Listener,
            signalingUrl: String = DEFAULT_SIGNALING_URL,
            rtcMode: String? = null,
            appId: String? = null,
            appKey: String? = null
        ): RtcServiceSdk {
            return RtcServiceSdk(
                context = context,
                config = Config.dashboardToken(
                    signalingUrl = signalingUrl,
                    accessToken = accessToken,
                    roomId = roomId,
                    rtcMode = rtcMode,
                    appId = appId,
                    appKey = appKey
                ),
                listener = listener
            )
        }

        @JvmStatic
        @JvmOverloads
        fun fromDashboardToken(
            context: Context,
            accessToken: String,
            listener: Listener,
            signalingUrl: String = DEFAULT_SIGNALING_URL,
            rtcMode: String? = null,
            appId: String? = null,
            appKey: String? = null
        ): RtcServiceSdk {
            return RtcServiceSdk(
                context = context,
                config = Config.dashboardToken(
                    signalingUrl = signalingUrl,
                    accessToken = accessToken,
                    rtcMode = rtcMode,
                    appId = appId,
                    appKey = appKey
                ),
                listener = listener
            )
        }

        @JvmStatic
        @JvmOverloads
        fun startWithDashboardToken(
            context: Context,
            accessToken: String,
            roomId: String,
            listener: Listener,
            signalingUrl: String = DEFAULT_SIGNALING_URL,
            initialEffects: JSONObject? = null,
            rtcMode: String? = null,
            appId: String? = null,
            appKey: String? = null
        ): RtcServiceSdk {
            return fromDashboardToken(context, accessToken, roomId, listener, signalingUrl, rtcMode, appId, appKey)
                .also { it.start(initialEffects) }
        }

        @JvmStatic
        @JvmOverloads
        fun startWithDashboardToken(
            context: Context,
            accessToken: String,
            listener: Listener,
            signalingUrl: String = DEFAULT_SIGNALING_URL,
            initialEffects: JSONObject? = null,
            rtcMode: String? = null,
            appId: String? = null,
            appKey: String? = null
        ): RtcServiceSdk {
            return fromDashboardToken(context, accessToken, listener, signalingUrl, rtcMode, appId, appKey)
                .also { it.start(initialEffects) }
        }

        internal fun shouldEnableAudio(tokenInfo: AccessTokenInfo): Boolean {
            if (tokenInfo.permissions.isEmpty()) {
                return true
            }

            return tokenInfo.hasPermission("publish_audio")
        }

        internal fun shouldEnableVideo(
            tokenInfo: AccessTokenInfo,
            rtcModeOverride: String? = null
        ): Boolean {
            val rtcMode = rtcModeOverride?.trim()?.takeIf { it.isNotBlank() }
                ?: tokenInfo.rtcMode
                ?: return tokenInfo.hasPermission("publish_video")

            if (isAudioOnlyRtcMode(rtcMode)) {
                return false
            }

            return tokenInfo.permissions.isEmpty()
                || tokenInfo.hasPermission("publish_video")
                || tokenInfo.hasPermission("screen_share")
        }

        internal fun isAudioOnlyRtcMode(rtcMode: String): Boolean {
            return when (normalizeRtcMode(rtcMode)) {
                "voice",
                "voice_call",
                "one_to_one_voice",
                "one_to_one_voice_call",
                "group_voice",
                "youtube",
                "youtube_room" -> true
                else -> false
            }
        }

        internal fun normalizeRtcMode(rtcMode: String): String {
            return when (val normalized = rtcMode.trim().lowercase(Locale.US).replace("-", "_")) {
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

        private fun initializePeerConnectionFactory(context: Context) {
            if (factoryInitialized) {
                return
            }

            synchronized(this) {
                if (!factoryInitialized) {
                    PeerConnectionFactory.initialize(
                        PeerConnectionFactory.InitializationOptions.builder(context)
                            .createInitializationOptions()
                    )
                    factoryInitialized = true
                }
            }
        }

        private fun JSONObject.optNullableString(vararg names: String): String? {
            for (name in names) {
                val value = opt(name)

                if (value != null && value != JSONObject.NULL) {
                    val text = value.toString()

                    if (text.isNotBlank()) {
                        return text
                    }
                }
            }

            return null
        }

        private fun JSONObject.optNullableLong(name: String): Long? {
            if (!has(name) || isNull(name)) {
                return null
            }

            return try {
                optLong(name)
            } catch (_: Exception) {
                null
            }
        }

        private fun JSONObject.optStringList(name: String): List<String> {
            val array = optJSONArray(name) ?: return emptyList()
            val values = mutableListOf<String>()

            for (index in 0 until array.length()) {
                val value = array.opt(index)?.toString()?.takeIf { it.isNotBlank() }

                if (value != null) {
                    values.add(value)
                }
            }

            return values
        }
    }
}
