import { randomUUID } from "crypto";
import type { Server } from "socket.io";
import { DEFAULT_CLIENT_APP_ID } from "./config";
import { readBoolean, readPermissions, readRecord, readString } from "./requestReaders";
import type { GiftRecord, LivePkState, ParticipantState, YoutubeRoomState } from "./types";

type SocketHandlerContext = Record<string, any> & {
  activeSessionByUserRoom: Map<string, string>;
  livePkStates: Map<string, any>;
  roomChatBanHistory: Map<string, any[]>;
  roomKickHistory: Map<string, any[]>;
  sessions: Map<string, any>;
  users: Map<string, any>;
  youtubeRoomStates: Map<string, any>;
};

export function registerSocketHandlers(io: Server, context: SocketHandlerContext) {
  const {
    activeSessionByUserRoom,
    canControlLive,
    canControlYoutube,
    canManageRoom,
    canManageRoomByIdentity,
    cleanRoomComments,
    emitSecurityIncident,
    endSession,
    ensureRoom,
    ensureRoomForRtcMode,
    evaluateSecurityContent,
    findActiveRoomHistoryRecord,
    findParticipantRoom,
    getLivePkState,
    getParticipants,
    getRoomGifts,
    getRoomHistory,
    getRoomMessages,
    getRoomState,
    getSocketUserKey,
    getTokenFromHandshake,
    getUserBlockHistory,
    getYoutubeRoomState,
    handleSendRoomMessage,
    hasPermission,
    isAudioOnlyRtcMode,
    kickRoomUser,
    leaveCurrentRoom,
    likeRoom,
    livePkStates,
    muteParticipantMic,
    normalizeGiftAssetType,
    parseYoutubeVideoId,
    readBoundedNumber,
    readClampedNumber,
    readLivePkStatus,
    readNonNegativeNumber,
    readSecuritySeverity,
    readVideoEffectState,
    readVoiceEffectState,
    readYoutubePlaybackState,
    recordSecurityIncident,
    roomChannel,
    roomChatBanHistory,
    roomKickHistory,
    scopedKey,
    securityIncidents,
    serializeChatMessage,
    serializeGift,
    serializeLivePkState,
    serializeParticipant,
    serializeRoom,
    serializeRoomHistoryRecord,
    serializeUserBlockRecord,
    serializeYoutubeRoomState,
    sessionKey,
    sessions,
    setChatBan,
    setUserBlock,
    shareRoom,
    startSession,
    trimRecords,
    updateMessageStatus,
    updateRoomAdmins,
    updateRoomAnnouncement,
    updateRoomHistoryRecord,
    updateRoomProfile,
    updateRoomSettings,
    updateRoomTheme,
    users,
    verifyRtcToken,
    withJoinedParticipant,
    youtubeRoomStates,
  } = context;

  io.use((socket, next) => {
    const token = getTokenFromHandshake(
      socket.handshake.auth,
      socket.handshake.headers.authorization,
      socket.handshake.query,
    );
  
    if (!token) {
      next(new Error("RTC token is required"));
      return;
    }
  
    try {
      const decoded = verifyRtcToken(token);
  
      socket.data.accessToken = token;
      socket.data.appId = decoded.appId;
      socket.data.appKey = decoded.appKey;
      socket.data.userId = decoded.userId;
      socket.data.externalUserId = decoded.externalUserId;
      socket.data.tokenRoomId = decoded.roomId;
      socket.data.role = decoded.role;
      socket.data.rtcMode = decoded.rtcMode;
      socket.data.permissions = decoded.permissions;
      next();
    } catch (error) {
      next(new Error(error instanceof Error ? error.message : "Invalid or expired RTC token"));
    }
  });
  
  io.on("connection", (socket) => {
    console.log("User connected:", socket.id, socket.data.appId, socket.data.userId);
  
    socket.on("room:join", (payload: Record<string, unknown> = {}) => {
      const appId = readString(socket.data.appId) || DEFAULT_CLIENT_APP_ID;
      const roomId = readString(payload.roomId);
  
      if (!roomId) {
        socket.emit("room:error", { message: "Room id is required" });
        return;
      }
  
      if (!hasPermission(socket, "join")) {
        socket.emit("room:error", { message: "Token does not allow joining rooms" });
        return;
      }
  
      const tokenRoomId = socket.data.tokenRoomId as string | undefined;
  
      if (tokenRoomId && tokenRoomId !== roomId) {
        socket.emit("room:error", { message: "Token is not valid for this room" });
        return;
      }
  
      const requestedRtcMode = readString(payload.rtcMode ?? payload.rtc_mode)
        || (socket.data.rtcMode as string | undefined);
      const room = requestedRtcMode
        ? ensureRoomForRtcMode(appId, roomId, requestedRtcMode)
        : ensureRoom(appId, roomId);
      const previousRoomId = socket.data.roomId as string | undefined;
      const externalUserId = readString(socket.data.externalUserId);
      const syncedUser = externalUserId ? users.get(scopedKey(appId, externalUserId)) : undefined;
  
      if (syncedUser && syncedUser.status !== "active") {
        const incident = recordSecurityIncident({
          appId,
          roomId,
          reporterSocketId: socket.id,
          reporterUserId: externalUserId,
          category: "user_status",
          severity: "high",
          message: `Blocked inactive user status: ${syncedUser.status}`,
          blocked: true,
          metadata: { status: syncedUser.status },
        });
  
        socket.emit("security:incident", incident);
        socket.emit("room:error", { message: "User is not allowed to join this room" });
        return;
      }
  
      const userKey = externalUserId || readString(socket.data.userId);
      const activeKick = findActiveRoomHistoryRecord(roomKickHistory, appId, roomId, userKey);
  
      if (activeKick) {
        socket.emit("room:error", {
          message: activeKick.permanent ? "User is permanently kicked from this room" : "User is temporarily kicked from this room",
          kick: serializeRoomHistoryRecord(activeKick),
        });
        return;
      }
  
      if (!room.joinEnabled && !canManageRoomByIdentity(room, userKey, socket.data.role as string | undefined)) {
        socket.emit("room:error", { message: "Room join is disabled" });
        return;
      }
  
      const password = readString(payload.password ?? payload.roomPassword ?? payload.room_password);
  
      if (room.password && room.password !== password && !canManageRoomByIdentity(room, userKey, socket.data.role as string | undefined)) {
        socket.emit("room:error", { message: "Room password is required" });
        return;
      }
  
      if (previousRoomId && previousRoomId !== roomId) {
        leaveCurrentRoom(socket, "joined-another-room");
      }
  
      const participants = getParticipants(appId, roomId) as Map<string, ParticipantState>;

      if (userKey) {
        for (const [socketId, participant] of Array.from(participants.entries())) {
          if (socketId === socket.id) continue;

          const participantUserKey = participant.externalUserId || participant.userId;
          if (participantUserKey !== userKey) continue;

          participants.delete(socketId);
          io.sockets.sockets.get(socketId)?.leave(roomChannel(appId, roomId));
          endSession(appId, roomId, participant.externalUserId ?? participant.userId);
          socket.to(roomChannel(appId, roomId)).emit("user-left", socketId);
          socket.to(roomChannel(appId, roomId)).emit("participant:left", {
            participant: serializeParticipant(participant),
            reason: "reconnected",
          });
        }
      }
  
      if (!participants.has(socket.id) && participants.size >= room.maxParticipants) {
        socket.emit("room:full", {
          roomId,
          maxParticipants: room.maxParticipants,
          message: "Room is full",
        });
        return;
      }
  
      const rtcMode = requestedRtcMode || room.roomType;
      const micEnabled = readBoolean(payload.micEnabled, true);
      const cameraEnabled = readBoolean(payload.cameraEnabled, !isAudioOnlyRtcMode(rtcMode));
      const noiseCancellationEnabled = readBoolean(payload.noiseCancellationEnabled, true);
      const screenShareEnabled = readBoolean(payload.screenShareEnabled, false);
      const videoEffects = readVideoEffectState(payload.videoEffects ?? payload.video_effects);
      const voiceEffects = readVoiceEffectState(payload.voiceEffects ?? payload.voice_effects);
  
      if (micEnabled && !hasPermission(socket, "publish_audio")) {
        socket.emit("room:error", { message: "Token does not allow audio publishing" });
        return;
      }
  
      if (cameraEnabled && !hasPermission(socket, "publish_video")) {
        socket.emit("room:error", { message: "Token does not allow video publishing" });
        return;
      }
  
      if (cameraEnabled && isAudioOnlyRtcMode(rtcMode)) {
        socket.emit("room:error", { message: "Audio rooms do not allow camera publishing" });
        return;
      }
  
      if (screenShareEnabled && !hasPermission(socket, "screen_share")) {
        socket.emit("room:error", { message: "Token does not allow screen sharing" });
        return;
      }
  
      const existingParticipant = participants.get(socket.id);
      const activeMicCount = Array.from(participants.values() as Iterable<ParticipantState>).filter(
        (participant) => participant.socketId !== socket.id && participant.micEnabled,
      ).length;
  
      if (micEnabled && !existingParticipant?.micEnabled && activeMicCount >= room.maxMicCount) {
        socket.emit("room:error", {
          roomId,
          maxMicCount: room.maxMicCount,
          message: "Room microphone seats are full",
        });
        return;
      }
  
      const participant: ParticipantState = {
        socketId: socket.id,
        appId,
        roomId,
        userId: socket.data.userId as string,
        externalUserId: socket.data.externalUserId as string | undefined,
        role: (socket.data.role as string | undefined) ?? "publisher",
        rtcMode,
        micEnabled,
        cameraEnabled,
        speakerEnabled: readBoolean(payload.speakerEnabled, true),
        noiseCancellationEnabled,
        screenShareEnabled,
        videoEffects,
        voiceEffects,
        permissions: readPermissions(socket.data.permissions, ["join", "signal"]),
        joinedAt: new Date().toISOString(),
        lastSeenAt: new Date().toISOString(),
      };
  
      participants.set(socket.id, participant);
      socket.join(roomChannel(appId, roomId));
      socket.data.roomId = roomId;
  
      startSession({
        appId,
        roomId,
        userId: participant.userId,
        externalUserId: participant.externalUserId,
        role: participant.role,
        rtcMode: participant.rtcMode,
        micEnabled: participant.micEnabled,
        cameraEnabled: participant.cameraEnabled,
        speakerEnabled: participant.speakerEnabled,
        noiseCancellationEnabled: participant.noiseCancellationEnabled,
        voiceEffects: participant.voiceEffects,
        permissions: participant.permissions,
      });
  
      socket.emit("room:joined", {
        room: serializeRoom(room),
        participant: serializeParticipant(participant),
        state: getRoomState(appId, roomId),
        youtubeState: getYoutubeRoomState(appId, roomId),
        youtube_state: getYoutubeRoomState(appId, roomId),
        livePkState: getLivePkState(appId, roomId),
        live_pk_state: getLivePkState(appId, roomId),
      });
  
      socket.emit(
        "existing-users",
        Array.from(participants.keys()).filter((socketId) => socketId !== socket.id),
      );
  
      const youtubeState = getYoutubeRoomState(appId, roomId);
  
      if (youtubeState) {
        socket.emit("youtube:state", youtubeState);
      }
  
      const livePkState = getLivePkState(appId, roomId);
  
      if (livePkState) {
        socket.emit("live:pk:state", livePkState);
      }
  
      socket.emit("message:history", {
        messages: getRoomMessages(appId, roomId).slice(-50).map(serializeChatMessage),
      });
  
      socket.emit("gift:history", {
        gifts: getRoomGifts(appId, roomId).slice(-50).map(serializeGift),
      });
  
      socket.to(roomChannel(appId, roomId)).emit("user-joined", socket.id);
      socket.to(roomChannel(appId, roomId)).emit("participant:joined", serializeParticipant(participant));
      if (room.entryNotificationsEnabled) {
        socket.to(roomChannel(appId, roomId)).emit("room:entry", {
          participant: serializeParticipant(participant),
          message: `${participant.externalUserId ?? participant.userId} joined the room`,
          createdAt: new Date().toISOString(),
        });
      }
      io.to(roomChannel(appId, roomId)).emit("room:state", getRoomState(appId, roomId));
    });
  
    socket.on("room:leave", () => {
      leaveCurrentRoom(socket, "left", true);
    });
  
    socket.on("media:state", (payload: Record<string, unknown> = {}) => {
      const appId = readString(socket.data.appId) || DEFAULT_CLIENT_APP_ID;
      const roomId = socket.data.roomId as string | undefined;
  
      if (!roomId) {
        socket.emit("room:error", { message: "Join a room before updating media state" });
        return;
      }
  
      const participants = getParticipants(appId, roomId);
      const participant = participants.get(socket.id);
  
      if (!participant) {
        return;
      }
  
      const room = ensureRoom(appId, roomId);
      const nextMicEnabled = readBoolean(payload.micEnabled, participant.micEnabled);
      const nextCameraEnabled = readBoolean(payload.cameraEnabled, participant.cameraEnabled);
  
      if (nextMicEnabled && !participant.permissions.includes("publish_audio") && !participant.permissions.includes("moderate")) {
        socket.emit("room:error", { message: "Token does not allow audio publishing" });
        return;
      }
  
      if (nextCameraEnabled && !participant.permissions.includes("publish_video") && !participant.permissions.includes("moderate")) {
        socket.emit("room:error", { message: "Token does not allow video publishing" });
        return;
      }
  
      if (nextCameraEnabled && isAudioOnlyRtcMode(participant.rtcMode)) {
        socket.emit("room:error", { message: "Audio rooms do not allow camera publishing" });
        return;
      }
  
      const activeMicCount = Array.from(participants.values() as Iterable<ParticipantState>).filter(
        (otherParticipant) => otherParticipant.socketId !== socket.id && otherParticipant.micEnabled,
      ).length;
  
      if (nextMicEnabled && !participant.micEnabled && activeMicCount >= room.maxMicCount) {
        socket.emit("room:error", {
          roomId,
          maxMicCount: room.maxMicCount,
          message: "Room microphone seats are full",
        });
        return;
      }
  
      participant.micEnabled = nextMicEnabled;
      participant.cameraEnabled = nextCameraEnabled;
      participant.speakerEnabled = readBoolean(payload.speakerEnabled, participant.speakerEnabled);
      participant.noiseCancellationEnabled = readBoolean(
        payload.noiseCancellationEnabled,
        participant.noiseCancellationEnabled,
      );
      const nextScreenShareEnabled = readBoolean(payload.screenShareEnabled, participant.screenShareEnabled);
  
      if (nextScreenShareEnabled && !participant.permissions.includes("screen_share") && !participant.permissions.includes("moderate")) {
        socket.emit("room:error", { message: "Token does not allow screen sharing" });
        return;
      }
  
      participant.screenShareEnabled = nextScreenShareEnabled;
  
      if (payload.videoEffects || payload.video_effects) {
        participant.videoEffects = readVideoEffectState(payload.videoEffects ?? payload.video_effects, participant.videoEffects);
        io.to(roomChannel(appId, roomId)).emit("video:effects", {
          participant: serializeParticipant(participant),
          effects: participant.videoEffects,
        });
      }
      if (payload.voiceEffects || payload.voice_effects) {
        participant.voiceEffects = readVoiceEffectState(payload.voiceEffects ?? payload.voice_effects, participant.voiceEffects);
        io.to(roomChannel(appId, roomId)).emit("voice:effects", {
          participant: serializeParticipant(participant),
          effects: participant.voiceEffects,
        });
      }
      participant.lastSeenAt = new Date().toISOString();
  
      const sessionId = activeSessionByUserRoom.get(
        sessionKey(appId, roomId, participant.externalUserId ?? participant.userId),
      );
      const session = sessionId ? sessions.get(sessionId) : undefined;
  
      if (session && !session.endedAt) {
        session.micEnabled = participant.micEnabled;
        session.cameraEnabled = participant.cameraEnabled;
        session.speakerEnabled = participant.speakerEnabled;
        session.noiseCancellationEnabled = participant.noiseCancellationEnabled;
        session.voiceEffects = participant.voiceEffects;
      }
  
      io.to(roomChannel(appId, roomId)).emit("participant:updated", serializeParticipant(participant));
      io.to(roomChannel(appId, roomId)).emit("screen:state", {
        participant: serializeParticipant(participant),
        screenShareEnabled: participant.screenShareEnabled,
        screen_share_enabled: participant.screenShareEnabled,
      });
      io.to(roomChannel(appId, roomId)).emit("room:state", getRoomState(appId, roomId));
    });
  
    socket.on("screen:state", (payload: Record<string, unknown> = {}) => {
      const appId = readString(socket.data.appId) || DEFAULT_CLIENT_APP_ID;
      const roomId = socket.data.roomId as string | undefined;
  
      if (!roomId) {
        socket.emit("room:error", { message: "Join a room before updating screen share state" });
        return;
      }
  
      const participant = getParticipants(appId, roomId).get(socket.id);
  
      if (!participant) {
        return;
      }
  
      const enabled = readBoolean(payload.enabled ?? payload.screenShareEnabled ?? payload.screen_share_enabled, false);
  
      if (enabled && !participant.permissions.includes("screen_share") && !participant.permissions.includes("moderate")) {
        socket.emit("room:error", { message: "Token does not allow screen sharing" });
        return;
      }
  
      participant.screenShareEnabled = enabled;
      participant.lastSeenAt = new Date().toISOString();
  
      io.to(roomChannel(appId, roomId)).emit("screen:state", {
        participant: serializeParticipant(participant),
        screenShareEnabled: enabled,
        screen_share_enabled: enabled,
      });
      io.to(roomChannel(appId, roomId)).emit("participant:updated", serializeParticipant(participant));
      io.to(roomChannel(appId, roomId)).emit("room:state", getRoomState(appId, roomId));
    });
  
    socket.on("video:effects", (payload: Record<string, unknown> = {}) => {
      const appId = readString(socket.data.appId) || DEFAULT_CLIENT_APP_ID;
      const roomId = socket.data.roomId as string | undefined;
  
      if (!roomId) {
        socket.emit("room:error", { message: "Join a room before updating video effects" });
        return;
      }
  
      const participant = getParticipants(appId, roomId).get(socket.id);
  
      if (!participant) {
        return;
      }
  
      participant.videoEffects = readVideoEffectState(payload, participant.videoEffects);
      participant.lastSeenAt = new Date().toISOString();
  
      io.to(roomChannel(appId, roomId)).emit("video:effects", {
        participant: serializeParticipant(participant),
        effects: participant.videoEffects,
      });
      io.to(roomChannel(appId, roomId)).emit("participant:updated", serializeParticipant(participant));
    });
  
    socket.on("face:detected", (payload: Record<string, unknown> = {}) => {
      const appId = readString(socket.data.appId) || DEFAULT_CLIENT_APP_ID;
      const roomId = socket.data.roomId as string | undefined;
  
      if (!roomId) {
        socket.emit("room:error", { message: "Join a room before sending face detection results" });
        return;
      }
  
      const participant = getParticipants(appId, roomId).get(socket.id);
  
      if (!participant) {
        return;
      }
  
      if (!participant.videoEffects.faceDetectEnabled) {
        socket.emit("room:error", { message: "Enable face detection before sending face results" });
        return;
      }
  
      const result = readRecord(payload) ?? {};
      participant.lastSeenAt = new Date().toISOString();
  
      io.to(roomChannel(appId, roomId)).emit("face:detected", {
        participant: serializeParticipant(participant),
        result,
        updatedAt: new Date().toISOString(),
      });
    });
  
    socket.on("voice:effects", (payload: Record<string, unknown> = {}) => {
      const appId = readString(socket.data.appId) || DEFAULT_CLIENT_APP_ID;
      const roomId = socket.data.roomId as string | undefined;
  
      if (!roomId) {
        socket.emit("room:error", { message: "Join a room before updating voice effects" });
        return;
      }
  
      const participant = getParticipants(appId, roomId).get(socket.id);
  
      if (!participant) {
        return;
      }
  
      participant.voiceEffects = readVoiceEffectState(payload, participant.voiceEffects);
      participant.lastSeenAt = new Date().toISOString();
  
      io.to(roomChannel(appId, roomId)).emit("voice:effects", {
        participant: serializeParticipant(participant),
        effects: participant.voiceEffects,
      });
      io.to(roomChannel(appId, roomId)).emit("participant:updated", serializeParticipant(participant));
    });
  
    socket.on("live:pk:update", (payload: Record<string, unknown> = {}) => {
      const appId = readString(socket.data.appId) || DEFAULT_CLIENT_APP_ID;
      const roomId = socket.data.roomId as string | undefined;
  
      if (!roomId) {
        socket.emit("room:error", { message: "Join a room before updating live PK state" });
        return;
      }
  
      const participant = getParticipants(appId, roomId).get(socket.id);
  
      if (!participant) {
        return;
      }
  
      if (!canControlLive(participant)) {
        socket.emit("room:error", { message: "Token does not allow live PK control" });
        return;
      }
  
      const previousState = livePkStates.get(scopedKey(appId, roomId));
      const status = readLivePkStatus(payload.status) ?? previousState?.status ?? "idle";
      const now = new Date().toISOString();
      const state: LivePkState = {
        appId,
        roomId,
        status,
        hostUserId: readString(payload.hostUserId)
          || readString(payload.host_user_id)
          || previousState?.hostUserId
          || participant.externalUserId
          || participant.userId,
        opponentUserId: readString(payload.opponentUserId)
          || readString(payload.opponent_user_id)
          || previousState?.opponentUserId,
        hostScore: readNonNegativeNumber(payload.hostScore ?? payload.host_score, previousState?.hostScore ?? 0),
        opponentScore: readNonNegativeNumber(payload.opponentScore ?? payload.opponent_score, previousState?.opponentScore ?? 0),
        startedAt: status === "active" ? previousState?.startedAt ?? now : previousState?.startedAt,
        endedAt: status === "ended" ? now : undefined,
        updatedAt: now,
        metadata: readRecord(payload.metadata) ?? previousState?.metadata ?? {},
      };
  
      livePkStates.set(scopedKey(appId, roomId), state);
      io.to(roomChannel(appId, roomId)).emit("live:pk:state", serializeLivePkState(state));
    });
  
    socket.on("youtube:update", (payload: Record<string, unknown> = {}) => {
      const appId = readString(socket.data.appId) || DEFAULT_CLIENT_APP_ID;
      const roomId = socket.data.roomId as string | undefined;
  
      if (!roomId) {
        socket.emit("youtube:error", { message: "Join a room before updating YouTube playback" });
        return;
      }
  
      const participants = getParticipants(appId, roomId);
      const participant = participants.get(socket.id);
  
      if (!participant) {
        socket.emit("youtube:error", { message: "Participant is not in this room" });
        return;
      }
  
      if (!canControlYoutube(participant)) {
        socket.emit("youtube:error", { message: "Token does not allow YouTube room control" });
        return;
      }
  
      const videoInput = readString(payload.videoId)
        || readString(payload.video_id)
        || readString(payload.videoUrl)
        || readString(payload.video_url)
        || readString(payload.url);
      const previousState = youtubeRoomStates.get(scopedKey(appId, roomId));
      const videoId = parseYoutubeVideoId(videoInput) || previousState?.videoId || "";
  
      if (!videoId) {
        socket.emit("youtube:error", { message: "A valid YouTube video id or URL is required" });
        return;
      }
  
      const hasPlayingAlias = payload.playing !== undefined
        || payload.isPlaying !== undefined
        || payload.is_playing !== undefined;
      const playbackStateFromPlaying = hasPlayingAlias
        ? (readBoolean(payload.playing ?? payload.isPlaying ?? payload.is_playing, false) ? "playing" : "paused")
        : null;
      const playbackState = readYoutubePlaybackState(payload.playbackState ?? payload.playback_state)
        ?? playbackStateFromPlaying
        ?? previousState?.playbackState
        ?? "ready";
      const positionSeconds = readNonNegativeNumber(
        payload.positionSeconds ?? payload.position_seconds,
        previousState?.positionSeconds ?? 0,
      );
      const videoUrl = readString(payload.videoUrl) || readString(payload.video_url) || previousState?.videoUrl;
      const title = readString(payload.title) || previousState?.title;
      const thumbnailUrl = readString(payload.thumbnailUrl)
        || readString(payload.thumbnail_url)
        || previousState?.thumbnailUrl;
      const volume = readClampedNumber(payload.volume ?? payload.youtubeVolume ?? payload.youtube_volume, previousState?.volume ?? 1, 0, 1);
      const state: YoutubeRoomState = {
        appId,
        roomId,
        videoId,
        ...(videoUrl ? { videoUrl } : {}),
        ...(title ? { title } : {}),
        ...(thumbnailUrl ? { thumbnailUrl } : {}),
        volume,
        playbackState,
        positionSeconds,
        updatedAt: new Date().toISOString(),
        updatedBy: participant.externalUserId ?? participant.userId,
      };
  
      youtubeRoomStates.set(scopedKey(appId, roomId), state);
      io.to(roomChannel(appId, roomId)).emit("youtube:state", serializeYoutubeRoomState(state));
    });
  
    socket.on("security:check", (payload: Record<string, unknown> = {}, callback?: (result: unknown) => void) => {
      const appId = readString(socket.data.appId) || DEFAULT_CLIENT_APP_ID;
      const roomId = socket.data.roomId as string | undefined;
      const text = readString(payload.text ?? payload.message ?? payload.content);
      const category = readString(payload.category) || "text";
      const result = evaluateSecurityContent(text, category);
  
      if (!result.allowed) {
        const incident = recordSecurityIncident({
          appId,
          roomId,
          reporterSocketId: socket.id,
          reporterUserId: readString(socket.data.externalUserId) || readString(socket.data.userId),
          category,
          severity: result.severity,
          message: result.reason,
          blocked: true,
          metadata: {
            signals: result.signals,
          },
        });
  
        emitSecurityIncident(appId, roomId, incident);
      }
  
      const response = {
        allowed: result.allowed,
        severity: result.severity,
        reason: result.reason,
        signals: result.signals,
      };
  
      if (typeof callback === "function") {
        callback(response);
        return;
      }
  
      socket.emit("security:checked", response);
    });
  
    socket.on("security:report", (payload: Record<string, unknown> = {}, callback?: (result: unknown) => void) => {
      const appId = readString(socket.data.appId) || DEFAULT_CLIENT_APP_ID;
      const roomId = socket.data.roomId as string | undefined;
      const category = readString(payload.category) || "manual_report";
      const message = readString(payload.message) || "Security report";
      const result = evaluateSecurityContent(message, category);
      const incident = recordSecurityIncident({
        appId,
        roomId,
        reporterSocketId: socket.id,
        reporterUserId: readString(socket.data.externalUserId) || readString(socket.data.userId),
        targetUserId: readString(payload.targetUserId) || readString(payload.target_user_id),
        category,
        severity: readSecuritySeverity(payload.severity) ?? result.severity,
        message,
        blocked: readBoolean(payload.blocked, !result.allowed),
        metadata: readRecord(payload.metadata) ?? {
          signals: result.signals,
        },
      });
  
      if (roomId) {
        emitSecurityIncident(appId, roomId, incident);
      } else {
        socket.emit("security:incident", incident);
      }
  
      if (typeof callback === "function") {
        callback({
          reported: true,
          incident,
        });
      }
    });
  
    socket.on("message:send", (payload: Record<string, unknown> = {}, callback?: (result: unknown) => void) => {
      handleSendRoomMessage(socket, payload, undefined, callback);
    });
  
    socket.on("comment:send", (payload: Record<string, unknown> = {}, callback?: (result: unknown) => void) => {
      handleSendRoomMessage(socket, payload, "comment", callback);
    });
  
    socket.on("message:list", (payload: Record<string, unknown> = {}, callback?: (result: unknown) => void) => {
      const result = withJoinedParticipant(socket, "message:error", (context) => {
        const limit = readBoundedNumber(payload.limit, 50, 1, 200);
        return { messages: getRoomMessages(context.appId, context.roomId).slice(-limit).map(serializeChatMessage) };
      });
  
      if (callback) {
        callback(result);
      } else {
        socket.emit("message:history", result);
      }
    });
  
    socket.on("message:unsend", (payload: Record<string, unknown> = {}, callback?: (result: unknown) => void) => {
      updateMessageStatus(socket, payload, "unsent", callback);
    });
  
    socket.on("message:delete", (payload: Record<string, unknown> = {}, callback?: (result: unknown) => void) => {
      updateMessageStatus(socket, payload, "deleted", callback);
    });
  
    socket.on("gift:send", (payload: Record<string, unknown> = {}, callback?: (result: unknown) => void) => {
      const result = withJoinedParticipant(socket, "gift:error", ({ appId, roomId, participant }) => {
        const assetUrl = readString(payload.assetUrl ?? payload.asset_url ?? payload.url);
        const assetType = normalizeGiftAssetType(payload.assetType ?? payload.asset_type ?? assetUrl);
  
        if (!assetUrl || !assetType) {
          return { error: "Gift asset must be svga, svg, png, jpg, jpeg, webp, gif, json, or lottie" };
        }
  
        const gift: GiftRecord = {
          id: randomUUID(),
          appId,
          roomId,
          senderSocketId: socket.id,
          senderUserId: participant.userId,
          senderExternalUserId: participant.externalUserId,
          giftId: readString(payload.giftId ?? payload.gift_id) || randomUUID(),
          name: readString(payload.name) || "Gift",
          assetUrl,
          assetType,
          quantity: readBoundedNumber(payload.quantity, 1, 1, 999),
          receiverUserId: readString(payload.receiverUserId ?? payload.receiver_user_id),
          metadata: readRecord(payload.metadata) ?? {},
          createdAt: new Date().toISOString(),
        };
  
        getRoomGifts(appId, roomId).push(gift);
        trimRecords(getRoomGifts(appId, roomId), 500);
        io.to(roomChannel(appId, roomId)).emit("gift:received", serializeGift(gift));
        return { gift: serializeGift(gift) };
      });
  
      callback?.(result);
    });
  
    socket.on("room:profile:update", (payload: Record<string, unknown> = {}) => {
      updateRoomProfile(socket, payload);
    });
  
    socket.on("room:settings:update", (payload: Record<string, unknown> = {}) => {
      updateRoomSettings(socket, payload);
    });
  
    socket.on("room:theme:update", (payload: Record<string, unknown> = {}) => {
      updateRoomTheme(socket, payload);
    });
  
    socket.on("room:announcement:update", (payload: Record<string, unknown> = {}) => {
      updateRoomAnnouncement(socket, payload);
    });
  
    socket.on("room:admins:update", (payload: Record<string, unknown> = {}) => {
      updateRoomAdmins(socket, payload);
    });
  
    socket.on("room:kick", (payload: Record<string, unknown> = {}) => {
      kickRoomUser(socket, payload);
    });
  
    socket.on("room:kick:history:list", (payload: Record<string, unknown> = {}, callback?: (result: unknown) => void) => {
      const result = withJoinedParticipant(socket, "room:error", ({ appId, roomId, participant }) => {
        if (!canManageRoom(participant, ensureRoom(appId, roomId))) {
          return { error: "Only room admins can read kick history" };
        }
  
        return {
          history: getRoomHistory(roomKickHistory, appId, roomId).map(serializeRoomHistoryRecord),
        };
      });
  
      if (callback) {
        callback(result);
      } else {
        socket.emit("room:kick:history", result);
      }
    });
  
    socket.on("room:kick:history:update", (payload: Record<string, unknown> = {}) => {
      updateRoomHistoryRecord(socket, payload, roomKickHistory, "room:kick:history");
    });
  
    socket.on("room:comments:clean", (payload: Record<string, unknown> = {}) => {
      cleanRoomComments(socket, payload);
    });
  
    socket.on("comment:clean", (payload: Record<string, unknown> = {}) => {
      cleanRoomComments(socket, payload);
    });
  
    socket.on("participant:mic:mute", (payload: Record<string, unknown> = {}) => {
      muteParticipantMic(socket, payload);
    });
  
    socket.on("chat:ban", (payload: Record<string, unknown> = {}) => {
      setChatBan(socket, payload);
    });
  
    socket.on("chat:ban:history:list", (payload: Record<string, unknown> = {}, callback?: (result: unknown) => void) => {
      const result = withJoinedParticipant(socket, "chat:error", ({ appId, roomId, participant }) => {
        if (!canManageRoom(participant, ensureRoom(appId, roomId))) {
          return { error: "Only room admins can read chat ban history" };
        }
  
        return {
          history: getRoomHistory(roomChatBanHistory, appId, roomId).map(serializeRoomHistoryRecord),
        };
      });
  
      if (callback) {
        callback(result);
      } else {
        socket.emit("chat:ban:history", result);
      }
    });
  
    socket.on("chat:ban:history:update", (payload: Record<string, unknown> = {}) => {
      updateRoomHistoryRecord(socket, payload, roomChatBanHistory, "chat:ban:history");
    });
  
    socket.on("room:like", (_payload: Record<string, unknown> = {}) => {
      likeRoom(socket);
    });
  
    socket.on("room:share", (payload: Record<string, unknown> = {}) => {
      shareRoom(socket, payload);
    });
  
    socket.on("user:block", (payload: Record<string, unknown> = {}) => {
      setUserBlock(socket, payload, true);
    });
  
    socket.on("user:unblock", (payload: Record<string, unknown> = {}) => {
      setUserBlock(socket, payload, false);
    });
  
    socket.on("user:block:list", (_payload: Record<string, unknown> = {}, callback?: (result: unknown) => void) => {
      const appId = readString(socket.data.appId) || DEFAULT_CLIENT_APP_ID;
      const blockerUserId = getSocketUserKey(socket);
      const blocks = getUserBlockHistory(appId, blockerUserId).map(serializeUserBlockRecord);
      const result = { blocks };
      if (callback) {
        callback(result);
      } else {
        socket.emit("user:block:history", result);
      }
    });
  
    socket.on("signal", ({ to, data }: { to?: string; data?: unknown } = {}) => {
      if (typeof to !== "string" || !data || !hasPermission(socket, "signal")) {
        return;
      }
  
      const fromAppId = readString(socket.data.appId) || DEFAULT_CLIENT_APP_ID;
      const fromRoomId = socket.data.roomId as string | undefined;
      const targetRoom = findParticipantRoom(to);
  
      if (!fromRoomId || targetRoom?.appId !== fromAppId || targetRoom.roomId !== fromRoomId) {
        socket.emit("signal:error", {
          message: "Target peer is not in the same room",
          to,
          peerId: to,
          peer_id: to,
        });
        return;
      }
  
      io.to(to).emit("signal", {
        from: socket.id,
        data,
      });
    });
  
    socket.on("disconnect", (reason) => {
      leaveCurrentRoom(socket, reason);
    });
  });
}
