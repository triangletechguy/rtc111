import {
  ADMIN_EMAIL_STORAGE_KEY,
  ADMIN_SESSION_STORAGE_KEY,
  DEFAULT_BILLING_PACKAGE_ID,
  FALLBACK_BILLING_PACKAGES,
  LEGACY_ADMIN_SESSION_STORAGE_KEY,
} from "./constants.js";

export function readApps(response) {
  return Array.isArray(response?.apps) ? response.apps : [];
}

export function readBillingCompanies(response) {
  if (Array.isArray(response?.companies)) return response.companies;
  if (Array.isArray(response?.billing)) return response.billing;
  return [];
}

export function readBillingPackages(response) {
  if (Array.isArray(response?.packages) && response.packages.length > 0) return response.packages;
  if (Array.isArray(response?.billingPackages) && response.billingPackages.length > 0) return response.billingPackages;
  if (Array.isArray(response?.billing_packages) && response.billing_packages.length > 0) return response.billing_packages;
  return FALLBACK_BILLING_PACKAGES;
}

export function readSdkDownloads(response) {
  return Array.isArray(response?.downloads) ? response.downloads : [];
}

export function readCredentials(response) {
  const app = response?.app ?? response?.project ?? {};

  return {
    appId: getAppId(app) || response?.appId || response?.app_id || "",
    appKey: getAppKey(app) || response?.appKey || response?.app_key || "",
    appName: getAppName(app),
    companyId: getCompanyId(app),
    companyName: getCompanyName(app),
    billingPackageId: getBillingPackageId(app),
  };
}

export function readCompanyApps(company) {
  return Array.isArray(company?.apps) ? company.apps : [];
}

export function getAppId(app) {
  return app?.appId ?? app?.app_id ?? app?.id ?? "";
}

export function getAppKey(app) {
  return app?.appKey ?? app?.app_key ?? "";
}

export function getAppName(app) {
  return app?.name ?? app?.projectName ?? app?.project_name ?? "Untitled app";
}

export function getAppStatus(app) {
  return app?.status ?? "active";
}

export function getCompanyId(record) {
  return record?.companyId ?? record?.company_id ?? getAppId(record);
}

export function getCompanyName(record) {
  return record?.companyName ?? record?.company_name ?? record?.name ?? "Untitled company";
}

export function getBillingPackageId(record) {
  return record?.billingPackageId ?? record?.billing_package_id ?? DEFAULT_BILLING_PACKAGE_ID;
}

export function getPackageName(app) {
  return app?.packageName ?? app?.package_name ?? "";
}

export function getCompanyServiceStatus(company) {
  return company?.serviceStatus ?? company?.service_status ?? inferCompanyServiceStatus(company);
}

export function inferCompanyServiceStatus(company) {
  const apps = readCompanyApps(company);

  if (!apps.length) return "active";

  const disabledApps = apps.filter((app) => getAppStatus(app) !== "active").length;
  if (disabledApps === apps.length) return "disabled";
  return disabledApps > 0 ? "partial" : "active";
}

export function getAppCount(company) {
  const appCount = getNumber(company, "appCount", "app_count");
  return appCount || readCompanyApps(company).length;
}

export function getUsedMinutes(company) {
  return getNumber(company, "usedMinutes", "used_minutes");
}

export function getIncludedMinutes(company, packages = FALLBACK_BILLING_PACKAGES) {
  const includedMinutes = getNumber(company, "includedMinutes", "included_minutes");

  if (includedMinutes > 0) return includedMinutes;
  return getBillingPackageInfo(company, packages).includedMinutes + getAddedMinutes(company);
}

export function getAddedMinutes(company) {
  return getNumber(company, "addedMinutes", "added_minutes");
}

export function getAvailableMinutes(company, packages = FALLBACK_BILLING_PACKAGES) {
  const availableMinutes = getNumber(company, "availableMinutes", "available_minutes");

  if (availableMinutes > 0) return availableMinutes;
  return Math.max(0, getIncludedMinutes(company, packages) - getUsedMinutes(company));
}

