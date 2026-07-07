import { io } from "socket.io-client";

function getDefaultSignalingUrl() {
  if (import.meta.env.DEV) {
    return "http://localhost:4000";
  }

  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }

  return "http://localhost:4000";
}

export const RTC_DEFAULT_SIGNALING_URL =
  import.meta.env.VITE_SIGNALING_URL ?? getDefaultSignalingUrl();

export const RTC_DEFAULT_APP_ID =
  import.meta.env.VITE_RTC_APP_ID ?? "local-rtc-client";

export const RTC_DEFAULT_APP_KEY =
  import.meta.env.VITE_RTC_APP_KEY ?? "rtc-dev-app-key";

export const RTC_DEFAULT_API_KEY =
  import.meta.env.VITE_RTC_API_KEY ?? "rtc-dev-api-key";

export const RTC_DEFAULT_ADMIN_KEY =
  import.meta.env.VITE_RTC_ADMIN_KEY ?? "rtc-admin-dev-key";

const DEFAULT_ICE_SERVERS = [{ urls: "stun:stun.l.google.com:19302" }];
export const RTC_CONNECTION_INDICATORS = Object.freeze({
  DISCONNECTED: "disconnected",
  CONNECTING: "connecting",
  CONNECTED: "connected",
  JOINING_ROOM: "joining_room",
  IN_ROOM: "in_room",
  WAITING_FOR_PEER: "waiting_for_peer",
  PEER_CONNECTING: "peer_connecting",
  PEER_CONNECTED: "peer_connected",
  RECONNECTING: "reconnecting",
  FAILED: "failed",
});
export const RTC_AUDIO_ROOM_PERMISSIONS = ["join", "publish_audio", "chat", "signal"];
export const RTC_ONE_TO_ONE_VOICE_PERMISSIONS = ["join", "publish_audio", "chat", "signal"];
export const RTC_GROUP_VOICE_PERMISSIONS = ["join", "publish_audio", "chat", "signal"];
export const RTC_SCREEN_SHARE_PERMISSIONS = ["join", "publish_audio", "publish_video", "screen_share", "chat", "signal"];
export const RTC_VIDEO_ROOM_PERMISSIONS = [
  "join",
  "publish_audio",
  "publish_video",
  "screen_share",
  "chat",
  "signal",
];
export const RTC_LIVE_VIDEO_PERMISSIONS = [
  "join",
  "publish_audio",
  "publish_video",
  "screen_share",
  "chat",
  "signal",
  "live_control",
];
export const RTC_YOUTUBE_ROOM_PERMISSIONS = [
  "join",
  "publish_audio",
  "chat",
  "signal",
  "youtube_control",
];

export async function createRtcToken({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  appId,
  appKey,
  roomId,
  userId,
  role = "publisher",
  rtcMode = "video",
  permissions = getDefaultPermissionsForMode(rtcMode),
} = {}) {
  return requestJson(`${apiUrl}/rtc-token`, {
    method: "POST",
    body: {
      ...(appId ? { appId } : {}),
      ...(appKey ? { appKey } : {}),
      ...(roomId ? { roomId } : {}),
      ...(userId ? { userId } : {}),
      role,
      rtcMode,
      permissions,
    },
  });
}

export async function verifyClient({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  apiKey = RTC_DEFAULT_API_KEY,
} = {}) {
  return requestJson(`${apiUrl}/client/me`, {
    headers: getClientHeaders(apiKey),
  });
}

export async function getRtcHealth({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
} = {}) {
  return requestJson(`${apiUrl}/health`);
}

export async function createAdminSession({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  email,
  password,
} = {}) {
  return requestJson(`${apiUrl}/admin/session`, {
    method: "POST",
    body: {
      email,
      password,
    },
  });
}

export async function getAdminProfile({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  adminKey = RTC_DEFAULT_ADMIN_KEY,
} = {}) {
  return requestJson(`${apiUrl}/admin/profile`, {
    headers: getAdminHeaders(adminKey),
  });
}

export async function updateAdminProfile({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  adminKey = RTC_DEFAULT_ADMIN_KEY,
  email,
  currentPassword,
  password,
} = {}) {
  return requestJson(`${apiUrl}/admin/profile`, {
    method: "PATCH",
    headers: getAdminHeaders(adminKey),
    body: {
      email,
      currentPassword,
      password,
    },
  });
}

export async function getAdminBilling({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  adminKey = RTC_DEFAULT_ADMIN_KEY,
} = {}) {
  return requestJson(`${apiUrl}/admin/billing/companies`, {
    headers: getAdminHeaders(adminKey),
  });
}

export async function getAdminBillingPackages({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  adminKey = RTC_DEFAULT_ADMIN_KEY,
} = {}) {
  return requestJson(`${apiUrl}/admin/billing/packages`, {
    headers: getAdminHeaders(adminKey),
  });
}

export async function saveAdminBillingPackage({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  adminKey = RTC_DEFAULT_ADMIN_KEY,
  id,
  packageId,
  name,
  description,
  includedMinutes,
  ratePerMinute,
  currency = "USD",
} = {}) {
  const path = packageId
    ? `/admin/billing/packages/${encodeURIComponent(packageId)}`
    : "/admin/billing/packages";

  return requestJson(`${apiUrl}${path}`, {
    method: packageId ? "PATCH" : "POST",
    headers: getAdminHeaders(adminKey),
    body: {
      name,
      description,
      ...(id || packageId ? { id: id || packageId } : {}),
      included_minutes: includedMinutes,
      rate_per_minute: ratePerMinute,
      currency,
    },
  });
}

export async function deleteAdminBillingPackage({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  adminKey = RTC_DEFAULT_ADMIN_KEY,
  packageId,
} = {}) {
  if (!packageId) {
    throw new Error("packageId is required");
  }

  return requestJson(`${apiUrl}/admin/billing/packages/${encodeURIComponent(packageId)}`, {
    method: "DELETE",
    headers: getAdminHeaders(adminKey),
  });
}

export async function getAdminMonitoring({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  adminKey = RTC_DEFAULT_ADMIN_KEY,
} = {}) {
  return requestJson(`${apiUrl}/admin/monitoring`, {
    headers: getAdminHeaders(adminKey),
  });
}

export async function getSdkDownloads({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
} = {}) {
  return requestJson(`${apiUrl}/sdk-downloads`);
}

export async function uploadAdminSdkDownload({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  adminKey = RTC_DEFAULT_ADMIN_KEY,
  downloadId,
  file,
  bytes,
  fileName,
  contentType,
} = {}) {
  if (!downloadId) {
    throw new Error("downloadId is required");
  }

  const uploadBytes = bytes ?? await file?.arrayBuffer?.();
  const resolvedFileName = fileName || file?.name || `${downloadId}-sdk`;

  if (!uploadBytes) {
    throw new Error("SDK file is required");
  }

  let response;

  try {
    response = await fetch(`${apiUrl}/admin/sdk-downloads/${encodeURIComponent(downloadId)}`, {
      method: "PUT",
      headers: {
        ...getAdminHeaders(adminKey),
        "Content-Type": contentType || file?.type || "application/octet-stream",
        "X-SDK-File-Name": resolvedFileName,
      },
      body: uploadBytes,
    });
  } catch (error) {
    throw new Error(
      `Unable to reach RTC API at ${getUrlOrigin(apiUrl)}. Start the backend or set VITE_SIGNALING_URL. ${getErrorMessage(error)}`,
    );
  }

  if (!response.ok) {
    const message = await readErrorResponse(response);
    throw new Error(message || `Request failed with ${response.status}`);
  }

  return response.json();
}

export async function addAdminCompanyMinutes({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  adminKey = RTC_DEFAULT_ADMIN_KEY,
  companyId,
  minutes,
  note,
} = {}) {
  if (!companyId) {
    throw new Error("companyId is required");
  }

  return requestJson(`${apiUrl}/admin/billing/companies/${encodeURIComponent(companyId)}/minutes`, {
    method: "POST",
    headers: getAdminHeaders(adminKey),
    body: {
      minutes,
      note,
    },
  });
}

export async function updateAdminCompanyPackage({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  adminKey = RTC_DEFAULT_ADMIN_KEY,
  companyId,
  billingPackageId,
} = {}) {
  if (!companyId) {
    throw new Error("companyId is required");
  }

  return requestJson(`${apiUrl}/admin/billing/companies/${encodeURIComponent(companyId)}/package`, {
    method: "PATCH",
    headers: getAdminHeaders(adminKey),
    body: {
      billing_package_id: billingPackageId,
    },
  });
}

export async function updateAdminCompanyService({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  adminKey = RTC_DEFAULT_ADMIN_KEY,
  companyId,
  status,
} = {}) {
  if (!companyId) {
    throw new Error("companyId is required");
  }

  return requestJson(`${apiUrl}/admin/billing/companies/${encodeURIComponent(companyId)}/service`, {
    method: "PATCH",
    headers: getAdminHeaders(adminKey),
    body: {
      status,
    },
  });
}

export async function getAdminAppBilling({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  adminKey = RTC_DEFAULT_ADMIN_KEY,
  appId,
} = {}) {
  if (!appId) {
    throw new Error("appId is required");
  }

  return requestJson(`${apiUrl}/admin/apps/${encodeURIComponent(appId)}/billing`, {
    headers: getAdminHeaders(adminKey),
  });
}

export async function getAdminApps({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  adminKey = RTC_DEFAULT_ADMIN_KEY,
} = {}) {
  return requestJson(`${apiUrl}/admin/apps`, {
    headers: getAdminHeaders(adminKey),
  });
}

export async function getAdminDevelopers({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  adminKey = RTC_DEFAULT_ADMIN_KEY,
} = {}) {
  return requestJson(`${apiUrl}/api/admin/developers`, {
    headers: getAdminHeaders(adminKey),
  });
}

export async function createAdminDeveloper({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  adminKey = RTC_DEFAULT_ADMIN_KEY,
  developer,
} = {}) {
  return requestJson(`${apiUrl}/api/admin/developers`, {
    method: "POST",
    headers: getAdminHeaders(adminKey),
    body: developer,
  });
}

export async function updateAdminDeveloper({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  adminKey = RTC_DEFAULT_ADMIN_KEY,
  developerId,
  developer,
} = {}) {
  if (!developerId) {
    throw new Error("developerId is required");
  }

  return requestJson(`${apiUrl}/api/admin/developers/${encodeURIComponent(developerId)}`, {
    method: "PATCH",
    headers: getAdminHeaders(adminKey),
    body: developer,
  });
}

export async function getDashboardAdminUsers({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  adminKey = RTC_DEFAULT_ADMIN_KEY,
} = {}) {
  return requestJson(`${apiUrl}/api/admin/admin-users`, {
    headers: getAdminHeaders(adminKey),
  });
}

export async function createDashboardAdminUser({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  adminKey = RTC_DEFAULT_ADMIN_KEY,
  adminUser,
} = {}) {
  return requestJson(`${apiUrl}/api/admin/admin-users`, {
    method: "POST",
    headers: getAdminHeaders(adminKey),
    body: adminUser,
  });
}

export async function updateDashboardAdminUser({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  adminKey = RTC_DEFAULT_ADMIN_KEY,
  adminUserId,
  adminUser,
} = {}) {
  if (!adminUserId) throw new Error("adminUserId is required");

  return requestJson(`${apiUrl}/api/admin/admin-users/${encodeURIComponent(adminUserId)}`, {
    method: "PATCH",
    headers: getAdminHeaders(adminKey),
    body: adminUser,
  });
}

export async function getAdminDashboardRecords({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  adminKey = RTC_DEFAULT_ADMIN_KEY,
  type,
} = {}) {
  const query = type ? `?type=${encodeURIComponent(type)}` : "";

  return requestJson(`${apiUrl}/api/admin/dashboard-records${query}`, {
    headers: getAdminHeaders(adminKey),
  });
}

