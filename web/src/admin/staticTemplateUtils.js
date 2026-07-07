import { ADMIN_SESSION_STORAGE_KEY } from "./constants.js";
import { getRouteForPath } from "./routes.js";
import { RTC_DEFAULT_ADMIN_KEY } from "../sdk/rtcServiceSdk.js";
import {
  developerDraftKey,
  emptyAdminEditorForm,
  emptyDeveloperForm,
  genericFormRules,
  packageDraftKey,
  packagePlans,
  storedDevelopersKey,
} from "./staticTemplateData.js";

export function getPageConfig(routeId) {
  const pages = {
    overview: ["RTC SaaS Control Center", "Super Admin Dashboard", "Manage developer accounts, packages, minute-wise billing, SDK access, live calls and RTC infrastructure from one console."],
    developers: ["Accounts & Tenants", "Developer Management", "Create, edit, upgrade, suspend and monitor developer accounts who rent RTC minutes for their own apps."],
    createDeveloper: ["Developer Onboarding", "Create Developer Account", "Create a separate developer account with package, wallet, minute limit, SDK and API permission."],
    admins: ["Admin Team", "Super Admin Accounts", "Create and manage internal super admin accounts with roles, departments, 2FA and permission scope."],
    createAdmin: ["Admin Onboarding", "Create Super Admin", "Create separate Super Admin account for operations, billing, support or technical team."],
    projects: ["Apps & Channels", "RTC Projects", "Manage each developer RTC app with App ID, secret key, region, call type, webhook and security policy."],
    createProject: ["Project Builder", "Create RTC Project", "Configure project, region, voice/video services, recording, webhook, token policy and domain restrictions."],
    packages: ["Pricing & Upgrade", "Package Management", "Create minute-wise RTC packages and let Super Admin upgrade or customize package for any developer."],
    sdk: ["Developer Resources", "SDK Download Center", "Current release scope is Flutter SDK and RTC API documentation only."],
    apiKeys: ["API Security", "API Keys & Tokens", "Generate, restrict, rotate, copy and revoke developer project API keys and RTC token policy."],
    billing: ["Finance Center", "Billing & Invoices", "Track minute usage billing, recharge, invoice, tax, VAT, payment gateway and auto suspend rules."],
    wallet: ["Recharge & Balance", "Wallet Management", "Manage developer wallet recharge, bonus balance, usage deduction, threshold and auto suspend."],
    monitoring: ["Realtime Operations", "Live RTC Monitoring", "Monitor active calls, live rooms, users, duration, region, latency, packet loss, CPU, memory and logs."],
    servers: ["Infrastructure", "Server & RTC Nodes", "Configure RTC media nodes, TURN/STUN servers, regions, health checks, load balancing and failover."],
    reports: ["Analytics Export", "Reports Center", "Export revenue, minute usage, developer, billing, server and payment reports as PDF or CSV."],
    security: ["Access Control", "Security Center", "Manage roles, permissions, 2FA, login history, IP whitelist, device rules and audit logs."],
    settings: ["System Configuration", "Platform Settings", "Configure general branding, SMTP, SMS, payment gateway, storage, notifications, maintenance and cron settings."],
    support: ["Help Desk", "Support Tickets", "Manage developer support tickets for SDK integration, billing, account, server and live call issues."],
  };

  const config = pages[routeId] || pages.overview;

  return { kicker: config[0], title: config[1], description: config[2] };
}

export function readCurrentRoute() {
  return getRouteForPath(window.location.pathname);
}

export function readSelectedProjectIdFromUrl() {
  return new URLSearchParams(window.location.search).get("project") || "";
}

export function readSelectedDeveloperIdFromUrl() {
  return new URLSearchParams(window.location.search).get("developer") || "";
}

export function readSelectedAdminIdFromUrl() {
  return new URLSearchParams(window.location.search).get("admin") || "";
}

export function readStoredJson(key, fallback) {
  try {
    const rawValue = window.localStorage.getItem(key);
    if (!rawValue) return fallback;
    return JSON.parse(rawValue);
  } catch {
    return fallback;
  }
}

export function readStoredDevelopers() {
  const stored = readStoredJson(storedDevelopersKey, []);
  if (!Array.isArray(stored)) return [];

  return stored
    .filter((developer) => developer?.email && developer?.name)
    .map((developer) => ({
      id: developer.id || `stored-${developer.email}`,
      initials: developer.initials || buildInitials(developer.name, developer.company || ""),
      company: developer.company || "Unassigned",
      package: developer.package || "Starter",
      wallet: developer.wallet || "$0",
      minutes: developer.minutes || "0",
      status: developer.status || "Active",
      projects: developer.projects || "0 apps",
      createdAt: developer.createdAt || "",
      ...developer,
    }));
}