export function getBillableMinutes(company) {
  return getNumber(company, "billableMinutes", "billable_minutes");
}

export function getEstimatedAmount(company) {
  return getNumber(company, "estimatedAmount", "estimated_amount");
}

export function getUsagePercent(company, packages = FALLBACK_BILLING_PACKAGES) {
  const usedMinutes = getUsedMinutes(company);
  const includedMinutes = Math.max(1, getIncludedMinutes(company, packages), usedMinutes);
  return Math.min(100, Math.round((usedMinutes / includedMinutes) * 100));
}

export function getBillingPackageInfo(company, packages = FALLBACK_BILLING_PACKAGES) {
  const packageInfo = company?.billingPackage ?? company?.billing_package;

  if (packageInfo && typeof packageInfo === "object") {
    return {
      id: packageInfo.id ?? getBillingPackageId(company),
      name: packageInfo.name ?? getBillingPackage(getBillingPackageId(company), packages).name,
      description: packageInfo.description ?? "",
      includedMinutes: getNumber(packageInfo, "includedMinutes", "included_minutes"),
      ratePerMinute: getNumber(packageInfo, "ratePerMinute", "rate_per_minute"),
      currency: packageInfo.currency ?? "USD",
    };
  }

  return getBillingPackage(getBillingPackageId(company), packages);
}

export function getBillingPackage(packageId, packages = FALLBACK_BILLING_PACKAGES) {
  return packages.find((billingPackage) => billingPackage.id === packageId) ?? packages[1] ?? FALLBACK_BILLING_PACKAGES[1];
}

export function isDefaultPackage(packageId) {
  return FALLBACK_BILLING_PACKAGES.some((billingPackage) => billingPackage.id === packageId);
}

export function getCompanyOptions({ apps, billingCompanies }) {
  const companyMap = new Map();

  for (const company of billingCompanies) {
    const id = getCompanyId(company);
    if (!id) continue;
    companyMap.set(id, {
      id,
      name: getCompanyName(company),
      billingPackageId: getBillingPackageId(company),
    });
  }

  for (const app of apps) {
    const id = getCompanyId(app) || getAppId(app);
    if (!id || companyMap.has(id)) continue;
    companyMap.set(id, {
      id,
      name: getCompanyName(app),
      billingPackageId: getBillingPackageId(app),
    });
  }

  return Array.from(companyMap.values()).sort((a, b) => a.name.localeCompare(b.name));
}

export function findCompanyByName(companyOptions, companyName) {
  const normalizedName = companyName.trim().toLowerCase();
  if (!normalizedName) return null;
  return companyOptions.find((company) => company.name.toLowerCase() === normalizedName) ?? null;
}

export function groupAppsByCompany(apps) {
  const groupMap = new Map();

  for (const app of apps) {
    const id = getCompanyId(app) || getAppId(app);
    const group = groupMap.get(id) ?? {
      id,
      name: getCompanyName(app),
      billingPackageId: getBillingPackageId(app),
      apps: [],
    };

    group.apps.push(app);
    groupMap.set(id, group);
  }

  return Array.from(groupMap.values()).sort((a, b) => a.name.localeCompare(b.name));
}