export async function saveAdminDashboardRecord({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  adminKey = RTC_DEFAULT_ADMIN_KEY,
  type,
  title,
  status = "active",
  values = {},
} = {}) {
  return requestJson(`${apiUrl}/api/admin/dashboard-records`, {
    method: "POST",
    headers: getAdminHeaders(adminKey),
    body: {
      type,
      title,
      status,
      values,
    },
  });
}

export async function getAdminApp({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  adminKey = RTC_DEFAULT_ADMIN_KEY,
  appId,
} = {}) {
  if (!appId) {
    throw new Error("appId is required");
  }

  return requestJson(`${apiUrl}/admin/apps/${encodeURIComponent(appId)}`, {
    headers: getAdminHeaders(adminKey),
  });
}

export async function createAdminApp({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  adminKey = RTC_DEFAULT_ADMIN_KEY,
  appId,
  name,
  companyName,
  companyId,
  billingPackageId,
  packageName,
  bundleId,
  environment = "development",
  region = "global",
  platforms = [],
  enabledFeatures = [],
  webhookUrl,
  allowedOrigins = [],
  keyLabel = "Default App Secret",
  metadata = {},
} = {}) {
  return requestJson(`${apiUrl}/admin/apps`, {
    method: "POST",
    headers: getAdminHeaders(adminKey),
    body: {
      app_id: appId,
      name,
      company_name: companyName,
      company_id: companyId,
      billing_package_id: billingPackageId,
      package_name: packageName,
      bundle_id: bundleId,
      environment,
      region,
      platforms,
      enabled_features: enabledFeatures,
      webhook_url: webhookUrl,
      allowed_origins: allowedOrigins,
      key_label: keyLabel,
      metadata,
    },
  });
}

export async function updateAdminApp({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  adminKey = RTC_DEFAULT_ADMIN_KEY,
  appId,
  name,
  companyName,
  companyId,
  billingPackageId,
  packageName,
  bundleId,
  environment,
  region,
  platforms = [],
  enabledFeatures = [],
  webhookUrl,
  allowedOrigins = [],
  status,
  usageLimits = {},
  securitySettings = {},
  metadata = {},
} = {}) {
  if (!appId) {
    throw new Error("appId is required");
  }

  return requestJson(`${apiUrl}/admin/apps/${encodeURIComponent(appId)}`, {
    method: "PATCH",
    headers: getAdminHeaders(adminKey),
    body: {
      name,
      company_name: companyName,
      company_id: companyId,
      billing_package_id: billingPackageId,
      package_name: packageName,
      bundle_id: bundleId,
      environment,
      region,
      platforms,
      enabled_features: enabledFeatures,
      webhook_url: webhookUrl,
      allowed_origins: allowedOrigins,
      status,
      usage_limits: usageLimits,
      security_settings: securitySettings,
      metadata,
    },
  });
}

export async function createAdminAppKey({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  adminKey = RTC_DEFAULT_ADMIN_KEY,
  appId,
  label = "Rotated App Secret",
} = {}) {
  if (!appId) {
    throw new Error("appId is required");
  }

  return requestJson(`${apiUrl}/admin/apps/${encodeURIComponent(appId)}/keys`, {
    method: "POST",
    headers: getAdminHeaders(adminKey),
    body: {
      label,
    },
  });
}

export async function deleteAdminApp({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  adminKey = RTC_DEFAULT_ADMIN_KEY,
  appId,
} = {}) {
  if (!appId) {
    throw new Error("appId is required");
  }

  return requestJson(`${apiUrl}/admin/apps/${encodeURIComponent(appId)}`, {
    method: "DELETE",
    headers: getAdminHeaders(adminKey),
  });
}

export async function getClientBillingUsage({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  apiKey = RTC_DEFAULT_API_KEY,
} = {}) {
  return requestJson(`${apiUrl}/client/billing/usage`, {
    headers: getClientHeaders(apiKey),
  });
}

export async function syncExternalUser({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  apiKey = RTC_DEFAULT_API_KEY,
  externalUserId,
  name,
  email = "",
  avatarUrl,
  status = "active",
  metadata = {},
} = {}) {
  return requestJson(`${apiUrl}/client/users/sync`, {
    method: "POST",
    headers: getClientHeaders(apiKey),
    body: {
      external_user_id: externalUserId,
      name,
      email,
      avatar_url: avatarUrl,
      status,
      metadata,
    },
  });
}

export async function createRoom({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  apiKey = RTC_DEFAULT_API_KEY,
  externalUserId,
  name,
  roomType = "video",
  privacyType = "public",
  maxParticipants = 8,
  maxMicCount = 8,
  chatEnabled = true,
  metadata = {},
} = {}) {
  return requestJson(`${apiUrl}/client/rooms`, {
    method: "POST",
    headers: getClientHeaders(apiKey),
    body: {
      external_user_id: externalUserId,
      name,
      room_type: roomType,
      privacy_type: privacyType,
      max_participants: maxParticipants,
      max_mic_count: maxMicCount,
      chat_enabled: chatEnabled,
      metadata,
    },
  });
}

export async function createAudioRoom(options = {}) {
  return createRoom({
    roomType: "voice",
    maxParticipants: 8,
    maxMicCount: 8,
    ...options,
  });
}

export async function createVoiceRoom(options = {}) {
  return createAudioRoom(options);
}

export async function createOneToOneVoiceRoom(options = {}) {
  return createRoom({
    roomType: "voice_call",
    maxParticipants: 2,
    maxMicCount: 2,
    ...options,
  });
}

export async function createVoiceCallRoom(options = {}) {
  return createOneToOneVoiceRoom(options);
}

export async function createGroupVoiceRoom(options = {}) {
  return createRoom({
    roomType: "group_voice",
    maxParticipants: 8,
    maxMicCount: 8,
    ...options,
  });
}

export async function createGroupVoiceChatRoom(options = {}) {
  return createGroupVoiceRoom(options);
}

export async function createYoutubeRoom(options = {}) {
  const { metadata = {}, ...roomOptions } = options;

  return createRoom({
    roomType: "youtube",
    maxParticipants: 8,
    maxMicCount: 8,
    ...roomOptions,
    metadata: {
      provider: "youtube",
      ...metadata,
    },
  });
}

export async function createYoutubeVoiceRoom(options = {}) {
  return createYoutubeRoom(options);
}

export async function createVoiceRoomWithYoutube(options = {}) {
  return createYoutubeRoom(options);
}

export async function createVideoCallRoom(options = {}) {
  return createRoom({
    roomType: "video_call",
    maxParticipants: 2,
    maxMicCount: 2,
    ...options,
  });
}

export async function createOneToOneVideoCallRoom(options = {}) {
  return createVideoCallRoom(options);
}

export async function createGroupVideoRoom(options = {}) {
  return createRoom({
    roomType: "group_video",
    maxParticipants: 8,
    maxMicCount: 8,
    ...options,
  });
}

export async function createGroupVideoChatRoom(options = {}) {
  return createGroupVideoRoom(options);
}

export async function createSoloVideoLiveRoom(options = {}) {
  return createRoom({
    roomType: "solo_live",
    maxParticipants: 100,
    maxMicCount: 1,
    ...options,
  });
}

export async function createSoloLiveRoom(options = {}) {
  return createSoloVideoLiveRoom(options);
}

export async function createScreenShareRoom(options = {}) {
  return createRoom({
    roomType: "screen_share",
    maxParticipants: 8,
    maxMicCount: 8,
    ...options,
  });
}

export async function createLivePkRoom(options = {}) {
  return createRoom({
    roomType: "live_pk",
    maxParticipants: 100,
    maxMicCount: 2,
    ...options,
  });
}

export async function createLiveVideoPkRoom(options = {}) {
  return createLivePkRoom(options);
}

export async function issueRtcToken({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  apiKey = RTC_DEFAULT_API_KEY,
  appId,
  appKey,
  appName,
  externalUserId,
  roomId,
  role = "publisher",
  rtcMode = "video",
  permissions = getDefaultPermissionsForMode(rtcMode),
} = {}) {
  return requestJson(`${apiUrl}/client/rtc/token`, {
    method: "POST",
    headers: getClientHeaders(apiKey),
    body: {
      ...(appId ? { app_id: appId } : {}),
      ...(appKey ? { app_key: appKey } : {}),
      ...(appName ? { app_name: appName } : {}),
      external_user_id: externalUserId,
      ...(roomId ? { room_id: roomId } : {}),
      role,
      rtc_mode: rtcMode,
      permissions,
    },
  });
}

export async function issueAudioRoomToken(options = {}) {
  return issueRtcToken({
    rtcMode: "voice",
    permissions: RTC_AUDIO_ROOM_PERMISSIONS,
    ...options,
  });
}

export async function issueVoiceRoomToken(options = {}) {
  return issueAudioRoomToken(options);
}

export async function issueOneToOneVoiceToken(options = {}) {
  return issueRtcToken({
    rtcMode: "voice_call",
    permissions: RTC_ONE_TO_ONE_VOICE_PERMISSIONS,
    ...options,
  });
}

export async function issueVoiceCallToken(options = {}) {
  return issueOneToOneVoiceToken(options);
}

export async function issueGroupVoiceToken(options = {}) {
  return issueRtcToken({
    rtcMode: "group_voice",
    permissions: RTC_GROUP_VOICE_PERMISSIONS,
    ...options,
  });
}

export async function issueGroupVoiceChatToken(options = {}) {
  return issueGroupVoiceToken(options);
}

export async function issueYoutubeRoomToken(options = {}) {
  return issueRtcToken({
    rtcMode: "youtube",
    permissions: RTC_YOUTUBE_ROOM_PERMISSIONS,
    ...options,
  });
}

export async function issueYoutubeVoiceRoomToken(options = {}) {
  return issueYoutubeRoomToken(options);
}

export async function issueVoiceRoomWithYoutubeToken(options = {}) {
  return issueYoutubeRoomToken(options);
}

export async function issueVideoCallToken(options = {}) {
  return issueRtcToken({
    rtcMode: "video_call",
    permissions: RTC_VIDEO_ROOM_PERMISSIONS,
    ...options,
  });
}

export async function issueOneToOneVideoCallToken(options = {}) {
  return issueVideoCallToken(options);
}

export async function issueGroupVideoToken(options = {}) {
  return issueRtcToken({
    rtcMode: "group_video",
    permissions: RTC_VIDEO_ROOM_PERMISSIONS,
    ...options,
  });
}

export async function issueGroupVideoChatToken(options = {}) {
  return issueGroupVideoToken(options);
}

export async function issueSoloVideoLiveToken(options = {}) {
  return issueRtcToken({
    rtcMode: "solo_live",
    permissions: RTC_LIVE_VIDEO_PERMISSIONS,
    ...options,
  });
}

export async function issueSoloLiveToken(options = {}) {
  return issueSoloVideoLiveToken(options);
}

export async function issueScreenShareToken(options = {}) {
  return issueRtcToken({
    rtcMode: "screen_share",
    permissions: RTC_SCREEN_SHARE_PERMISSIONS,
    ...options,
  });
}

export async function issueLivePkToken(options = {}) {
  return issueRtcToken({
    rtcMode: "live_pk",
    permissions: RTC_LIVE_VIDEO_PERMISSIONS,
    ...options,
  });
}

export async function issueLiveVideoPkToken(options = {}) {
  return issueLivePkToken(options);
}

export async function startRtcSession({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  apiKey = RTC_DEFAULT_API_KEY,
  externalUserId,
  roomId,
  role = "publisher",
  rtcMode = "video",
  micEnabled = true,
  cameraEnabled = !isAudioOnlyMode(rtcMode),
  noiseCancellationEnabled = true,
  permissions,
} = {}) {
  return requestJson(`${apiUrl}/client/rtc/session/start`, {
    method: "POST",
    headers: getClientHeaders(apiKey),
    body: {
      external_user_id: externalUserId,
      room_id: roomId,
      role,
      rtc_mode: rtcMode,
      mic_enabled: micEnabled,
      camera_enabled: cameraEnabled,
      noise_cancellation_enabled: noiseCancellationEnabled,
      ...(permissions ? { permissions } : {}),
    },
  });
}

