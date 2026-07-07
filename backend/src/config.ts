import path from "path";
import type { SignOptions } from "jsonwebtoken";

const parsedDashboardSessionHours = Number(process.env.RTC_DASHBOARD_ADMIN_SESSION_HOURS ?? 12);
const parsedBillingRate = Number(process.env.RTC_BILLING_RATE_PER_MINUTE ?? 0);

export type RtcIceServerConfig = {
  urls: string | string[];
  username?: string;
  credential?: string;
  credentialType?: string;
};

function parseIceServerEntry(raw: unknown): RtcIceServerConfig | null {
  if (!raw || typeof raw !== "object") return null;

  const entry = raw as Record<string, unknown>;
  const urls = entry.urls ?? entry.url;
  const normalizedUrls = Array.isArray(urls)
    ? urls.map((url) => String(url).trim()).filter(Boolean)
    : typeof urls === "string"
      ? urls.trim()
      : "";

  if (Array.isArray(normalizedUrls) && normalizedUrls.length === 0) return null;
  if (!Array.isArray(normalizedUrls) && !normalizedUrls) return null;

  const iceServer: RtcIceServerConfig = { urls: normalizedUrls };
  const username = typeof entry.username === "string" ? entry.username.trim() : "";
  const credential = typeof entry.credential === "string" ? entry.credential : "";
  const credentialType = typeof entry.credentialType === "string" ? entry.credentialType.trim() : "";

  if (username) iceServer.username = username;
  if (credential) iceServer.credential = credential;
  if (credentialType) iceServer.credentialType = credentialType;

  return iceServer;
}

function parseIceServersJson(source: string | undefined): RtcIceServerConfig[] {
  const trimmed = source?.trim();
  if (!trimmed) return [];

  try {
    const decoded = JSON.parse(trimmed);
    if (!Array.isArray(decoded)) return [];

    const iceServers = decoded
      .map(parseIceServerEntry)
      .filter((entry): entry is RtcIceServerConfig => Boolean(entry));

    return iceServers;
  } catch {
    return [];
  }
}

export const PORT = Number(process.env.PORT ?? 4000);
export const HOST = process.env.HOST ?? "0.0.0.0";
export const RTC_TOKEN_ISSUER = "rtc-platform";
export const RTC_TOKEN_SECRET = process.env.RTC_TOKEN_SECRET ?? "rtc-dev-secret-change-me";
export const RTC_TOKEN_EXPIRES_IN: SignOptions["expiresIn"] = "1h";
export const RTC_API_KEY = process.env.RTC_API_KEY ?? "rtc-dev-api-key";
export const RTC_APP_KEY = process.env.RTC_APP_KEY ?? "rtc-dev-app-key";
export const RTC_ADMIN_KEY = process.env.RTC_ADMIN_KEY ?? "rtc-admin-dev-key";
export const DEFAULT_DASHBOARD_ADMIN_EMAIL = process.env.RTC_DASHBOARD_ADMIN_EMAIL?.trim() || "admin@gmail.com";
export const DEFAULT_DASHBOARD_ADMIN_PASSWORD = process.env.RTC_DASHBOARD_ADMIN_PASSWORD ?? "admin@gmail.com";
export const DASHBOARD_ADMIN_SESSION_TTL_MS =
  Number.isFinite(parsedDashboardSessionHours) && parsedDashboardSessionHours > 0
    ? parsedDashboardSessionHours * 60 * 60 * 1000
    : 12 * 60 * 60 * 1000;
export const RTC_TEST000_APP_ID = process.env.RTC_TEST000_APP_ID ?? "test000";
export const RTC_TEST000_APP_KEY = process.env.RTC_TEST000_APP_KEY ?? "rtc-test000-dev-app-key";
export const RTC_TEST000_APP_SECRET = process.env.RTC_TEST000_APP_SECRET ?? "rtc-test000-dev-app-secret";
export const DEFAULT_ROOM_CAPACITY = Number(process.env.RTC_DEFAULT_ROOM_CAPACITY ?? 8);
export const RTC_BILLING_RATE_PER_MINUTE =
  Number.isFinite(parsedBillingRate) && parsedBillingRate > 0 ? parsedBillingRate : 0;
export const DEFAULT_CLIENT_APP_ID = "local-rtc-client";
export const DEFAULT_BILLING_PACKAGE_ID = "growth";
export const RTC_DATA_DIR = process.env.RTC_DATA_DIR ?? path.resolve(process.cwd(), "data");
export const RTC_PLATFORM_STORE_FILE =
  process.env.RTC_PLATFORM_STORE_FILE ?? path.join(RTC_DATA_DIR, "rtc-platform-store.json");
export const RTC_ICE_SERVERS = parseIceServersJson(process.env.RTC_ICE_SERVERS_JSON);

export type BillingPackageSeed = {
  id: string;
  name: string;
  description: string;
  includedMinutes: number;
  ratePerMinute: number;
  currency: string;
};

export const DEFAULT_BILLING_PACKAGES: BillingPackageSeed[] = [
  {
    id: "starter",
    name: "Starter Minutes",
    description: "Best for pilots and low-volume apps.",
    includedMinutes: 0,
    ratePerMinute: RTC_BILLING_RATE_PER_MINUTE || 0.01,
    currency: "USD",
  },
  {
    id: "growth",
    name: "Growth Minutes",
    description: "Default package for production voice and video apps.",
    includedMinutes: 5000,
    ratePerMinute: RTC_BILLING_RATE_PER_MINUTE || 0.008,
    currency: "USD",
  },
  {
    id: "scale",
    name: "Scale Minutes",
    description: "Lower per-minute rate for companies with several apps.",
    includedMinutes: 25000,
    ratePerMinute: RTC_BILLING_RATE_PER_MINUTE || 0.006,
    currency: "USD",
  },
];
