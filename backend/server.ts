import express, { type NextFunction, type Request, type Response } from "express";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "fs";
import http from "http";
import jwt, { type JwtPayload } from "jsonwebtoken";
import path from "path";
import { createHash, randomUUID, timingSafeEqual } from "crypto";
import { Server, type Socket } from "socket.io";
import {
  DASHBOARD_ADMIN_SESSION_TTL_MS,
  DEFAULT_BILLING_PACKAGE_ID,
  DEFAULT_BILLING_PACKAGES,
  DEFAULT_CLIENT_APP_ID,
  DEFAULT_DASHBOARD_ADMIN_EMAIL,
  DEFAULT_DASHBOARD_ADMIN_PASSWORD,
  DEFAULT_ROOM_CAPACITY,
  HOST,
  PORT,
  RTC_ADMIN_KEY,
  RTC_API_KEY,
  RTC_APP_KEY,
  RTC_BILLING_RATE_PER_MINUTE,
  RTC_ICE_SERVERS,
  RTC_PLATFORM_STORE_FILE,
  RTC_TEST000_APP_ID,
  RTC_TEST000_APP_KEY,
  RTC_TEST000_APP_SECRET,
  RTC_TOKEN_EXPIRES_IN,
  RTC_TOKEN_ISSUER,
  RTC_TOKEN_SECRET,
} from "./src/config";
import { findExistingPath } from "./src/files";
import {
  normalizeServiceStatus,
  readBoolean,
  readPermissions,
  readPositiveNumber,
  readRecord,
  readString,
  readStringArray,
} from "./src/requestReaders";
import { registerHttpRoutes } from "./src/httpRoutes";
import { registerRootRoute } from "./src/rootRoute";
import { registerSdkDownloadRoutes } from "./src/sdkDownloads";
import { registerSocketHandlers } from "./src/socketHandlers";
import type {
  BillingPackage,
  ChatMessageKind,
  ChatMessageRecord,
  ChatMessageReplyPreview,
  ClientApp,
  ClientAuthedRequest,
  DashboardAdminProfile,
  DashboardAdminSession,
  DashboardAdminUserRecord,
  DashboardDeveloperRecord,
  DashboardRecord,
  ExternalUser,
  GiftRecord,
  LivePkState,
  ManualMinuteAdjustment,
  ParticipantState,
  PersistentPlatformStore,
  RoomAnnouncement,
  RoomHistoryRecord,
  RoomRecord,
  RtcAccessToken,
  RtcPermission,
  SecurityIncident,
  SessionRecord,
  StoredApiKey,
  StoredRtcToken,
  UserBlockRecord,
  VideoEffectState,
  VoiceEffectState,
  YoutubeRoomState,
} from "./src/types";

const app = express();
app.use(express.json());

const billingPackages: BillingPackage[] = DEFAULT_BILLING_PACKAGES.map((billingPackage) => ({ ...billingPackage }));

const clientApps = new Map<string, ClientApp>();
const apiKeysBySecret = new Map<string, StoredApiKey>();
const users = new Map<string, ExternalUser>();
const rooms = new Map<string, RoomRecord>();
const sessions = new Map<string, SessionRecord>();
const manualMinuteAdjustments: ManualMinuteAdjustment[] = [];
const dashboardDevelopers = new Map<string, DashboardDeveloperRecord>();
const dashboardAdminUsers = new Map<string, DashboardAdminUserRecord>();
const dashboardRecords = new Map<string, DashboardRecord>();
const dashboardAdminSessions = new Map<string, DashboardAdminSession>();
const activeSessionByUserRoom = new Map<string, string>();
const roomParticipants = new Map<string, Map<string, ParticipantState>>();
const youtubeRoomStates = new Map<string, YoutubeRoomState>();
const livePkStates = new Map<string, LivePkState>();
const roomMessages = new Map<string, ChatMessageRecord[]>();
const roomGifts = new Map<string, GiftRecord[]>();
const roomKickHistory = new Map<string, RoomHistoryRecord[]>();
const roomChatBanHistory = new Map<string, RoomHistoryRecord[]>();
const userBlockHistory = new Map<string, UserBlockRecord[]>();
const roomLikeUsers = new Map<string, Set<string>>();
const securityIncidents: SecurityIncident[] = [];
let dashboardAdminProfile: DashboardAdminProfile | null = null;

/**
 * IMPORTANT:
 * This stores generated access tokens in backend memory.
 * For production, replace this Map with a real DB table.
 *
 * token string -> token record
 */
const issuedRtcTokens = new Map<string, StoredRtcToken>();

let nextRoomId = 1;

loadPersistentPlatformStore();
bootstrapDashboardAdminProfile();
bootstrapDefaultClientApp();
bootstrapConfiguredClientApp();

const webDistDir = findExistingPath([
  path.resolve(process.cwd(), "../web/dist"),
  path.resolve(process.cwd(), "web/dist"),
  path.resolve(__dirname, "../web/dist"),
  path.resolve(__dirname, "../../web/dist"),
]);
const webIndexFile = webDistDir ? path.join(webDistDir, "index.html") : "";
const cloudPlatformDir = findExistingPath([
  path.resolve(process.cwd(), "../rtc-cloud-platform"),
  path.resolve(process.cwd(), "rtc-cloud-platform"),
  path.resolve(__dirname, "../rtc-cloud-platform"),
  path.resolve(__dirname, "../../rtc-cloud-platform"),
]);
const cloudPlatformIndexFile = cloudPlatformDir ? path.join(cloudPlatformDir, "index.html") : "";
const cloudPlatformDashboardFile = cloudPlatformDir ? path.join(cloudPlatformDir, "super-admin-dashboard.html") : "";

app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");

  if (req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }

  next();
});

app.use((req, _res, next) => {
  if (req.url === "/api") {
    req.url = "/";
  } else if (req.url.startsWith("/api/")) {
    req.url = req.url.slice("/api".length);
  }

  next();
});

if (webDistDir) {
  app.use(express.static(webDistDir));
}

if (cloudPlatformDir) {
  app.use("/cloud", express.static(cloudPlatformDir));
  app.use("/rtc-cloud-platform", express.static(cloudPlatformDir));
  app.get("/admin-dashboard", (_req, res) => {
    res.sendFile(existsSync(cloudPlatformDashboardFile) ? cloudPlatformDashboardFile : cloudPlatformIndexFile);
  });
}

registerSdkDownloadRoutes(app, { requireAdminAuth });
registerRootRoute(app, { port: PORT, webIndexFile });

app.get("/health", (_req, res) => {
  cleanupExpiredTokens();

  res.json({
    status: "ok",
    clientApps: clientApps.size,
    activeApiKeys: Array.from(apiKeysBySecret.values()).filter((apiKey) => !apiKey.revokedAt).length,
    rooms: rooms.size,
    users: users.size,
    issuedTokens: issuedRtcTokens.size,
    activeTokens: Array.from(issuedRtcTokens.values()).filter((token) => isStoredTokenActive(token)).length,
    activeSessions: Array.from(sessions.values()).filter((session) => !session.endedAt).length,
    usedRtcMinutes: roundNumber(
      Array.from(sessions.values()).reduce(
        (totalSeconds, session) => totalSeconds + getSessionDurationSeconds(session),
        0,
      ) / 60,
    ),
    billableRtcMinutes: Array.from(sessions.values()).reduce(
      (totalMinutes, session) => totalMinutes + getSessionBillableMinutes(session),
      0,
    ),
    connectedParticipants: Array.from(roomParticipants.values()).reduce(
      (count, participants) => count + participants.size,
      0,
    ),
  });
});

app.get("/rtc/ice-servers", (_req, res) => {
  res.json({
    iceServers: RTC_ICE_SERVERS,
    ice_servers: RTC_ICE_SERVERS,
  });
});

app.post("/admin/session", (req, res) => {
  const email = normalizeDashboardAdminEmail(
    req.body?.email ?? req.body?.adminEmail ?? req.body?.admin_email ?? req.body?.gmail,
  );
  const password = readString(req.body?.password ?? req.body?.adminPassword ?? req.body?.admin_password);

  if (!email || !password || !verifyDashboardAdminCredentials(email, password)) {
    res.status(401).json({ error: "Invalid admin email or password" });
    return;
  }

  const session = createDashboardAdminSession(getDashboardAdminProfile().email);

  res.json({
    admin: serializeDashboardAdminProfile(getDashboardAdminProfile()),
    token: session.token,
    expiresAt: session.expiresAt,
    expires_at: session.expiresAt,
  });
});

app.get("/admin/profile", requireAdminAuth, (_req, res) => {
  res.json({
    admin: serializeDashboardAdminProfile(getDashboardAdminProfile()),
  });
});

app.patch("/admin/profile", requireAdminAuth, (req, res) => {
  const profile = getDashboardAdminProfile();
  const currentPassword = readString(
    req.body?.currentPassword ?? req.body?.current_password ?? req.body?.oldPassword ?? req.body?.old_password,
  );
  const requestedEmail = normalizeDashboardAdminEmail(req.body?.email ?? req.body?.adminEmail ?? req.body?.admin_email);
  const requestedPassword = readString(
    req.body?.password ?? req.body?.newPassword ?? req.body?.new_password,
  );

  if (!currentPassword) {
    res.status(400).json({ error: "Current admin password is required" });
    return;
  }

  if (!verifyDashboardAdminPassword(currentPassword, profile)) {
    res.status(401).json({ error: "Current admin password is incorrect" });
    return;
  }

  if (requestedEmail && !isValidDashboardAdminEmail(requestedEmail)) {
    res.status(400).json({ error: "Enter a valid admin email address" });
    return;
  }

  if (requestedPassword && requestedPassword.length < 6) {
    res.status(400).json({ error: "New admin password must be at least 6 characters" });
    return;
  }

  const updatedProfile: DashboardAdminProfile = {
    ...profile,
    email: requestedEmail || profile.email,
    updatedAt: new Date().toISOString(),
  };

  if (requestedPassword) {
    updatedProfile.passwordSalt = createDashboardAdminPasswordSalt();
    updatedProfile.passwordHash = hashDashboardAdminPassword(requestedPassword, updatedProfile.passwordSalt);
  }

  dashboardAdminProfile = updatedProfile;
  dashboardAdminSessions.clear();
  const session = createDashboardAdminSession(updatedProfile.email);
  savePersistentPlatformStore();

  res.json({
    admin: serializeDashboardAdminProfile(updatedProfile),
    token: session.token,
    expiresAt: session.expiresAt,
    expires_at: session.expiresAt,
  });
});

registerHttpRoutes(app, {
  apiKeysBySecret,
  billingPackages,
  clientApps,
  cleanupExpiredTokens,
  createApiKey,
  createClientApp,
  createManualMinuteAdjustment,
  createUniqueAppId,
  createUniqueCompanyId,
  dashboardAdminUsers,
  dashboardDevelopers,
  dashboardRecords,
  defaultEnabledFeatures,
  defaultPermissionsForRtcMode,
  defaultSecuritySettings,
  defaultUsageLimits,
  deleteBillingPackage,
  deleteClientApp,
  endSession,
  ensureExternalUser,
  ensureRoom,
  ensureRoomForRtcMode,
  findApiKeyById,
  getBearerToken,
  getBillingPackage,
  getClientApp,
  getClientAppCompanyId,
  getCompanyApps,
  getCompanyBillingSummary,
  getDefaultRoomCapacityForMode,
  getExistingCompanyBillingPackageId,
  getKnownCompanyIds,
  getParticipants,
  getPrimaryAppSecret,
  getPublicBaseUrl,
  getRoomState,
  getSessionBillableMinutes,
  getSessionDurationSeconds,
  isAudioOnlyRtcMode,
  isClientAppActive,
  isOneToOneVideoMode,
  isOneToOneVoiceMode,
  isStoredTokenActive,
  issueToken,
  issuedRtcTokens,
  inferPlatforms,
  nextRoomId,
  normalizeBillingPackageId,
  normalizeRtcMode,
  readAnnouncement,
  readBillingPackageRequest,
  readDashboardAdminUserRequest,
  readDashboardDeveloperRequest,
  readDashboardRecordRequest,
  readVoiceEffectState,
  requireAdminAuth,
  requireClientAuth,
  roomParticipants,
  rooms,
  savePersistentPlatformStore,
  scopedKey,
  securityIncidents,
  serializeApiKey,
  serializeBillingPackage,
  serializeClientApp,
  serializeDashboardAdminUser,
  serializeDashboardDeveloper,
  serializeDashboardRecord,
  serializeManualMinuteAdjustment,
  serializeRoom,
  serializeStoredToken,
  sessions,
  slugify,
  startSession,
  updateCompanyBillingPackage,
  updateCompanyServiceStatus,
  upsertBillingPackage,
  users,
  verifyRtcToken,
});

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*",
  },
  allowEIO3: true,
});

registerSocketHandlers(io, {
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
});

server.listen(PORT, HOST, () => {
  console.log(`RTC Server running on http://${HOST}:${PORT}`);
  console.log(`Open backend status at http://localhost:${PORT}`);
});

function loadPersistentPlatformStore() {
  if (!existsSync(RTC_PLATFORM_STORE_FILE)) {
    return;
  }

  try {
    const rawStore = readRecord(JSON.parse(readFileSync(RTC_PLATFORM_STORE_FILE, "utf8")));
    const loadedAt = new Date().toISOString();

    if (!rawStore) {
      return;
    }

    const storedApps = Array.isArray(rawStore.clientApps) ? rawStore.clientApps : [];
    const storedApiKeys = Array.isArray(rawStore.apiKeys) ? rawStore.apiKeys : [];
    const storedSessions = Array.isArray(rawStore.sessions) ? rawStore.sessions : [];
    const storedBillingPackages = Array.isArray(rawStore.billingPackages) ? rawStore.billingPackages : [];
    const storedMinuteAdjustments = Array.isArray(rawStore.manualMinuteAdjustments)
      ? rawStore.manualMinuteAdjustments
      : [];
    const storedDashboardDevelopers = Array.isArray(rawStore.dashboardDevelopers)
      ? rawStore.dashboardDevelopers
      : [];
    const storedDashboardAdminUsers = Array.isArray(rawStore.dashboardAdminUsers)
      ? rawStore.dashboardAdminUsers
      : [];
    const storedDashboardRecords = Array.isArray(rawStore.dashboardRecords)
      ? rawStore.dashboardRecords
      : [];
    const storedDashboardAdminProfile = readRecord(rawStore.dashboardAdminProfile) as DashboardAdminProfile | null;

    for (const rawApp of storedApps) {
      const app = readRecord(rawApp) as ClientApp | null;

      if (app?.id && app?.appKey) {
        clientApps.set(app.id, app);
      }
    }

    for (const rawApiKey of storedApiKeys) {
      const apiKey = readRecord(rawApiKey) as StoredApiKey | null;

      if (apiKey?.secret && apiKey?.appId) {
        apiKeysBySecret.set(apiKey.secret, apiKey);
      }
    }

    for (const rawSession of storedSessions) {
      const session = readRecord(rawSession) as SessionRecord | null;

      if (session?.id && session?.appId && session?.roomId && session?.userId) {
        sessions.set(session.id, {
          ...session,
          endedAt: session.endedAt ?? loadedAt,
        });
      }
    }

    for (const rawAdjustment of storedMinuteAdjustments) {
      const adjustment = readRecord(rawAdjustment) as ManualMinuteAdjustment | null;

      if (adjustment?.id && adjustment?.companyId && adjustment.minutes > 0) {
        manualMinuteAdjustments.push({
          ...adjustment,
          note: adjustment.note ?? "",
          createdBy: adjustment.createdBy ?? "admin",
        });
      }
    }

    for (const rawBillingPackage of storedBillingPackages) {
      const billingPackage = readBillingPackageRecord(rawBillingPackage);

      if (billingPackage) {
        upsertBillingPackage(billingPackage, { persist: false });
      }
    }

    for (const rawDeveloper of storedDashboardDevelopers) {
      const developer = readDashboardDeveloperRecord(rawDeveloper);

      if (developer) {
        dashboardDevelopers.set(developer.id, developer);
      }
    }

    for (const rawAdminUser of storedDashboardAdminUsers) {
      const adminUser = readDashboardAdminUserRecord(rawAdminUser);

      if (adminUser) {
        dashboardAdminUsers.set(adminUser.id, adminUser);
      }
    }

    for (const rawDashboardRecord of storedDashboardRecords) {
      const dashboardRecord = readDashboardRecord(rawDashboardRecord);

      if (dashboardRecord) {
        dashboardRecords.set(dashboardRecord.id, dashboardRecord);
      }
    }

    if (isDashboardAdminProfile(storedDashboardAdminProfile)) {
      dashboardAdminProfile = {
        ...storedDashboardAdminProfile,
        email: normalizeDashboardAdminEmail(storedDashboardAdminProfile.email),
      };
    }
  } catch (error) {
    console.warn(
      `Unable to load RTC platform store at ${RTC_PLATFORM_STORE_FILE}:`,
      error instanceof Error ? error.message : error,
    );
  }
}

