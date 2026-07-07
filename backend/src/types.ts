import type { Request } from "express";
import type { JwtPayload } from "jsonwebtoken";

export type RtcPermission =
  | "join"
  | "publish_audio"
  | "publish_video"
  | "screen_share"
  | "chat"
  | "signal"
  | "moderate"
  | string;

export type RtcAccessToken = JwtPayload & {
  scope: "rtc";
  appId: string;
  appKey?: string;
  userId: string;
  externalUserId?: string;
  roomId?: string;
  role: string;
  rtcMode: string;
  permissions: RtcPermission[];
};

export type ClientApp = {
  id: string;
  appKey: string;
  name: string;
  companyId: string;
  companyName: string;
  billingPackageId: string;
  environment: string;
  region: string;
  platforms: string[];
  enabledFeatures: string[];
  status: string;
  packageName?: string;
  bundleId?: string;
  webhookUrl?: string;
  allowedOrigins: string[];
  usageLimits: Record<string, unknown>;
  securitySettings: Record<string, unknown>;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type StoredApiKey = {
  id: string;
  appId: string;
  secret: string;
  secretHash: string;
  label: string;
  createdAt: string;
  lastUsedAt?: string;
  revokedAt?: string;
};

export type ExternalUser = {
  appId: string;
  externalUserId: string;
  name: string;
  email: string;
  avatarUrl?: string;
  status: string;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type RoomRecord = {
  appId: string;
  id: string;
  name: string;
  profilePictureUrl?: string;
  roomType: string;
  privacyType: string;
  maxParticipants: number;
  maxMicCount: number;
  chatEnabled: boolean;
  joinEnabled: boolean;
  entryNotificationsEnabled: boolean;
  password?: string;
  theme: Record<string, unknown>;
  announcement?: RoomAnnouncement;
  superAdmins: string[];
  admins: string[];
  likeCount: number;
  shareCount: number;
  createdBy?: string;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type SessionRecord = {
  id: string;
  appId: string;
  roomId: string;
  userId: string;
  externalUserId?: string;
  role: string;
  rtcMode: string;
  micEnabled: boolean;
  cameraEnabled: boolean;
  speakerEnabled: boolean;
  noiseCancellationEnabled: boolean;
  voiceEffects: VoiceEffectState;
  permissions: RtcPermission[];
  startedAt: string;
  endedAt?: string;
};

export type BillingPackage = {
  id: string;
  name: string;
  description: string;
  includedMinutes: number;
  ratePerMinute: number;
  currency: string;
  createdAt?: string;
  updatedAt?: string;
};

export type ManualMinuteAdjustment = {
  id: string;
  companyId: string;
  companyName: string;
  minutes: number;
  note: string;
  createdAt: string;
  createdBy: string;
};

export type DashboardDeveloperRecord = {
  id: string;
  name: string;
  email: string;
  company: string;
  packageName: string;
  wallet: number;
  currency: string;
  minuteLimit: number;
  status: string;
  phone: string;
  country: string;
  timezone: string;
  projectPermission: boolean;
  sdkDownload: boolean;
  billingAccess: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
};

export type DashboardAdminUserRecord = {
  id: string;
  name: string;
  email: string;
  phone: string;
  department: string;
  role: string;
  twoFactor: boolean;
  ipWhitelist: boolean;
  permissions: string[];
  status: string;
  lastLogin: string;
  createdAt: string;
  updatedAt: string;
};

export type DashboardRecord = {
  id: string;
  type: string;
  title: string;
  status: "draft" | "active";
  values: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type DashboardAdminProfile = {
  email: string;
  passwordSalt: string;
  passwordHash: string;
  updatedAt: string;
};

export type DashboardAdminSession = {
  token: string;
  email: string;
  createdAt: string;
  expiresAt: string;
};

export type ParticipantState = {
  socketId: string;
  appId: string;
  roomId: string;
  userId: string;
  externalUserId?: string;
  role: string;
  rtcMode: string;
  micEnabled: boolean;
  cameraEnabled: boolean;
  speakerEnabled: boolean;
  noiseCancellationEnabled: boolean;
  screenShareEnabled: boolean;
  videoEffects: VideoEffectState;
  voiceEffects: VoiceEffectState;
  permissions: RtcPermission[];
  joinedAt: string;
  lastSeenAt: string;
};

export type VideoEffectState = {
  preset: string;
  filter: string;
  aiFilter: string;
  sticker: string;
  effectPackId: string;
  filterIntensity: number;
  stickerIntensity: number;
  faceDetectEnabled: boolean;
  faceLandmarksEnabled: boolean;
  faceContourEnabled: boolean;
  beautyEnabled: boolean;
  beautyLevel: number;
  smoothingLevel: number;
  whiteningLevel: number;
  eyeLevel: number;
  faceSlimLevel: number;
  makeupIntensity: number;
  faceDetection: Record<string, unknown>;
  makeup: Record<string, unknown>;
  updatedAt?: string;
};

export type VoiceEffectState = {
  preset: string;
  enabled: boolean;
  pitchSemitones: number;
  formantShift: number;
  robotLevel: number;
  echoLevel: number;
  reverbLevel: number;
  updatedAt?: string;
};

export type YoutubeRoomState = {
  appId: string;
  roomId: string;
  videoId: string;
  videoUrl?: string;
  title?: string;
  thumbnailUrl?: string;
  volume?: number;
  playbackState: "ready" | "playing" | "paused" | "stopped";
  positionSeconds: number;
  updatedAt: string;
  updatedBy: string;
};

export type LivePkState = {
  appId: string;
  roomId: string;
  status: "idle" | "matching" | "active" | "ended";
  hostUserId: string;
  opponentUserId?: string;
  hostScore: number;
  opponentScore: number;
  startedAt?: string;
  endedAt?: string;
  updatedAt: string;
  metadata: Record<string, unknown>;
};

export type RoomAnnouncement = {
  id: string;
  text: string;
  pinned: boolean;
  createdBy: string;
  updatedAt: string;
};

export type ChatMessageKind = "message" | "comment" | "voice" | "image";

export type ChatMessageReplyPreview = {
  id: string;
  senderUserId: string;
  senderExternalUserId?: string;
  kind: ChatMessageKind;
  text: string;
  mediaUrl?: string;
  mimeType?: string;
  durationSeconds?: number;
  status: "sent" | "unsent" | "deleted";
  createdAt: string;
};

export type SecurityEvaluation = {
  allowed: boolean;
  severity: SecurityIncident["severity"];
  reason: string;
  signals: string[];
};

export type ChatMessageRecord = {
  id: string;
  appId: string;
  roomId: string;
  senderSocketId: string;
  senderUserId: string;
  senderExternalUserId?: string;
  kind: ChatMessageKind;
  text: string;
  mediaUrl?: string;
  mimeType?: string;
  durationSeconds?: number;
  replyToMessageId?: string;
  replyTo?: ChatMessageReplyPreview;
  status: "sent" | "unsent" | "deleted";
  deletedForUserIds: string[];
  security: SecurityEvaluation;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type GiftRecord = {
  id: string;
  appId: string;
  roomId: string;
  senderSocketId: string;
  senderUserId: string;
  senderExternalUserId?: string;
  giftId: string;
  name: string;
  assetUrl: string;
  assetType: string;
  quantity: number;
  receiverUserId?: string;
  metadata: Record<string, unknown>;
  createdAt: string;
};

export type RoomHistoryRecord = {
  id: string;
  appId: string;
  roomId: string;
  targetUserId: string;
  targetSocketId?: string;
  actorUserId: string;
  reason: string;
  permanent: boolean;
  expiresAt?: string;
  active: boolean;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type UserBlockRecord = {
  id: string;
  appId: string;
  blockerUserId: string;
  blockedUserId: string;
  reason: string;
  active: boolean;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type SecurityIncident = {
  id: string;
  appId: string;
  roomId?: string;
  reporterSocketId?: string;
  reporterUserId?: string;
  targetUserId?: string;
  category: string;
  severity: "low" | "medium" | "high";
  message: string;
  blocked: boolean;
  createdAt: string;
  metadata: Record<string, unknown>;
};

export type StoredRtcToken = {
  token: string;
  tokenId: string;
  appId: string;
  appKey?: string;
  userId: string;
  externalUserId?: string;
  roomId?: string;
  role: string;
  rtcMode: string;
  permissions: RtcPermission[];
  issuedAt: string;
  appSecretId?: string;
  expiresAt?: string;
  revokedAt?: string;
  lastUsedAt?: string;
};

export type ClientAuthedRequest = Request & {
  clientApp?: ClientApp;
  clientApiKey?: StoredApiKey;
};

export type PersistentPlatformStore = {
  version: number;
  savedAt: string;
  clientApps: ClientApp[];
  apiKeys: StoredApiKey[];
  sessions: SessionRecord[];
  billingPackages?: BillingPackage[];
  manualMinuteAdjustments?: ManualMinuteAdjustment[];
  dashboardDevelopers?: DashboardDeveloperRecord[];
  dashboardAdminUsers?: DashboardAdminUserRecord[];
  dashboardRecords?: DashboardRecord[];
  dashboardAdminProfile?: DashboardAdminProfile;
};