export async function startAudioRoomSession(options = {}) {
  return startRtcSession({
    rtcMode: "voice",
    micEnabled: true,
    cameraEnabled: false,
    permissions: RTC_AUDIO_ROOM_PERMISSIONS,
    ...options,
  });
}

export async function startVoiceRoomSession(options = {}) {
  return startAudioRoomSession(options);
}

export async function startOneToOneVoiceSession(options = {}) {
  return startRtcSession({
    rtcMode: "voice_call",
    micEnabled: true,
    cameraEnabled: false,
    permissions: RTC_ONE_TO_ONE_VOICE_PERMISSIONS,
    ...options,
  });
}

export async function startVoiceCallSession(options = {}) {
  return startOneToOneVoiceSession(options);
}

export async function startGroupVoiceSession(options = {}) {
  return startRtcSession({
    rtcMode: "group_voice",
    micEnabled: true,
    cameraEnabled: false,
    permissions: RTC_GROUP_VOICE_PERMISSIONS,
    ...options,
  });
}

export async function startGroupVoiceChatSession(options = {}) {
  return startGroupVoiceSession(options);
}

export async function startVideoCallSession(options = {}) {
  return startRtcSession({
    rtcMode: "video_call",
    micEnabled: true,
    cameraEnabled: true,
    permissions: RTC_VIDEO_ROOM_PERMISSIONS,
    ...options,
  });
}

export async function startOneToOneVideoCallSession(options = {}) {
  return startVideoCallSession(options);
}

export async function startGroupVideoSession(options = {}) {
  return startRtcSession({
    rtcMode: "group_video",
    micEnabled: true,
    cameraEnabled: true,
    permissions: RTC_VIDEO_ROOM_PERMISSIONS,
    ...options,
  });
}

export async function startGroupVideoChatSession(options = {}) {
  return startGroupVideoSession(options);
}

export async function startSoloVideoLiveSession(options = {}) {
  return startRtcSession({
    rtcMode: "solo_live",
    micEnabled: true,
    cameraEnabled: true,
    permissions: RTC_LIVE_VIDEO_PERMISSIONS,
    ...options,
  });
}

export async function startSoloLiveSession(options = {}) {
  return startSoloVideoLiveSession(options);
}

export async function startScreenShareSession(options = {}) {
  return startRtcSession({
    rtcMode: "screen_share",
    micEnabled: true,
    cameraEnabled: true,
    screenShareEnabled: true,
    permissions: RTC_SCREEN_SHARE_PERMISSIONS,
    ...options,
  });
}

export async function startLivePkSession(options = {}) {
  return startRtcSession({
    rtcMode: "live_pk",
    micEnabled: true,
    cameraEnabled: true,
    permissions: RTC_LIVE_VIDEO_PERMISSIONS,
    ...options,
  });
}

export async function startLiveVideoPkSession(options = {}) {
  return startLivePkSession(options);
}

export async function startYoutubeRoomSession(options = {}) {
  return startRtcSession({
    rtcMode: "youtube",
    micEnabled: true,
    cameraEnabled: false,
    permissions: RTC_YOUTUBE_ROOM_PERMISSIONS,
    ...options,
  });
}

export async function startYoutubeVoiceRoomSession(options = {}) {
  return startYoutubeRoomSession(options);
}

export async function startVoiceRoomWithYoutubeSession(options = {}) {
  return startYoutubeRoomSession(options);
}

export async function endRtcSession({
  apiUrl = RTC_DEFAULT_SIGNALING_URL,
  apiKey = RTC_DEFAULT_API_KEY,
  externalUserId,
  roomId,
} = {}) {
  return requestJson(`${apiUrl}/client/rtc/session/end`, {
    method: "POST",
    headers: getClientHeaders(apiKey),
    body: {
      external_user_id: externalUserId,
      room_id: roomId,
    },
  });
}

export class RtcServiceClient extends EventTarget {
  constructor({
    signalingUrl = RTC_DEFAULT_SIGNALING_URL,
    appId = RTC_DEFAULT_APP_ID,
    appKey = RTC_DEFAULT_APP_KEY,
    token,
    iceServers = DEFAULT_ICE_SERVERS,
    mediaConstraints = { video: true, audio: true },
  } = {}) {
    super();

    this.signalingUrl = signalingUrl;
    this.appId = appId;
    this.appKey = appKey;
    this.token = "";
    this.tokenInfo = null;
    this.iceServers = iceServers;
    this.isNoiseCancellationEnabled = getAudioProcessingEnabled(mediaConstraints);
    this.mediaConstraints = withNoiseCancellation(mediaConstraints, this.isNoiseCancellationEnabled);

    this.socket = null;
    this.peerConnections = new Map();
    this.remoteStreams = new Map();
    this.pendingCandidatesByPeer = new Map();
    this.peerConnection = null;
    this.localStream = null;
    this.remoteStream = null;
    this.remotePeerId = null;
    this.currentRoomId = null;
    this.pendingCandidates = [];
    this.localVideo = null;
    this.remoteVideo = null;
    this.isMicEnabled = mediaConstraints.audio !== false;
    this.isCameraEnabled = mediaConstraints.video !== false;
    this.isSpeakerEnabled = true;
    this.isScreenSharing = false;
    this.videoEffects = createDefaultVideoEffects();
    this.voiceEffects = createDefaultVoiceEffects();
    this.youtubeState = null;
    this.livePkState = null;
    this.connectionIndicator = RTC_CONNECTION_INDICATORS.DISCONNECTED;
    this.connectionIndicatorDetail = {
      indicator: RTC_CONNECTION_INDICATORS.DISCONNECTED,
      state: RTC_CONNECTION_INDICATORS.DISCONNECTED,
      updatedAt: new Date().toISOString(),
    };

    if (token) {
      this.setAccessToken(token);
    }
  }

  on(eventName, handler) {
    const listener = (event) => handler(event.detail);

    this.addEventListener(eventName, listener);

    return () => this.removeEventListener(eventName, listener);
  }

  setVideoElements({ localVideo, remoteVideo } = {}) {
    this.localVideo = localVideo ?? this.localVideo;
    this.remoteVideo = remoteVideo ?? this.remoteVideo;

    if (this.localVideo && this.localStream) {
      this.localVideo.srcObject = this.localStream;
    }

    if (this.remoteVideo && this.remoteStream) {
      this.remoteVideo.srcObject = this.remoteStream;
      this.remoteVideo.muted = !this.isSpeakerEnabled;
    }
  }

  setAccessToken(token) {
    const trimmedToken = token?.trim();

    if (!trimmedToken) {
      throw new Error("RTC token is required");
    }

    const tokenInfo = parseJwtPayload(trimmedToken);

    validateRtcProjectCredentials({
      expectedAppId: this.appId,
      expectedAppKey: this.appKey,
      tokenInfo,
    });

    this.token = trimmedToken;
    this.tokenInfo = tokenInfo;

    const tokenRtcMode = getTokenRtcMode(tokenInfo);

    const tokenPermissions = getTokenPermissions(tokenInfo);

    if (
      isAudioOnlyMode(tokenRtcMode) ||
      (tokenPermissions.length > 0 && !tokenPermissions.includes("publish_video"))
    ) {
      this.mediaConstraints = {
        ...this.mediaConstraints,
        audio: tokenPermissions.length > 0
          ? tokenPermissions.includes("publish_audio")
          : this.mediaConstraints.audio ?? true,
        video: false,
      };
      this.mediaConstraints = withNoiseCancellation(
        this.mediaConstraints,
        this.isNoiseCancellationEnabled,
      );
      this.isCameraEnabled = false;
    }

    return tokenInfo;
  }

  async connect() {
    if (!this.token) {
      throw new Error("RTC token is required before connecting");
    }

    if (this.socket?.connected) {
      this.updateConnectionIndicator(RTC_CONNECTION_INDICATORS.CONNECTED);
      return this.socket;
    }

    this.updateConnectionIndicator(RTC_CONNECTION_INDICATORS.CONNECTING);

    this.socket = io(this.signalingUrl, {
      auth: {
        token: this.token,
        appId: this.appId,
        appKey: this.appKey,
      },
      transports: ["websocket", "polling"],
    });

    this.bindSocketEvents();

    return new Promise((resolve, reject) => {
      const handleConnect = () => {
        cleanup();
        this.updateConnectionIndicator(RTC_CONNECTION_INDICATORS.CONNECTED);
        resolve(this.socket);
      };

      const handleConnectError = (error) => {
        cleanup();
        this.updateConnectionIndicator(RTC_CONNECTION_INDICATORS.FAILED, {
          message: error.message,
        });
        reject(error);
      };

      const cleanup = () => {
        this.socket.off("connect", handleConnect);
        this.socket.off("connect_error", handleConnectError);
      };

      this.socket.once("connect", handleConnect);
      this.socket.once("connect_error", handleConnectError);
    });
  }

  async joinRoom(roomId, mediaState = {}) {
    const trimmedRoomId = roomId?.trim();

    if (!trimmedRoomId) {
      throw new Error("Room id is required");
    }

    await this.connect();

    this.isMicEnabled = mediaState.micEnabled ?? this.isMicEnabled;
    this.isCameraEnabled = mediaState.cameraEnabled ?? this.isCameraEnabled;
    this.isSpeakerEnabled = mediaState.speakerEnabled ?? this.isSpeakerEnabled;
    this.isNoiseCancellationEnabled =
      mediaState.noiseCancellationEnabled ?? this.isNoiseCancellationEnabled;
    this.isScreenSharing = mediaState.screenShareEnabled ?? this.isScreenSharing;
    this.videoEffects = {
      ...this.videoEffects,
      ...normalizeVideoEffects(mediaState.videoEffects ?? {}),
    };
    const mediaVoiceEffects = mediaState.voiceEffects ?? {};
    this.voiceEffects = normalizeVoiceEffects(
      Object.prototype.hasOwnProperty.call(mediaVoiceEffects, "preset")
        ? mediaVoiceEffects
        : { ...this.voiceEffects, ...mediaVoiceEffects },
    );
    this.mediaConstraints = withNoiseCancellation(
      this.mediaConstraints,
      this.isNoiseCancellationEnabled,
    );

    await this.ensureLocalStream();
    this.applyLocalTrackState();

    const joinAck = new Promise((resolve, reject) => {
      const handleJoined = (event) => {
        cleanup();
        resolve(event);
      };

      const handleRoomError = (event) => {
        cleanup();
        reject(new Error(event?.message ?? "Unable to join room"));
      };

      const handleRoomFull = (event) => {
        cleanup();
        reject(new Error(event?.message ?? "Room is full"));
      };

      const cleanup = () => {
        this.socket.off("room:joined", handleJoined);
        this.socket.off("room:error", handleRoomError);
        this.socket.off("room:full", handleRoomFull);
      };

      this.socket.once("room:joined", handleJoined);
      this.socket.once("room:error", handleRoomError);
      this.socket.once("room:full", handleRoomFull);
    });

    this.updateConnectionIndicator(RTC_CONNECTION_INDICATORS.JOINING_ROOM, {
      roomId: trimmedRoomId,
    });

    this.socket.emit("room:join", {
      roomId: trimmedRoomId,
      micEnabled: this.isMicEnabled,
      cameraEnabled: this.isCameraEnabled,
      noiseCancellationEnabled: this.isNoiseCancellationEnabled,
      screenShareEnabled: this.isScreenSharing,
      videoEffects: this.videoEffects,
      voiceEffects: this.voiceEffects,
      speakerEnabled: this.isSpeakerEnabled,
    });
    this.emitSdkEvent("joining-room", { roomId: trimmedRoomId });

    return joinAck;
  }