function savePersistentPlatformStore() {
  const store: PersistentPlatformStore = {
    version: 1,
    savedAt: new Date().toISOString(),
    clientApps: Array.from(clientApps.values()),
    apiKeys: Array.from(apiKeysBySecret.values()),
    sessions: Array.from(sessions.values()),
    billingPackages,
    manualMinuteAdjustments,
    dashboardDevelopers: Array.from(dashboardDevelopers.values()),
    dashboardAdminUsers: Array.from(dashboardAdminUsers.values()),
    dashboardRecords: Array.from(dashboardRecords.values()),
    ...(dashboardAdminProfile ? { dashboardAdminProfile } : {}),
  };

  try {
    mkdirSync(path.dirname(RTC_PLATFORM_STORE_FILE), { recursive: true });
    const temporaryStoreFile = `${RTC_PLATFORM_STORE_FILE}.tmp`;
    writeFileSync(temporaryStoreFile, JSON.stringify(store, null, 2));
    renameSync(temporaryStoreFile, RTC_PLATFORM_STORE_FILE);
  } catch (error) {
    console.warn(
      `Unable to save RTC platform store at ${RTC_PLATFORM_STORE_FILE}:`,
      error instanceof Error ? error.message : error,
    );
  }
}

function bootstrapDashboardAdminProfile() {
  if (dashboardAdminProfile) {
    return;
  }

  dashboardAdminProfile = createDashboardAdminProfile({
    email: DEFAULT_DASHBOARD_ADMIN_EMAIL,
    password: DEFAULT_DASHBOARD_ADMIN_PASSWORD,
  });
  savePersistentPlatformStore();
}

function getDashboardAdminProfile() {
  if (!dashboardAdminProfile) {
    bootstrapDashboardAdminProfile();
  }

  return dashboardAdminProfile!;
}

function createDashboardAdminProfile({ email, password }: { email: string; password: string }) {
  const passwordSalt = createDashboardAdminPasswordSalt();

  return {
    email: normalizeDashboardAdminEmail(email) || "admin@gmail.com",
    passwordSalt,
    passwordHash: hashDashboardAdminPassword(password, passwordSalt),
    updatedAt: new Date().toISOString(),
  };
}

function isDashboardAdminProfile(value: DashboardAdminProfile | null): value is DashboardAdminProfile {
  return Boolean(
    value?.email &&
    value?.passwordSalt &&
    value?.passwordHash &&
    isValidDashboardAdminEmail(value.email),
  );
}

function normalizeDashboardAdminEmail(value: unknown) {
  return readString(value).toLowerCase();
}

function isValidDashboardAdminEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidEmailAddress(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function verifyDashboardAdminCredentials(email: string, password: string) {
  const profile = getDashboardAdminProfile();

  if (normalizeDashboardAdminEmail(email) !== profile.email) {
    return false;
  }

  return verifyDashboardAdminPassword(password, profile);
}

function verifyDashboardAdminPassword(password: string, profile: DashboardAdminProfile) {
  return timingSafeStringEqual(
    hashDashboardAdminPassword(password, profile.passwordSalt),
    profile.passwordHash,
  );
}

function hashDashboardAdminPassword(password: string, salt: string) {
  return createHash("sha256").update(`${salt}:${password}`).digest("hex");
}

function createDashboardAdminPasswordSalt() {
  return randomUUID().replace(/-/g, "");
}

function createDashboardAdminSession(email: string) {
  cleanupDashboardAdminSessions();

  const createdAtDate = new Date();
  const session: DashboardAdminSession = {
    token: `rtc_admin_session_${randomUUID().replace(/-/g, "")}${randomUUID().replace(/-/g, "")}`,
    email,
    createdAt: createdAtDate.toISOString(),
    expiresAt: new Date(createdAtDate.getTime() + DASHBOARD_ADMIN_SESSION_TTL_MS).toISOString(),
  };

  dashboardAdminSessions.set(session.token, session);
  return session;
}

function getDashboardAdminSession(token: string) {
  const session = dashboardAdminSessions.get(token);

  if (!session) {
    return null;
  }

  if (Date.parse(session.expiresAt) <= Date.now()) {
    dashboardAdminSessions.delete(token);
    return null;
  }

  return session;
}

function cleanupDashboardAdminSessions() {
  const now = Date.now();

  for (const [token, session] of dashboardAdminSessions.entries()) {
    if (Date.parse(session.expiresAt) <= now) {
      dashboardAdminSessions.delete(token);
    }
  }
}

function serializeDashboardAdminProfile(profile: DashboardAdminProfile) {
  return {
    email: profile.email,
    updatedAt: profile.updatedAt,
    updated_at: profile.updatedAt,
  };
}

function timingSafeStringEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }

  return timingSafeEqual(leftBuffer, rightBuffer);
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction) {
  const token = getBearerToken(req.header("authorization"));

  if (!token) {
    res.status(401).json({
      error: "Valid admin session is required",
      hint: "Sign in from the admin dashboard or set Authorization: Bearer <RTC_ADMIN_KEY> for server tools.",
    });
    return;
  }

  if (token !== RTC_ADMIN_KEY && !getDashboardAdminSession(token)) {
    res.status(401).json({
      error: "Valid admin session is required",
      hint: "Sign in again from the admin dashboard.",
    });
    return;
  }

  next();
}

function requireClientAuth(req: Request, res: Response, next: NextFunction) {
  const token = getBearerToken(req.header("authorization"));
  const apiKey = token ? apiKeysBySecret.get(token) : undefined;

  if (!apiKey || apiKey.revokedAt) {
    res.status(401).json({
      error: "Valid RTC project App Secret is required",
      hint: "Set Authorization: Bearer <app_secret> on your backend only. Do not ship this secret in a mobile/web client.",
    });
    return;
  }

  const clientApp = clientApps.get(apiKey.appId);

  if (!clientApp) {
    res.status(401).json({
      error: "RTC project for this App Secret was not found",
    });
    return;
  }

  if (!isClientAppActive(clientApp)) {
    res.status(403).json({
      error: "RTC project service is disabled",
    });
    return;
  }

  apiKey.lastUsedAt = new Date().toISOString();
  (req as ClientAuthedRequest).clientApp = clientApp;
  (req as ClientAuthedRequest).clientApiKey = apiKey;
  next();
}

function getClientApp(req: Request) {
  return (req as ClientAuthedRequest).clientApp ?? clientApps.get(DEFAULT_CLIENT_APP_ID)!;
}

function bootstrapDefaultClientApp() {
  if (clientApps.has(DEFAULT_CLIENT_APP_ID)) {
    return;
  }

  createClientApp({
    id: DEFAULT_CLIENT_APP_ID,
    appKey: RTC_APP_KEY,
    name: "RTC Platform Client",
    companyId: "rtc-platform",
    companyName: "RTC Platform",
    billingPackageId: DEFAULT_BILLING_PACKAGE_ID,
    environment: "development",
    region: "global",
    platforms: ["web", "android", "ios"],
    enabledFeatures: defaultEnabledFeatures("voice_video_chat"),
    packageName: "local.dev",
    allowedOrigins: ["*"],
    usageLimits: defaultUsageLimits(),
    securitySettings: defaultSecuritySettings(),
    metadata: { environment: "development" },
    keyLabel: "Local development App Secret",
    apiKey: RTC_API_KEY,
  });
}

function bootstrapConfiguredClientApp() {
  const configuredAppId =
    readString(process.env.RTC_CLIENT_APP_ID) ||
    RTC_TEST000_APP_ID;
  const configuredAppKey =
    readString(process.env.RTC_CLIENT_APP_KEY) ||
    RTC_TEST000_APP_KEY;
  const configuredAppSecret =
    readString(process.env.RTC_CLIENT_APP_SECRET) ||
    RTC_TEST000_APP_SECRET;

  if (!configuredAppId && !configuredAppKey && !configuredAppSecret) {
    return;
  }

  if (!configuredAppId || !configuredAppKey || !configuredAppSecret) {
    console.warn(
      "Skipping configured RTC client app bootstrap: RTC_CLIENT_APP_ID, RTC_CLIENT_APP_KEY, and RTC_CLIENT_APP_SECRET are all required.",
    );
    return;
  }

  const existingApp = clientApps.get(configuredAppId);

  if (existingApp) {
    existingApp.appKey = configuredAppKey;
    existingApp.companyId =
      slugify(readString(process.env.RTC_CLIENT_COMPANY_ID) || readString(process.env.RTC_CLIENT_COMPANY_NAME) || existingApp.companyId || configuredAppId);
    existingApp.companyName =
      readString(process.env.RTC_CLIENT_COMPANY_NAME) || existingApp.companyName || existingApp.name;
    existingApp.billingPackageId =
      normalizeBillingPackageId(readString(process.env.RTC_CLIENT_BILLING_PACKAGE_ID) || existingApp.billingPackageId) ||
      DEFAULT_BILLING_PACKAGE_ID;
    existingApp.updatedAt = new Date().toISOString();

    if (!apiKeysBySecret.has(configuredAppSecret)) {
      createApiKey({
        appId: configuredAppId,
        label: readString(process.env.RTC_CLIENT_APP_SECRET_LABEL) || "Configured App Secret",
        secret: configuredAppSecret,
      });
    }

    savePersistentPlatformStore();
    return;
  }

  createClientApp({
    id: configuredAppId,
    appKey: configuredAppKey,
    name: readString(process.env.RTC_CLIENT_APP_NAME) || configuredAppId,
    companyId: slugify(readString(process.env.RTC_CLIENT_COMPANY_ID) || readString(process.env.RTC_CLIENT_COMPANY_NAME) || configuredAppId),
    companyName: readString(process.env.RTC_CLIENT_COMPANY_NAME) || readString(process.env.RTC_CLIENT_APP_NAME) || configuredAppId,
    billingPackageId:
      normalizeBillingPackageId(readString(process.env.RTC_CLIENT_BILLING_PACKAGE_ID)) ||
      DEFAULT_BILLING_PACKAGE_ID,
    environment: readString(process.env.RTC_CLIENT_APP_ENVIRONMENT) || "production",
    region: "global",
    platforms: ["android", "ios", "web"],
    enabledFeatures: defaultEnabledFeatures("voice_video_chat"),
    packageName: readString(process.env.RTC_CLIENT_APP_PACKAGE_NAME) || "com.example.hapi",
    bundleId: readString(process.env.RTC_CLIENT_APP_BUNDLE_ID),
    allowedOrigins: ["*"],
    usageLimits: defaultUsageLimits(),
    securitySettings: defaultSecuritySettings(),
    metadata: { source: "environment" },
    keyLabel: readString(process.env.RTC_CLIENT_APP_SECRET_LABEL) || "Configured App Secret",
    apiKey: configuredAppSecret,
  });
}

function createClientApp({
  id,
  appKey,
  name,
  companyId,
  companyName,
  billingPackageId = DEFAULT_BILLING_PACKAGE_ID,
  environment = "development",
  region = "global",
  platforms = ["android", "ios", "web"],
  enabledFeatures = defaultEnabledFeatures(),
  packageName,
  bundleId,
  webhookUrl,
  allowedOrigins = [],
  usageLimits = defaultUsageLimits(),
  securitySettings = defaultSecuritySettings(),
  metadata = {},
  keyLabel = "Default App Secret",
  apiKey,
}: {
  id: string;
  name: string;
  companyId?: string;
  companyName?: string;
  billingPackageId?: string;
  environment?: string;
  region?: string;
  platforms?: string[];
  enabledFeatures?: string[];
  packageName?: string;
  bundleId?: string;
  webhookUrl?: string;
  allowedOrigins?: string[];
  usageLimits?: Record<string, unknown>;
  securitySettings?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  keyLabel?: string;
  apiKey?: string;
  appKey?: string;
}) {
  const now = new Date().toISOString();
  const normalizedCompanyId = slugify(companyId || companyName || name) || id;
  const normalizedBillingPackageId = normalizeBillingPackageId(billingPackageId) || DEFAULT_BILLING_PACKAGE_ID;
  const appRecord: ClientApp = {
    id,
    appKey: appKey || createRtcAppKey(),
    name,
    companyId: normalizedCompanyId,
    companyName: companyName || name,
    billingPackageId: normalizedBillingPackageId,
    environment,
    region,
    platforms,
    enabledFeatures,
    status: "active",
    ...(packageName ? { packageName } : {}),
    ...(bundleId ? { bundleId } : {}),
    ...(webhookUrl ? { webhookUrl } : {}),
    allowedOrigins,
    usageLimits,
    securitySettings,
    metadata,
    createdAt: now,
    updatedAt: now,
  };

  clientApps.set(id, appRecord);

  const keyRecord = createApiKey({
    appId: id,
    label: keyLabel,
    secret: apiKey,
  });

  savePersistentPlatformStore();
  return { app: appRecord, apiKey: keyRecord };
}

function createApiKey({
  appId,
  label,
  secret,
}: {
  appId: string;
  label: string;
  secret?: string;
}) {
  const keyRecord: StoredApiKey = {
    id: `key_${randomUUID()}`,
    appId,
    secret: secret || createClientApiKeySecret(),
    secretHash: hashSecret(secret || ""),
    label,
    createdAt: new Date().toISOString(),
  };

  if (!secret) {
    keyRecord.secretHash = hashSecret(keyRecord.secret);
  }

  apiKeysBySecret.set(keyRecord.secret, keyRecord);
  savePersistentPlatformStore();
  return keyRecord;
}

function findApiKeyById(appId: string, keyId: string) {
  return Array.from(apiKeysBySecret.values()).find(
    (apiKey) => apiKey.appId === appId && apiKey.id === keyId,
  );
}

function getPrimaryAppSecret(appId: string) {
  return Array.from(apiKeysBySecret.values()).find(
    (apiKey) => apiKey.appId === appId && !apiKey.revokedAt,
  );
}

function deleteClientApp(appId: string) {
  const scopedPrefix = `${encodeURIComponent(appId)}:`;
  const deleted = {
    apiKeys: 0,
    users: 0,
    rooms: 0,
    sessions: 0,
    rtcTokens: 0,
    roomStates: 0,
    messages: 0,
    moderationRecords: 0,
    securityIncidents: 0,
    sockets: 0,
  };

  clientApps.delete(appId);

  for (const [secret, apiKey] of apiKeysBySecret.entries()) {
    if (apiKey.appId === appId) {
      apiKeysBySecret.delete(secret);
      deleted.apiKeys += 1;
    }
  }

  deleted.users += deleteMapEntriesByScopedPrefix(users, scopedPrefix);
  deleted.rooms += deleteMapEntriesByScopedPrefix(rooms, scopedPrefix);
  deleted.roomStates += deleteMapEntriesByScopedPrefix(roomParticipants, scopedPrefix);
  deleted.roomStates += deleteMapEntriesByScopedPrefix(youtubeRoomStates, scopedPrefix);
  deleted.roomStates += deleteMapEntriesByScopedPrefix(livePkStates, scopedPrefix);
  deleted.messages += deleteMapEntriesByScopedPrefix(roomMessages, scopedPrefix);
  deleted.messages += deleteMapEntriesByScopedPrefix(roomGifts, scopedPrefix);
  deleted.moderationRecords += deleteMapEntriesByScopedPrefix(roomKickHistory, scopedPrefix);
  deleted.moderationRecords += deleteMapEntriesByScopedPrefix(roomChatBanHistory, scopedPrefix);
  deleted.moderationRecords += deleteMapEntriesByScopedPrefix(userBlockHistory, scopedPrefix);
  deleted.moderationRecords += deleteMapEntriesByScopedPrefix(roomLikeUsers, scopedPrefix);

  for (const [sessionId, session] of sessions.entries()) {
    if (session.appId === appId) {
      sessions.delete(sessionId);
      deleted.sessions += 1;
    }
  }

  deleted.sessions += deleteMapEntriesByScopedPrefix(activeSessionByUserRoom, scopedPrefix);

  for (const [token, storedToken] of issuedRtcTokens.entries()) {
    if (storedToken.appId === appId) {
      issuedRtcTokens.delete(token);
      deleted.rtcTokens += 1;
    }
  }

  for (let index = securityIncidents.length - 1; index >= 0; index -= 1) {
    if (securityIncidents[index]?.appId === appId) {
      securityIncidents.splice(index, 1);
      deleted.securityIncidents += 1;
    }
  }

  for (const socket of io.sockets.sockets.values()) {
    if (readString(socket.data.appId) === appId) {
      leaveCurrentRoom(socket, "client_app_deleted", true);
      socket.emit("room:error", "Client app was deleted");
      socket.disconnect(true);
      deleted.sockets += 1;
    }
  }

  savePersistentPlatformStore();
  return deleted;
}