export function readDeveloperDraft() {
  const stored = readStoredJson(developerDraftKey, null);
  if (!stored || typeof stored !== "object") return emptyDeveloperForm;
  return { ...emptyDeveloperForm, ...stored };
}

export function buildInitials(name, company) {
  const source = `${name} ${company}`.trim();
  const words = source.split(/\s+/).filter(Boolean);
  return (words[0]?.[0] || "D").concat(words[1]?.[0] || words[0]?.[1] || "V").toUpperCase();
}

export function formatMoney(value, currency) {
  const amount = Number(value || 0);
  const symbol = currency === "BDT" ? "৳" : currency === "EUR" ? "€" : "$";
  return `${symbol}${amount.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

export function formatMinutes(value) {
  const minutes = Number(value || 0);
  if (minutes >= 1000000) return `${(minutes / 1000000).toFixed(minutes % 1000000 === 0 ? 0 : 1)}M`;
  if (minutes >= 1000) return `${Math.round(minutes / 1000)}K`;
  return minutes.toLocaleString("en-US");
}

export function createDeveloperRecord(values, existingDeveloper = {}) {
  const name = values.name.trim();
  const company = values.company.trim();
  const email = values.email.trim().toLowerCase();
  const currency = values.currency || existingDeveloper.currency || "USD";
  const walletValue = Number(values.wallet || 0);
  const minuteLimitValue = Number(values.minuteLimit || 0);
  const sourceEmail = existingDeveloper.sourceEmail || existingDeveloper.email || email;

  return {
    id: existingDeveloper.id || `developer-${sourceEmail}`,
    backend: Boolean(existingDeveloper.backend),
    sourceEmail,
    initials: existingDeveloper.initials || buildInitials(name, company),
    name,
    email,
    company,
    package: values.package || existingDeveloper.package || "Starter",
    wallet: formatMoney(walletValue, currency),
    walletValue,
    currency,
    minutes: formatMinutes(minuteLimitValue),
    minuteLimitValue,
    status: values.status,
    projects: existingDeveloper.projects || (values.projectPermission ? "0 apps" : "No access"),
    phone: values.phone || "",
    country: values.country || existingDeveloper.country || "Bangladesh",
    timezone: values.timezone || existingDeveloper.timezone || "Asia/Dhaka",
    projectPermission: Boolean(values.projectPermission),
    sdkDownload: Boolean(values.sdkDownload),
    billingAccess: Boolean(values.billingAccess),
    notes: values.notes || "",
    createdAt: existingDeveloper.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export function getStoredAdminKey() {
  const sessionToken = window.localStorage.getItem(ADMIN_SESSION_STORAGE_KEY) || "";
  if (sessionToken && !sessionToken.startsWith("local-admin-session-")) return sessionToken;
  return RTC_DEFAULT_ADMIN_KEY;
}

export function readResponseList(response, keys) {
  for (const key of keys) {
    if (Array.isArray(response?.[key])) return response[key];
  }

  return [];
}

export function normalizeDeveloperRecord(record) {
  const name = String(record.name || "Developer").trim();
  const company = String(record.company || record.companyName || record.company_name || "Unassigned").trim();
  const email = String(record.email || `${record.id || "developer"}@rtc.local`).trim().toLowerCase();
  const minuteLimit = Number(record.minuteLimit ?? record.minute_limit ?? record.minutes ?? 0);
  const wallet = Number(record.wallet ?? record.walletBalance ?? record.wallet_balance ?? 0);
  const currency = record.currency || "USD";

  return {
    id: record.id || `developer-${email}`,
    backend: record.backend ?? Boolean(record.id),
    sourceEmail: record.sourceEmail || record.source_email || email,
    initials: record.initials || buildInitials(name, company),
    name,
    email,
    company,
    package: record.package || record.packageName || record.package_name || "Starter",
    wallet: typeof record.wallet === "string" && record.wallet.startsWith("$") ? record.wallet : formatMoney(wallet, currency),
    walletValue: wallet,
    currency,
    minutes: record.minutes && typeof record.minutes === "string" ? record.minutes : formatMinutes(minuteLimit),
    minuteLimitValue: minuteLimit,
    status: record.status || "Active",
    projects: record.projects || (record.projectPermission === false || record.project_permission === false ? "No access" : "0 apps"),
    phone: record.phone || "",
    country: record.country || "Bangladesh",
    timezone: record.timezone || "Asia/Dhaka",
    projectPermission: record.projectPermission ?? record.project_permission ?? true,
    sdkDownload: record.sdkDownload ?? record.sdk_download ?? true,
    billingAccess: record.billingAccess ?? record.billing_access ?? true,
    notes: record.notes || "",
    createdAt: record.createdAt || record.created_at || "",
  };
}

export function parseMoneyValue(value) {
  const numericValue = Number(String(value || "").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(numericValue) ? numericValue : 0;
}

export function parseMinuteValue(value) {
  const text = String(value || "").trim().toUpperCase();
  const numericValue = Number(text.replace(/[^0-9.]/g, ""));
  if (!Number.isFinite(numericValue)) return 0;
  if (text.endsWith("M")) return Math.round(numericValue * 1000000);
  if (text.endsWith("K")) return Math.round(numericValue * 1000);
  return Math.round(numericValue);
}

export function developerToEditorValues(developer) {
  if (!developer) {
    return {
      name: "",
      company: "",
      email: "",
      phone: "",
      country: "Bangladesh",
      timezone: "Asia/Dhaka",
      currency: "USD",
      package: "Starter",
      wallet: "",
      minuteLimit: "",
      status: "Active",
      projectPermission: true,
      sdkDownload: true,
      billingAccess: true,
      notes: "",
    };
  }

  return {
    name: developer.name || "",
    company: developer.company || "",
    email: developer.email || "",
    phone: developer.phone || "",
    country: developer.country || "Bangladesh",
    timezone: developer.timezone || "Asia/Dhaka",
    currency: developer.currency || "USD",
    package: developer.package || "Starter",
    wallet: String(developer.walletValue ?? parseMoneyValue(developer.wallet)),
    minuteLimit: String(developer.minuteLimitValue ?? parseMinuteValue(developer.minutes)),
    status: developer.status || "Active",
    projectPermission: developer.projectPermission ?? true,
    sdkDownload: developer.sdkDownload ?? true,
    billingAccess: developer.billingAccess ?? true,
    notes: developer.notes || "",
  };
}

export function validateDeveloperEditor(values) {
  const errors = {};
  const email = String(values.email || "").trim().toLowerCase();
  const wallet = String(values.wallet || "").trim();
  const minuteLimit = String(values.minuteLimit || "").trim();
  const phone = String(values.phone || "").trim();

  if (!String(values.name || "").trim()) errors.name = "Developer name is required.";
  else if (String(values.name).trim().length < 2) errors.name = "Use at least 2 characters.";

  if (!String(values.company || "").trim()) errors.company = "Company name is required.";
  else if (String(values.company).trim().length < 2) errors.company = "Use at least 2 characters.";

  if (!email) errors.email = "Email address is required.";
  else if (!isValidEmail(email)) errors.email = "Enter a valid email address.";

  if (phone && !/^\+?[0-9\s()-]{7,20}$/.test(phone)) errors.phone = "Enter a valid phone number.";
  if (!wallet) errors.wallet = "Wallet balance is required.";
  else if (Number.isNaN(Number(wallet)) || Number(wallet) < 0) errors.wallet = "Enter a valid non-negative amount.";
  if (!minuteLimit) errors.minuteLimit = "Minute limit is required.";
  else if (!/^\d+$/.test(minuteLimit) || Number(minuteLimit) <= 0) errors.minuteLimit = "Enter a whole number greater than 0.";
  if (String(values.notes || "").length > 500) errors.notes = "Notes must be 500 characters or fewer.";

  return errors;
}

export function buildDeveloperPayload(values) {
  return {
    name: String(values.name || "").trim(),
    company: String(values.company || "").trim(),
    email: String(values.email || "").trim().toLowerCase(),
    phone: String(values.phone || "").trim(),
    country: values.country,
    timezone: values.timezone,
    currency: values.currency,
    packageName: values.package,
    wallet: Number(values.wallet || 0),
    minuteLimit: Number(values.minuteLimit || 0),
    status: values.status,
    projectPermission: Boolean(values.projectPermission),
    sdkDownload: Boolean(values.sdkDownload),
    billingAccess: Boolean(values.billingAccess),
    notes: String(values.notes || "").trim(),
  };
}

export function normalizeProjectRecord(record) {
  const name = record.name || record.appName || record.app_name || "RTC Project";
  const id = record.id || record.appId || record.app_id || name;
  const billingPackage = record.billingPackage || record.billing_package || {};
  const features = record.enabledFeatures || record.enabled_features || [];
  const featureText = Array.isArray(features) && features.length
    ? features.map((feature) => String(feature).replace(/_/g, " ")).join(", ")
    : "Voice, Video, Chat";

  return {
    id,
    backend: true,
    name,
    code: String(id).toUpperCase(),
    developer: record.companyName || record.company_name || record.company || "RTC Cloud",
    companyId: record.companyId || record.company_id || "",
    appId: record.appId || record.app_id || id,
    appKey: record.appKey || record.app_key || "",
    projectId: id,
    region: record.region || "global",
    environment: record.environment || "development",
    platforms: Array.isArray(record.platforms) ? record.platforms : [],
    enabledFeatures: Array.isArray(features) ? features : [],
    services: featureText,
    usage: record.usage || "0 min",
    status: record.status === "active" ? "Production" : record.status || "Testing",
    rawStatus: record.status || "active",
    packageName: record.packageName || record.package_name || billingPackage.name || "",
    billingPackageId: record.billingPackageId || record.billing_package_id || billingPackage.id || "",
    bundleId: record.bundleId || record.bundle_id || "",
    webhookUrl: record.webhookUrl || record.webhook_url || "",
    allowedOrigins: Array.isArray(record.allowedOrigins || record.allowed_origins) ? (record.allowedOrigins || record.allowed_origins) : [],
    usageLimits: record.usageLimits || record.usage_limits || {},
    securitySettings: record.securitySettings || record.security_settings || {},
    metadata: record.metadata && typeof record.metadata === "object" ? record.metadata : {},
  };
}

export function normalizeProjectDashboardRecord(record) {
  const values = getDashboardRecordValues(record);
  const name = String(pickDashboardValue(values, ["Project Name"], "RTC Project")).trim();
  const projectId = String(pickDashboardValue(values, ["App ID", "Project ID"], record.id || name)).trim() || record.id || name;
  const enabledFeatures = [
    values["Voice Calling"] ? "voice" : "",
    values["Video Calling"] ? "video" : "",
    values["Screen Share"] ? "screen share" : "",
    values["Cloud Recording"] ? "recording" : "",
    values["Live Streaming"] ? "live streaming" : "",
    values["In-app Chat"] ? "chat" : "",
  ].filter(Boolean);
  const services = enabledFeatures.length ? enabledFeatures.join(", ") : "Voice, Video, Chat";

  return {
    id: projectId,
    backend: false,
    name,
    code: String(projectId).toUpperCase(),
    developer: pickDashboardValue(values, ["Developer Account"], "RTC Cloud"),
    companyId: "",
    appId: pickDashboardValue(values, ["App ID", "Project ID"], projectId),
    appKey: pickDashboardValue(values, ["App Key", "Secret Key"], ""),
    projectId,
    region: pickDashboardValue(values, ["Primary Region"], "global"),
    environment: "development",
    platforms: [],
    enabledFeatures,
    services,
    usage: "0 min",
    status: "Testing",
    rawStatus: "active",
    packageName: "",
    billingPackageId: "",
    bundleId: "",
    webhookUrl: pickDashboardValue(values, ["Webhook URL"], ""),
    allowedOrigins: splitProjectList(pickDashboardValue(values, ["Allowed Domains"], "")),
    usageLimits: {},
    securitySettings: {},
    metadata: {
      backupRegion: pickDashboardValue(values, ["Backup Region"], "Auto"),
      callbackUrl: pickDashboardValue(values, ["Callback URL"], ""),
      ipWhitelist: pickDashboardValue(values, ["IP Whitelist"], ""),
      sourceRecordId: record.id,
    },
  };
}

export function dedupeProjectRows(rows) {
  const seen = new Set();

  return rows.filter((project) => {
    const keys = [project.id, project.projectId, project.code, project.name]
      .filter(Boolean)
      .map((value) => String(value).trim().toLowerCase());

    if (keys.some((key) => seen.has(key))) return false;
    keys.forEach((key) => seen.add(key));
    return true;
  });
}

export function buildProjectSelectOptions(rows) {
  const names = rows.map((project) => String(project.name || "").trim()).filter(Boolean);
  return Array.from(new Set([...names, "Speed Voice", "Biyebee Meet", "Game Live"]));
}

export function splitProjectList(value) {
  return String(value || "")
    .split(/[\s,]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function isProjectOriginList(value) {
  return splitProjectList(value).every((origin) => {
    if (origin === "*") return true;
    if (/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(origin)) return true;
    return isHttpsUrl(origin);
  });
}

export function formatProjectJson(value) {
  try {
    return JSON.stringify(value && typeof value === "object" ? value : {}, null, 2);
  } catch {
    return "{}";
  }
}

export function getProjectMetadataValue(project, key) {
  const metadata = project?.metadata && typeof project.metadata === "object" ? project.metadata : {};
  return typeof metadata[key] === "string" ? metadata[key] : "";
}

export function projectToEditorValues(project) {
  if (!project) {
    return {
      name: "",
      developer: "",
      companyId: "",
      appId: "",
      appKey: "",
      region: "global",
      environment: "development",
      status: "active",
      platforms: "",
      enabledFeatures: "",
      packageName: "",
      billingPackageId: "",
      bundleId: "",
      webhookUrl: "",
      allowedOrigins: "",
      backupRegion: "Auto",
      callbackUrl: "",
      ipWhitelist: "",
      usageLimitsJson: "{}",
      securitySettingsJson: "{}",
      metadataJson: "{}",
    };
  }

  const metadata = project.metadata && typeof project.metadata === "object" ? project.metadata : {};

  return {
    name: project.name || "",
    developer: project.developer || "",
    companyId: project.companyId || "",
    appId: project.projectId || project.id || project.code || "",
    appKey: project.appKey || project.appId || "",
    region: project.region || "global",
    environment: project.environment || "development",
    status: project.rawStatus === "disabled" ? "disabled" : "active",
    platforms: (project.platforms || []).join(", "),
    enabledFeatures: (project.enabledFeatures || []).join(", "),
    packageName: project.packageName || "",
    billingPackageId: project.billingPackageId || "",
    bundleId: project.bundleId || "",
    webhookUrl: project.webhookUrl || "",
    allowedOrigins: (project.allowedOrigins || []).join("\n"),
    backupRegion: getProjectMetadataValue(project, "backupRegion") || "Auto",
    callbackUrl: getProjectMetadataValue(project, "callbackUrl"),
    ipWhitelist: getProjectMetadataValue(project, "ipWhitelist"),
    usageLimitsJson: formatProjectJson(project.usageLimits),
    securitySettingsJson: formatProjectJson(project.securitySettings),
    metadataJson: formatProjectJson(metadata),
  };
}

export function parseProjectJsonField(value, label) {
  try {
    const parsed = JSON.parse(value || "{}");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { value: null, error: `${label} must be a JSON object.` };
    }
    return { value: parsed, error: "" };
  } catch {
    return { value: null, error: `${label} must be valid JSON.` };
  }
}

export function validateProjectEditor(values) {
  const errors = {};

  if (!values.name.trim()) errors.name = "Project name is required.";
  if (!values.developer.trim()) errors.developer = "Developer account is required.";
  if (!values.region.trim()) errors.region = "Region is required.";
  if (values.webhookUrl.trim() && !isHttpsUrl(values.webhookUrl.trim())) errors.webhookUrl = "Enter a valid URL.";
  if (values.callbackUrl.trim() && !isHttpsUrl(values.callbackUrl.trim())) errors.callbackUrl = "Enter a valid URL.";
  if (values.allowedOrigins.trim() && !isProjectOriginList(values.allowedOrigins)) errors.allowedOrigins = "Enter valid domains, URLs or *.";
  if (values.ipWhitelist.trim() && !isIpList(values.ipWhitelist)) errors.ipWhitelist = "Enter valid IPv4 addresses.";

  const usageLimits = parseProjectJsonField(values.usageLimitsJson, "Usage limits");
  if (usageLimits.error) errors.usageLimitsJson = usageLimits.error;
  const securitySettings = parseProjectJsonField(values.securitySettingsJson, "Security settings");
  if (securitySettings.error) errors.securitySettingsJson = securitySettings.error;
  const metadata = parseProjectJsonField(values.metadataJson, "Metadata");
  if (metadata.error) errors.metadataJson = metadata.error;

  return errors;
}

export function normalizeAdminUserRecord(record) {
  const name = String(record.name || "Super Admin").trim();
  const email = String(record.email || `${record.id || "admin"}@rtc.local`).trim().toLowerCase();
  const twoFactor = typeof record.twoFactor === "boolean" || typeof record.two_factor === "boolean"
    ? (record.twoFactor ?? record.two_factor ? "Enabled" : "Disabled")
    : record.twoFactor || record.two_factor || "Enabled";

  return {
    id: record.id || `admin-${email}`,
    backend: Boolean(record.id),
    initials: record.initials || buildInitials(name, record.department || ""),
    name,
    email,
    phone: record.phone || "",
    department: record.department || "Support",
    role: record.role || "Super Admin",
    twoFactor,
    ipWhitelist: typeof record.ipWhitelist === "boolean" || typeof record.ip_whitelist === "boolean"
      ? Boolean(record.ipWhitelist ?? record.ip_whitelist)
      : true,
    permissions: Array.isArray(record.permissions) ? record.permissions : [],
    lastLogin: record.lastLogin || record.last_login || "Never",
    status: record.status || "Active",
  };
}

export function dedupeAdminRows(rows) {
  const seenEmails = new Set();
  return rows.filter((admin) => {
    const key = String(admin.email || admin.id || admin.name).toLowerCase();
    if (seenEmails.has(key)) return false;
    seenEmails.add(key);
    return true;
  });
}

export function adminToEditorValues(admin) {
  if (!admin) return emptyAdminEditorForm;

  return {
    name: admin.name || "",
    email: admin.email || "",
    phone: admin.phone || "",
    department: admin.department || "Founder Office",
    role: admin.role || "Owner",
    twoFactor: typeof admin.twoFactor === "boolean" ? admin.twoFactor : String(admin.twoFactor || "Enabled").toLowerCase() !== "disabled",
    ipWhitelist: typeof admin.ipWhitelist === "boolean" ? admin.ipWhitelist : true,
    permissions: Array.isArray(admin.permissions) ? admin.permissions.join(", ") : String(admin.permissions || ""),
    status: admin.status || "Active",
  };
}

export function splitAdminPermissions(value) {
  return String(value || "")
    .split(/[,\n]/)
    .map((permission) => permission.trim())
    .filter(Boolean);
}

export function validateAdminEditor(values) {
  const errors = {};
  const name = String(values.name || "").trim();
  const email = String(values.email || "").trim().toLowerCase();
  const phone = String(values.phone || "").trim();

  if (!name) errors.name = "Admin name is required.";
  else if (name.length < 2) errors.name = "Use at least 2 characters.";
  if (!email) errors.email = "Email address is required.";
  else if (!isValidEmail(email)) errors.email = "Enter a valid email address.";
  if (phone && phone.length < 6) errors.phone = "Enter a valid phone number.";
  if (!String(values.department || "").trim()) errors.department = "Department is required.";
  if (!String(values.role || "").trim()) errors.role = "Role is required.";
  if (!String(values.status || "").trim()) errors.status = "Status is required.";

  return errors;
}

export function buildAdminPayload(values, selectedAdmin) {
  return {
    id: selectedAdmin?.backend ? selectedAdmin.id : undefined,
    name: String(values.name || "").trim(),
    email: String(values.email || "").trim().toLowerCase(),
    phone: String(values.phone || "").trim(),
    department: values.department,
    role: values.role,
    twoFactor: Boolean(values.twoFactor),
    ipWhitelist: Boolean(values.ipWhitelist),
    permissions: splitAdminPermissions(values.permissions),
    status: values.status || "Active",
    lastLogin: selectedAdmin?.lastLogin || "Never",
  };
}

export function getDashboardRecordValues(record) {
  return record?.values && typeof record.values === "object" ? record.values : {};
}

export function getDashboardRecordsByType(records, type) {
  return records.filter((record) => record.type === type && record.status === "active");
}

export function pickDashboardValue(values, labels, fallback = "") {
  for (const label of labels) {
    if (values[label] !== undefined && values[label] !== "") return values[label];
  }

  return fallback;
}

export function hashApiKeySeed(value) {
  const text = String(value || "rtc-api-key");
  let hash = 2166136261;

  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return (hash >>> 0).toString(36);
}

export function createApiPublicKey(seed) {
  const compactSeed = String(seed || "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toLowerCase();
  const prefix = (compactSeed.slice(-8) || "rtckey01").padEnd(8, "0").slice(0, 8);
  const suffix = hashApiKeySeed(`${seed}:${compactSeed}`).padEnd(12, "0").slice(0, 12);

  return `pub_${prefix}_${suffix}_rtc`;
}

export function getStoredApiPublicKey(values, seed) {
  const storedValue = pickDashboardValue(values, ["Public Key", "Generated Public Key", "API Key", "Api Key", "apiKey"], "");

  if (storedValue && !/[•.]{3,}/.test(storedValue)) {
    return String(storedValue);
  }

  return createApiPublicKey(seed);
}

export function maskApiPublicKey(value) {
  const key = String(value || "");
  if (key.length <= 16) return key;
  return `${key.slice(0, 10)}••••${key.slice(-4)}`;
}

export function withGeneratedApiKey(values, seed) {
  const publicKey = getStoredApiPublicKey(values, seed);

  return {
    ...values,
    "Public Key": publicKey,
  };
}

export function formatShortDate(value) {
  if (!value) return "Today";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Today";
  return date.toLocaleDateString("en-US", { month: "short", day: "2-digit" });
}

export function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function validateDeveloperAccount(values, existingEmails, mode = "activate") {
  const errors = {};
  const shouldRequire = mode === "activate";
  const getText = (field) => String(values[field] || "").trim();
  const email = getText("email").toLowerCase();
  const password = getText("password");
  const wallet = getText("wallet");
  const minuteLimit = getText("minuteLimit");
  const phone = getText("phone");

  if (shouldRequire || getText("name")) {
    if (!getText("name")) errors.name = "Developer name is required.";
    else if (getText("name").length < 2) errors.name = "Use at least 2 characters.";
  }

  if (shouldRequire || getText("company")) {
    if (!getText("company")) errors.company = "Company name is required.";
    else if (getText("company").length < 2) errors.company = "Use at least 2 characters.";
  }

  if (shouldRequire || email) {
    if (!email) errors.email = "Email address is required.";
    else if (!isValidEmail(email)) errors.email = "Enter a valid email address.";
    else if (existingEmails.has(email)) errors.email = "This email already exists.";
  }

  if (shouldRequire || password) {
    if (!password) errors.password = "Temporary password is required.";
    else if (password.length < 8) errors.password = "Use at least 8 characters.";
    else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) errors.password = "Use letters and numbers.";
  }

  if (shouldRequire || phone) {
    if (!phone) errors.phone = "Phone number is required.";
    else if (!/^\+?[0-9\s()-]{7,20}$/.test(phone)) errors.phone = "Enter a valid phone number.";
  }

  if (shouldRequire || wallet) {
    if (!wallet) errors.wallet = "Opening wallet balance is required.";
    else if (Number.isNaN(Number(wallet)) || Number(wallet) < 0) errors.wallet = "Enter a valid non-negative amount.";
  }

  if (shouldRequire || minuteLimit) {
    if (!minuteLimit) errors.minuteLimit = "Minute limit is required.";
    else if (!/^\d+$/.test(minuteLimit) || Number(minuteLimit) <= 0) errors.minuteLimit = "Enter a whole number greater than 0.";
  }

  if (getText("notes").length > 500) {
    errors.notes = "Notes must be 500 characters or fewer.";
  }

  return errors;
}

export function hasDraftContent(values) {
  return ["name", "company", "email", "password", "phone", "wallet", "minuteLimit", "notes"].some((field) => String(values[field] || "").trim());
}

export function getFieldLabel(field) {
  return field.closest("label")?.querySelector("span")?.textContent?.trim() || field.name || field.getAttribute("placeholder") || "Field";
}

export function getFieldValue(field) {
  if (field instanceof HTMLInputElement && field.type === "checkbox") {
    return field.checked ? "true" : "";
  }

  return String(field.value || "").trim();
}

export function getGenericFormFields(form) {
  return Array.from(form.querySelectorAll("input, select, textarea")).filter((field) => {
    if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement)) return false;
    return !["button", "submit", "reset", "hidden"].includes(field.type);
  });
}

export function clearGenericFormErrors(form) {
  form.querySelectorAll(".html-field-error[data-form-error]").forEach((error) => error.remove());
  form.querySelectorAll(".has-error").forEach((label) => label.classList.remove("has-error"));
  getGenericFormFields(form).forEach((field) => {
    field.removeAttribute("aria-invalid");
    field.removeAttribute("aria-describedby");
  });
}

export function setGenericFieldError(field, message, index) {
  const label = field.closest("label");
  if (!label) return;

  const errorId = `${field.closest("form")?.dataset.formId || "form"}-${index}-error`;
  label.classList.add("has-error");
  field.setAttribute("aria-invalid", "true");
  field.setAttribute("aria-describedby", errorId);

  const error = document.createElement("small");
  error.className = "html-field-error";
  error.dataset.formError = "true";
  error.id = errorId;
  error.textContent = message;
  label.appendChild(error);
}

export function isHttpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export function isDomainList(value) {
  return value.split(/\s+/).filter(Boolean).every((domain) => /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain));
}

export function isIpList(value) {
  return value.split(/\s+/).filter(Boolean).every((ip) => {
    const parts = ip.split(".");
    return parts.length === 4 && parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) >= 0 && Number(part) <= 255);
  });
}

export function validateGenericField(label, value) {
  const lowerLabel = label.toLowerCase();

  if (lowerLabel.includes("email") && !isValidEmail(value)) return "Enter a valid email address.";
  if (lowerLabel.includes("password") && value.length < 8) return "Use at least 8 characters.";
  if (lowerLabel.includes("password") && (!/[A-Za-z]/.test(value) || !/\d/.test(value))) return "Use letters and numbers.";
  if (lowerLabel.includes("phone") && !/^\+?[0-9\s()-]{7,20}$/.test(value)) return "Enter a valid phone number.";
  if ((lowerLabel.includes("url") || lowerLabel.includes("endpoint")) && !isHttpsUrl(value)) return "Enter a valid URL.";
  if (lowerLabel.includes("email") && value.length > 120) return "Use 120 characters or fewer.";
  if (lowerLabel.includes("ip") && !isIpList(value)) return "Enter valid IPv4 addresses.";
  if (lowerLabel.includes("domain") && !isDomainList(value)) return "Enter valid domain names.";
  if ((lowerLabel.includes("amount") || lowerLabel.includes("price") || lowerLabel.includes("tax") || lowerLabel.includes("port")) && (Number.isNaN(Number(value)) || Number(value) < 0)) return "Enter a valid non-negative number.";
  if (lowerLabel.includes("port") && Number(value) > 65535) return "Port must be 65535 or lower.";

  return "";
}

export function validateGenericForm(form, mode) {
  const fields = getGenericFormFields(form);
  const rules = genericFormRules[form.dataset.formId] || { required: [], title: "form" };
  const errors = [];
  const hasTypedContent = fields.some((field) => !(field instanceof HTMLSelectElement) && getFieldValue(field));

  fields.forEach((field) => {
    const label = getFieldLabel(field);
    const value = getFieldValue(field);
    const isRequired = mode === "activate" && rules.required.includes(label);

    if (isRequired && !value) {
      errors.push({ field, message: `${label} is required.` });
      return;
    }

    if (value) {
      const fieldError = validateGenericField(label, value);
      if (fieldError) errors.push({ field, message: fieldError });
    }
  });

  if (mode === "draft" && !hasTypedContent) {
    const firstEditableField = fields.find((field) => !(field instanceof HTMLSelectElement)) || fields[0];
    if (firstEditableField) errors.push({ field: firstEditableField, message: "Add at least one value before saving a draft." });
  }

  return errors;
}

export function serializeGenericForm(form) {
  const values = {};

  getGenericFormFields(form).forEach((field) => {
    values[getFieldLabel(field)] = getFieldValue(field);
  });

  form.querySelectorAll('[role="switch"]').forEach((switchButton) => {
    const label = switchButton.closest(".html-toggle-field")?.querySelector("span")?.textContent?.trim();
    if (label) values[label] = switchButton.getAttribute("aria-checked") === "true";
  });

  return values;
}

export function packageToForm(plan) {
  return {
    id: plan.id,
    packageName: plan.badge,
    monthlyPrice: plan.monthlyPrice || "",
    includedMinutes: plan.includedMinutes || "",
    overagePrice: plan.overagePrice || "",
    maxProjects: plan.maxProjects || "",
    recordingStorage: plan.recordingStorage || "",
    liveStreaming: Boolean(plan.liveStreaming),
    cloudRecording: Boolean(plan.cloudRecording),
    prioritySupport: Boolean(plan.prioritySupport),
    notes: plan.description || "",
  };
}

export function readPackageDraft() {
  const stored = readStoredJson(packageDraftKey, null);
  if (!stored || typeof stored !== "object") return packageToForm(packagePlans[1]);
  return { ...packageToForm(packagePlans[1]), ...stored };
}

export function formatPackageIncludedMinutes(value) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue) || numericValue <= 0) return "Custom minutes";
  if (numericValue >= 1000000) return `${numericValue / 1000000}M minutes`;
  return `${numericValue.toLocaleString("en-US")} minutes`;
}

export function buildPackageFeatures(form) {
  const services = form.cloudRecording ? "Voice + Video + Recording" : "Voice + Chat";
  const streaming = form.liveStreaming ? "Live streaming" : services;
  const support = form.prioritySupport ? "Priority support" : "Email support";

  return [
    formatPackageIncludedMinutes(form.includedMinutes),
    `${String(form.maxProjects || "Custom")} projects`,
    streaming,
    support,
  ];
}

export function applyPackageForm(plan, form) {
  const packageName = form.packageName.trim() || plan.badge;
  const monthlyPrice = String(form.monthlyPrice || "").trim();
  const isCustom = plan.id === "custom" || !monthlyPrice;

  return {
    ...plan,
    badge: packageName,
    price: isCustom ? "Deal" : `$${monthlyPrice}`,
    monthlyPrice,
    includedMinutes: String(form.includedMinutes || "").trim(),
    overagePrice: String(form.overagePrice || "").trim(),
    maxProjects: String(form.maxProjects || "").trim(),
    recordingStorage: String(form.recordingStorage || "").trim(),
    liveStreaming: Boolean(form.liveStreaming),
    cloudRecording: Boolean(form.cloudRecording),
    prioritySupport: Boolean(form.prioritySupport),
    description: form.notes.trim() || plan.description,
    features: buildPackageFeatures(form),
  };
}

export function getPackageFormErrors(form) {
  const errors = {};

  if (!form.packageName.trim()) errors.packageName = "Package name is required.";
  if (form.monthlyPrice && (Number.isNaN(Number(form.monthlyPrice)) || Number(form.monthlyPrice) < 0)) errors.monthlyPrice = "Monthly price must be a valid amount.";
  if (form.includedMinutes && (!/^\d+$/.test(String(form.includedMinutes)) || Number(form.includedMinutes) < 0)) errors.includedMinutes = "Included minutes must be a whole number.";
  if (form.overagePrice && (Number.isNaN(Number(form.overagePrice)) || Number(form.overagePrice) < 0)) errors.overagePrice = "Overage price must be a valid amount.";
  if (form.recordingStorage && !/^(custom|\d+)$/i.test(String(form.recordingStorage))) errors.recordingStorage = "Recording storage must be a number or Custom.";

  return errors;
}

export function validatePackageForm(form) {
  return Object.values(getPackageFormErrors(form))[0] || "";
}

export function resetDashboardScale() {
  const root = document.documentElement;
  const body = document.body;

  root.style.zoom = "100%";
  body.style.zoom = "100%";
  root.style.removeProperty("scale");
  body.style.removeProperty("scale");
  root.style.removeProperty("transform");
  body.style.removeProperty("transform");
  root.style.transformOrigin = "top left";
  body.style.transformOrigin = "top left";
}