  async joinAudioRoom(roomId, mediaState = {}) {
    this.mediaConstraints = {
      ...this.mediaConstraints,
      audio: this.mediaConstraints.audio ?? true,
      video: false,
    };
    this.mediaConstraints = withNoiseCancellation(
      this.mediaConstraints,
      this.isNoiseCancellationEnabled,
    );
    this.isCameraEnabled = false;

    return this.joinRoom(roomId, {
      ...mediaState,
      cameraEnabled: false,
    });
  }

  async joinVoiceCall(roomId, mediaState = {}) {
    return this.joinAudioRoom(roomId, mediaState);
  }

  async joinOneToOneVoiceCall(roomId, mediaState = {}) {
    return this.joinVoiceCall(roomId, mediaState);
  }

  async joinGroupVoiceRoom(roomId, mediaState = {}) {
    return this.joinAudioRoom(roomId, mediaState);
  }

  async joinGroupVoiceChat(roomId, mediaState = {}) {
    return this.joinGroupVoiceRoom(roomId, mediaState);
  }

  async joinYoutubeRoom(roomId, mediaState = {}) {
    this.mediaConstraints = {
      ...this.mediaConstraints,
      audio: this.mediaConstraints.audio ?? true,
      video: false,
    };
    this.mediaConstraints = withNoiseCancellation(
      this.mediaConstraints,
      this.isNoiseCancellationEnabled,
    );
    this.isCameraEnabled = false;

    return this.joinRoom(roomId, {
      ...mediaState,
      cameraEnabled: false,
    });
  }

  async joinVideoRoom(roomId, mediaState = {}) {
    this.mediaConstraints = {
      ...this.mediaConstraints,
      video: mediaState.cameraEnabled === false ? false : true,
    };
    this.isCameraEnabled = mediaState.cameraEnabled ?? true;

    return this.joinRoom(roomId, {
      ...mediaState,
      cameraEnabled: this.isCameraEnabled,
    });
  }

  async joinVideoCall(roomId, mediaState = {}) {
    return this.joinVideoRoom(roomId, mediaState);
  }

  async joinOneToOneVideoCall(roomId, mediaState = {}) {
    return this.joinVideoCall(roomId, mediaState);
  }

  async joinGroupVideoRoom(roomId, mediaState = {}) {
    return this.joinVideoRoom(roomId, mediaState);
  }

  async joinGroupVideoChat(roomId, mediaState = {}) {
    return this.joinGroupVideoRoom(roomId, mediaState);
  }

  async joinSoloVideoLive(roomId, mediaState = {}) {
    return this.joinVideoRoom(roomId, mediaState);
  }

  async joinLivePkRoom(roomId, mediaState = {}) {
    return this.joinVideoRoom(roomId, mediaState);
  }

  async joinLiveVideoPkRoom(roomId, mediaState = {}) {
    return this.joinLivePkRoom(roomId, mediaState);
  }

  leaveRoom({ stopMedia = false } = {}) {
    this.socket?.emit("room:leave");
    this.currentRoomId = null;
    this.closePeerConnection();
    this.updateConnectionIndicator(
      this.socket?.connected
        ? RTC_CONNECTION_INDICATORS.CONNECTED
        : RTC_CONNECTION_INDICATORS.DISCONNECTED,
    );

    if (stopMedia) {
      this.stopLocalStream();
    }

    this.emitSdkEvent("room-left", {});
  }

  async ensureLocalStream() {
    if (this.localStream) {
      return this.localStream;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("Camera and microphone are not available in this browser");
    }

    const stream = await navigator.mediaDevices.getUserMedia(this.mediaConstraints);

    this.localStream = stream;
    this.applyLocalTrackState();

    if (this.localVideo) {
      this.localVideo.srcObject = stream;
    }

    this.emitSdkEvent("media-ready", { stream });

    return stream;
  }

  muteLocalAudio(muted) {
    this.isMicEnabled = !muted;
    this.localStream?.getAudioTracks().forEach((track) => {
      track.enabled = this.isMicEnabled;
    });
    this.emitMediaState();
  }

  setMicrophoneEnabled(enabled) {
    this.muteLocalAudio(!enabled);
  }

  setCameraEnabled(enabled) {
    this.isCameraEnabled = enabled;
    this.localStream?.getVideoTracks().forEach((track) => {
      track.enabled = enabled;
    });
    this.emitMediaState();
  }

  muteLocalVideo(muted) {
    this.setCameraEnabled(!muted);
  }

  async setSpeakerphoneOn(enabled, deviceId) {
    this.isSpeakerEnabled = enabled;

    if (this.remoteVideo) {
      this.remoteVideo.muted = !enabled;

      if (enabled && deviceId && typeof this.remoteVideo.setSinkId === "function") {
        await this.remoteVideo.setSinkId(deviceId);
      }
    }

    this.emitMediaState();
  }

  async setNoiseCancellationEnabled(enabled) {
    this.isNoiseCancellationEnabled = enabled;
    this.mediaConstraints = withNoiseCancellation(this.mediaConstraints, enabled);

    const audioTracks = this.localStream?.getAudioTracks() ?? [];

    await Promise.all(
      audioTracks.map(async (track) => {
        if (typeof track.applyConstraints !== "function") {
          return;
        }

        await track.applyConstraints({
          noiseSuppression: enabled,
          echoCancellation: true,
          autoGainControl: true,
        });
      }),
    );

    this.emitMediaState();
    this.emitSdkEvent("noise-cancellation-changed", { enabled });
    this.emitSdkEvent("noiseCancellationChanged", { enabled });
    return this.isNoiseCancellationEnabled;
  }

  getNoiseCancellationEnabled() {
    return this.isNoiseCancellationEnabled;
  }

  async enableNoiseCancellation() {
    return this.setNoiseCancellationEnabled(true);
  }

  async disableNoiseCancellation() {
    return this.setNoiseCancellationEnabled(false);
  }

  async toggleNoiseCancellation() {
    await this.setNoiseCancellationEnabled(!this.isNoiseCancellationEnabled);
    return this.isNoiseCancellationEnabled;
  }

  async switchCamera({ facingMode = "user" } = {}) {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("Camera is not available in this browser");
    }

    const nextStream = await navigator.mediaDevices.getUserMedia({
      ...this.mediaConstraints,
      video: { facingMode },
    });
    const [nextVideoTrack] = nextStream.getVideoTracks();

    if (!nextVideoTrack) {
      nextStream.getTracks().forEach((track) => track.stop());
      throw new Error("No video track is available");
    }

    await this.replaceOutgoingVideoTrack(nextVideoTrack);
    nextStream.getAudioTracks().forEach((track) => track.stop());
    this.setCameraEnabled(this.isCameraEnabled);