function deleteMapEntriesByScopedPrefix<K extends string, V>(store: Map<K, V>, scopedPrefix: string) {
  let deleted = 0;

  for (const key of Array.from(store.keys())) {
    if (key.startsWith(scopedPrefix)) {
      store.delete(key);
      deleted += 1;
    }
  }

  return deleted;
}

function createClientApiKeySecret() {
  return `rtc_secret_${randomUUID().replace(/-/g, "")}${randomUUID().replace(/-/g, "")}`;
}

function createRtcAppKey() {
  return `rtc_app_${randomUUID().replace(/-/g, "")}`;
}

function hashSecret(secret: string) {
  return createHash("sha256").update(secret).digest("hex");
}

function inferPlatforms({ packageName, bundleId }: { packageName?: string; bundleId?: string }) {
  return [
    ...(packageName ? ["android"] : []),
    ...(bundleId ? ["ios"] : []),
  ].length > 0
    ? [
      ...(packageName ? ["android"] : []),
      ...(bundleId ? ["ios"] : []),
    ]
    : ["android", "ios", "web"];
}

function defaultEnabledFeatures(appType = "") {
  const normalized = normalizeRtcMode(appType || "voice_video_chat");

  if (normalized === "youtube") {
    return ["voice", "chat", "youtube", "noise_cancellation", "ai_moderation"];
  }

  if (isAudioOnlyRtcMode(normalized)) {
    return ["voice", "chat", "noise_cancellation", "ai_moderation"];
  }

  return [
    "voice",
    "video",
    "chat",
    "screen_share",
    "beauty_filter",
    "noise_cancellation",
    "ai_moderation",
    "gifts",
  ];
}

function defaultUsageLimits(): Record<string, unknown> {
  return {
    maxParticipantsPerRoom: DEFAULT_ROOM_CAPACITY,
    maxMicCount: DEFAULT_ROOM_CAPACITY,
    monthlyMinuteLimit: null,
  };
}

function defaultSecuritySettings(): Record<string, unknown> {
  return {
    tokenRequired: true,
    appSecretRequiredForTokenIssuance: true,
    allowedOriginsEnforced: false,
  };
}

function getPublicBaseUrl(req: Request) {
  const configuredUrl = readString(process.env.RTC_PUBLIC_BASE_URL);

  if (configuredUrl) {
    return configuredUrl.replace(/\/+$/g, "");
  }

  const forwardedProto = readString(req.header("x-forwarded-proto"));
  const forwardedHost = readString(req.header("x-forwarded-host"));
  const protocol = forwardedProto || req.protocol || "http";
  const host = forwardedHost || req.header("host") || `localhost:${PORT}`;

  return `${protocol}://${host}`;
}

function issueToken({
  appId,
  appSecretId,
  signingSecret,
  roomId,
  userId,
  externalUserId,
  role,
  rtcMode,
  permissions,
}: {
  appId: string;
  appSecretId?: string;
  signingSecret?: string;
  roomId?: string;
  userId: string;
  externalUserId?: string;
  role: string;
  rtcMode: string;
  permissions: RtcPermission[];
}) {
  const tokenId = randomUUID();
  const appKey = clientApps.get(appId)?.appKey;
  const appSecret = signingSecret || getPrimaryAppSecret(appId)?.secret;

  if (!appSecret) {
    throw new Error("RTC project App Secret is required to issue a token");
  }

  const payload: RtcAccessToken = {
    scope: "rtc",
    appId,
    ...(appKey ? { appKey } : {}),
    userId,
    ...(externalUserId ? { externalUserId } : {}),
    ...(roomId ? { roomId } : {}),
    role,
    rtcMode,
    permissions,
  };

  const token = jwt.sign(payload, appSecret, {
    expiresIn: RTC_TOKEN_EXPIRES_IN,
    issuer: RTC_TOKEN_ISSUER,
    subject: userId,
    jwtid: tokenId,
  });

  const decoded = jwt.decode(token) as JwtPayload | null;
  const issuedAt = typeof decoded?.iat === "number"
    ? new Date(decoded.iat * 1000).toISOString()
    : new Date().toISOString();
  const expiresAt = typeof decoded?.exp === "number"
    ? new Date(decoded.exp * 1000).toISOString()
    : undefined;

  const storedToken: StoredRtcToken = {
    token,
    tokenId,
    appId,
    ...(appKey ? { appKey } : {}),
    userId,
    externalUserId,
    ...(roomId ? { roomId } : {}),
    role,
    rtcMode,
    permissions,
    issuedAt,
    ...(appSecretId ? { appSecretId } : {}),
    expiresAt,
  };

  issuedRtcTokens.set(token, storedToken);

  return {
    token,
    accessToken: token,
    access_token: token,
    tokenId,
    token_id: tokenId,
    tokenType: "Bearer",
    token_type: "Bearer",
    appSecretId,
    app_secret_id: appSecretId,
    expiresIn: RTC_TOKEN_EXPIRES_IN,
    expires_in: RTC_TOKEN_EXPIRES_IN,
    expiresAt,
    expires_at: expiresAt,
    iceServers: RTC_ICE_SERVERS,
    ice_servers: RTC_ICE_SERVERS,
    appId,
    app_id: appId,
    ...(appKey ? { appKey, app_key: appKey } : {}),
    userId,
    user_id: userId,
    ...(externalUserId ? { externalUserId, external_user_id: externalUserId } : {}),
    ...(roomId
      ? {
        roomId,
        room_id: Number.isFinite(Number(roomId)) ? Number(roomId) : roomId,
      }
      : {}),
    role,
    rtcMode,
    rtc_mode: rtcMode,
    permissions,
  };
}

function verifyRtcToken(token: string) {
  cleanupExpiredTokens();

  const storedToken = issuedRtcTokens.get(token);

  if (!storedToken) {
    throw new Error("RTC token is not saved in backend");
  }

  if (storedToken.revokedAt) {
    throw new Error("RTC token was revoked");
  }

  if (storedToken.expiresAt && Date.now() >= Date.parse(storedToken.expiresAt)) {
    issuedRtcTokens.delete(token);
    throw new Error("RTC token is expired");
  }

  const appSecret = storedToken.appSecretId
    ? findApiKeyById(storedToken.appId, storedToken.appSecretId)
    : getPrimaryAppSecret(storedToken.appId);

  if (!appSecret) {
    throw new Error("RTC token App Secret was not found");
  }

  if (appSecret.revokedAt) {
    throw new Error("RTC token App Secret was revoked");
  }

  const clientApp = clientApps.get(storedToken.appId);

  if (!clientApp || !isClientAppActive(clientApp)) {
    throw new Error("RTC app service is disabled");
  }

  const decoded = jwt.verify(token, appSecret.secret, {
    issuer: RTC_TOKEN_ISSUER,
  }) as RtcAccessToken;

  if (decoded.scope !== "rtc" || typeof decoded.userId !== "string" || typeof decoded.appId !== "string") {
    throw new Error("Invalid RTC token payload");
  }

  if (decoded.appId !== storedToken.appId) {
    throw new Error("RTC token client app does not match saved token");
  }

  if (storedToken.appKey && decoded.appKey !== storedToken.appKey) {
    throw new Error("RTC token app key does not match saved token");
  }

  if (decoded.jti && decoded.jti !== storedToken.tokenId) {
    throw new Error("RTC token id does not match saved token");
  }

  if (decoded.userId !== storedToken.userId) {
    throw new Error("RTC token user does not match saved token");
  }

  if (decoded.externalUserId !== storedToken.externalUserId) {
    throw new Error("RTC token external user does not match saved token");
  }

  if (decoded.roomId !== storedToken.roomId) {
    throw new Error("RTC token room does not match saved token");
  }

  storedToken.lastUsedAt = new Date().toISOString();

  return {
    ...decoded,
    appId: decoded.appId || storedToken.appId,
    appKey: decoded.appKey || storedToken.appKey,
    role: readString(decoded.role) || storedToken.role || "publisher",
    rtcMode: readString(decoded.rtcMode) || storedToken.rtcMode || "video",
    permissions: readPermissions(decoded.permissions, storedToken.permissions),
  };
}

function getTokenFromHandshake(
  socketAuth: unknown,
  authorizationHeader: string | string[] | undefined,
  socketQuery?: Record<string, unknown>,
) {
  if (
    socketAuth &&
    typeof socketAuth === "object" &&
    "token" in socketAuth &&
    typeof socketAuth.token === "string"
  ) {
    return socketAuth.token;
  }

  if (
    socketAuth &&
    typeof socketAuth === "object" &&
    "accessToken" in socketAuth &&
    typeof socketAuth.accessToken === "string"
  ) {
    return socketAuth.accessToken;
  }

  const authorization = Array.isArray(authorizationHeader)
    ? authorizationHeader[0]
    : authorizationHeader;

  return (
    getBearerToken(authorization) ||
    readString(socketQuery?.token) ||
    readString(socketQuery?.accessToken) ||
    readString(socketQuery?.access_token)
  );
}

function getBearerToken(authorization: string | undefined) {
  if (authorization?.startsWith("Bearer ")) {
    return authorization.slice("Bearer ".length);
  }

  return "";
}

function cleanupExpiredTokens() {
  const now = Date.now();

  for (const [token, storedToken] of issuedRtcTokens.entries()) {
    if (storedToken.expiresAt && now >= Date.parse(storedToken.expiresAt)) {
      issuedRtcTokens.delete(token);
    }
  }
}

function isStoredTokenActive(storedToken: StoredRtcToken) {
  if (storedToken.revokedAt) {
    return false;
  }

  if (storedToken.expiresAt && Date.now() >= Date.parse(storedToken.expiresAt)) {
    return false;
  }

  return true;
}

function serializeStoredToken(storedToken: StoredRtcToken) {
  return {
    tokenId: storedToken.tokenId,
    token_id: storedToken.tokenId,
    tokenPreview: `${storedToken.token.slice(0, 24)}...${storedToken.token.slice(-12)}`,
    token_preview: `${storedToken.token.slice(0, 24)}...${storedToken.token.slice(-12)}`,
    appId: storedToken.appId,
    app_id: storedToken.appId,
    appKey: storedToken.appKey,
    app_key: storedToken.appKey,
    userId: storedToken.userId,
    user_id: storedToken.userId,
    externalUserId: storedToken.externalUserId,
    external_user_id: storedToken.externalUserId,
    roomId: storedToken.roomId,
    room_id: Number.isFinite(Number(storedToken.roomId)) ? Number(storedToken.roomId) : storedToken.roomId,
    role: storedToken.role,
    rtcMode: storedToken.rtcMode,
    rtc_mode: storedToken.rtcMode,
    permissions: storedToken.permissions,
    appSecretId: storedToken.appSecretId,
    app_secret_id: storedToken.appSecretId,
    issuedAt: storedToken.issuedAt,
    issued_at: storedToken.issuedAt,
    expiresAt: storedToken.expiresAt,
    expires_at: storedToken.expiresAt,
    revokedAt: storedToken.revokedAt,
    revoked_at: storedToken.revokedAt,
    lastUsedAt: storedToken.lastUsedAt,
    last_used_at: storedToken.lastUsedAt,
    active: isStoredTokenActive(storedToken),
  };
}

function serializeClientApp(clientApp: ClientApp) {
  return {
    id: clientApp.id,
    projectId: clientApp.id,
    project_id: clientApp.id,
    appId: clientApp.id,
    app_id: clientApp.id,
    appKey: clientApp.appKey,
    app_key: clientApp.appKey,
    name: clientApp.name,
    projectName: clientApp.name,
    project_name: clientApp.name,
    companyId: clientApp.companyId,
    company_id: clientApp.companyId,
    companyName: clientApp.companyName,
    company_name: clientApp.companyName,
    billingPackageId: clientApp.billingPackageId,
    billing_package_id: clientApp.billingPackageId,
    billingPackage: serializeBillingPackage(getBillingPackage(clientApp.billingPackageId)),
    billing_package: serializeBillingPackage(getBillingPackage(clientApp.billingPackageId)),
    environment: clientApp.environment,
    region: clientApp.region,
    platforms: clientApp.platforms,
    enabledFeatures: clientApp.enabledFeatures,
    enabled_features: clientApp.enabledFeatures,
    status: clientApp.status,
    packageName: clientApp.packageName,
    package_name: clientApp.packageName,
    bundleId: clientApp.bundleId,
    bundle_id: clientApp.bundleId,
    webhookUrl: clientApp.webhookUrl,
    webhook_url: clientApp.webhookUrl,
    allowedOrigins: clientApp.allowedOrigins,
    allowed_origins: clientApp.allowedOrigins,
    usageLimits: clientApp.usageLimits,
    usage_limits: clientApp.usageLimits,
    securitySettings: clientApp.securitySettings,
    security_settings: clientApp.securitySettings,
    metadata: clientApp.metadata,
    createdAt: clientApp.createdAt,
    created_at: clientApp.createdAt,
    updatedAt: clientApp.updatedAt,
    updated_at: clientApp.updatedAt,
  };
}

function serializeApiKey(apiKey: StoredApiKey, includeSecret = false) {
  return {
    id: apiKey.id,
    appSecretId: apiKey.id,
    app_secret_id: apiKey.id,
    keyId: apiKey.id,
    key_id: apiKey.id,
    appId: apiKey.appId,
    app_id: apiKey.appId,
    label: apiKey.label,
    type: "app_secret",
    secretType: "app_secret",
    secret_type: "app_secret",
    appSecretPreview: `${apiKey.secret.slice(0, 10)}...${apiKey.secret.slice(-8)}`,
    app_secret_preview: `${apiKey.secret.slice(0, 10)}...${apiKey.secret.slice(-8)}`,
    keyPreview: `${apiKey.secret.slice(0, 10)}...${apiKey.secret.slice(-8)}`,
    key_preview: `${apiKey.secret.slice(0, 10)}...${apiKey.secret.slice(-8)}`,
    ...(includeSecret
      ? {
        secret: apiKey.secret,
        appSecret: apiKey.secret,
        app_secret: apiKey.secret,
        apiKey: apiKey.secret,
        api_key: apiKey.secret,
        clientApiKey: apiKey.secret,
        client_api_key: apiKey.secret,
        serverSecret: apiKey.secret,
        server_secret: apiKey.secret,
      }
      : {}),
    createdAt: apiKey.createdAt,
    created_at: apiKey.createdAt,
    lastUsedAt: apiKey.lastUsedAt,
    last_used_at: apiKey.lastUsedAt,
    revokedAt: apiKey.revokedAt,
    revoked_at: apiKey.revokedAt,
    active: !apiKey.revokedAt,
  };
}

function serializeBillingPackage(billingPackage: BillingPackage) {
  return {
    id: billingPackage.id,
    name: billingPackage.name,
    description: billingPackage.description,
    includedMinutes: billingPackage.includedMinutes,
    included_minutes: billingPackage.includedMinutes,
    ratePerMinute: billingPackage.ratePerMinute,
    rate_per_minute: billingPackage.ratePerMinute,
    currency: billingPackage.currency,
    createdAt: billingPackage.createdAt,
    created_at: billingPackage.createdAt,
    updatedAt: billingPackage.updatedAt,
    updated_at: billingPackage.updatedAt,
    paymentGateway: false,
    payment_gateway: false,
  };
}

function serializeManualMinuteAdjustment(adjustment: ManualMinuteAdjustment) {
  return {
    id: adjustment.id,
    companyId: adjustment.companyId,
    company_id: adjustment.companyId,
    companyName: adjustment.companyName,
    company_name: adjustment.companyName,
    minutes: adjustment.minutes,
    note: adjustment.note,
    createdAt: adjustment.createdAt,
    created_at: adjustment.createdAt,
    createdBy: adjustment.createdBy,
    created_by: adjustment.createdBy,
  };
}

