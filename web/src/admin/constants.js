export const DEFAULT_COMPANY_NAME = "Acme Communications";
export const DEFAULT_APP_NAME = "Video App";
export const DEFAULT_PACKAGE_NAME = "com.example.app";
export const DEFAULT_BILLING_PACKAGE_ID = "growth";
export const DEFAULT_ADMIN_EMAIL = "admin@gmail.com";
export const COPY_FEEDBACK_MS = 1800;
export const ADMIN_SESSION_STORAGE_KEY = "rtc-admin-dashboard-session-token";
export const LEGACY_ADMIN_SESSION_STORAGE_KEY = "rtc-admin-dashboard-key";
export const ADMIN_EMAIL_STORAGE_KEY = "rtc-admin-dashboard-email";
export const QUICK_MINUTE_AMOUNTS = [500, 1000, 5000];

export const FALLBACK_BILLING_PACKAGES = [
  {
    id: "starter",
    name: "Starter Minutes",
    description: "Pilot package for app setup and early SDK validation.",
    includedMinutes: 0,
    ratePerMinute: 0.01,
    currency: "USD",
  },
  {
    id: "growth",
    name: "Growth Minutes",
    description: "Default production package for voice, video and live rooms.",
    includedMinutes: 5000,
    ratePerMinute: 0.008,
    currency: "USD",
  },
  {
    id: "scale",
    name: "Scale Minutes",
    description: "Lower per-minute rate for companies running several apps.",
    includedMinutes: 25000,
    ratePerMinute: 0.006,
    currency: "USD",
  },
];

export const FALLBACK_SDK_DOWNLOADS = [
  {
    id: "android",
    label: "Android SDK (.aar)",
    platform: "Android",
    version: "4.2.1",
    updated: "Jul 2026",
    href: "/sdk-downloads/android",
    fileName: "android-sdk-4.2.1.aar",
    docsHref: "/sdk/android-sdk-4.2.1.md",
    clientVisible: false,
    available: true,
    uploadable: true,
  },
  {
    id: "flutter",
    label: "Flutter SDK",
    platform: "Mobile",
    version: "2.8.4",
    updated: "Jul 2026",
    href: "/sdk-downloads/flutter",
    fileName: "android-sdk-4.2.1.aar",
    docsHref: "/sdk/flutter-sdk-2.8.4.md",
    clientVisible: true,
    available: true,
  },
  {
    id: "api",
    label: "RTC API",
    platform: "Backend",
    version: "1.0.0",
    updated: "Jul 2026",
    href: "/sdk-downloads/api",
    fileName: "rtc-api-integration.md",
    docsHref: "/sdk/rtc-api-integration.md",
    clientVisible: true,
    available: true,
  },
];