    this.emitSdkEvent("camera-switched", { facingMode });
  }

  async startScreenShare({ audio = false } = {}) {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      throw new Error("Screen sharing is not available in this browser");
    }

    const displayStream = await navigator.mediaDevices.getDisplayMedia({
      video: true,
      audio,
    });
    const [screenTrack] = displayStream.getVideoTracks();

    if (!screenTrack) {
      displayStream.getTracks().forEach((track) => track.stop());
      throw new Error("No screen video track is available");
    }

    await this.replaceOutgoingVideoTrack(screenTrack);
    this.isScreenSharing = true;
    screenTrack.onended = () => {
      this.stopScreenShare().catch((error) => {
        this.emitSdkEvent("error", { message: getErrorMessage(error) });
      });
    };
    this.emitScreenShareState(true);
    this.emitSdkEvent("screen-share-started", { stream: displayStream });
    return displayStream;
  }

  async stopScreenShare({ facingMode = "user" } = {}) {
    if (!this.isScreenSharing) {
      return;
    }

    const nextStream = await navigator.mediaDevices.getUserMedia({
      ...this.mediaConstraints,
      video: { facingMode },
      audio: false,
    });
    const [cameraTrack] = nextStream.getVideoTracks();

    if (!cameraTrack) {
      nextStream.getTracks().forEach((track) => track.stop());
      throw new Error("No camera video track is available");
    }

    await this.replaceOutgoingVideoTrack(cameraTrack);
    nextStream.getAudioTracks().forEach((track) => track.stop());
    this.isScreenSharing = false;
    this.emitScreenShareState(false);
    this.emitSdkEvent("screen-share-stopped", {});
  }

  disconnect() {
    this.socket?.disconnect();
    this.socket = null;
    this.currentRoomId = null;
    this.closePeerConnections();
    this.updateConnectionIndicator(RTC_CONNECTION_INDICATORS.DISCONNECTED);
  }

  destroy() {
    this.disconnect();
    this.stopLocalStream();
  }

  bindSocketEvents() {
    this.socket.on("connect", () => {
      this.updateConnectionIndicator(RTC_CONNECTION_INDICATORS.CONNECTED);
      this.emitSdkEvent("connected", { socketId: this.socket.id });
    });

    this.socket.on("disconnect", (reason) => {
      this.updateConnectionIndicator(
        reason === "transport close"
          ? RTC_CONNECTION_INDICATORS.RECONNECTING
          : RTC_CONNECTION_INDICATORS.DISCONNECTED,
        { reason },
      );
      this.emitSdkEvent("disconnected", { reason });
    });

    this.socket.on("connect_error", (error) => {
      this.updateConnectionIndicator(RTC_CONNECTION_INDICATORS.FAILED, {
        message: error.message,
      });
      this.emitSdkEvent("error", { message: error.message });
    });

    this.socket.on("room:joined", (event) => {
      this.currentRoomId = event?.room?.id ?? this.currentRoomId;
      this.updateConnectionIndicator(RTC_CONNECTION_INDICATORS.IN_ROOM, {
        roomId: this.currentRoomId,
      });
      this.emitSdkEvent("room-joined", event);
    });

    this.socket.on("room:left", (event) => {
      this.currentRoomId = null;
      this.closePeerConnections();
      this.updateConnectionIndicator(
        this.socket?.connected
          ? RTC_CONNECTION_INDICATORS.CONNECTED
          : RTC_CONNECTION_INDICATORS.DISCONNECTED,
      );
      this.emitSdkEvent("room-left", event);
    });

    [
      ["room:state", "room-state"],
      ["room:updated", "room-updated"],
      ["room:profile", "room-profile"],
      ["room:settings", "room-settings"],
      ["room:theme", "room-theme"],
      ["room:announcement", "room-announcement"],
      ["room:admins", "room-admins"],
      ["room:entry", "room-entry"],
      ["room:kicked", "room-kicked"],
      ["room:kick:history", "room-kick-history"],
      ["room:like", "room-like"],
      ["room:share", "room-share"],
      ["participant:joined", "participant-joined"],
      ["participant:updated", "participant-updated"],
      ["participant:left", "participant-left"],
      ["participant:mic:muted", "participant-mic-muted"],
      ["message:history", "message-history"],
      ["message:received", "message-received"],
      ["message:blocked", "message-blocked"],
      ["message:error", "message-error"],
      ["message:updated", "message-updated"],
      ["message:unsent", "message-unsent"],
      ["message:deleted", "message-deleted"],
      ["comment:received", "comment-received"],
      ["comment:cleaned", "comment-cleaned"],
      ["gift:history", "gift-history"],
      ["gift:received", "gift-received"],
      ["chat:ban", "chat-ban"],
      ["chat:ban:history", "chat-ban-history"],
      ["user:block:updated", "user-block-updated"],
      ["user:block:history", "user-block-history"],
    ].forEach(([socketEvent, sdkEvent]) => {
      this.socket.on(socketEvent, (event) => {
        this.emitSdkEvent(sdkEvent, event);
      });
    });

    this.socket.on("user:block:error", (event) => {
      this.emitSdkEvent("user-block-error", {
        message: getEventMessage(event, "Unable to update user block"),
        ...event,
      });
    });

    this.socket.on("youtube:state", (event) => {
      this.youtubeState = event ?? null;
      this.emitSdkEvent("youtube-state", event);
    });

    this.socket.on("youtube:error", (event) => {
      this.emitSdkEvent("youtube-error", {
        message: getEventMessage(event, "Unable to update YouTube room"),
      });
    });

    this.socket.on("screen:state", (event) => {
      this.emitSdkEvent("screen-state", event);
    });

    this.socket.on("video:effects", (event) => {
      if (event?.participant?.socketId === this.socket.id || event?.participant?.socket_id === this.socket.id) {
        this.videoEffects = event.effects ?? this.videoEffects;
      }

      this.emitSdkEvent("video-effects", event);
    });

    this.socket.on("face:detected", (event) => {
      this.emitSdkEvent("face-detection-result", event);
    });

    this.socket.on("voice:effects", (event) => {
      if (event?.participant?.socketId === this.socket.id || event?.participant?.socket_id === this.socket.id) {
        this.voiceEffects = normalizeVoiceEffects(event.effects ?? this.voiceEffects);
      }

      this.emitSdkEvent("voice-effects", event);
    });

    this.socket.on("live:pk:state", (event) => {
      this.livePkState = event ?? null;
      this.emitSdkEvent("live-pk-state", event);
    });

    this.socket.on("security:checked", (event) => {
      this.emitSdkEvent("security-checked", event);
      this.emitSdkEvent("securityChecked", event);
    });

    this.socket.on("security:incident", (event) => {
      this.emitSdkEvent("security-incident", event);
      this.emitSdkEvent("securityIncident", event);
    });

    this.socket.on("room:error", (event) => {
      const message = getEventMessage(event, "Unable to join room");

      this.updateConnectionIndicator(RTC_CONNECTION_INDICATORS.FAILED, {
        message,
      });
      this.emitSdkEvent("room-error", {
        message,
      });
    });

    this.socket.on("room:full", (event) => {
      const message = getEventMessage(event, "Room is full");

      this.updateConnectionIndicator(RTC_CONNECTION_INDICATORS.FAILED, {
        message,
      });
      this.emitSdkEvent("room-full", {
        message,
        ...event,
      });
    });

    this.socket.on("signal:error", (event) => {
      this.emitSdkEvent("error", {
        message: getEventMessage(event, "Unable to send signal"),
      });
    });

    this.socket.on("existing-users", async (users) => {
      const peerIds = Array.isArray(users) ? users : [];

      if (peerIds.length === 0) {
        this.updateConnectionIndicator(RTC_CONNECTION_INDICATORS.WAITING_FOR_PEER, {
          roomId: this.currentRoomId,
        });
        this.emitSdkEvent("waiting-for-peer");
        return;
      }

      this.updateConnectionIndicator(RTC_CONNECTION_INDICATORS.PEER_CONNECTING, {
        roomId: this.currentRoomId,
        peerCount: peerIds.length,
      });
      await Promise.all(peerIds.map((peerId) => this.createOffer(peerId)));
    });

    this.socket.on("user-joined", (peerId) => {
      this.remotePeerId = peerId;
      this.updateConnectionIndicator(RTC_CONNECTION_INDICATORS.PEER_CONNECTING, {
        roomId: this.currentRoomId,
        peerId,
      });
      this.emitSdkEvent("peer-joined", { peerId });
    });

    this.socket.on("user-left", (peerId) => {
      this.closePeerConnection(peerId);
      this.updateConnectionIndicator(
        this.peerConnections.size > 0
          ? RTC_CONNECTION_INDICATORS.PEER_CONNECTED
          : RTC_CONNECTION_INDICATORS.WAITING_FOR_PEER,
        { roomId: this.currentRoomId, peerId },
      );
      this.emitSdkEvent("peer-left", { peerId });
    });

    this.socket.on("signal", async ({ from, data } = {}) => {
      if (!from || !data) {
        return;
      }

      try {
        await this.handleSignal(from, data);
      } catch (error) {
        this.emitSdkEvent("error", { message: getErrorMessage(error) });
      }
    });
  }

  async createPeerConnection(peerId) {
    const localStream = await this.ensureLocalStream();

    if (this.peerConnections.has(peerId)) {
      return this.peerConnections.get(peerId);
    }

    this.remotePeerId = peerId;

    const peerConnection = new RTCPeerConnection({
      iceServers: this.iceServers,
    });

    this.peerConnections.set(peerId, peerConnection);
    this.peerConnection = this.peerConnection ?? peerConnection;

    localStream.getTracks().forEach((track) => {
      peerConnection.addTrack(track, localStream);
    });

    peerConnection.onicecandidate = ({ candidate }) => {
      if (!candidate) {
        return;
      }

      this.sendSignal(peerId, {
        type: "ice",
        candidate: candidate.candidate,
        sdpMid: candidate.sdpMid,
        sdpMLineIndex: candidate.sdpMLineIndex,
      });
    };

    peerConnection.ontrack = ({ streams }) => {
      const [remoteStream] = streams;

      this.remoteStream = remoteStream ?? null;
      this.remoteStreams.set(peerId, remoteStream ?? null);

      if (this.remoteVideo && remoteStream) {
        this.remoteVideo.srcObject = remoteStream;
        this.remoteVideo.muted = !this.isSpeakerEnabled;
      }

      this.emitSdkEvent("remote-stream", { peerId, stream: remoteStream });
    };

    peerConnection.onconnectionstatechange = () => {
      this.updateConnectionIndicator(getIndicatorForPeerState(peerConnection.connectionState), {
        peerId,
        peerState: peerConnection.connectionState,
      });
      this.emitSdkEvent("connection-state", {
        peerId,
        state: peerConnection.connectionState,
      });
    };

    return peerConnection;
  }

  async createOffer(peerId) {
    const peerConnection = await this.createPeerConnection(peerId);
    const offer = await peerConnection.createOffer();

    await peerConnection.setLocalDescription(offer);

    this.sendSignal(peerId, {
      type: "offer",
      sdp: offer.sdp,
    });

    this.emitSdkEvent("calling", { peerId });
  }

  async handleSignal(peerId, rawSignal) {
    const signal = normalizeSignal(rawSignal);

    if (!signal) {
      return;
    }

    const peerConnection = await this.createPeerConnection(peerId);

    if (signal.type === "offer") {
      await peerConnection.setRemoteDescription(
        new RTCSessionDescription({ type: "offer", sdp: signal.sdp }),
      );
      await this.flushPendingCandidates(peerId, peerConnection);

      const answer = await peerConnection.createAnswer();
      await peerConnection.setLocalDescription(answer);

      this.sendSignal(peerId, {
        type: "answer",
        sdp: answer.sdp,
      });

      this.emitSdkEvent("answer-sent", { peerId });
      return;
    }

    if (signal.type === "answer") {
      await peerConnection.setRemoteDescription(
        new RTCSessionDescription({ type: "answer", sdp: signal.sdp }),
      );
      await this.flushPendingCandidates(peerId, peerConnection);
      this.emitSdkEvent("answer-received", { peerId });
      return;
    }

    if (signal.type === "ice") {
      const candidate = new RTCIceCandidate({
        candidate: signal.candidate,
        sdpMid: signal.sdpMid,
        sdpMLineIndex: signal.sdpMLineIndex,
      });

      if (peerConnection.remoteDescription) {
        await peerConnection.addIceCandidate(candidate);
        return;
      }

      this.getPendingCandidates(peerId).push(candidate);
    }
  }

  async flushPendingCandidates(peerId, peerConnection) {
    const candidates = this.getPendingCandidates(peerId).splice(0);

    for (const candidate of candidates) {
      await peerConnection.addIceCandidate(candidate);
    }
  }

  sendSignal(peerId, data) {
    this.socket?.emit("signal", {
      to: peerId,
      data,
    });
  }

  setYoutubeVideo(options = {}) {
    const payload = typeof options === "string" ? { videoIdOrUrl: options } : options ?? {};
    const {
      videoId,
      videoUrl,
      videoIdOrUrl,
      title,
      positionSeconds = 0,
      playbackState = "ready",
    } = payload;
    const selectedVideo = typeof videoIdOrUrl === "string" ? videoIdOrUrl.trim() : "";
    const selectedVideoIsUrl = /^https?:\/\//i.test(selectedVideo);

    this.updateYoutubeState({
      videoId: videoId ?? (!selectedVideoIsUrl ? selectedVideo || undefined : undefined),
      videoUrl: videoUrl ?? (selectedVideoIsUrl ? selectedVideo : undefined),
      title,
      positionSeconds,
      playbackState,
    });
  }

  selectYoutubeVideo(videoIdOrUrlOrOptions = {}, options = {}) {
    if (typeof videoIdOrUrlOrOptions === "string") {
      return this.setYoutubeVideo({
        videoIdOrUrl: videoIdOrUrlOrOptions,
        ...options,
      });
    }

    return this.setYoutubeVideo(videoIdOrUrlOrOptions);
  }

  setYoutubeVideoFile(videoIdOrUrlOrOptions = {}, options = {}) {
    return this.selectYoutubeVideo(videoIdOrUrlOrOptions, options);
  }

  playYoutube(positionSeconds = this.youtubeState?.positionSeconds ?? 0) {
    this.updateYoutubeState({
      playbackState: "playing",
      positionSeconds,
    });
  }

  pauseYoutube(positionSeconds = this.youtubeState?.positionSeconds ?? 0) {
    this.updateYoutubeState({
      playbackState: "paused",
      positionSeconds,
    });
  }

  stopYoutube(positionSeconds = this.youtubeState?.positionSeconds ?? 0) {
    this.updateYoutubeState({
      playbackState: "stopped",
      positionSeconds,
    });
  }

  seekYoutube(positionSeconds) {
    this.updateYoutubeState({
      playbackState: this.youtubeState?.playbackState ?? "ready",
      positionSeconds,
    });
  }

  updateYoutubeState(payload = {}) {
    this.socket?.emit("youtube:update", payload);
  }

  syncYoutubePlayback(payload = {}) {
    this.updateYoutubeState(payload);
  }

  updateLivePkState(payload = {}) {
    this.socket?.emit("live:pk:update", payload);
  }

  startLivePk({ opponentUserId, metadata = {} } = {}) {
    this.updateLivePkState({
      status: opponentUserId ? "active" : "matching",
      opponentUserId,
      metadata,
    });
  }

  updateLivePkScore({ hostScore = 0, opponentScore = 0, metadata = {} } = {}) {
    this.updateLivePkState({
      status: this.livePkState?.status ?? "active",
      hostScore,
      opponentScore,
      metadata,
    });
  }

  endLivePk(metadata = {}) {
    this.updateLivePkState({
      status: "ended",
      metadata,
    });
  }

  setVideoEffects(effects = {}) {
    this.videoEffects = {
      ...this.videoEffects,
      ...normalizeVideoEffects(effects),
    };
    this.socket?.emit("video:effects", this.videoEffects);
    this.emitMediaState();
    this.emitSdkEvent("local-video-effects", this.videoEffects);
  }

  setVideoFilter(filter = "none") {
    this.setVideoEffects({ filter });
  }

  setAiFilter(aiFilter = "none") {
    this.setVideoEffects({ aiFilter });
  }

  setSticker(sticker = "", intensity = undefined) {
    this.setVideoEffects({
      sticker,
      ...(intensity === undefined ? {} : { stickerIntensity: intensity }),
    });
  }

  setFaceDetectEnabled(enabled) {
    this.setVideoEffects({ faceDetectEnabled: Boolean(enabled) });
  }

  setFaceDetectionOptions({
    enabled = true,
    landmarksEnabled = true,
    contourEnabled = false,
    minConfidence = 0.65,
    maxFaces = 1,
  } = {}) {
    this.setVideoEffects({
      faceDetectEnabled: Boolean(enabled),
      faceLandmarksEnabled: Boolean(landmarksEnabled),
      faceContourEnabled: Boolean(contourEnabled),
      faceDetection: {
        enabled: Boolean(enabled),
        landmarksEnabled: Boolean(landmarksEnabled),
        contourEnabled: Boolean(contourEnabled),
        minConfidence: Math.max(0, Math.min(1, Number(minConfidence) || 0.65)),
        maxFaces: Math.max(1, Math.min(8, Number(maxFaces) || 1)),
      },
    });
  }

  setBeautyEnabled(enabled, beautyLevel = enabled ? 65 : 0) {
    this.setVideoEffects({
      beautyEnabled: Boolean(enabled),
      beautyLevel,
    });
  }

  setBeautyLevels({
    beautyLevel = 65,
    smoothingLevel = 55,
    whiteningLevel = 35,
    eyeLevel = 20,
    faceSlimLevel = 20,
  } = {}) {
    this.setVideoEffects({
      beautyEnabled: true,
      faceDetectEnabled: true,
      beautyLevel,
      smoothingLevel,
      whiteningLevel,
      eyeLevel,
      faceSlimLevel,
    });
  }

  setBeautyMakeup(makeup = {}) {
    this.setVideoEffects({
      beautyEnabled: true,
      faceDetectEnabled: true,
      makeup,
    });
  }

  setBeautyMakeupPreset({
    lipstick = "",
    blush = "",
    eyeliner = "",
    eyeshadow = "",
    eyebrow = "",
    contour = "",
    intensity = 100,
  } = {}) {
    this.setVideoEffects({
      beautyEnabled: true,
      faceDetectEnabled: true,
      faceLandmarksEnabled: true,
      makeupIntensity: intensity,
      makeup: createBeautyMakeup({
        lipstick,
        blush,
        eyeliner,
        eyeshadow,
        eyebrow,
        contour,
        intensity,
      }),
    });
  }

  applyLiveBeautyPreset(preset = "natural") {
    this.applyVideoEffectPreset(preset);
  }

  applyVideoEffectPreset(preset = "natural") {
    this.setVideoEffects(createVideoEffectPreset(preset));
  }

  getVideoEffectCatalog() {
    return cloneJson(RTC_VIDEO_EFFECT_CATALOG);
  }

  reportFaceDetectionResult(result = {}, { broadcast = false } = {}) {
    const payload = {
      ...result,
      enabled: Boolean(this.videoEffects.faceDetectEnabled),
      updatedAt: new Date().toISOString(),
    };

    this.emitSdkEvent("local-face-detection-result", payload);

    if (broadcast) {
      this.socket?.emit("face:detected", payload);
    }
  }

  clearVideoEffects() {
    this.videoEffects = createDefaultVideoEffects();
    this.socket?.emit("video:effects", this.videoEffects);
    this.emitMediaState();
    this.emitSdkEvent("local-video-effects", this.videoEffects);
  }

  setVoiceEffects(effects = {}) {
    this.voiceEffects = normalizeVoiceEffects(
      Object.prototype.hasOwnProperty.call(effects, "preset")
        ? effects
        : { ...this.voiceEffects, ...effects },
    );
    this.socket?.emit("voice:effects", this.voiceEffects);
    this.emitMediaState();
    this.emitSdkEvent("local-voice-effects", this.voiceEffects);
  }

  setVoiceChangerPreset(preset = "none") {
    this.setVoiceEffects(createVoiceEffectPreset(preset));
  }

  clearVoiceEffects() {
    this.voiceEffects = createDefaultVoiceEffects();
    this.socket?.emit("voice:effects", this.voiceEffects);
    this.emitMediaState();
    this.emitSdkEvent("local-voice-effects", this.voiceEffects);
  }

  sendMessage({ text, message, content, replyToMessageId, replyId, parentMessageId, replyTo, metadata = {} } = {}) {
    return this.emitWithAck("message:send", {
      kind: "message",
      text: text ?? message ?? content ?? "",
      replyToMessageId: replyToMessageId ?? replyId ?? parentMessageId,
      replyTo,
      metadata,
    });
  }

  replyToMessage(messageId, { text, message, content, metadata = {} } = {}) {
    return this.sendMessage({
      text: text ?? message ?? content ?? "",
      replyToMessageId: messageId,
      metadata,
    });
  }

  sendComment({ text, comment, replyToMessageId, replyId, parentMessageId, replyTo, metadata = {} } = {}) {
    return this.emitWithAck("comment:send", {
      text: text ?? comment ?? "",
      replyToMessageId: replyToMessageId ?? replyId ?? parentMessageId,
      replyTo,
      metadata,
    });
  }

  replyToComment(messageId, { text, comment, metadata = {} } = {}) {
    return this.sendComment({
      text: text ?? comment ?? "",
      replyToMessageId: messageId,
      metadata,
    });
  }

  sendVoiceMessage({
    mediaUrl,
    url,
    durationSeconds = 0,
    mimeType = "audio/webm",
    replyToMessageId,
    replyId,
    parentMessageId,
    replyTo,
    metadata = {},
  } = {}) {
    return this.emitWithAck("message:send", {
      kind: "voice",
      mediaUrl: mediaUrl ?? url,
      durationSeconds,
      mimeType,
      replyToMessageId: replyToMessageId ?? replyId ?? parentMessageId,
      replyTo,
      metadata,
    });
  }

  sendImageMessage({
    mediaUrl,
    url,
    caption = "",
    mimeType,
    replyToMessageId,
    replyId,
    parentMessageId,
    replyTo,
    metadata = {},
  } = {}) {
    return this.emitWithAck("message:send", {
      kind: "image",
      text: caption,
      mediaUrl: mediaUrl ?? url,
      mimeType,
      replyToMessageId: replyToMessageId ?? replyId ?? parentMessageId,
      replyTo,
      metadata,
    });
  }

  listMessages({ limit = 50 } = {}) {
    return this.emitWithAck("message:list", { limit });
  }

  unsendMessage(messageId) {
    return this.emitWithAck("message:unsend", { messageId });
  }

  deleteMessage(messageId, { forMe = false } = {}) {
    return this.emitWithAck("message:delete", { messageId, forMe });
  }

  sendGift({
    giftId,
    name,
    assetUrl,
    assetType,
    format,
    quantity = 1,
    receiverUserId,
    metadata = {},
  } = {}) {
    return this.emitWithAck("gift:send", {
      giftId,
      name,
      assetUrl,
      assetType: assetType ?? format,
      quantity,
      receiverUserId,
      metadata,
    });
  }

  updateRoomProfile({ name, profilePictureUrl } = {}) {
    this.socket?.emit("room:profile:update", { name, profilePictureUrl });
  }

  updateRoomSettings(settings = {}) {
    this.socket?.emit("room:settings:update", settings);
  }

  updateRoomMicAmount(maxMicCount) {
    this.updateRoomSettings({ maxMicCount });
  }

  setRoomJoinEnabled(enabled) {
    this.updateRoomSettings({ joinEnabled: enabled });
  }

  setRoomChatEnabled(enabled) {
    this.updateRoomSettings({ chatEnabled: enabled });
  }

  setPrivateRoomPassword(password) {
    this.updateRoomSettings({ privacyType: "private", password });
  }

  clearPrivateRoomPassword() {
    this.updateRoomSettings({ privacyType: "public", clearPassword: true });
  }

  setRoomTheme(theme = {}) {
    this.socket?.emit("room:theme:update", { theme });
  }

  setRoomAnnouncement(text, { pinned = true } = {}) {
    this.socket?.emit("room:announcement:update", { text, pinned });
  }

  clearRoomAnnouncement() {
    this.socket?.emit("room:announcement:update", { text: "", pinned: false });
  }

  updateRoomAdmins({ admins = [], superAdmins = [] } = {}) {
    this.socket?.emit("room:admins:update", { admins, superAdmins });
  }

  kickUserFromRoom({
    targetUserId,
    targetSocketId,
    reason,
    permanent = false,
    durationSeconds = 0,
    metadata = {},
  } = {}) {
    this.socket?.emit("room:kick", {
      targetUserId,
      targetSocketId,
      reason,
      permanent,
      durationSeconds,
      metadata,
    });
  }

  listKickHistory() {
    return this.emitWithAck("room:kick:history:list", {});
  }

  requestKickHistory() {
    return this.listKickHistory();
  }

  editKickHistory(id, updates = {}) {
    this.socket?.emit("room:kick:history:update", { id, ...updates });
  }

  cleanComments({ targetUserId } = {}) {
    this.socket?.emit("room:comments:clean", { targetUserId });
  }

  muteUserMic({ targetUserId, targetSocketId, enabled = false } = {}) {
    this.socket?.emit("participant:mic:mute", { targetUserId, targetSocketId, enabled });
  }

  setChatBan({
    targetUserId,
    enabled = true,
    reason,
    permanent = false,
    durationSeconds = 0,
    metadata = {},
  } = {}) {
    this.socket?.emit("chat:ban", {
      targetUserId,
      enabled,
      reason,
      permanent,
      durationSeconds,
      metadata,
    });
  }

  listChatBanHistory() {
    return this.emitWithAck("chat:ban:history:list", {});
  }

  requestChatBanHistory() {
    return this.listChatBanHistory();
  }

  editChatBanHistory(id, updates = {}) {
    this.socket?.emit("chat:ban:history:update", { id, ...updates });
  }

  setRoomEntryNotificationEnabled(enabled) {
    this.updateRoomSettings({ entryNotificationsEnabled: enabled });
  }

  likeRoom() {
    this.socket?.emit("room:like", {});
  }

  shareRoom({ target } = {}) {
    this.socket?.emit("room:share", { target });
  }

  blockUser({ blockedUserId, targetUserId, reason, metadata = {} } = {}) {
    this.socket?.emit("user:block", {
      blockedUserId: blockedUserId ?? targetUserId,
      reason,
      metadata,
    });
  }

  unblockUser({ blockedUserId, targetUserId, reason, metadata = {} } = {}) {
    this.socket?.emit("user:unblock", {
      blockedUserId: blockedUserId ?? targetUserId,
      reason,
      metadata,
    });
  }

  listBlockedUsers() {
    return this.emitWithAck("user:block:list", {});
  }

  requestBlockedUsers() {
    return this.listBlockedUsers();
  }

  checkSecurity({ text, message, content, category = "text" } = {}) {
    return this.emitWithAck("security:check", {
      text: text ?? message ?? content ?? "",
      category,
    });
  }

  checkAiSecurity(options = {}) {
    return this.checkSecurity(options);
  }

  reportSecurityIncident({
    category = "manual_report",
    message = "Security report",
    targetUserId,
    severity,
    blocked,
    metadata,
  } = {}) {
    return this.emitWithAck("security:report", {
      category,
      message,
      targetUserId,
      severity,
      blocked,
      metadata,
    });
  }

  reportAiSecurityIncident(options = {}) {
    return this.reportSecurityIncident(options);
  }

  closePeerConnection(peerId) {
    if (!peerId) {
      this.closePeerConnections();
      return;
    }

    const peerConnection = this.peerConnections.get(peerId);

    peerConnection?.close();
    this.peerConnections.delete(peerId);
    this.remoteStreams.delete(peerId);
    this.pendingCandidatesByPeer.delete(peerId);

    if (this.remoteVideo && this.remotePeerId === peerId) {
      this.remoteVideo.srcObject = null;
    }

    if (this.remotePeerId === peerId) {
      const nextPeerId = this.peerConnections.keys().next().value;
      this.remotePeerId = nextPeerId ?? null;
      this.peerConnection = nextPeerId ? this.peerConnections.get(nextPeerId) : null;
      this.remoteStream = nextPeerId ? this.remoteStreams.get(nextPeerId) : null;
    }
  }

  closePeerConnections() {
    if (this.remoteVideo) {
      this.remoteVideo.srcObject = null;
    }

    this.peerConnections.forEach((peerConnection) => peerConnection.close());
    this.peerConnections.clear();
    this.remoteStreams.clear();
    this.pendingCandidatesByPeer.clear();
    this.peerConnection = null;
    this.remoteStream = null;
    this.remotePeerId = null;
    this.pendingCandidates = [];
  }

  stopLocalStream() {
    this.localStream?.getTracks().forEach((track) => track.stop());
    this.localStream = null;

    if (this.localVideo) {
      this.localVideo.srcObject = null;
    }
  }

  applyLocalTrackState() {
    this.localStream?.getAudioTracks().forEach((track) => {
      track.enabled = this.isMicEnabled;
    });
    this.localStream?.getVideoTracks().forEach((track) => {
      track.enabled = this.isCameraEnabled;
    });
  }

  getConnectionIndicator() {
    return this.connectionIndicatorDetail;
  }

  updateConnectionIndicator(indicator, detail = {}) {
    if (!indicator) {
      return;
    }

    const payload = {
      ...detail,
      indicator,
      state: indicator,
      status: indicator,
      roomId: detail.roomId ?? this.currentRoomId,
      socketId: this.socket?.id ?? null,
      updatedAt: new Date().toISOString(),
    };

    this.connectionIndicator = indicator;
    this.connectionIndicatorDetail = payload;
    this.emitSdkEvent("rtc-connection-indicator", payload);
    this.emitSdkEvent("connection-indicator", payload);
  }

  emitMediaState() {
    const state = {
      micEnabled: this.isMicEnabled,
      cameraEnabled: this.isCameraEnabled,
      noiseCancellationEnabled: this.isNoiseCancellationEnabled,
      screenShareEnabled: this.isScreenSharing,
      videoEffects: this.videoEffects,
      voiceEffects: this.voiceEffects,
      speakerEnabled: this.isSpeakerEnabled,
    };

    this.socket?.emit("media:state", state);
    this.emitSdkEvent("local-media-state", state);
  }

  replaceTrackInLocalStream(oldTrack, nextTrack) {
    if (!this.localStream) {
      this.localStream = new MediaStream([nextTrack]);
      return;
    }

    if (oldTrack) {
      this.localStream.removeTrack(oldTrack);
    }

    this.localStream.addTrack(nextTrack);
  }

  async replaceOutgoingVideoTrack(nextVideoTrack) {
    const [oldVideoTrack] = this.localStream?.getVideoTracks() ?? [];
    const senders = Array.from(this.peerConnections.values())
      .map((peerConnection) => peerConnection.getSenders().find((item) => item.track?.kind === "video"))
      .filter(Boolean);

    await Promise.all(senders.map((sender) => sender.replaceTrack(nextVideoTrack)));

    oldVideoTrack?.stop();
    this.replaceTrackInLocalStream(oldVideoTrack, nextVideoTrack);

    if (this.localVideo) {
      this.localVideo.srcObject = this.localStream;
    }
  }

  emitScreenShareState(enabled) {
    this.socket?.emit("screen:state", {
      enabled,
      screenShareEnabled: enabled,
    });
    this.emitMediaState();
  }

  getPendingCandidates(peerId) {
    if (!this.pendingCandidatesByPeer.has(peerId)) {
      this.pendingCandidatesByPeer.set(peerId, []);
    }

    return this.pendingCandidatesByPeer.get(peerId);
  }

  emitSdkEvent(eventName, detail = {}) {
    this.dispatchEvent(new CustomEvent(eventName, { detail }));
  }

  emitWithAck(eventName, payload = {}, timeoutMs = 10000) {
    return new Promise((resolve, reject) => {
      if (!this.socket) {
        reject(new Error("RTC socket is not connected"));
        return;
      }

      const timeout = setTimeout(() => {
        reject(new Error(`${eventName} timed out`));
      }, timeoutMs);

      this.socket.emit(eventName, payload, (result) => {
        clearTimeout(timeout);
        resolve(result);
      });
    });
  }
}