function serializeDashboardDeveloper(developer: DashboardDeveloperRecord) {
  return {
    id: developer.id,
    name: developer.name,
    email: developer.email,
    company: developer.company,
    package: developer.packageName,
    packageName: developer.packageName,
    package_name: developer.packageName,
    wallet: developer.wallet,
    currency: developer.currency,
    minuteLimit: developer.minuteLimit,
    minute_limit: developer.minuteLimit,
    status: developer.status,
    phone: developer.phone,
    country: developer.country,
    timezone: developer.timezone,
    projectPermission: developer.projectPermission,
    project_permission: developer.projectPermission,
    sdkDownload: developer.sdkDownload,
    sdk_download: developer.sdkDownload,
    billingAccess: developer.billingAccess,
    billing_access: developer.billingAccess,
    notes: developer.notes,
    createdAt: developer.createdAt,
    created_at: developer.createdAt,
    updatedAt: developer.updatedAt,
    updated_at: developer.updatedAt,
  };
}

function serializeDashboardAdminUser(adminUser: DashboardAdminUserRecord) {
  return {
    id: adminUser.id,
    name: adminUser.name,
    email: adminUser.email,
    phone: adminUser.phone,
    department: adminUser.department,
    role: adminUser.role,
    twoFactor: adminUser.twoFactor,
    two_factor: adminUser.twoFactor,
    ipWhitelist: adminUser.ipWhitelist,
    ip_whitelist: adminUser.ipWhitelist,
    permissions: adminUser.permissions,
    status: adminUser.status,
    lastLogin: adminUser.lastLogin,
    last_login: adminUser.lastLogin,
    createdAt: adminUser.createdAt,
    created_at: adminUser.createdAt,
    updatedAt: adminUser.updatedAt,
    updated_at: adminUser.updatedAt,
  };
}

function serializeDashboardRecord(record: DashboardRecord) {
  return {
    id: record.id,
    type: record.type,
    title: record.title,
    status: record.status,
    values: record.values,
    createdAt: record.createdAt,
    created_at: record.createdAt,
    updatedAt: record.updatedAt,
    updated_at: record.updatedAt,
  };
}

function getBillingPackage(packageId?: string) {
  return (
    billingPackages.find((billingPackage) => billingPackage.id === packageId) ??
    billingPackages.find((billingPackage) => billingPackage.id === DEFAULT_BILLING_PACKAGE_ID) ??
    billingPackages[0]
  );
}

function normalizeBillingPackageId(packageId?: string) {
  if (!packageId) {
    return "";
  }

  const normalizedPackageId = packageId.trim().toLowerCase();
  const billingPackage = billingPackages.find((candidate) => candidate.id === normalizedPackageId);
  return billingPackage?.id ?? "";
}

function readBillingPackageRecord(value: unknown): BillingPackage | null {
  const result = readBillingPackageRequest(value);
  return result.billingPackage ?? null;
}

function readBillingPackageRequest(
  value: unknown,
  existingPackage?: BillingPackage,
  packageIdOverride = "",
): { billingPackage?: BillingPackage; error?: string } {
  const record = readRecord(value) ?? {};
  const rawName =
    readString(record.name) ||
    readString(record.packageName) ||
    readString(record.package_name) ||
    existingPackage?.name ||
    "";
  const rawId =
    readString(packageIdOverride) ||
    readString(record.id) ||
    readString(record.packageId) ||
    readString(record.package_id) ||
    existingPackage?.id ||
    rawName;
  const id = slugify(rawId);

  if (!id) {
    return { error: "Package id or name is required" };
  }

  if (!rawName) {
    return { error: "Package name is required" };
  }

  const includedMinutes = readNonNegativeNumber(
    record.includedMinutes ?? record.included_minutes ?? record.minutes,
    existingPackage?.includedMinutes ?? 0,
  );
  const ratePerMinute = readNonNegativeNumber(
    record.ratePerMinute ?? record.rate_per_minute ?? record.overagePricePerMinute ?? record.overage_price_per_minute,
    existingPackage?.ratePerMinute ?? 0.01,
  );
  const currency = (readString(record.currency) || existingPackage?.currency || "USD").slice(0, 3).toUpperCase();
  const now = new Date().toISOString();

  return {
    billingPackage: {
      id,
      name: rawName,
      description:
        readString(record.description) ||
        readString(record.notes) ||
        readString(record.packageNotes) ||
        readString(record.package_notes) ||
        existingPackage?.description ||
        `${rawName} RTC minute package.`,
      includedMinutes: roundNumber(includedMinutes),
      ratePerMinute: roundNumber(ratePerMinute, 6),
      currency: currency || "USD",
      createdAt: existingPackage?.createdAt || readString(record.createdAt) || readString(record.created_at) || now,
      updatedAt: now,
    },
  };
}

function readDashboardDeveloperRecord(value: unknown): DashboardDeveloperRecord | null {
  const result = readDashboardDeveloperRequest(value);
  return result.developer ?? null;
}

function readDashboardDeveloperRequest(value: unknown): { developer?: DashboardDeveloperRecord; error?: string } {
  const record = readRecord(value) ?? {};
  const name = readString(record.name ?? record.developerName ?? record.developer_name);
  const email = readString(record.email ?? record.emailAddress ?? record.email_address).toLowerCase();
  const company = readString(record.company ?? record.companyName ?? record.company_name);

  if (!name) return { error: "Developer name is required" };
  if (!email || !isValidEmailAddress(email)) return { error: "Valid developer email is required" };
  if (!company) return { error: "Company name is required" };

  const now = new Date().toISOString();
  const id =
    readString(record.id) ||
    `dev_${slugify(company || name) || "developer"}_${randomUUID().slice(0, 8)}`;
  const currency = (readString(record.currency) || "USD").slice(0, 3).toUpperCase();

  return {
    developer: {
      id,
      name,
      email,
      company,
      packageName:
        readString(record.packageName ?? record.package_name ?? record.package ?? record.billingPackageName) ||
        "Starter",
      wallet: readNonNegativeNumber(record.wallet ?? record.walletBalance ?? record.wallet_balance, 0),
      currency: currency || "USD",
      minuteLimit: readNonNegativeNumber(record.minuteLimit ?? record.minute_limit ?? record.minutes, 0),
      status: readString(record.status) || "Active",
      phone: readString(record.phone),
      country: readString(record.country) || "Bangladesh",
      timezone: readString(record.timezone) || "Asia/Dhaka",
      projectPermission: readBoolean(record.projectPermission ?? record.project_permission, true),
      sdkDownload: readBoolean(record.sdkDownload ?? record.sdk_download, true),
      billingAccess: readBoolean(record.billingAccess ?? record.billing_access, true),
      notes: readString(record.notes),
      createdAt: readString(record.createdAt ?? record.created_at) || now,
      updatedAt: now,
    },
  };
}

function readDashboardAdminUserRecord(value: unknown): DashboardAdminUserRecord | null {
  const result = readDashboardAdminUserRequest(value);
  return result.adminUser ?? null;
}

function readDashboardAdminUserRequest(value: unknown): { adminUser?: DashboardAdminUserRecord; error?: string } {
  const record = readRecord(value) ?? {};
  const name = readString(record.name ?? record.adminName ?? record.admin_name);
  const email = readString(record.email ?? record.emailAddress ?? record.email_address).toLowerCase();

  if (!name) return { error: "Admin name is required" };
  if (!email || !isValidEmailAddress(email)) return { error: "Valid admin email is required" };

  const now = new Date().toISOString();
  const id =
    readString(record.id) ||
    `admin_${slugify(name) || "user"}_${randomUUID().slice(0, 8)}`;
  const rawPermissions = record.permissions;
  const permissions = Array.isArray(rawPermissions)
    ? readStringArray(rawPermissions)
    : readString(rawPermissions).split(/[,\n]/).map((permission) => permission.trim()).filter(Boolean);

  return {
    adminUser: {
      id,
      name,
      email,
      phone: readString(record.phone),
      department: readString(record.department) || "Support",
      role: readString(record.role) || "Super Admin",
      twoFactor: readBoolean(record.twoFactor ?? record.two_factor, true),
      ipWhitelist: readBoolean(record.ipWhitelist ?? record.ip_whitelist, true),
      permissions,
      status: readString(record.status) || "Active",
      lastLogin: readString(record.lastLogin ?? record.last_login) || "Never",
      createdAt: readString(record.createdAt ?? record.created_at) || now,
      updatedAt: now,
    },
  };
}

function readDashboardRecord(value: unknown): DashboardRecord | null {
  const result = readDashboardRecordRequest(value);
  return result.record ?? null;
}

function readDashboardRecordRequest(value: unknown): { record?: DashboardRecord; error?: string } {
  const input = readRecord(value) ?? {};
  const values = readRecord(input.values) ?? {};
  const type = slugify(readString(input.type) || readString(input.formId) || readString(input.form_id));

  if (!type) {
    return { error: "record type is required" };
  }

  const now = new Date().toISOString();
  const statusInput = readString(input.status).toLowerCase();
  const status = statusInput === "draft" ? "draft" : "active";
  const id = readString(input.id) || `${type}_${status}_${randomUUID().slice(0, 12)}`;

  return {
    record: {
      id,
      type,
      title: readString(input.title) || type,
      status,
      values,
      createdAt: readString(input.createdAt ?? input.created_at) || now,
      updatedAt: now,
    },
  };
}

function upsertBillingPackage(billingPackage: BillingPackage, { persist = true }: { persist?: boolean } = {}) {
  const existingIndex = billingPackages.findIndex((candidate) => candidate.id === billingPackage.id);

  if (existingIndex >= 0) {
    billingPackages[existingIndex] = billingPackage;
  } else {
    billingPackages.push(billingPackage);
  }

  if (persist) {
    savePersistentPlatformStore();
  }
}

function deleteBillingPackage(packageId: string) {
  const existingIndex = billingPackages.findIndex((billingPackage) => billingPackage.id === packageId);

  if (existingIndex >= 0) {
    billingPackages.splice(existingIndex, 1);
    savePersistentPlatformStore();
  }
}

function getExistingCompanyBillingPackageId(companyId: string) {
  return getCompanyApps(companyId)[0]?.billingPackageId ?? "";
}

function getKnownCompanyIds() {
  return Array.from(
    new Set(Array.from(clientApps.values()).map((clientApp) => getClientAppCompanyId(clientApp))),
  );
}

function getClientAppCompanyId(clientApp: ClientApp) {
  return clientApp.companyId || clientApp.id;
}

function getCompanyApps(companyId: string) {
  return Array.from(clientApps.values()).filter((clientApp) => getClientAppCompanyId(clientApp) === companyId);
}

function getCompanyServiceStatus(companyApps: ClientApp[]) {
  const activeAppCount = companyApps.filter(isClientAppActive).length;
  const disabledAppCount = companyApps.length - activeAppCount;
  const serviceStatus = disabledAppCount === companyApps.length && companyApps.length > 0
    ? "disabled"
    : disabledAppCount > 0
      ? "partial"
      : "active";

  return {
    serviceStatus,
    service_status: serviceStatus,
    activeAppCount,
    active_app_count: activeAppCount,
    disabledAppCount,
    disabled_app_count: disabledAppCount,
  };
}

function updateCompanyBillingPackage(companyId: string, billingPackageId: string) {
  const now = new Date().toISOString();

  for (const clientApp of getCompanyApps(companyId)) {
    clientApp.billingPackageId = billingPackageId;
    clientApp.updatedAt = now;
  }

  savePersistentPlatformStore();
}

function updateCompanyServiceStatus(companyId: string, status: "active" | "disabled") {
  const now = new Date().toISOString();
  const appIds = new Set(getCompanyApps(companyId).map((clientApp) => clientApp.id));
  let revokedTokens = 0;
  let endedSessions = 0;
  let disconnectedSockets = 0;

  for (const clientApp of getCompanyApps(companyId)) {
    clientApp.status = status;
    clientApp.updatedAt = now;
  }

  if (status === "disabled") {
    for (const storedToken of issuedRtcTokens.values()) {
      if (appIds.has(storedToken.appId) && !storedToken.revokedAt) {
        storedToken.revokedAt = now;
        revokedTokens += 1;
      }
    }

    for (const session of sessions.values()) {
      if (appIds.has(session.appId) && !session.endedAt) {
        session.endedAt = now;
        endedSessions += 1;
      }
    }

    for (const socket of io.sockets.sockets.values()) {
      if (appIds.has(readString(socket.data.appId))) {
        socket.emit("room:error", { message: "RTC service has been disabled for this company" });
        socket.disconnect(true);
        disconnectedSockets += 1;
      }
    }
  }

  savePersistentPlatformStore();

  return {
    serviceStatus: status,
    service_status: status,
    revokedTokens,
    revoked_tokens: revokedTokens,
    endedSessions,
    ended_sessions: endedSessions,
    disconnectedSockets,
    disconnected_sockets: disconnectedSockets,
  };
}

function isClientAppActive(clientApp: ClientApp) {
  return (clientApp.status || "active") === "active";
}

function createManualMinuteAdjustment({
  companyId,
  companyName,
  minutes,
  note,
  createdBy,
}: {
  companyId: string;
  companyName: string;
  minutes: number;
  note: string;
  createdBy: string;
}) {
  const adjustment: ManualMinuteAdjustment = {
    id: `minutes_${randomUUID()}`,
    companyId,
    companyName,
    minutes: roundNumber(minutes),
    note,
    createdAt: new Date().toISOString(),
    createdBy,
  };

  manualMinuteAdjustments.push(adjustment);
  savePersistentPlatformStore();
  return adjustment;
}

function getCompanyMinuteAdjustments(companyId: string) {
  return manualMinuteAdjustments.filter((adjustment) => adjustment.companyId === companyId);
}

function getManualMinuteAllowance(companyId: string) {
  return roundNumber(
    getCompanyMinuteAdjustments(companyId).reduce((total, adjustment) => total + adjustment.minutes, 0),
  );
}

function createUniqueCompanyId(value: string) {
  const base = slugify(value) || `company-${randomUUID().slice(0, 8)}`;
  let candidate = base;
  let suffix = 2;

  while (getCompanyApps(candidate).length > 0) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }

  return candidate;
}

function createUniqueAppId(value: string) {
  const base = slugify(value) || `app-${randomUUID().slice(0, 8)}`;
  let candidate = base;
  let suffix = 2;

  while (clientApps.has(candidate)) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }

  return candidate;
}

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function scopedKey(...parts: string[]) {
  return parts.map((part) => encodeURIComponent(part)).join(":");
}

function roomChannel(appId: string, roomId: string) {
  return scopedKey("room", appId, roomId);
}

function ensureExternalUser(appId: string, externalUserId: string) {
  const key = scopedKey(appId, externalUserId);

  if (users.has(key)) {
    return users.get(key)!;
  }

  const now = new Date().toISOString();
  const user: ExternalUser = {
    appId,
    externalUserId,
    name: externalUserId,
    email: "",
    status: "active",
    metadata: {},
    createdAt: now,
    updatedAt: now,
  };

  users.set(key, user);
  return user;
}

function ensureRoom(appId: string, roomId: string, overrides: Partial<RoomRecord> = {}) {
  const key = scopedKey(appId, roomId);
  const existing = rooms.get(key);
  const now = new Date().toISOString();

  if (existing) {
    const updated: RoomRecord = {
      ...existing,
      ...overrides,
      appId,
      id: roomId,
      theme: overrides.theme ?? existing.theme ?? {},
      superAdmins: overrides.superAdmins ?? existing.superAdmins ?? [],
      admins: overrides.admins ?? existing.admins ?? [],
      joinEnabled: overrides.joinEnabled ?? existing.joinEnabled ?? true,
      entryNotificationsEnabled: overrides.entryNotificationsEnabled ?? existing.entryNotificationsEnabled ?? true,
      likeCount: overrides.likeCount ?? existing.likeCount ?? 0,
      shareCount: overrides.shareCount ?? existing.shareCount ?? 0,
      metadata: overrides.metadata ?? existing.metadata,
      updatedAt: now,
    };
    rooms.set(key, updated);
    return updated;
  }

  const room: RoomRecord = {
    appId,
    id: roomId,
    name: overrides.name ?? `Room ${roomId}`,
    roomType: overrides.roomType ?? "video",
    privacyType: overrides.privacyType ?? "public",
    maxParticipants: overrides.maxParticipants ?? DEFAULT_ROOM_CAPACITY,
    maxMicCount: overrides.maxMicCount ?? DEFAULT_ROOM_CAPACITY,
    chatEnabled: overrides.chatEnabled ?? true,
    joinEnabled: overrides.joinEnabled ?? true,
    entryNotificationsEnabled: overrides.entryNotificationsEnabled ?? true,
    password: overrides.password,
    theme: overrides.theme ?? {},
    announcement: overrides.announcement,
    superAdmins: overrides.superAdmins ?? [],
    admins: overrides.admins ?? [],
    likeCount: overrides.likeCount ?? 0,
    shareCount: overrides.shareCount ?? 0,
    createdBy: overrides.createdBy,
    metadata: overrides.metadata ?? {},
    createdAt: now,
    updatedAt: now,
  };

  rooms.set(key, room);
  return room;
}