export function getDashboardSummary({ apps, billingCompanies, companyOptions, health, monitoring, sdkDownloads }) {
  const disabledCompanyCount = billingCompanies.filter((company) => getCompanyServiceStatus(company) === "disabled").length;
  const monitoringSummary = monitoring?.summary ?? {};

  return {
    companyCount: Math.max(companyOptions.length, billingCompanies.length),
    activeCompanyCount: Math.max(companyOptions.length, billingCompanies.length) - disabledCompanyCount,
    disabledCompanyCount,
    appCount: apps.length,
    activeAppCount: apps.filter((app) => getAppStatus(app) === "active").length,
    activeApiKeys: getNumber(health, "activeApiKeys", "active_api_keys") || apps.filter((app) => getAppKey(app)).length,
    usedMinutes: billingCompanies.reduce((total, company) => total + getUsedMinutes(company), 0),
    availableMinutes: billingCompanies.reduce((total, company) => total + getAvailableMinutes(company), 0),
    addedMinutes: billingCompanies.reduce((total, company) => total + getAddedMinutes(company), 0),
    billableMinutes: billingCompanies.reduce((total, company) => total + getBillableMinutes(company), 0),
    estimatedRevenue: billingCompanies.reduce((total, company) => total + getEstimatedAmount(company), 0),
    roomCount: getNumber(monitoringSummary, "rooms", "rooms") || getNumber(health, "rooms", "rooms"),
    activeSessions: getNumber(monitoringSummary, "activeSessions", "active_sessions") || getNumber(health, "activeSessions", "active_sessions"),
    connectedParticipants: getNumber(monitoringSummary, "connectedParticipants", "connected_participants") || getNumber(health, "connectedParticipants", "connected_participants"),
    issuedTokens: getNumber(monitoringSummary, "issuedTokens", "issued_tokens") || getNumber(health, "issuedTokens", "issued_tokens"),
    activeTokens: getNumber(monitoringSummary, "activeTokens", "active_tokens") || getNumber(health, "activeTokens", "active_tokens"),
    sdkAvailable: sdkDownloads.filter((download) => download.available !== false).length,
  };
}

export function getSdkEnvValues(app, signalingUrl) {
  if (!app) return "";

  return [
    `RTC_SIGNALING_URL=${signalingUrl}`,
    `RTC_APP_ID=${getAppId(app)}`,
    `RTC_APP_KEY=${getAppKey(app)}`,
  ].join("\n");
}

export function getNumber(record, camelKey, snakeKey) {
  const value = record?.[camelKey] ?? record?.[snakeKey] ?? 0;
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : 0;
}

export function formatMinutes(value) {
  const numericValue = Number(value);

  return new Intl.NumberFormat("en", {
    maximumFractionDigits: numericValue >= 100 ? 0 : 2,
  }).format(Number.isFinite(numericValue) ? numericValue : 0);
}

export function formatCompact(value) {
  return new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(Number.isFinite(Number(value)) ? Number(value) : 0);
}

export function formatMoney(value, currency = "USD") {
  const numericValue = Number(value);

  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    maximumFractionDigits: numericValue >= 1 ? 2 : 3,
  }).format(Number.isFinite(numericValue) ? numericValue : 0);
}

export function getErrorMessage(error) {
  return error instanceof Error ? error.message : "Something went wrong";
}

export function slugify(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function readStoredAdminSession() {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(ADMIN_SESSION_STORAGE_KEY) ?? "";
}

export function saveStoredAdminSession(adminSessionToken) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ADMIN_SESSION_STORAGE_KEY, adminSessionToken);
  window.localStorage.removeItem(LEGACY_ADMIN_SESSION_STORAGE_KEY);
}

export function clearStoredAdminSession() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
  window.localStorage.removeItem(LEGACY_ADMIN_SESSION_STORAGE_KEY);
}

export function readStoredAdminEmail() {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(ADMIN_EMAIL_STORAGE_KEY) ?? "";
}

export function saveStoredAdminEmail(email) {
  if (typeof window === "undefined" || !email) return;
  window.localStorage.setItem(ADMIN_EMAIL_STORAGE_KEY, email);
}

export async function writeClipboardText(value) {
  if (navigator.clipboard?.writeText && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(value);
      return;
    } catch {
      // Fall back to document selection for restricted browser contexts.
    }
  }

  const textArea = document.createElement("textarea");
  textArea.value = value;
  textArea.setAttribute("readonly", "");
  textArea.style.position = "fixed";
  textArea.style.left = "-9999px";
  document.body.appendChild(textArea);
  textArea.select();
  document.execCommand("copy");
  document.body.removeChild(textArea);
}