function getClientHeaders(apiKey) {
  return {
    Authorization: `Bearer ${apiKey}`,
  };
}

function getAdminHeaders(adminKey) {
  return {
    Authorization: `Bearer ${adminKey}`,
  };
}

async function requestJson(url, { method = "GET", headers = {}, body } = {}) {
  let response;

  try {
    response = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...headers,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch (error) {
    throw new Error(
      `Unable to reach RTC API at ${getUrlOrigin(url)}. Start the backend or set VITE_SIGNALING_URL. ${getErrorMessage(error)}`,
    );
  }

  if (!response.ok) {
    const message = await readErrorResponse(response);
    throw new Error(message || `Request failed with ${response.status}`);
  }

  return response.json();
}

async function readErrorResponse(response) {
  const contentType = response.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    const payload = await response.json().catch(() => null);
    return payload?.error ?? payload?.message ?? JSON.stringify(payload);
  }

  return response.text();
}

function getUrlOrigin(url) {
  try {
    return new URL(url).origin;
  } catch {
    return url;
  }
}

function normalizeSignal(signal) {
  if (signal?.type) {
    return signal;
  }

  if (signal?.offer) {
    return { type: "offer", sdp: signal.offer.sdp };
  }

  if (signal?.answer) {
    return { type: "answer", sdp: signal.answer.sdp };
  }

  if (signal?.candidate) {
    return {
      type: "ice",
      candidate: signal.candidate.candidate,
      sdpMid: signal.candidate.sdpMid,
      sdpMLineIndex: signal.candidate.sdpMLineIndex,
    };
  }

  return null;
}