function ensureRoomForRtcMode(appId: string, roomId: string, rtcMode: string) {
  const existing = rooms.get(scopedKey(appId, roomId));

  if (existing) {
    if ((isOneToOneVoiceMode(rtcMode) || isOneToOneVideoMode(rtcMode)) && (existing.maxParticipants !== 2 || existing.maxMicCount !== 2 || existing.roomType !== normalizeRtcMode(rtcMode))) {
      return ensureRoom(appId, roomId, {
        roomType: normalizeRtcMode(rtcMode),
        maxParticipants: 2,
        maxMicCount: 2,
      });
    }

    if (isSoloVideoLiveMode(rtcMode) && existing.maxMicCount !== 1) {
      return ensureRoom(appId, roomId, {
        roomType: normalizeRtcMode(rtcMode),
        maxMicCount: 1,
      });
    }

    return existing;
  }

  const capacity = getDefaultRoomCapacityForMode(rtcMode);

  return ensureRoom(appId, roomId, {
    name: `Room ${roomId}`,
    roomType: normalizeRtcMode(rtcMode),
    maxParticipants: capacity.maxParticipants,
    maxMicCount: capacity.maxMicCount,
  });
}

function getCompanyBillingSummary(
  appOrCompanyId: string,
  {
    generatedAt = new Date().toISOString(),
    includeSessions = false,
  }: { generatedAt?: string; includeSessions?: boolean } = {},
) {
  const selectedApp = clientApps.get(appOrCompanyId);
  const companyId = selectedApp ? getClientAppCompanyId(selectedApp) : appOrCompanyId;
  const companyApps = getCompanyApps(companyId);
  const primaryApp = selectedApp ?? companyApps[0];
  const companyAppIds = new Set(companyApps.map((clientApp) => clientApp.id));
  const billingPackage = getBillingPackage(primaryApp?.billingPackageId);
  const now = Date.parse(generatedAt);
  const timestamp = Number.isFinite(now) ? now : Date.now();
  const appSessions = Array.from(sessions.values()).filter((session) => companyAppIds.has(session.appId));
  const usageByMode: Record<
    string,
    {
      rtcMode: string;
      rtc_mode: string;
      usedSeconds: number;
      used_seconds: number;
      usedMinutes: number;
      used_minutes: number;
      billableMinutes: number;
      billable_minutes: number;
      sessions: number;
      activeSessions: number;
      active_sessions: number;
    }
  > = {};

  let usedSeconds = 0;
  let meteredMinutes = 0;
  let activeSessions = 0;

  for (const session of appSessions) {
    const durationSeconds = getSessionDurationSeconds(session, timestamp);
    const sessionBillableMinutes = getSessionBillableMinutes(session, timestamp);
    const rtcMode = normalizeRtcMode(session.rtcMode);

    usedSeconds += durationSeconds;
    meteredMinutes += sessionBillableMinutes;

    if (!session.endedAt) {
      activeSessions += 1;
    }

    const existingMode = usageByMode[rtcMode] ?? {
      rtcMode,
      rtc_mode: rtcMode,
      usedSeconds: 0,
      used_seconds: 0,
      usedMinutes: 0,
      used_minutes: 0,
      billableMinutes: 0,
      billable_minutes: 0,
      sessions: 0,
      activeSessions: 0,
      active_sessions: 0,
    };

    existingMode.usedSeconds += durationSeconds;
    existingMode.used_seconds = existingMode.usedSeconds;
    existingMode.usedMinutes = roundNumber(existingMode.usedSeconds / 60);
    existingMode.used_minutes = existingMode.usedMinutes;
    existingMode.billableMinutes += sessionBillableMinutes;
    existingMode.billable_minutes = existingMode.billableMinutes;
    existingMode.sessions += 1;

    if (!session.endedAt) {
      existingMode.activeSessions += 1;
      existingMode.active_sessions = existingMode.activeSessions;
    }

    usageByMode[rtcMode] = existingMode;
  }

  const packageIncludedMinutes = billingPackage.includedMinutes;
  const addedMinutes = getManualMinuteAllowance(companyId);
  const minuteAdjustments = getCompanyMinuteAdjustments(companyId);
  const includedMinutes = roundNumber(packageIncludedMinutes + addedMinutes);
  const billableMinutes = Math.max(0, meteredMinutes - includedMinutes);
  const availableMinutes = Math.max(0, includedMinutes - meteredMinutes);
  const estimatedAmount = roundNumber(billableMinutes * billingPackage.ratePerMinute);
  const serviceStatus = getCompanyServiceStatus(companyApps);
  const recentSessions = [...appSessions]
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))
    .slice(0, 100)
    .map((session) => serializeBillingSession(session, timestamp, billingPackage.ratePerMinute));
  const companyName = primaryApp?.companyName ?? primaryApp?.name ?? companyId;
  const serializedBillingPackage = serializeBillingPackage(billingPackage);

  return {
    appId: primaryApp?.id ?? appOrCompanyId,
    app_id: primaryApp?.id ?? appOrCompanyId,
    appIds: companyApps.map((clientApp) => clientApp.id),
    app_ids: companyApps.map((clientApp) => clientApp.id),
    appCount: companyApps.length,
    app_count: companyApps.length,
    ...serviceStatus,
    apps: companyApps.map((clientApp) => serializeCompanyBillingApp(clientApp, timestamp)),
    companyId,
    company_id: companyId,
    companyName,
    company_name: companyName,
    billingPackageId: billingPackage.id,
    billing_package_id: billingPackage.id,
    billingPackage: serializedBillingPackage,
    billing_package: serializedBillingPackage,
    packageIncludedMinutes,
    package_included_minutes: packageIncludedMinutes,
    addedMinutes,
    added_minutes: addedMinutes,
    includedMinutes,
    included_minutes: includedMinutes,
    availableMinutes: roundNumber(availableMinutes),
    available_minutes: roundNumber(availableMinutes),
    minuteAdjustments: minuteAdjustments.map(serializeManualMinuteAdjustment),
    minute_adjustments: minuteAdjustments.map(serializeManualMinuteAdjustment),
    totalSessions: appSessions.length,
    total_sessions: appSessions.length,
    activeSessions,
    active_sessions: activeSessions,
    usedSeconds,
    used_seconds: usedSeconds,
    usedMinutes: roundNumber(usedSeconds / 60),
    used_minutes: roundNumber(usedSeconds / 60),
    meteredMinutes,
    metered_minutes: meteredMinutes,
    billableMinutes,
    billable_minutes: billableMinutes,
    ratePerMinute: billingPackage.ratePerMinute,
    rate_per_minute: billingPackage.ratePerMinute,
    estimatedAmount,
    estimated_amount: estimatedAmount,
    currency: billingPackage.currency,
    paymentGateway: false,
    payment_gateway: false,
    usageByMode: Object.values(usageByMode),
    usage_by_mode: Object.values(usageByMode),
    generatedAt,
    generated_at: generatedAt,
    ...(includeSessions ? { sessions: recentSessions } : {}),
  };
}

function serializeCompanyBillingApp(clientApp: ClientApp, now = Date.now()) {
  const appSessions = Array.from(sessions.values()).filter((session) => session.appId === clientApp.id);
  const usedSeconds = appSessions.reduce(
    (totalSeconds, session) => totalSeconds + getSessionDurationSeconds(session, now),
    0,
  );
  const meteredMinutes = appSessions.reduce(
    (totalMinutes, session) => totalMinutes + getSessionBillableMinutes(session, now),
    0,
  );
  const activeSessions = appSessions.filter((session) => !session.endedAt).length;

  return {
    id: clientApp.id,
    appId: clientApp.id,
    app_id: clientApp.id,
    appKey: clientApp.appKey,
    app_key: clientApp.appKey,
    name: clientApp.name,
    status: clientApp.status,
    packageName: clientApp.packageName,
    package_name: clientApp.packageName,
    bundleId: clientApp.bundleId,
    bundle_id: clientApp.bundleId,
    totalSessions: appSessions.length,
    total_sessions: appSessions.length,
    activeSessions,
    active_sessions: activeSessions,
    usedSeconds,
    used_seconds: usedSeconds,
    usedMinutes: roundNumber(usedSeconds / 60),
    used_minutes: roundNumber(usedSeconds / 60),
    meteredMinutes,
    metered_minutes: meteredMinutes,
  };
}

function serializeBillingSession(
  session: SessionRecord,
  now = Date.now(),
  ratePerMinute = RTC_BILLING_RATE_PER_MINUTE,
) {
  const durationSeconds = getSessionDurationSeconds(session, now);
  const billableMinutes = getSessionBillableMinutes(session, now);
  const estimatedAmount = roundNumber(billableMinutes * ratePerMinute);

  return {
    ...session,
    active: !session.endedAt,
    durationSeconds,
    duration_seconds: durationSeconds,
    usedMinutes: roundNumber(durationSeconds / 60),
    used_minutes: roundNumber(durationSeconds / 60),
    billableMinutes,
    billable_minutes: billableMinutes,
    estimatedAmount,
    estimated_amount: estimatedAmount,
  };
}

function getSessionDurationSeconds(session: SessionRecord, now = Date.now()) {
  const startedAt = Date.parse(session.startedAt);
  const endedAt = session.endedAt ? Date.parse(session.endedAt) : now;

  if (!Number.isFinite(startedAt) || !Number.isFinite(endedAt)) {
    return 0;
  }

  return Math.max(0, Math.ceil((endedAt - startedAt) / 1000));
}

function getSessionBillableMinutes(session: SessionRecord, now = Date.now()) {
  const durationSeconds = getSessionDurationSeconds(session, now);

  if (durationSeconds === 0) {
    return 0;
  }

  return Math.ceil(durationSeconds / 60);
}

function roundNumber(value: number, fractionDigits = 2) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Number(value.toFixed(fractionDigits));
}

function startSession(input: Omit<SessionRecord, "id" | "startedAt">) {
  const key = sessionKey(input.appId, input.roomId, input.externalUserId ?? input.userId);
  const existingSessionId = activeSessionByUserRoom.get(key);
  const existingSession = existingSessionId ? sessions.get(existingSessionId) : undefined;

  if (existingSession && !existingSession.endedAt) {
    Object.assign(existingSession, input);
    savePersistentPlatformStore();
    return existingSession;
  }

  const session: SessionRecord = {
    id: randomUUID(),
    ...input,
    startedAt: new Date().toISOString(),
  };

  sessions.set(session.id, session);
  activeSessionByUserRoom.set(key, session.id);
  savePersistentPlatformStore();
  return session;
}

function endSession(appId: string, roomId: string, userId: string) {
  const key = sessionKey(appId, roomId, userId);
  const sessionId = activeSessionByUserRoom.get(key);
  const session = sessionId ? sessions.get(sessionId) : undefined;

  if (!session || session.endedAt) {
    return null;
  }

  session.endedAt = new Date().toISOString();
  activeSessionByUserRoom.delete(key);
  savePersistentPlatformStore();
  return session;
}

function sessionKey(appId: string, roomId: string, userId: string) {
  return scopedKey(appId, roomId, userId);
}

function getParticipants(appId: string, roomId: string) {
  const key = scopedKey(appId, roomId);

  if (!roomParticipants.has(key)) {
    roomParticipants.set(key, new Map());
  }

  return roomParticipants.get(key)!;
}

function leaveCurrentRoom(socket: Socket, reason: string, notifySelf = false) {
  const appId = readString(socket.data.appId) || DEFAULT_CLIENT_APP_ID;
  const roomId = socket.data.roomId as string | undefined;

  if (!roomId) {
    return;
  }

  const participants = getParticipants(appId, roomId);
  const participant = participants.get(socket.id);

  participants.delete(socket.id);
  socket.leave(roomChannel(appId, roomId));
  socket.data.roomId = undefined;

  if (participant) {
    endSession(appId, roomId, participant.externalUserId ?? participant.userId);
    socket.to(roomChannel(appId, roomId)).emit("user-left", socket.id);
    socket.to(roomChannel(appId, roomId)).emit("participant:left", {
      participant: serializeParticipant(participant),
      reason,
    });
  }

  if (notifySelf) {
    socket.emit("room:left", { roomId, reason });
  }

  if (participants.size === 0) {
    roomParticipants.delete(scopedKey(appId, roomId));
    return;
  }

  io.to(roomChannel(appId, roomId)).emit("room:state", getRoomState(appId, roomId));
}

function findParticipantRoom(socketId: string) {
  for (const participants of roomParticipants.values()) {
    const participant = participants.get(socketId);

    if (participant) {
      return {
        appId: participant.appId,
        roomId: participant.roomId,
      };
    }
  }

  return null;
}

function hasPermission(socket: Socket, permission: RtcPermission) {
  const permissions = readPermissions(socket.data.permissions, []);
  return permissions.includes(permission) || permissions.includes("moderate");
}

function defaultPermissionsForRtcMode(rtcMode: string, cameraEnabled = !isAudioOnlyRtcMode(rtcMode)): RtcPermission[] {
  const normalized = normalizeRtcMode(rtcMode);

  return [
    "join",
    "publish_audio",
    ...(cameraEnabled && !isAudioOnlyRtcMode(rtcMode) ? ["publish_video"] : []),
    ...((cameraEnabled && !isAudioOnlyRtcMode(rtcMode)) || isScreenShareRtcMode(normalized) ? ["screen_share"] : []),
    "chat",
    "signal",
    ...(normalized === "youtube" || normalized === "youtube_room" ? ["youtube_control"] : []),
    ...(isLiveRtcMode(normalized) ? ["live_control"] : []),
    "security_report",
  ];
}

function isAudioOnlyRtcMode(rtcMode: string) {
  const normalized = normalizeRtcMode(rtcMode);
  return normalized === "voice"
    || normalized === "voice_call"
    || normalized === "one_to_one_voice"
    || normalized === "one_to_one_voice_call"
    || normalized === "group_voice"
    || normalized === "youtube"
    || normalized === "youtube_room";
}

function isOneToOneVoiceMode(rtcMode: string) {
  const normalized = normalizeRtcMode(rtcMode);
  return normalized === "voice_call"
    || normalized === "one_to_one_voice"
    || normalized === "one_to_one_voice_call";
}

function isOneToOneVideoMode(rtcMode: string) {
  const normalized = normalizeRtcMode(rtcMode);
  return normalized === "video_call"
    || normalized === "one_to_one_video"
    || normalized === "one_to_one_video_call";
}

function isScreenShareRtcMode(rtcMode: string) {
  const normalized = normalizeRtcMode(rtcMode);
  return normalized === "screen_share" || normalized === "screen";
}

function isLiveRtcMode(rtcMode: string) {
  const normalized = normalizeRtcMode(rtcMode);
  return normalized === "solo_live"
    || normalized === "solo_video_live"
    || normalized === "live_pk"
    || normalized === "live_video_pk";
}

function isSoloVideoLiveMode(rtcMode: string) {
  const normalized = normalizeRtcMode(rtcMode);
  return normalized === "solo_video_live";
}

function getDefaultRoomCapacityForMode(rtcMode: string) {
  if (isOneToOneVoiceMode(rtcMode) || isOneToOneVideoMode(rtcMode)) {
    return { maxParticipants: 2, maxMicCount: 2 };
  }

  if (isSoloVideoLiveMode(rtcMode)) {
    return { maxParticipants: DEFAULT_ROOM_CAPACITY, maxMicCount: 1 };
  }

  return { maxParticipants: DEFAULT_ROOM_CAPACITY, maxMicCount: DEFAULT_ROOM_CAPACITY };
}

function normalizeRtcMode(rtcMode: string) {
  const normalized = readString(rtcMode).toLowerCase().replace(/-/g, "_");

  if (!normalized) return "video";
  if (
    normalized === "audio"
    || normalized === "audio_room"
    || normalized === "normal_audio"
    || normalized === "normal_audio_room"
    || normalized === "voice_room"
    || normalized === "music"
    || normalized === "music_room"
  ) {
    return "voice";
  }
  if (
    normalized === "one_to_one_audio"
    || normalized === "one_to_one_audio_room"
    || normalized === "one_to_one_voice_room"
  ) {
    return "voice_call";
  }
  if (
    normalized === "one_to_one_video"
    || normalized === "one_to_one_video_call"
    || normalized === "one_to_one_video_room"
  ) {
    return "video_call";
  }
  if (
    normalized === "group_audio"
    || normalized === "group_audio_room"
    || normalized === "group_voice_room"
    || normalized === "group_voice_chat"
  ) {
    return "group_voice";
  }
  if (
    normalized === "group_video_room"
    || normalized === "group_video_chat"
  ) {
    return "group_video";
  }
  if (
    normalized === "youtube_room"
    || normalized === "youtube_audio"
    || normalized === "youtube_audio_room"
    || normalized === "youtube_music"
    || normalized === "youtube_music_room"
    || normalized === "youtube_voice"
    || normalized === "youtube_voice_room"
    || normalized === "voice_youtube_room"
    || normalized === "voice_room_with_youtube"
    || normalized === "youtube_watch_party"
    || normalized === "shared_youtube_voice_room"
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

function evaluateSecurityContent(text: string, category: string) {
  const normalized = text.toLowerCase();
  const signals: string[] = [];

  if (/(?:kill|suicide|bomb|terror|weapon|shoot)/i.test(text)) {
    signals.push("violence_or_self_harm");
  }

  if (/(?:password|otp|verification code|credit card|bank account|ssn|social security)/i.test(text)) {
    signals.push("sensitive_data_request");
  }

  if (/(?:hate|slur|racial|abuse|harass)/i.test(text)) {
    signals.push("harassment_or_hate");
  }

  if (/(.)\1{8,}/.test(normalized) || normalized.length > 1200) {
    signals.push("spam_pattern");
  }

  const severity = signals.some((signal) => signal === "violence_or_self_harm" || signal === "sensitive_data_request")
    ? "high"
    : signals.length > 0
      ? "medium"
      : "low";

  return {
    allowed: signals.length === 0,
    severity: severity as SecurityIncident["severity"],
    reason: signals.length > 0
      ? `Security check flagged ${category}: ${signals.join(", ")}`
      : "Security check passed",
    signals,
  };
}

function recordSecurityIncident(input: Omit<SecurityIncident, "id" | "createdAt">) {
  const incident: SecurityIncident = {
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    ...input,
  };

  securityIncidents.push(incident);

  if (securityIncidents.length > 1000) {
    securityIncidents.splice(0, securityIncidents.length - 1000);
  }

  return incident;
}

function emitSecurityIncident(appId: string, roomId: string | undefined, incident: SecurityIncident) {
  if (!roomId) {
    return;
  }

  io.to(roomChannel(appId, roomId)).emit("security:incident", incident);
}

function withJoinedParticipant<T>(
  socket: Socket,
  errorEvent: string,
  handler: (context: {
    appId: string;
    roomId: string;
    room: RoomRecord;
    participants: Map<string, ParticipantState>;
    participant: ParticipantState;
  }) => T,
) {
  const appId = readString(socket.data.appId) || DEFAULT_CLIENT_APP_ID;
  const roomId = socket.data.roomId as string | undefined;

  if (!roomId) {
    const error = { error: "Join a room before using this SDK function" };
    socket.emit(errorEvent, error);
    return error;
  }

  const participants = getParticipants(appId, roomId);
  const participant = participants.get(socket.id);

  if (!participant) {
    const error = { error: "Participant is not in this room" };
    socket.emit(errorEvent, error);
    return error;
  }

  return handler({
    appId,
    roomId,
    room: ensureRoom(appId, roomId),
    participants,
    participant,
  });
}

function handleSendRoomMessage(
  socket: Socket,
  payload: Record<string, unknown>,
  kindOverride?: ChatMessageKind,
  callback?: (result: unknown) => void,
) {
  const result = withJoinedParticipant(socket, "message:error", ({ appId, roomId, room, participant }) => {
    if (!room.chatEnabled) {
      return { error: "Room chat is disabled" };
    }

    if (!participant.permissions.includes("chat") && !participant.permissions.includes("moderate")) {
      return { error: "Token does not allow chat" };
    }

    const senderUserId = participant.externalUserId ?? participant.userId;
    const activeBan = findActiveRoomHistoryRecord(roomChatBanHistory, appId, roomId, senderUserId);

    if (activeBan && !canManageRoom(participant, room)) {
      return {
        error: "User is chat banned in this room",
        ban: serializeRoomHistoryRecord(activeBan),
      };
    }

    const kind = kindOverride ?? readMessageKind(payload.kind ?? payload.type);
    const text = readString(payload.text ?? payload.message ?? payload.content ?? payload.caption);
    const mediaUrl = readString(payload.mediaUrl ?? payload.media_url ?? payload.url);
    const mimeType = readString(payload.mimeType ?? payload.mime_type);
    const durationSeconds = readNonNegativeNumber(payload.durationSeconds ?? payload.duration_seconds, 0);
    const replyToMessageId = readString(
      payload.replyToMessageId
        ?? payload.reply_to_message_id
        ?? payload.replyId
        ?? payload.reply_id
        ?? payload.parentMessageId
        ?? payload.parent_message_id,
    );

    if ((kind === "message" || kind === "comment") && !text) {
      return { error: "Message text is required" };
    }

    if (kind === "voice" && !isAllowedVoiceMedia(mediaUrl, mimeType)) {
      return { error: "Voice message requires an audio media URL" };
    }

    if (kind === "image" && !isAllowedImageMedia(mediaUrl, mimeType)) {
      return { error: "Image message requires png, jpg, jpeg, webp, gif, svg, or svga media" };
    }

    const replyToMessage = replyToMessageId
      ? getRoomMessages(appId, roomId).find((item) => item.id === replyToMessageId)
      : undefined;

    if (replyToMessageId && !replyToMessage) {
      return { error: "Reply target message was not found" };
    }

    const securityText = [text, readString(payload.altText ?? payload.alt_text), mediaUrl].filter(Boolean).join(" ");
    const security = evaluateSecurityContent(securityText, kind);

    if (!security.allowed) {
      const incident = recordSecurityIncident({
        appId,
        roomId,
        reporterSocketId: socket.id,
        reporterUserId: senderUserId,
        category: `message_${kind}`,
        severity: security.severity,
        message: security.reason,
        blocked: true,
        metadata: {
          signals: security.signals,
          text,
          mediaUrl,
        },
      });

      emitSecurityIncident(appId, roomId, incident);
      const blocked = {
        allowed: false,
        security,
        incident,
      };
      socket.emit("message:blocked", blocked);
      return blocked;
    }

    const now = new Date().toISOString();
    const message: ChatMessageRecord = {
      id: randomUUID(),
      appId,
      roomId,
      senderSocketId: socket.id,
      senderUserId: participant.userId,
      senderExternalUserId: participant.externalUserId,
      kind,
      text,
      mediaUrl,
      mimeType,
      durationSeconds,
      replyToMessageId,
      replyTo: replyToMessage ? createChatMessageReplyPreview(replyToMessage) : readReplyPreview(payload.replyTo ?? payload.reply_to),
      status: "sent",
      deletedForUserIds: [],
      security,
      metadata: readRecord(payload.metadata) ?? {},
      createdAt: now,
      updatedAt: now,
    };

    getRoomMessages(appId, roomId).push(message);
    trimRecords(getRoomMessages(appId, roomId), 1000);

    const eventName = kind === "comment" ? "comment:received" : "message:received";
    io.to(roomChannel(appId, roomId)).emit(eventName, serializeChatMessage(message));
    io.to(roomChannel(appId, roomId)).emit("message:received", serializeChatMessage(message));
    return { message: serializeChatMessage(message) };
  });

  callback?.(result);
}

function updateMessageStatus(
  socket: Socket,
  payload: Record<string, unknown>,
  status: "unsent" | "deleted",
  callback?: (result: unknown) => void,
) {
  const result = withJoinedParticipant(socket, "message:error", ({ appId, roomId, room, participant }) => {
    const messageId = readString(payload.messageId ?? payload.message_id ?? payload.id);
    const message = getRoomMessages(appId, roomId).find((item) => item.id === messageId);

    if (!message) {
      return { error: "Message was not found" };
    }

    const senderUserId = message.senderExternalUserId ?? message.senderUserId;
    const participantUserId = participant.externalUserId ?? participant.userId;

    if (senderUserId !== participantUserId && !canManageRoom(participant, room)) {
      return { error: "Only sender or room admin can update this message" };
    }

    if (status === "deleted" && readBoolean(payload.forMe ?? payload.for_me, false)) {
      if (!message.deletedForUserIds.includes(participantUserId)) {
        message.deletedForUserIds.push(participantUserId);
      }
    } else {
      message.status = status;
    }

    message.updatedAt = new Date().toISOString();
    const eventName = status === "unsent" ? "message:unsent" : "message:deleted";
    io.to(roomChannel(appId, roomId)).emit(eventName, serializeChatMessage(message));
    io.to(roomChannel(appId, roomId)).emit("message:updated", serializeChatMessage(message));
    return { message: serializeChatMessage(message) };
  });

  callback?.(result);
}

function updateRoomProfile(socket: Socket, payload: Record<string, unknown>) {
  withJoinedParticipant(socket, "room:error", ({ appId, roomId, room, participant }) => {
    if (!canManageRoom(participant, room)) {
      return { error: "Only room admins can update room profile" };
    }

    const updated = ensureRoom(appId, roomId, {
      name: readString(payload.name) || room.name,
      profilePictureUrl: readString(payload.profilePictureUrl ?? payload.profile_picture_url) || room.profilePictureUrl,
    });

    emitRoomUpdated(appId, roomId, updated, "room:profile");
    return { room: serializeRoom(updated) };
  });
}

function updateRoomSettings(socket: Socket, payload: Record<string, unknown>) {
  withJoinedParticipant(socket, "room:error", ({ appId, roomId, room, participant }) => {
    if (!canManageRoom(participant, room)) {
      return { error: "Only room admins can update room settings" };
    }

    const clearPassword = readBoolean(payload.clearPassword ?? payload.clear_password, false);
    const password = readString(payload.password ?? payload.roomPassword ?? payload.room_password);
    const updated = ensureRoom(appId, roomId, {
      maxParticipants: readPositiveNumber(payload.maxParticipants ?? payload.max_participants) ?? room.maxParticipants,
      maxMicCount: readPositiveNumber(payload.maxMicCount ?? payload.max_mic_count ?? payload.micAmount ?? payload.mic_amount) ?? room.maxMicCount,
      chatEnabled: readBoolean(payload.chatEnabled ?? payload.chat_enabled, room.chatEnabled),
      joinEnabled: readBoolean(payload.joinEnabled ?? payload.join_enabled, room.joinEnabled),
      entryNotificationsEnabled: readBoolean(
        payload.entryNotificationsEnabled ?? payload.entry_notifications_enabled,
        room.entryNotificationsEnabled,
      ),
      privacyType: readString(payload.privacyType ?? payload.privacy_type) || (password ? "private" : room.privacyType),
      password: clearPassword ? undefined : password || room.password,
    });

    emitRoomUpdated(appId, roomId, updated, "room:settings");
    return { room: serializeRoom(updated) };
  });
}

function updateRoomTheme(socket: Socket, payload: Record<string, unknown>) {
  withJoinedParticipant(socket, "room:error", ({ appId, roomId, room, participant }) => {
    if (!canManageRoom(participant, room)) {
      return { error: "Only room admins can update room theme" };
    }

    const theme = readRecord(payload.theme) ?? payload;
    const updated = ensureRoom(appId, roomId, {
      theme: {
        ...room.theme,
        ...theme,
      },
    });

    emitRoomUpdated(appId, roomId, updated, "room:theme");
    return { room: serializeRoom(updated) };
  });
}

function updateRoomAnnouncement(socket: Socket, payload: Record<string, unknown>) {
  withJoinedParticipant(socket, "room:error", ({ appId, roomId, room, participant }) => {
    if (!canManageRoom(participant, room)) {
      return { error: "Only room admins can update announcements" };
    }

    const text = readString(payload.text ?? payload.message ?? payload.announcement);
    const announcement = text
      ? {
        id: readString(payload.id) || room.announcement?.id || randomUUID(),
        text,
        pinned: readBoolean(payload.pinned, true),
        createdBy: participant.externalUserId ?? participant.userId,
        updatedAt: new Date().toISOString(),
      }
      : undefined;
    const updated = ensureRoom(appId, roomId, { announcement });

    io.to(roomChannel(appId, roomId)).emit("room:announcement", updated.announcement ?? null);
    emitRoomUpdated(appId, roomId, updated, "room:announcement");
    return { room: serializeRoom(updated) };
  });
}

function updateRoomAdmins(socket: Socket, payload: Record<string, unknown>) {
  withJoinedParticipant(socket, "room:error", ({ appId, roomId, room, participant }) => {
    if (!canManageRoom(participant, room)) {
      return { error: "Only room admins can update admin settings" };
    }

    const updated = ensureRoom(appId, roomId, {
      superAdmins: readStringArray(payload.superAdmins ?? payload.super_admins).length
        ? readStringArray(payload.superAdmins ?? payload.super_admins)
        : room.superAdmins,
      admins: readStringArray(payload.admins).length ? readStringArray(payload.admins) : room.admins,
    });

    emitRoomUpdated(appId, roomId, updated, "room:admins");
    return { room: serializeRoom(updated) };
  });
}

function kickRoomUser(socket: Socket, payload: Record<string, unknown>) {
  withJoinedParticipant(socket, "room:error", ({ appId, roomId, room, participants, participant }) => {
    if (!canManageRoom(participant, room)) {
      return { error: "Only room admins can kick users" };
    }

    const target = findParticipant(participants, payload);
    const targetUserId = readString(payload.targetUserId ?? payload.target_user_id)
      || target?.externalUserId
      || target?.userId;

    if (!targetUserId) {
      return { error: "targetUserId or targetSocketId is required" };
    }

    const now = new Date().toISOString();
    const durationSeconds = readNonNegativeNumber(payload.durationSeconds ?? payload.duration_seconds, 0);
    const permanent = readBoolean(payload.permanent, durationSeconds <= 0);
    const record: RoomHistoryRecord = {
      id: randomUUID(),
      appId,
      roomId,
      targetUserId,
      targetSocketId: target?.socketId ?? readString(payload.targetSocketId ?? payload.target_socket_id),
      actorUserId: participant.externalUserId ?? participant.userId,
      reason: readString(payload.reason) || "Kicked from room",
      permanent,
      expiresAt: permanent ? undefined : new Date(Date.now() + durationSeconds * 1000).toISOString(),
      active: true,
      metadata: readRecord(payload.metadata) ?? {},
      createdAt: now,
      updatedAt: now,
    };

    getRoomHistory(roomKickHistory, appId, roomId).push(record);
    emitRoomHistory(appId, roomId, "room:kick:history", roomKickHistory);

    if (target) {
      io.to(target.socketId).emit("room:kicked", serializeRoomHistoryRecord(record));
      const targetSocket = io.sockets.sockets.get(target.socketId);
      if (targetSocket) {
        leaveCurrentRoom(targetSocket, "kicked", true);
      }
    }

    return { kick: serializeRoomHistoryRecord(record) };
  });
}

function updateRoomHistoryRecord(
  socket: Socket,
  payload: Record<string, unknown>,
  store: Map<string, RoomHistoryRecord[]>,
  eventName: string,
) {
  withJoinedParticipant(socket, "room:error", ({ appId, roomId, room, participant }) => {
    if (!canManageRoom(participant, room)) {
      return { error: "Only room admins can edit history" };
    }

    const id = readString(payload.id ?? payload.historyId ?? payload.history_id);
    const record = getRoomHistory(store, appId, roomId).find((item) => item.id === id);

    if (!record) {
      return { error: "History record was not found" };
    }

    record.reason = readString(payload.reason) || record.reason;
    record.active = readBoolean(payload.active, record.active);
    record.metadata = readRecord(payload.metadata) ?? record.metadata;
    record.updatedAt = new Date().toISOString();

    emitRoomHistory(appId, roomId, eventName, store);
    return { history: serializeRoomHistoryRecord(record) };
  });
}

function cleanRoomComments(socket: Socket, payload: Record<string, unknown>) {
  withJoinedParticipant(socket, "room:error", ({ appId, roomId, room, participant }) => {
    if (!canManageRoom(participant, room)) {
      return { error: "Only room admins can clean comments" };
    }

    const targetUserId = readString(payload.targetUserId ?? payload.target_user_id);
    const cleanedIds: string[] = [];

    getRoomMessages(appId, roomId).forEach((message) => {
      const senderUserId = message.senderExternalUserId ?? message.senderUserId;
      if (message.kind === "comment" && (!targetUserId || senderUserId === targetUserId)) {
        message.status = "deleted";
        message.updatedAt = new Date().toISOString();
        cleanedIds.push(message.id);
      }
    });

    const event = {
      cleanedIds,
      cleaned_ids: cleanedIds,
      targetUserId,
      target_user_id: targetUserId,
      updatedBy: participant.externalUserId ?? participant.userId,
      updated_at: new Date().toISOString(),
    };
    io.to(roomChannel(appId, roomId)).emit("comment:cleaned", event);
    return event;
  });
}

function muteParticipantMic(socket: Socket, payload: Record<string, unknown>) {
  withJoinedParticipant(socket, "room:error", ({ appId, roomId, room, participants, participant }) => {
    const target = findParticipant(participants, payload);

    if (!target) {
      return { error: "Target participant was not found" };
    }

    const targetUserId = target.externalUserId ?? target.userId;
    const actorUserId = participant.externalUserId ?? participant.userId;
    const canMute = target.socketId === participant.socketId || actorUserId === targetUserId || canManageRoom(participant, room);

    if (!canMute) {
      return { error: "Only user, admin, or owner can change this mic state" };
    }

    const enabled = readBoolean(payload.enabled ?? payload.micEnabled ?? payload.mic_enabled, false);
    target.micEnabled = enabled;
    target.lastSeenAt = new Date().toISOString();

    io.to(target.socketId).emit("participant:mic:muted", {
      participant: serializeParticipant(target),
      micEnabled: enabled,
      mic_enabled: enabled,
      updatedBy: actorUserId,
      updated_by: actorUserId,
    });
    io.to(roomChannel(appId, roomId)).emit("participant:updated", serializeParticipant(target));
    io.to(roomChannel(appId, roomId)).emit("room:state", getRoomState(appId, roomId));
    return { participant: serializeParticipant(target) };
  });
}

function setChatBan(socket: Socket, payload: Record<string, unknown>) {
  withJoinedParticipant(socket, "chat:error", ({ appId, roomId, room, participant }) => {
    if (!canManageRoom(participant, room)) {
      return { error: "Only room admins can update chat bans" };
    }

    const targetUserId = readString(payload.targetUserId ?? payload.target_user_id);
    if (!targetUserId) {
      return { error: "targetUserId is required" };
    }

    const enabled = readBoolean(payload.enabled, true);
    const existing = findActiveRoomHistoryRecord(roomChatBanHistory, appId, roomId, targetUserId);

    if (!enabled && existing) {
      existing.active = false;
      existing.updatedAt = new Date().toISOString();
      emitRoomHistory(appId, roomId, "chat:ban:history", roomChatBanHistory);
      io.to(roomChannel(appId, roomId)).emit("chat:ban", serializeRoomHistoryRecord(existing));
      return { ban: serializeRoomHistoryRecord(existing) };
    }

    if (!enabled) {
      return { ban: null };
    }

    const durationSeconds = readNonNegativeNumber(payload.durationSeconds ?? payload.duration_seconds, 0);
    const permanent = readBoolean(payload.permanent, durationSeconds <= 0);
    const now = new Date().toISOString();
    const ban: RoomHistoryRecord = {
      id: randomUUID(),
      appId,
      roomId,
      targetUserId,
      actorUserId: participant.externalUserId ?? participant.userId,
      reason: readString(payload.reason) || "Chat banned",
      permanent,
      expiresAt: permanent ? undefined : new Date(Date.now() + durationSeconds * 1000).toISOString(),
      active: true,
      metadata: readRecord(payload.metadata) ?? {},
      createdAt: now,
      updatedAt: now,
    };

    getRoomHistory(roomChatBanHistory, appId, roomId).push(ban);
    emitRoomHistory(appId, roomId, "chat:ban:history", roomChatBanHistory);
    io.to(roomChannel(appId, roomId)).emit("chat:ban", serializeRoomHistoryRecord(ban));
    return { ban: serializeRoomHistoryRecord(ban) };
  });
}

function likeRoom(socket: Socket) {
  withJoinedParticipant(socket, "room:error", ({ appId, roomId, room, participant }) => {
    const userId = participant.externalUserId ?? participant.userId;
    const likes = getRoomLikeUsers(appId, roomId);

    likes.add(userId);
    const updated = ensureRoom(appId, roomId, { likeCount: likes.size });
    io.to(roomChannel(appId, roomId)).emit("room:like", {
      room: serializeRoom(updated),
      likeCount: updated.likeCount,
      like_count: updated.likeCount,
    });
    return { room: serializeRoom(updated) };
  });
}

function shareRoom(socket: Socket, payload: Record<string, unknown>) {
  withJoinedParticipant(socket, "room:error", ({ appId, roomId, room, participant }) => {
    const updated = ensureRoom(appId, roomId, { shareCount: room.shareCount + 1 });
    const event = {
      room: serializeRoom(updated),
      shareCount: updated.shareCount,
      share_count: updated.shareCount,
      sharedBy: participant.externalUserId ?? participant.userId,
      shared_by: participant.externalUserId ?? participant.userId,
      target: readString(payload.target),
    };
    io.to(roomChannel(appId, roomId)).emit("room:share", event);
    return event;
  });
}

function setUserBlock(socket: Socket, payload: Record<string, unknown>, active: boolean) {
  const appId = readString(socket.data.appId) || DEFAULT_CLIENT_APP_ID;
  const blockerUserId = getSocketUserKey(socket);
  const blockedUserId = readString(payload.blockedUserId ?? payload.blocked_user_id ?? payload.targetUserId ?? payload.target_user_id);

  if (!blockedUserId) {
    socket.emit("user:block:error", { error: "blockedUserId is required" });
    return;
  }

  const history = getUserBlockHistory(appId, blockerUserId);
  const existing = history.find((item) => item.blockedUserId === blockedUserId && item.active);
  const now = new Date().toISOString();
  const record = existing ?? {
    id: randomUUID(),
    appId,
    blockerUserId,
    blockedUserId,
    reason: readString(payload.reason),
    active,
    metadata: readRecord(payload.metadata) ?? {},
    createdAt: now,
    updatedAt: now,
  };

  record.active = active;
  record.reason = readString(payload.reason) || record.reason;
  record.metadata = readRecord(payload.metadata) ?? record.metadata;
  record.updatedAt = now;

  if (!existing) {
    history.push(record);
  }

  socket.emit("user:block:updated", serializeUserBlockRecord(record));
}

function readSecuritySeverity(value: unknown): SecurityIncident["severity"] | null {
  const severity = readString(value).toLowerCase();

  if (severity === "low" || severity === "medium" || severity === "high") {
    return severity;
  }

  return null;
}

function getYoutubeRoomState(appId: string, roomId: string) {
  const state = youtubeRoomStates.get(scopedKey(appId, roomId));
  return state ? serializeYoutubeRoomState(state) : null;
}

function getLivePkState(appId: string, roomId: string) {
  const state = livePkStates.get(scopedKey(appId, roomId));
  return state ? serializeLivePkState(state) : null;
}

function serializeLivePkState(state: LivePkState) {
  return {
    appId: state.appId,
    app_id: state.appId,
    roomId: state.roomId,
    room_id: Number.isFinite(Number(state.roomId)) ? Number(state.roomId) : state.roomId,
    status: state.status,
    hostUserId: state.hostUserId,
    host_user_id: state.hostUserId,
    opponentUserId: state.opponentUserId,
    opponent_user_id: state.opponentUserId,
    hostScore: state.hostScore,
    host_score: state.hostScore,
    opponentScore: state.opponentScore,
    opponent_score: state.opponentScore,
    startedAt: state.startedAt,
    started_at: state.startedAt,
    endedAt: state.endedAt,
    ended_at: state.endedAt,
    updatedAt: state.updatedAt,
    updated_at: state.updatedAt,
    metadata: state.metadata,
  };
}

function canControlLive(participant: ParticipantState) {
  return participant.permissions.includes("live_control")
    || participant.permissions.includes("moderate")
    || participant.role === "owner"
    || participant.role === "admin";
}

function readLivePkStatus(value: unknown): LivePkState["status"] | null {
  const status = readString(value).toLowerCase();

  if (status === "idle" || status === "matching" || status === "active" || status === "ended") {
    return status;
  }

  return null;
}

function readVideoEffectState(value: unknown, fallback: VideoEffectState = createDefaultVideoEffectState()) {
  const record = readRecord(value) ?? {};

  return {
    preset: readString(record.preset) || fallback.preset,
    filter: readString(record.filter) || fallback.filter,
    aiFilter: readString(record.aiFilter) || readString(record.ai_filter) || fallback.aiFilter,
    sticker: readString(record.sticker) || fallback.sticker,
    effectPackId: readString(record.effectPackId) || readString(record.effect_pack_id) || fallback.effectPackId,
    filterIntensity: readEffectLevel(record.filterIntensity ?? record.filter_intensity, fallback.filterIntensity),
    stickerIntensity: readEffectLevel(record.stickerIntensity ?? record.sticker_intensity, fallback.stickerIntensity),
    faceDetectEnabled: readBoolean(
      record.faceDetectEnabled ?? record.face_detect_enabled,
      fallback.faceDetectEnabled,
    ),
    faceLandmarksEnabled: readBoolean(
      record.faceLandmarksEnabled ?? record.face_landmarks_enabled,
      fallback.faceLandmarksEnabled,
    ),
    faceContourEnabled: readBoolean(
      record.faceContourEnabled ?? record.face_contour_enabled,
      fallback.faceContourEnabled,
    ),
    beautyEnabled: readBoolean(record.beautyEnabled ?? record.beauty_enabled, fallback.beautyEnabled),
    beautyLevel: readEffectLevel(record.beautyLevel ?? record.beauty_level, fallback.beautyLevel),
    smoothingLevel: readEffectLevel(record.smoothingLevel ?? record.smoothing_level, fallback.smoothingLevel),
    whiteningLevel: readEffectLevel(record.whiteningLevel ?? record.whitening_level, fallback.whiteningLevel),
    eyeLevel: readEffectLevel(record.eyeLevel ?? record.eye_level, fallback.eyeLevel),
    faceSlimLevel: readEffectLevel(record.faceSlimLevel ?? record.face_slim_level, fallback.faceSlimLevel),
    makeupIntensity: readEffectLevel(record.makeupIntensity ?? record.makeup_intensity, fallback.makeupIntensity),
    faceDetection: readRecord(record.faceDetection ?? record.face_detection) ?? fallback.faceDetection,
    makeup: readRecord(record.makeup) ?? fallback.makeup,
    updatedAt: new Date().toISOString(),
  };
}

function readVoiceEffectState(value: unknown, fallback: VoiceEffectState = createDefaultVoiceEffectState()) {
  const record = readRecord(value) ?? {};
  const preset = normalizeVoicePreset(record.preset ?? fallback.preset);
  const presetDefaults = createVoiceEffectPreset(preset);
  const usePresetDefaults = Object.prototype.hasOwnProperty.call(record, "preset");

  return {
    preset,
    enabled: readBoolean(record.enabled, usePresetDefaults ? presetDefaults.enabled : fallback.enabled) && preset !== "none",
    pitchSemitones: readRangedNumber(
      record.pitchSemitones ?? record.pitch_semitones,
      usePresetDefaults ? presetDefaults.pitchSemitones : fallback.pitchSemitones,
      -12,
      12,
    ),
    formantShift: readRangedNumber(
      record.formantShift ?? record.formant_shift,
      usePresetDefaults ? presetDefaults.formantShift : fallback.formantShift,
      -1,
      1,
    ),
    robotLevel: readEffectLevel(
      record.robotLevel ?? record.robot_level,
      usePresetDefaults ? presetDefaults.robotLevel : fallback.robotLevel,
    ),
    echoLevel: readEffectLevel(
      record.echoLevel ?? record.echo_level,
      usePresetDefaults ? presetDefaults.echoLevel : fallback.echoLevel,
    ),
    reverbLevel: readEffectLevel(
      record.reverbLevel ?? record.reverb_level,
      usePresetDefaults ? presetDefaults.reverbLevel : fallback.reverbLevel,
    ),
    updatedAt: new Date().toISOString(),
  };
}

function createDefaultVideoEffectState(): VideoEffectState {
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

function createDefaultVoiceEffectState(): VoiceEffectState {
  return createVoiceEffectPreset("none");
}

function createVoiceEffectPreset(preset: string): VoiceEffectState {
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

function normalizeVoicePreset(value: unknown) {
  const preset = readString(value).toLowerCase();

  if (preset === "deep" || preset === "male" || preset === "low") return "deep";
  if (preset === "chipmunk" || preset === "child" || preset === "high") return "chipmunk";
  if (preset === "robot" || preset === "robotic") return "robot";
  if (preset === "echo" || preset === "reverb") return "echo";
  if (preset === "broadcast" || preset === "studio" || preset === "radio") return "broadcast";
  return "none";
}

function readEffectLevel(value: unknown, fallback: number) {
  const numberValue = typeof value === "number" ? value : Number(readString(value));

  if (!Number.isFinite(numberValue)) {
    return fallback;
  }

  return Math.min(100, Math.max(0, numberValue));
}

function readRangedNumber(value: unknown, fallback: number, min: number, max: number) {
  const numberValue = typeof value === "number" ? value : Number(readString(value));

  if (!Number.isFinite(numberValue)) {
    return fallback;
  }

  return Math.min(max, Math.max(min, numberValue));
}

function serializeYoutubeRoomState(state: YoutubeRoomState) {
  return {
    appId: state.appId,
    app_id: state.appId,
    roomId: state.roomId,
    room_id: Number.isFinite(Number(state.roomId)) ? Number(state.roomId) : state.roomId,
    videoId: state.videoId,
    video_id: state.videoId,
    videoUrl: state.videoUrl,
    video_url: state.videoUrl,
    title: state.title,
    thumbnailUrl: state.thumbnailUrl,
    thumbnail_url: state.thumbnailUrl,
    volume: state.volume,
    playbackState: state.playbackState,
    playback_state: state.playbackState,
    playing: state.playbackState === "playing",
    positionSeconds: state.positionSeconds,
    position_seconds: state.positionSeconds,
    updatedAt: state.updatedAt,
    updated_at: state.updatedAt,
    updatedBy: state.updatedBy,
    updated_by: state.updatedBy,
  };
}

function canControlYoutube(participant: ParticipantState) {
  return participant.permissions.includes("youtube_control")
    || participant.permissions.includes("moderate")
    || participant.role === "owner"
    || participant.role === "admin"
    || participant.role === "publisher";
}

function parseYoutubeVideoId(value: string) {
  const input = readString(value);

  if (!input) {
    return "";
  }

  if (/^[a-zA-Z0-9_-]{11}$/.test(input)) {
    return input;
  }

  try {
    const url = new URL(input);
    const hostname = url.hostname.replace(/^www\./, "").toLowerCase();

    if (hostname === "youtu.be") {
      return parseYoutubePathId(url.pathname);
    }

    if (hostname === "youtube.com" || hostname.endsWith(".youtube.com")) {
      const queryVideoId = url.searchParams.get("v");

      if (queryVideoId && /^[a-zA-Z0-9_-]{11}$/.test(queryVideoId)) {
        return queryVideoId;
      }

      const pathParts = url.pathname.split("/").filter(Boolean);
      const markerIndex = pathParts.findIndex((part) => ["embed", "shorts", "live"].includes(part));

      if (markerIndex >= 0 && pathParts[markerIndex + 1]) {
        return parseYoutubePathId(pathParts[markerIndex + 1]);
      }
    }
  } catch (_error) {
    return "";
  }

  return "";
}

function parseYoutubePathId(pathOrId: string) {
  const candidate = readString(pathOrId).split(/[/?#]/)[0] ?? "";
  return /^[a-zA-Z0-9_-]{11}$/.test(candidate) ? candidate : "";
}

function readYoutubePlaybackState(value: unknown): YoutubeRoomState["playbackState"] | null {
  const state = readString(value).toLowerCase();

  if (state === "ready" || state === "playing" || state === "paused" || state === "stopped") {
    return state;
  }

  return null;
}

function getRoomMessages(appId: string, roomId: string) {
  const key = scopedKey(appId, roomId);

  if (!roomMessages.has(key)) {
    roomMessages.set(key, []);
  }

  return roomMessages.get(key)!;
}

function getRoomGifts(appId: string, roomId: string) {
  const key = scopedKey(appId, roomId);

  if (!roomGifts.has(key)) {
    roomGifts.set(key, []);
  }

  return roomGifts.get(key)!;
}

function getRoomHistory(store: Map<string, RoomHistoryRecord[]>, appId: string, roomId: string) {
  const key = scopedKey(appId, roomId);

  if (!store.has(key)) {
    store.set(key, []);
  }

  return store.get(key)!;
}

function getRoomLikeUsers(appId: string, roomId: string) {
  const key = scopedKey(appId, roomId);

  if (!roomLikeUsers.has(key)) {
    roomLikeUsers.set(key, new Set());
  }

  return roomLikeUsers.get(key)!;
}

function getUserBlockHistory(appId: string, blockerUserId: string) {
  const key = scopedKey(appId, blockerUserId);

  if (!userBlockHistory.has(key)) {
    userBlockHistory.set(key, []);
  }

  return userBlockHistory.get(key)!;
}

function findActiveRoomHistoryRecord(
  store: Map<string, RoomHistoryRecord[]>,
  appId: string,
  roomId: string,
  targetUserId: string,
) {
  if (!targetUserId) {
    return null;
  }

  const now = Date.now();
  const record = getRoomHistory(store, appId, roomId).find((item) => {
    if (!item.active || item.targetUserId !== targetUserId) {
      return false;
    }

    if (item.expiresAt && Date.parse(item.expiresAt) <= now) {
      item.active = false;
      item.updatedAt = new Date().toISOString();
      return false;
    }

    return true;
  });

  return record ?? null;
}

function serializeChatMessage(message: ChatMessageRecord) {
  return {
    id: message.id,
    appId: message.appId,
    app_id: message.appId,
    roomId: message.roomId,
    room_id: Number.isFinite(Number(message.roomId)) ? Number(message.roomId) : message.roomId,
    senderSocketId: message.senderSocketId,
    sender_socket_id: message.senderSocketId,
    senderUserId: message.senderUserId,
    sender_user_id: message.senderUserId,
    senderExternalUserId: message.senderExternalUserId,
    sender_external_user_id: message.senderExternalUserId,
    kind: message.kind,
    type: message.kind,
    text: message.text,
    message: message.text,
    mediaUrl: message.mediaUrl,
    media_url: message.mediaUrl,
    mimeType: message.mimeType,
    mime_type: message.mimeType,
    durationSeconds: message.durationSeconds,
    duration_seconds: message.durationSeconds,
    replyToMessageId: message.replyToMessageId,
    reply_to_message_id: message.replyToMessageId,
    replyTo: message.replyTo,
    reply_to: message.replyTo,
    status: message.status,
    deletedForUserIds: message.deletedForUserIds,
    deleted_for_user_ids: message.deletedForUserIds,
    security: message.security,
    metadata: message.metadata,
    createdAt: message.createdAt,
    created_at: message.createdAt,
    updatedAt: message.updatedAt,
    updated_at: message.updatedAt,
  };
}

function createChatMessageReplyPreview(message: ChatMessageRecord): ChatMessageReplyPreview {
  return {
    id: message.id,
    senderUserId: message.senderUserId,
    senderExternalUserId: message.senderExternalUserId,
    kind: message.kind,
    text: message.text,
    mediaUrl: message.mediaUrl,
    mimeType: message.mimeType,
    durationSeconds: message.durationSeconds,
    status: message.status,
    createdAt: message.createdAt,
  };
}

function readReplyPreview(value: unknown): ChatMessageReplyPreview | undefined {
  const record = readRecord(value);

  if (!record) {
    return undefined;
  }

  const id = readString(record.id ?? record.messageId ?? record.message_id);

  if (!id) {
    return undefined;
  }

  return {
    id,
    senderUserId: readString(record.senderUserId ?? record.sender_user_id),
    senderExternalUserId: readString(record.senderExternalUserId ?? record.sender_external_user_id) || undefined,
    kind: readMessageKind(record.kind ?? record.type),
    text: readString(record.text ?? record.message ?? record.caption),
    mediaUrl: readString(record.mediaUrl ?? record.media_url ?? record.url) || undefined,
    mimeType: readString(record.mimeType ?? record.mime_type) || undefined,
    durationSeconds: readNonNegativeNumber(record.durationSeconds ?? record.duration_seconds, 0),
    status: readString(record.status) === "unsent" || readString(record.status) === "deleted"
      ? readString(record.status) as "unsent" | "deleted"
      : "sent",
    createdAt: readString(record.createdAt ?? record.created_at) || new Date().toISOString(),
  };
}

function serializeGift(gift: GiftRecord) {
  return {
    id: gift.id,
    appId: gift.appId,
    app_id: gift.appId,
    roomId: gift.roomId,
    room_id: Number.isFinite(Number(gift.roomId)) ? Number(gift.roomId) : gift.roomId,
    senderSocketId: gift.senderSocketId,
    sender_socket_id: gift.senderSocketId,
    senderUserId: gift.senderUserId,
    sender_user_id: gift.senderUserId,
    senderExternalUserId: gift.senderExternalUserId,
    sender_external_user_id: gift.senderExternalUserId,
    giftId: gift.giftId,
    gift_id: gift.giftId,
    name: gift.name,
    assetUrl: gift.assetUrl,
    asset_url: gift.assetUrl,
    assetType: gift.assetType,
    asset_type: gift.assetType,
    quantity: gift.quantity,
    receiverUserId: gift.receiverUserId,
    receiver_user_id: gift.receiverUserId,
    metadata: gift.metadata,
    createdAt: gift.createdAt,
    created_at: gift.createdAt,
  };
}

function serializeRoomHistoryRecord(record: RoomHistoryRecord) {
  return {
    id: record.id,
    appId: record.appId,
    app_id: record.appId,
    roomId: record.roomId,
    room_id: Number.isFinite(Number(record.roomId)) ? Number(record.roomId) : record.roomId,
    targetUserId: record.targetUserId,
    target_user_id: record.targetUserId,
    targetSocketId: record.targetSocketId,
    target_socket_id: record.targetSocketId,
    actorUserId: record.actorUserId,
    actor_user_id: record.actorUserId,
    reason: record.reason,
    permanent: record.permanent,
    expiresAt: record.expiresAt,
    expires_at: record.expiresAt,
    active: record.active,
    metadata: record.metadata,
    createdAt: record.createdAt,
    created_at: record.createdAt,
    updatedAt: record.updatedAt,
    updated_at: record.updatedAt,
  };
}

function serializeUserBlockRecord(record: UserBlockRecord) {
  return {
    id: record.id,
    appId: record.appId,
    app_id: record.appId,
    blockerUserId: record.blockerUserId,
    blocker_user_id: record.blockerUserId,
    blockedUserId: record.blockedUserId,
    blocked_user_id: record.blockedUserId,
    reason: record.reason,
    active: record.active,
    metadata: record.metadata,
    createdAt: record.createdAt,
    created_at: record.createdAt,
    updatedAt: record.updatedAt,
    updated_at: record.updatedAt,
  };
}

function emitRoomUpdated(appId: string, roomId: string, room: RoomRecord, eventName: string) {
  io.to(roomChannel(appId, roomId)).emit(eventName, serializeRoom(room));
  io.to(roomChannel(appId, roomId)).emit("room:updated", serializeRoom(room));
  io.to(roomChannel(appId, roomId)).emit("room:state", getRoomState(appId, roomId));
}

function emitRoomHistory(
  appId: string,
  roomId: string,
  eventName: string,
  store: Map<string, RoomHistoryRecord[]>,
) {
  io.to(roomChannel(appId, roomId)).emit(eventName, {
    history: getRoomHistory(store, appId, roomId).map(serializeRoomHistoryRecord),
  });
}

function canManageRoom(participant: ParticipantState, room: RoomRecord) {
  const userId = participant.externalUserId ?? participant.userId;

  return participant.permissions.includes("moderate")
    || participant.role === "owner"
    || participant.role === "super_admin"
    || participant.role === "admin"
    || room.createdBy === userId
    || room.superAdmins.includes(userId)
    || room.admins.includes(userId);
}

function canManageRoomByIdentity(room: RoomRecord, userId: string, role: string | undefined) {
  return role === "owner"
    || role === "super_admin"
    || role === "admin"
    || room.createdBy === userId
    || room.superAdmins.includes(userId)
    || room.admins.includes(userId);
}

function findParticipant(participants: Map<string, ParticipantState>, payload: Record<string, unknown>) {
  const targetSocketId = readString(payload.targetSocketId ?? payload.target_socket_id ?? payload.socketId ?? payload.socket_id);
  const targetUserId = readString(payload.targetUserId ?? payload.target_user_id ?? payload.userId ?? payload.user_id);

  if (targetSocketId && participants.has(targetSocketId)) {
    return participants.get(targetSocketId);
  }

  if (!targetUserId) {
    return null;
  }

  return Array.from(participants.values()).find(
    (participant) => participant.userId === targetUserId || participant.externalUserId === targetUserId,
  ) ?? null;
}

function getSocketUserKey(socket: Socket) {
  return readString(socket.data.externalUserId) || readString(socket.data.userId) || socket.id;
}

function readMessageKind(value: unknown): ChatMessageKind {
  const kind = readString(value).toLowerCase();

  if (kind === "comment" || kind === "voice" || kind === "audio" || kind === "image" || kind === "photo") {
    if (kind === "audio") return "voice";
    if (kind === "photo") return "image";
    return kind;
  }

  return "message";
}

function normalizeGiftAssetType(value: unknown) {
  const raw = readString(value).toLowerCase();
  const mimeTypeMap: Record<string, string> = {
    "image/svg+xml": "svg",
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/webp": "webp",
    "image/gif": "gif",
    "application/json": "json",
    "application/x-svga": "svga",
    "application/svga": "svga",
  };

  if (mimeTypeMap[raw]) {
    return mimeTypeMap[raw];
  }

  const extension = raw.includes(".")
    ? raw.split(/[?#]/)[0].split(".").pop() ?? ""
    : raw;
  const normalized = extension === "jpeg" ? "jpg" : extension.replace(/^image\//, "");
  const allowed = new Set(["svga", "svg", "png", "jpg", "webp", "gif", "json", "lottie"]);
  return allowed.has(normalized) ? normalized : "";
}

function isAllowedImageMedia(mediaUrl: string, mimeType: string) {
  if (mimeType.startsWith("image/")) {
    return true;
  }

  return Boolean(normalizeGiftAssetType(mediaUrl));
}

function isAllowedVoiceMedia(mediaUrl: string, mimeType: string) {
  if (mimeType.startsWith("audio/")) {
    return true;
  }

  const extension = mediaUrl.split(/[?#]/)[0].split(".").pop()?.toLowerCase() ?? "";
  return ["aac", "m4a", "mp3", "ogg", "opus", "wav", "webm"].includes(extension);
}

function readBoundedNumber(value: unknown, fallback: number, min: number, max: number) {
  const numberValue = typeof value === "number" ? value : Number(readString(value));

  if (!Number.isFinite(numberValue)) {
    return fallback;
  }

  return Math.min(max, Math.max(min, Math.round(numberValue)));
}

function readAnnouncement(value: unknown, createdBy: string): RoomAnnouncement | undefined {
  const record = readRecord(value);
  const text = record ? readString(record.text ?? record.message ?? record.announcement) : readString(value);

  if (!text) {
    return undefined;
  }

  return {
    id: record ? readString(record.id) || randomUUID() : randomUUID(),
    text,
    pinned: record ? readBoolean(record.pinned, true) : true,
    createdBy,
    updatedAt: new Date().toISOString(),
  };
}

function trimRecords<T>(records: T[], max: number) {
  if (records.length > max) {
    records.splice(0, records.length - max);
  }
}

function readNonNegativeNumber(value: unknown, fallback: number) {
  const numberValue = typeof value === "number" ? value : Number(readString(value));
  return Number.isFinite(numberValue) && numberValue >= 0 ? numberValue : fallback;
}

function readClampedNumber(value: unknown, fallback: number, min: number, max: number) {
  const numberValue = typeof value === "number" ? value : Number(readString(value));

  if (!Number.isFinite(numberValue)) {
    return fallback;
  }

  return Math.min(max, Math.max(min, numberValue));
}

function getRoomState(appId: string, roomId: string) {
  const room = ensureRoom(appId, roomId);
  const participants = Array.from(getParticipants(appId, roomId).values()).map(serializeParticipant);

  return {
    room: serializeRoom(room),
    participants,
    participantCount: participants.length,
    participant_count: participants.length,
    recentMessages: getRoomMessages(appId, roomId).slice(-50).map(serializeChatMessage),
    recent_messages: getRoomMessages(appId, roomId).slice(-50).map(serializeChatMessage),
    recentGifts: getRoomGifts(appId, roomId).slice(-50).map(serializeGift),
    recent_gifts: getRoomGifts(appId, roomId).slice(-50).map(serializeGift),
  };
}

function serializeRoom(room: RoomRecord) {
  return {
    appId: room.appId,
    app_id: room.appId,
    id: room.id,
    room_id: Number.isFinite(Number(room.id)) ? Number(room.id) : room.id,
    name: room.name,
    profilePictureUrl: room.profilePictureUrl,
    profile_picture_url: room.profilePictureUrl,
    roomType: room.roomType,
    room_type: room.roomType,
    privacyType: room.privacyType,
    privacy_type: room.privacyType,
    maxParticipants: room.maxParticipants,
    max_participants: room.maxParticipants,
    maxMicCount: room.maxMicCount,
    max_mic_count: room.maxMicCount,
    chatEnabled: room.chatEnabled,
    chat_enabled: room.chatEnabled,
    joinEnabled: room.joinEnabled,
    join_enabled: room.joinEnabled,
    entryNotificationsEnabled: room.entryNotificationsEnabled,
    entry_notifications_enabled: room.entryNotificationsEnabled,
    passwordProtected: Boolean(room.password),
    password_protected: Boolean(room.password),
    theme: room.theme,
    announcement: room.announcement,
    superAdmins: room.superAdmins,
    super_admins: room.superAdmins,
    admins: room.admins,
    likeCount: room.likeCount,
    like_count: room.likeCount,
    shareCount: room.shareCount,
    share_count: room.shareCount,
    metadata: room.metadata,
    createdAt: room.createdAt,
    updatedAt: room.updatedAt,
  };
}

function serializeParticipant(participant: ParticipantState) {
  return {
    socketId: participant.socketId,
    socket_id: participant.socketId,
    appId: participant.appId,
    app_id: participant.appId,
    roomId: participant.roomId,
    room_id: Number.isFinite(Number(participant.roomId)) ? Number(participant.roomId) : participant.roomId,
    userId: participant.userId,
    user_id: participant.userId,
    externalUserId: participant.externalUserId,
    external_user_id: participant.externalUserId,
    role: participant.role,
    rtcMode: participant.rtcMode,
    rtc_mode: participant.rtcMode,
    micEnabled: participant.micEnabled,
    mic_enabled: participant.micEnabled,
    cameraEnabled: participant.cameraEnabled,
    camera_enabled: participant.cameraEnabled,
    speakerEnabled: participant.speakerEnabled,
    speaker_enabled: participant.speakerEnabled,
    noiseCancellationEnabled: participant.noiseCancellationEnabled,
    noise_cancellation_enabled: participant.noiseCancellationEnabled,
    screenShareEnabled: participant.screenShareEnabled,
    screen_share_enabled: participant.screenShareEnabled,
    videoEffects: participant.videoEffects,
    video_effects: participant.videoEffects,
    voiceEffects: participant.voiceEffects,
    voice_effects: participant.voiceEffects,
    permissions: participant.permissions,
    joinedAt: participant.joinedAt,
    joined_at: participant.joinedAt,
    lastSeenAt: participant.lastSeenAt,
    last_seen_at: participant.lastSeenAt,
  };
}