function getIndicatorForPeerState(peerState) {
  if (peerState === "connected") {
    return RTC_CONNECTION_INDICATORS.PEER_CONNECTED;
  }

  if (peerState === "connecting" || peerState === "new") {
    return RTC_CONNECTION_INDICATORS.PEER_CONNECTING;
  }

  if (peerState === "failed") {
    return RTC_CONNECTION_INDICATORS.FAILED;
  }

  if (peerState === "disconnected") {
    return RTC_CONNECTION_INDICATORS.RECONNECTING;
  }

  return RTC_CONNECTION_INDICATORS.IN_ROOM;
}

function getDefaultPermissionsForMode(rtcMode, cameraEnabled = !isAudioOnlyMode(rtcMode)) {
  if (isYoutubeMode(rtcMode)) {
    return RTC_YOUTUBE_ROOM_PERMISSIONS;
  }

  if (isLiveMode(rtcMode)) {
    return RTC_LIVE_VIDEO_PERMISSIONS;
  }

  if (isScreenShareMode(rtcMode)) {
    return RTC_SCREEN_SHARE_PERMISSIONS;
  }

  if (cameraEnabled && !isAudioOnlyMode(rtcMode)) {
    return RTC_VIDEO_ROOM_PERMISSIONS;
  }

  return RTC_AUDIO_ROOM_PERMISSIONS;
}

export function parseRtcAccessToken(accessToken) {
  return parseJwtPayload(accessToken);
}

function parseJwtPayload(accessToken) {
  const [, encodedPayload] = String(accessToken ?? "").split(".");

  if (!encodedPayload) {
    throw new Error("RTC access token must be a JWT");
  }

  try {
    return JSON.parse(decodeBase64Url(encodedPayload));
  } catch {
    throw new Error("RTC access token payload is invalid");
  }
}

function decodeBase64Url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), "=");
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));

  return new TextDecoder().decode(bytes);
}

function validateRtcProjectCredentials({ expectedAppId, expectedAppKey, tokenInfo }) {
  const tokenAppId = tokenInfo?.appId ?? tokenInfo?.app_id;
  const tokenAppKey = tokenInfo?.appKey ?? tokenInfo?.app_key;

  if (expectedAppId && tokenAppId && tokenAppId !== expectedAppId) {
    throw new Error("RTC access token app_id does not match the initialized App ID");
  }

  if (expectedAppKey && tokenAppKey && tokenAppKey !== expectedAppKey) {
    throw new Error("RTC access token app_key does not match the initialized App Key");
  }
}

function getTokenRtcMode(tokenInfo) {
  return normalizeRtcMode(tokenInfo?.rtcMode ?? tokenInfo?.rtc_mode);
}

function getTokenPermissions(tokenInfo) {
  const permissions = tokenInfo?.permissions;

  if (!Array.isArray(permissions)) {
    return [];
  }

  return permissions.map((value) => String(value).toLowerCase());
}

function isAudioOnlyMode(rtcMode) {
  const normalized = normalizeRtcMode(rtcMode);
  return normalized === "voice"
    || normalized === "voice_call"
    || normalized === "one_to_one_voice"
    || normalized === "one_to_one_voice_call"
    || normalized === "group_voice"
    || normalized === "youtube"
    || normalized === "youtube_room";
}

function isYoutubeMode(rtcMode) {
  const normalized = normalizeRtcMode(rtcMode);
  return normalized === "youtube" || normalized === "youtube_room";
}

function isLiveMode(rtcMode) {
  const normalized = normalizeRtcMode(rtcMode);
  return normalized === "solo_live"
    || normalized === "solo_video_live"
    || normalized === "live_pk"
    || normalized === "live_video_pk";
}

function isScreenShareMode(rtcMode) {
  const normalized = normalizeRtcMode(rtcMode);
  return normalized === "screen_share" || normalized === "screen";
}

function normalizeRtcMode(rtcMode) {
  const normalized = String(rtcMode ?? "").trim().toLowerCase().replace(/-/g, "_");

  if (!normalized) return "video";
  if (
    normalized === "audio" ||
    normalized === "audio_room" ||
    normalized === "normal_audio" ||
    normalized === "normal_audio_room" ||
    normalized === "voice_room" ||
    normalized === "music" ||
    normalized === "music_room"
  ) {
    return "voice";
  }
  if (
    normalized === "one_to_one_audio" ||
    normalized === "one_to_one_audio_room" ||
    normalized === "one_to_one_voice_room"
  ) {
    return "voice_call";
  }
  if (
    normalized === "one_to_one_video" ||
    normalized === "one_to_one_video_call" ||
    normalized === "one_to_one_video_room"
  ) {
    return "video_call";
  }
  if (
    normalized === "group_audio" ||
    normalized === "group_audio_room" ||
    normalized === "group_voice_room" ||
    normalized === "group_voice_chat"
  ) {
    return "group_voice";
  }
  if (
    normalized === "group_video_room" ||
    normalized === "group_video_chat"
  ) {
    return "group_video";
  }
  if (
    normalized === "youtube_room" ||
    normalized === "youtube_audio" ||
    normalized === "youtube_audio_room" ||
    normalized === "youtube_music" ||
    normalized === "youtube_music_room" ||
    normalized === "youtube_voice" ||
    normalized === "youtube_voice_room" ||
    normalized === "voice_youtube_room" ||
    normalized === "voice_room_with_youtube" ||
    normalized === "youtube_watch_party" ||
    normalized === "shared_youtube_voice_room"
  ) {
    return "youtube";
  }
  if (normalized === "pk_live" || normalized === "live_video_pk") {
    return "live_pk";
  }
  if (normalized === "solo_live") {
    return "solo_video_live";
  }

  return normalized;
}

export function createDefaultVideoEffects() {
  return {
    preset: "none",
    filter: "none",
    aiFilter: "none",
    sticker: "",
    effectPackId: "",
    filterIntensity: 100,
    stickerIntensity: 100,
    faceDetectEnabled: false,
    faceLandmarksEnabled: false,
    faceContourEnabled: false,
    beautyEnabled: false,
    beautyLevel: 0,
    smoothingLevel: 0,
    whiteningLevel: 0,
    eyeLevel: 0,
    faceSlimLevel: 0,
    makeupIntensity: 100,
    faceDetection: {},
    makeup: {},
  };
}

export function createNaturalBeautyEffects() {
  return {
    ...createDefaultVideoEffects(),
    preset: "natural",
    filter: "soft",
    aiFilter: "portrait",
    faceDetectEnabled: true,
    faceLandmarksEnabled: true,
    beautyEnabled: true,
    beautyLevel: 65,
    smoothingLevel: 55,
    whiteningLevel: 35,
    eyeLevel: 20,
    faceSlimLevel: 20,
  };
}

export function createGlamBeautyEffects() {
  return {
    ...createNaturalBeautyEffects(),
    preset: "glam",
    filter: "glow",
    beautyLevel: 75,
    smoothingLevel: 65,
    whiteningLevel: 45,
    eyeLevel: 35,
    faceSlimLevel: 30,
    makeupIntensity: 85,
    makeup: {
      lipstick: "rose",
      blush: "peach",
      eyeliner: "soft",
      eyeshadow: "champagne",
      contour: "soft",
    },
  };
}

export function createCuteBeautyEffects({ sticker = "cat_ears" } = {}) {
  return {
    ...createNaturalBeautyEffects(),
    preset: "cute",
    filter: "pink",
    aiFilter: "anime_soft",
    sticker,
    stickerIntensity: 100,
    beautyLevel: 70,
    smoothingLevel: 60,
    whiteningLevel: 40,
    eyeLevel: 35,
    faceSlimLevel: 25,
    makeup: {
      blush: "pink",
      lipstick: "tint",
    },
  };
}

export function createStageBeautyEffects() {
  return {
    ...createGlamBeautyEffects(),
    preset: "stage",
    filter: "vivid",
    aiFilter: "spotlight",
    effectPackId: "live_stage",
    filterIntensity: 90,
    makeupIntensity: 90,
    makeup: {
      lipstick: "berry",
      blush: "rose",
      eyeliner: "soft",
      eyeshadow: "champagne",
      contour: "soft",
    },
  };
}

export function createBeautyMakeup({
  lipstick = "",
  blush = "",
  eyeliner = "",
  eyeshadow = "",
  eyebrow = "",
  contour = "",
  intensity = 100,
} = {}) {
  return {
    lipstick,
    blush,
    eyeliner,
    eyeshadow,
    eyebrow,
    contour,
    intensity: clampEffectLevel(intensity),
  };
}

export function createVideoEffectPreset(preset = "natural") {
  const normalized = normalizeVideoEffectPreset(preset);

  if (normalized === "none") {
    return createDefaultVideoEffects();
  }

  if (normalized === "glam") {
    return createGlamBeautyEffects();
  }

  if (normalized === "cute") {
    return createCuteBeautyEffects();
  }

  if (normalized === "stage") {
    return createStageBeautyEffects();
  }

  if (normalized === "sticker") {
    return {
      ...createNaturalBeautyEffects(),
      preset: "sticker",
      sticker: "crown",
      stickerIntensity: 100,
    };
  }

  return createNaturalBeautyEffects();
}

export const RTC_VIDEO_EFFECT_CATALOG = Object.freeze({
  filters: Object.freeze([
    { id: "none", name: "None", category: "basic" },
    { id: "soft", name: "Soft", category: "beauty" },
    { id: "glow", name: "Glow", category: "beauty" },
    { id: "pink", name: "Pink", category: "beauty" },
    { id: "vivid", name: "Vivid", category: "live" },
    { id: "mono", name: "Mono", category: "classic" },
  ]),
  aiFilters: Object.freeze([
    { id: "none", name: "None", category: "basic" },
    { id: "portrait", name: "Portrait", category: "beauty" },
    { id: "anime_soft", name: "Anime Soft", category: "ai" },
    { id: "spotlight", name: "Spotlight", category: "live" },
    { id: "cinematic", name: "Cinematic", category: "ai" },
  ]),
  stickers: Object.freeze([
    { id: "", name: "None", category: "basic" },
    { id: "crown", name: "Crown", category: "live" },
    { id: "cat_ears", name: "Cat Ears", category: "cute" },
    { id: "heart_glasses", name: "Heart Glasses", category: "cute" },
    { id: "party_hat", name: "Party Hat", category: "live" },
  ]),
  beautyControls: Object.freeze([
    { id: "beautyLevel", name: "Beauty", category: "retouch" },
    { id: "smoothingLevel", name: "Smooth", category: "retouch" },
    { id: "whiteningLevel", name: "Whiten", category: "retouch" },
    { id: "eyeLevel", name: "Eyes", category: "reshape" },
    { id: "faceSlimLevel", name: "Slim Face", category: "reshape" },
  ]),
  makeup: Object.freeze([
    { id: "lipstick", name: "Lipstick", category: "makeup" },
    { id: "blush", name: "Blush", category: "makeup" },
    { id: "eyeliner", name: "Eyeliner", category: "makeup" },
    { id: "eyeshadow", name: "Eyeshadow", category: "makeup" },
    { id: "eyebrow", name: "Eyebrow", category: "makeup" },
    { id: "contour", name: "Contour", category: "makeup" },
  ]),
  presets: Object.freeze([
    { id: "none", name: "None", effects: createDefaultVideoEffects() },
    { id: "natural", name: "Natural", effects: createNaturalBeautyEffects() },
    { id: "glam", name: "Glam", effects: createGlamBeautyEffects() },
    { id: "cute", name: "Cute", effects: createCuteBeautyEffects() },
    { id: "stage", name: "Stage", effects: createStageBeautyEffects() },
    { id: "sticker", name: "Sticker", effects: createVideoEffectPreset("sticker") },
  ]),
});

function normalizeVideoEffects(effects = {}) {
  const normalized = {};

  if ("preset" in effects) {
    normalized.preset = normalizeVideoEffectPreset(effects.preset);
  }

  if ("filter" in effects) {
    normalized.filter = effects.filter || "none";
  }

  if ("aiFilter" in effects || "ai_filter" in effects) {
    normalized.aiFilter = effects.aiFilter || effects.ai_filter || "none";
  }

  if ("sticker" in effects) {
    normalized.sticker = effects.sticker ?? "";
  }

  if ("effectPackId" in effects || "effect_pack_id" in effects) {
    normalized.effectPackId = effects.effectPackId || effects.effect_pack_id || "";
  }

  if ("faceDetectEnabled" in effects || "face_detect_enabled" in effects) {
    normalized.faceDetectEnabled = Boolean(
      effects.faceDetectEnabled ?? effects.face_detect_enabled,
    );
  }

  if ("faceLandmarksEnabled" in effects || "face_landmarks_enabled" in effects) {
    normalized.faceLandmarksEnabled = Boolean(
      effects.faceLandmarksEnabled ?? effects.face_landmarks_enabled,
    );
  }

  if ("faceContourEnabled" in effects || "face_contour_enabled" in effects) {
    normalized.faceContourEnabled = Boolean(
      effects.faceContourEnabled ?? effects.face_contour_enabled,
    );
  }

  if ("beautyEnabled" in effects || "beauty_enabled" in effects) {
    normalized.beautyEnabled = Boolean(effects.beautyEnabled ?? effects.beauty_enabled);
  }

  [
    "beautyLevel",
    "smoothingLevel",
    "whiteningLevel",
    "eyeLevel",
    "faceSlimLevel",
    "filterIntensity",
    "stickerIntensity",
    "makeupIntensity",
  ].forEach((key) => {
    const snakeKey = key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
    const value = effects[key] ?? effects[snakeKey];

    if (value !== undefined) {
      normalized[key] = clampEffectLevel(value);
    }
  });

  if ("faceDetection" in effects || "face_detection" in effects) {
    const options = effects.faceDetection ?? effects.face_detection;
    normalized.faceDetection = isPlainObject(options) ? { ...options } : {};
  }

  if ("makeup" in effects) {
    normalized.makeup = isPlainObject(effects.makeup) ? { ...effects.makeup } : {};
  }

  return normalized;
}

function normalizeVideoEffectPreset(preset = "none") {
  const normalized = String(preset).trim().toLowerCase().replace(/-/g, "_");

  if (["natural", "soft", "beauty"].includes(normalized)) {
    return "natural";
  }

  if (["glam", "makeup"].includes(normalized)) {
    return "glam";
  }

  if (["cute", "sticker_cute"].includes(normalized)) {
    return "cute";
  }

  if (["stage", "live", "idol"].includes(normalized)) {
    return "stage";
  }

  if (["sticker", "ar"].includes(normalized)) {
    return "sticker";
  }

  if (["clear", "off", "none"].includes(normalized)) {
    return "none";
  }

  return "natural";
}

function createDefaultVoiceEffects() {
  return createVoiceEffectPreset("none");
}

function createVoiceEffectPreset(preset = "none") {
  const normalized = normalizeVoicePreset(preset);
  const base = {
    preset: normalized,
    enabled: normalized !== "none",
    pitchSemitones: 0,
    formantShift: 0,
    robotLevel: 0,
    echoLevel: 0,
    reverbLevel: 0,
  };

  if (normalized === "deep") {
    return { ...base, pitchSemitones: -5, formantShift: -0.35 };
  }

  if (normalized === "chipmunk") {
    return { ...base, pitchSemitones: 5, formantShift: 0.35 };
  }

  if (normalized === "robot") {
    return { ...base, robotLevel: 85 };
  }

  if (normalized === "echo") {
    return { ...base, echoLevel: 55, reverbLevel: 35 };
  }

  if (normalized === "broadcast") {
    return { ...base, pitchSemitones: -1, reverbLevel: 18 };
  }

  return { ...base, enabled: false };
}

function normalizeVoiceEffects(effects = {}) {
  const preset = normalizeVoicePreset(effects.preset);
  const defaults = createVoiceEffectPreset(preset);

  return {
    preset,
    enabled: Boolean(effects.enabled ?? defaults.enabled) && preset !== "none",
    pitchSemitones: clampNumber(
      effects.pitchSemitones ?? effects.pitch_semitones ?? defaults.pitchSemitones,
      -12,
      12,
    ),
    formantShift: clampNumber(
      effects.formantShift ?? effects.formant_shift ?? defaults.formantShift,
      -1,
      1,
    ),
    robotLevel: clampEffectLevel(effects.robotLevel ?? effects.robot_level ?? defaults.robotLevel),
    echoLevel: clampEffectLevel(effects.echoLevel ?? effects.echo_level ?? defaults.echoLevel),
    reverbLevel: clampEffectLevel(effects.reverbLevel ?? effects.reverb_level ?? defaults.reverbLevel),
  };
}

function normalizeVoicePreset(value) {
  const preset = String(value ?? "none").trim().toLowerCase();

  if (preset === "deep" || preset === "male" || preset === "low") return "deep";
  if (preset === "chipmunk" || preset === "child" || preset === "high") return "chipmunk";
  if (preset === "robot" || preset === "robotic") return "robot";
  if (preset === "echo" || preset === "reverb") return "echo";
  if (preset === "broadcast" || preset === "studio" || preset === "radio") return "broadcast";
  return "none";
}

function clampEffectLevel(value) {
  const numericValue = Number(value);

  if (!Number.isFinite(numericValue)) {
    return 0;
  }

  return Math.max(0, Math.min(100, Math.round(numericValue)));
}

function clampNumber(value, min, max) {
  const numericValue = Number(value);

  if (!Number.isFinite(numericValue)) {
    return min;
  }

  return Math.max(min, Math.min(max, numericValue));
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

function getAudioProcessingEnabled(mediaConstraints) {
  if (mediaConstraints?.audio && typeof mediaConstraints.audio === "object") {
    return mediaConstraints.audio.noiseSuppression !== false;
  }

  return mediaConstraints?.audio !== false;
}

function withNoiseCancellation(mediaConstraints, enabled) {
  const nextConstraints = {
    ...mediaConstraints,
  };

  if (nextConstraints.audio !== false) {
    const audioConstraints =
      nextConstraints.audio && typeof nextConstraints.audio === "object"
        ? nextConstraints.audio
        : {};

    nextConstraints.audio = {
      ...audioConstraints,
      noiseSuppression: enabled,
      echoCancellation: true,
      autoGainControl: true,
    };
  }

  return nextConstraints;
}

function getErrorMessage(error) {
  return error instanceof Error ? error.message : "Something went wrong";
}

function getEventMessage(event, fallback) {
  return event?.message ?? event?.error ?? fallback;
}
