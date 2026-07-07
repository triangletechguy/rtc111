import type { Express } from "express";
import { randomUUID } from "crypto";
import {
  DEFAULT_BILLING_PACKAGES,
  DEFAULT_BILLING_PACKAGE_ID,
  DEFAULT_CLIENT_APP_ID,
  RTC_TOKEN_ISSUER,
} from "./config";
import {
  normalizeServiceStatus,
  readBoolean,
  readPermissions,
  readPositiveNumber,
  readRecord,
  readString,
  readStringArray,
} from "./requestReaders";
import type { ClientAuthedRequest, ExternalUser } from "./types";

type HttpRouteContext = Record<string, any> & {
  apiKeysBySecret: Map<string, any>;
  billingPackages: any[];
  clientApps: Map<string, any>;
  dashboardAdminUsers: Map<string, any>;
  dashboardDevelopers: Map<string, any>;
  dashboardRecords: Map<string, any>;
  issuedRtcTokens: Map<string, any>;
  roomParticipants: Map<string, Map<string, any>>;
  rooms: Map<string, any>;
  securityIncidents: any[];
  sessions: Map<string, any>;
  users: Map<string, any>;
};

export function registerHttpRoutes(app: Express, context: any) {
  const {
    apiKeysBySecret,
    billingPackages,
    clientApps,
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
    normalizeBillingPackageId,
    normalizeRtcMode,
    readAnnouncement,
    readBillingPackageRequest,
    readDashboardAdminUserRequest,
    readDashboardDeveloperRequest,
    readDashboardRecordRequest,
    requireAdminAuth,
    requireClientAuth,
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
    readVoiceEffectState,
    roomParticipants,
    cleanupExpiredTokens,
  } = context as HttpRouteContext;
  let { nextRoomId } = context;

  const serializeClientRoom = (room: any) => {
    const participantCount = getParticipants(room.appId, room.id).size;
    return {
      ...serializeRoom(room),
      participantCount,
      participant_count: participantCount,
    };
  };

  app.get("/admin/developers", requireAdminAuth, (_req, res) => {
    res.json({
      developers: Array.from(dashboardDevelopers.values()).map(serializeDashboardDeveloper),
    });
  });
  
  app.post("/admin/developers", requireAdminAuth, (req, res) => {
    const result = readDashboardDeveloperRequest(req.body);
  
    if (result.error || !result.developer) {
      res.status(400).json({ error: result.error || "Developer payload is invalid" });
      return;
    }
  
    if (Array.from(dashboardDevelopers.values()).some((developer) => developer.email === result.developer!.email)) {
      res.status(409).json({ error: "Developer email already exists" });
      return;
    }
  
    dashboardDevelopers.set(result.developer.id, result.developer);
    savePersistentPlatformStore();
  
    res.status(201).json({
      developer: serializeDashboardDeveloper(result.developer),
      developers: Array.from(dashboardDevelopers.values()).map(serializeDashboardDeveloper),
    });
  });
  
  app.patch("/admin/developers/:developerId", requireAdminAuth, (req, res) => {
    const developerId = readString(req.params.developerId);
    const existingDeveloper = dashboardDevelopers.get(developerId);
  
    if (!existingDeveloper) {
      res.status(404).json({ error: "Developer not found" });
      return;
    }
  
    const body = readRecord(req.body) ?? {};
    const result = readDashboardDeveloperRequest({
      ...existingDeveloper,
      ...body,
      id: existingDeveloper.id,
      createdAt: existingDeveloper.createdAt,
      created_at: existingDeveloper.createdAt,
    });
  
    if (result.error || !result.developer) {
      res.status(400).json({ error: result.error || "Developer payload is invalid" });
      return;
    }
  
    if (
      Array.from(dashboardDevelopers.values()).some((developer) => (
        developer.id !== existingDeveloper.id && developer.email === result.developer!.email
      ))
    ) {
      res.status(409).json({ error: "Developer email already exists" });
      return;
    }
  
    dashboardDevelopers.set(existingDeveloper.id, result.developer);
    savePersistentPlatformStore();
  
    res.json({
      developer: serializeDashboardDeveloper(result.developer),
      developers: Array.from(dashboardDevelopers.values()).map(serializeDashboardDeveloper),
    });
  });
  
  app.get("/admin/admin-users", requireAdminAuth, (_req, res) => {
    res.json({
      admins: Array.from(dashboardAdminUsers.values()).map(serializeDashboardAdminUser),
      adminUsers: Array.from(dashboardAdminUsers.values()).map(serializeDashboardAdminUser),
      admin_users: Array.from(dashboardAdminUsers.values()).map(serializeDashboardAdminUser),
    });
  });
  
  app.post("/admin/admin-users", requireAdminAuth, (req, res) => {
    const result = readDashboardAdminUserRequest(req.body);
  
    if (result.error || !result.adminUser) {
      res.status(400).json({ error: result.error || "Admin user payload is invalid" });
      return;
    }
  
    if (Array.from(dashboardAdminUsers.values()).some((adminUser) => adminUser.email === result.adminUser!.email)) {
      res.status(409).json({ error: "Admin email already exists" });
      return;
    }
  
    dashboardAdminUsers.set(result.adminUser.id, result.adminUser);
    savePersistentPlatformStore();
  
    res.status(201).json({
      admin: serializeDashboardAdminUser(result.adminUser),
      adminUser: serializeDashboardAdminUser(result.adminUser),
      admin_user: serializeDashboardAdminUser(result.adminUser),
      admins: Array.from(dashboardAdminUsers.values()).map(serializeDashboardAdminUser),
    });
  });
  
  app.patch("/admin/admin-users/:adminUserId", requireAdminAuth, (req, res) => {
    const adminUserId = readString(req.params.adminUserId);
    const normalizedAdminUserId = adminUserId.toLowerCase();
    const existingAdminUser =
      dashboardAdminUsers.get(adminUserId) ||
      Array.from(dashboardAdminUsers.values()).find((adminUser) => adminUser.email === normalizedAdminUserId);
  
    if (!existingAdminUser) {
      res.status(404).json({ error: "Admin user not found" });
      return;
    }
  
    const body = readRecord(req.body) ?? {};
    const result = readDashboardAdminUserRequest({
      ...existingAdminUser,
      ...body,
      id: existingAdminUser.id,
      createdAt: existingAdminUser.createdAt,
      lastLogin: body.lastLogin ?? body.last_login ?? existingAdminUser.lastLogin,
    });
  
    if (result.error || !result.adminUser) {
      res.status(400).json({ error: result.error || "Admin user payload is invalid" });
      return;
    }
  
    if (
      Array.from(dashboardAdminUsers.values()).some((adminUser) => (
        adminUser.id !== existingAdminUser.id && adminUser.email === result.adminUser!.email
      ))
    ) {
      res.status(409).json({ error: "Admin email already exists" });
      return;
    }
  
    dashboardAdminUsers.set(existingAdminUser.id, result.adminUser);
    savePersistentPlatformStore();
  
    res.json({
      admin: serializeDashboardAdminUser(result.adminUser),
      adminUser: serializeDashboardAdminUser(result.adminUser),
      admin_user: serializeDashboardAdminUser(result.adminUser),
      admins: Array.from(dashboardAdminUsers.values()).map(serializeDashboardAdminUser),
    });
  });
  
  app.get("/admin/dashboard-records", requireAdminAuth, (req, res) => {
    const requestedType = readString(req.query.type).toLowerCase();
    const records = Array.from(dashboardRecords.values())
      .filter((record) => !requestedType || record.type === requestedType)
      .sort((left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt))
      .map(serializeDashboardRecord);
  
    res.json({ records, dashboardRecords: records, dashboard_records: records });
  });
  
  app.post("/admin/dashboard-records", requireAdminAuth, (req, res) => {
    const result = readDashboardRecordRequest(req.body);
  
    if (result.error || !result.record) {
      res.status(400).json({ error: result.error || "Dashboard record payload is invalid" });
      return;
    }
  
    dashboardRecords.set(result.record.id, result.record);
    savePersistentPlatformStore();
  
    res.status(201).json({
      record: serializeDashboardRecord(result.record),
      records: Array.from(dashboardRecords.values()).map(serializeDashboardRecord),
    });
  });
  
  app.get("/admin/apps", requireAdminAuth, (_req, res) => {
    res.json({
      apps: Array.from(clientApps.values()).map(serializeClientApp),
    });
  });
  
  app.get("/admin/monitoring", requireAdminAuth, (_req, res) => {
    cleanupExpiredTokens();
  
    const generatedAt = new Date().toISOString();
    const activeSessions = Array.from(sessions.values()).filter((session) => !session.endedAt);
  
    res.json({
      generatedAt,
      generated_at: generatedAt,
      summary: {
        rooms: rooms.size,
        users: users.size,
        connectedParticipants: Array.from(roomParticipants.values()).reduce(
          (count, participants) => count + participants.size,
          0,
        ),
        connected_participants: Array.from(roomParticipants.values()).reduce(
          (count, participants) => count + participants.size,
          0,
        ),
        activeSessions: activeSessions.length,
        active_sessions: activeSessions.length,
        issuedTokens: issuedRtcTokens.size,
        issued_tokens: issuedRtcTokens.size,
        activeTokens: Array.from(issuedRtcTokens.values()).filter((token) => isStoredTokenActive(token)).length,
        active_tokens: Array.from(issuedRtcTokens.values()).filter((token) => isStoredTokenActive(token)).length,
        securityIncidents: securityIncidents.length,
        security_incidents: securityIncidents.length,
      },
      rooms: Array.from(rooms.values()).map((room) => ({
        ...serializeRoom(room),
        state: getRoomState(room.appId, room.id),
        participantCount: getParticipants(room.appId, room.id).size,
        participant_count: getParticipants(room.appId, room.id).size,
      })),
      sessions: Array.from(sessions.values())
        .slice()
        .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))
        .slice(0, 100)
        .map((session) => ({
          ...session,
          durationSeconds: getSessionDurationSeconds(session),
          duration_seconds: getSessionDurationSeconds(session),
          billableMinutes: getSessionBillableMinutes(session),
          billable_minutes: getSessionBillableMinutes(session),
          active: !session.endedAt,
        })),
      securityIncidents: securityIncidents.slice(-100).reverse(),
      security_incidents: securityIncidents.slice(-100).reverse(),
    });
  });
  
  app.get("/admin/billing/companies", requireAdminAuth, (_req, res) => {
    const generatedAt = new Date().toISOString();
    const billing = getKnownCompanyIds().map((companyId) => getCompanyBillingSummary(companyId, { generatedAt }));
    const packages = billingPackages.map(serializeBillingPackage);
  
    res.json({
      generatedAt,
      generated_at: generatedAt,
      packages,
      billingPackages: packages,
      billing_packages: packages,
      ratePerMinute: null,
      rate_per_minute: null,
      currency: "USD",
      paymentGateway: false,
      payment_gateway: false,
      billing,
      companies: billing,
    });
  });
  
  app.get("/admin/billing/packages", requireAdminAuth, (_req, res) => {
    res.json({
      packages: billingPackages.map(serializeBillingPackage),
      billingPackages: billingPackages.map(serializeBillingPackage),
      billing_packages: billingPackages.map(serializeBillingPackage),
    });
  });
  
  app.post("/admin/billing/packages", requireAdminAuth, (req, res) => {
    const result = readBillingPackageRequest(req.body);
  
    if (result.error || !result.billingPackage) {
      res.status(400).json({ error: result.error || "Package payload is invalid" });
      return;
    }
  
    if (billingPackages.some((billingPackage) => billingPackage.id === result.billingPackage!.id)) {
      res.status(409).json({ error: "Package already exists. Use PATCH to update it." });
      return;
    }
  
    upsertBillingPackage(result.billingPackage);
  
    res.status(201).json({
      package: serializeBillingPackage(result.billingPackage),
      billingPackage: serializeBillingPackage(result.billingPackage),
      billing_package: serializeBillingPackage(result.billingPackage),
      packages: billingPackages.map(serializeBillingPackage),
    });
  });
  
  app.patch("/admin/billing/packages/:packageId", requireAdminAuth, (req, res) => {
    const packageId = normalizeBillingPackageId(readString(req.params.packageId));
    const existingPackage = packageId ? getBillingPackage(packageId) : null;
  
    if (!packageId || !existingPackage) {
      res.status(404).json({ error: "Package not found" });
      return;
    }
  
    const result = readBillingPackageRequest(req.body, existingPackage, packageId);
  
    if (result.error || !result.billingPackage) {
      res.status(400).json({ error: result.error || "Package payload is invalid" });
      return;
    }
  
    upsertBillingPackage(result.billingPackage);
  
    res.json({
      package: serializeBillingPackage(result.billingPackage),
      billingPackage: serializeBillingPackage(result.billingPackage),
      billing_package: serializeBillingPackage(result.billingPackage),
      packages: billingPackages.map(serializeBillingPackage),
    });
  });
  
  app.delete("/admin/billing/packages/:packageId", requireAdminAuth, (req, res) => {
    const packageId = normalizeBillingPackageId(readString(req.params.packageId));
  
    if (!packageId || !billingPackages.some((billingPackage) => billingPackage.id === packageId)) {
      res.status(404).json({ deleted: false, error: "Package not found" });
      return;
    }
  
    if (DEFAULT_BILLING_PACKAGES.some((billingPackage) => billingPackage.id === packageId)) {
      res.status(400).json({ deleted: false, error: "Default packages cannot be deleted" });
      return;
    }
  
    if (Array.from(clientApps.values()).some((clientApp) => clientApp.billingPackageId === packageId)) {
      res.status(409).json({ deleted: false, error: "Package is assigned to one or more companies" });
      return;
    }
  
    deleteBillingPackage(packageId);
  
    res.json({
      deleted: true,
      packageId,
      package_id: packageId,
      packages: billingPackages.map(serializeBillingPackage),
    });
  });
  
  app.post("/admin/billing/companies/:companyId/minutes", requireAdminAuth, (req, res) => {
    const requestedCompanyId = readString(req.params.companyId);
    const selectedApp = clientApps.get(requestedCompanyId);
    const companyId = selectedApp ? getClientAppCompanyId(selectedApp) : requestedCompanyId;
    const companyApps = getCompanyApps(companyId);
  
    if (!companyId || companyApps.length === 0) {
      res.status(404).json({ error: "Company not found" });
      return;
    }
  
    const minutes = readPositiveNumber(req.body?.minutes ?? req.body?.add_minutes ?? req.body?.addMinutes);
  
    if (!minutes) {
      res.status(400).json({ error: "minutes must be greater than 0" });
      return;
    }
  
    if (minutes > 10000000) {
      res.status(400).json({ error: "minutes must be 10,000,000 or less" });
      return;
    }
  
    const adjustment = createManualMinuteAdjustment({
      companyId,
      companyName: companyApps[0]?.companyName || companyId,
      minutes,
      note: readString(req.body?.note) || "Admin minute top-up",
      createdBy: readString(req.body?.created_by) || readString(req.body?.createdBy) || "admin",
    });
    const generatedAt = new Date().toISOString();
  
    res.status(201).json({
      adjustment: serializeManualMinuteAdjustment(adjustment),
      billing: getCompanyBillingSummary(companyId, { generatedAt }),
    });
  });
  
  app.patch("/admin/billing/companies/:companyId/package", requireAdminAuth, (req, res) => {
    const requestedCompanyId = readString(req.params.companyId);
    const selectedApp = clientApps.get(requestedCompanyId);
    const companyId = selectedApp ? getClientAppCompanyId(selectedApp) : requestedCompanyId;
    const companyApps = getCompanyApps(companyId);
    const requestedBillingPackageId =
      readString(req.body?.billing_package_id) ||
      readString(req.body?.billingPackageId) ||
      readString(req.body?.package_id) ||
      readString(req.body?.packageId);
    const normalizedBillingPackageId = normalizeBillingPackageId(requestedBillingPackageId);
  
    if (!companyId || companyApps.length === 0) {
      res.status(404).json({ error: "Company not found" });
      return;
    }
  
    if (!normalizedBillingPackageId) {
      res.status(400).json({
        error: "billing_package_id is invalid",
        packages: billingPackages.map(serializeBillingPackage),
      });
      return;
    }
  
    updateCompanyBillingPackage(companyId, normalizedBillingPackageId);
  
    res.json({
      billing: getCompanyBillingSummary(companyId),
    });
  });
  
  app.patch("/admin/billing/companies/:companyId/service", requireAdminAuth, (req, res) => {
    const requestedCompanyId = readString(req.params.companyId);
    const selectedApp = clientApps.get(requestedCompanyId);
    const companyId = selectedApp ? getClientAppCompanyId(selectedApp) : requestedCompanyId;
    const companyApps = getCompanyApps(companyId);
    const status = normalizeServiceStatus(req.body?.status ?? req.body?.service_status ?? req.body?.serviceStatus);
  
    if (!companyId || companyApps.length === 0) {
      res.status(404).json({ error: "Company not found" });
      return;
    }
  
    if (!status) {
      res.status(400).json({ error: "status must be active or disabled" });
      return;
    }
  
    const result = updateCompanyServiceStatus(companyId, status);
  
    res.json({
      ...result,
      billing: getCompanyBillingSummary(companyId),
    });
  });
  
  app.post("/admin/apps", requireAdminAuth, (req, res) => {
    const name = readString(req.body?.name) || readString(req.body?.app_name);
  
    if (!name) {
      res.status(400).json({ error: "name is required" });
      return;
    }
  
    const requestedAppId = readString(req.body?.app_id) || readString(req.body?.appId);
    const companyName = readString(req.body?.company_name) || readString(req.body?.companyName) || name;
    const requestedCompanyId = readString(req.body?.company_id) || readString(req.body?.companyId);
    const companyId = slugify(requestedCompanyId || companyName) || createUniqueCompanyId(companyName || name);
    const requestedBillingPackageId =
      readString(req.body?.billing_package_id) ||
      readString(req.body?.billingPackageId) ||
      readString(req.body?.billing_package) ||
      readString(req.body?.billingPackage);
    const normalizedBillingPackageId = normalizeBillingPackageId(requestedBillingPackageId);
  
    if (requestedBillingPackageId && !normalizedBillingPackageId) {
      res.status(400).json({
        error: "billing_package_id is invalid",
        packages: billingPackages.map(serializeBillingPackage),
      });
      return;
    }
  
    const billingPackageId =
      normalizedBillingPackageId ||
      getExistingCompanyBillingPackageId(companyId) ||
      DEFAULT_BILLING_PACKAGE_ID;
    const packageName = readString(req.body?.package_name) || readString(req.body?.packageName);
    const bundleId = readString(req.body?.bundle_id) || readString(req.body?.bundleId);
    const environment = readString(req.body?.environment) || "development";
    const region = readString(req.body?.region) || "global";
    const appType = readString(req.body?.app_type) || readString(req.body?.appType);
    const allowedOrigins = readStringArray(req.body?.allowed_origins ?? req.body?.allowedOrigins);
    const requestedPlatforms = readStringArray(req.body?.platforms);
    const requestedFeatures = readStringArray(req.body?.enabled_features ?? req.body?.enabledFeatures);
    const webhookUrl = readString(req.body?.webhook_url) || readString(req.body?.webhookUrl);
    const usageLimits = readRecord(req.body?.usage_limits ?? req.body?.usageLimits) ?? defaultUsageLimits();
    const securitySettings = readRecord(req.body?.security_settings ?? req.body?.securitySettings) ?? defaultSecuritySettings();
    const metadata = {
      ...(readRecord(req.body?.metadata) ?? {}),
      ...(appType ? { appType } : {}),
    };
    const keyLabel = readString(req.body?.key_label) || readString(req.body?.keyLabel) || "Production App Secret";
    const appId = createUniqueAppId(requestedAppId || name);
    const { app: clientApp, apiKey } = createClientApp({
      id: appId,
      name,
      companyId,
      companyName,
      billingPackageId,
      environment,
      region,
      platforms: requestedPlatforms.length > 0 ? requestedPlatforms : inferPlatforms({ packageName, bundleId }),
      enabledFeatures: requestedFeatures.length > 0 ? requestedFeatures : defaultEnabledFeatures(appType),
      packageName,
      bundleId,
      webhookUrl,
      allowedOrigins,
      usageLimits,
      securitySettings,
      metadata,
      keyLabel,
    });
  
    if (normalizedBillingPackageId) {
      updateCompanyBillingPackage(companyId, normalizedBillingPackageId);
    }
  
    const serializedApp = serializeClientApp(clientApp);
    const serializedServerKey = serializeApiKey(apiKey, true);
    const publicBaseUrl = getPublicBaseUrl(req);
  
    res.status(201).json({
      project: serializedApp,
      app: serializedApp,
      projectId: clientApp.id,
      project_id: clientApp.id,
      appId: clientApp.id,
      app_id: clientApp.id,
      appKey: clientApp.appKey,
      app_key: clientApp.appKey,
      appSecret: apiKey.secret,
      app_secret: apiKey.secret,
      apiKey: serializedServerKey,
      api_key: apiKey.secret,
      billingPackage: serializeBillingPackage(getBillingPackage(billingPackageId)),
      billing_package: serializeBillingPackage(getBillingPackage(billingPackageId)),
      serverKey: serializedServerKey,
      server_key: serializedServerKey,
      serverSecret: apiKey.secret,
      server_secret: apiKey.secret,
      integration: {
        apiBaseUrl: publicBaseUrl,
        api_base_url: publicBaseUrl,
        projectId: clientApp.id,
        project_id: clientApp.id,
        appId: clientApp.id,
        app_id: clientApp.id,
        appKey: clientApp.appKey,
        app_key: clientApp.appKey,
        appSecret: apiKey.secret,
        app_secret: apiKey.secret,
        authorizationHeader: `Bearer ${apiKey.secret}`,
        authorization_header: `Bearer ${apiKey.secret}`,
        serverAuthorizationHeader: `Bearer ${apiKey.secret}`,
        server_authorization_header: `Bearer ${apiKey.secret}`,
      },
    });
  });
  
  app.get("/admin/apps/:appId", requireAdminAuth, (req, res) => {
    const appId = readString(req.params.appId);
    const clientApp = clientApps.get(appId);
  
    if (!clientApp) {
      res.status(404).json({ error: "Client app not found" });
      return;
    }
  
    res.json({
      app: serializeClientApp(clientApp),
      apiKeys: Array.from(apiKeysBySecret.values())
        .filter((apiKey) => apiKey.appId === appId)
        .map((apiKey) => serializeApiKey(apiKey)),
    });
  });
  
  app.patch("/admin/apps/:appId", requireAdminAuth, (req, res) => {
    const appId = readString(req.params.appId);
    const clientApp = clientApps.get(appId);
  
    if (!clientApp) {
      res.status(404).json({ error: "Client app not found" });
      return;
    }
  
    const body = readRecord(req.body) ?? {};
    const hasBodyKey = (key: string) => Object.prototype.hasOwnProperty.call(body, key);
    const readBodyString = (...keys: string[]) => {
      for (const key of keys) {
        if (hasBodyKey(key)) return readString(body[key]);
      }
  
      return undefined;
    };
    const readBodyStringArray = (...keys: string[]) => {
      for (const key of keys) {
        if (hasBodyKey(key)) return readStringArray(body[key]);
      }
  
      return undefined;
    };
    const readBodyRecord = (...keys: string[]) => {
      for (const key of keys) {
        if (hasBodyKey(key)) return readRecord(body[key]);
      }
  
      return undefined;
    };
  
    const name = readBodyString("name", "projectName", "project_name", "appName", "app_name");
    if (name !== undefined) {
      if (!name) {
        res.status(400).json({ error: "name is required" });
        return;
      }
      clientApp.name = name;
    }
  
    const companyName = readBodyString("companyName", "company_name", "company");
    if (companyName !== undefined) {
      if (!companyName) {
        res.status(400).json({ error: "company_name is required" });
        return;
      }
      clientApp.companyName = companyName;
    }
  
    const companyId = readBodyString("companyId", "company_id");
    if (companyId !== undefined || companyName !== undefined) {
      const normalizedCompanyId = slugify(companyId || companyName || clientApp.companyName);
      if (normalizedCompanyId) clientApp.companyId = normalizedCompanyId;
    }
  
    const billingPackageId = readBodyString(
      "billingPackageId",
      "billing_package_id",
      "billingPackage",
      "billing_package",
    );
    if (billingPackageId !== undefined) {
      if (billingPackageId) {
        const normalizedBillingPackageId = normalizeBillingPackageId(billingPackageId);
  
        if (!normalizedBillingPackageId) {
          res.status(400).json({
            error: "billing_package_id is invalid",
            packages: billingPackages.map(serializeBillingPackage),
          });
          return;
        }
  
        clientApp.billingPackageId = normalizedBillingPackageId;
      }
    }
  
    const environment = readBodyString("environment");
    if (environment !== undefined) clientApp.environment = environment || clientApp.environment;
  
    const region = readBodyString("region");
    if (region !== undefined) clientApp.region = region || clientApp.region;
  
    const packageName = readBodyString("packageName", "package_name");
    if (packageName !== undefined) {
      if (packageName) clientApp.packageName = packageName;
      else delete clientApp.packageName;
    }
  
    const bundleId = readBodyString("bundleId", "bundle_id");
    if (bundleId !== undefined) {
      if (bundleId) clientApp.bundleId = bundleId;
      else delete clientApp.bundleId;
    }
  
    const webhookUrl = readBodyString("webhookUrl", "webhook_url");
    if (webhookUrl !== undefined) {
      if (webhookUrl) clientApp.webhookUrl = webhookUrl;
      else delete clientApp.webhookUrl;
    }
  
    const platforms = readBodyStringArray("platforms");
    if (platforms !== undefined) clientApp.platforms = platforms;
  
    const enabledFeatures = readBodyStringArray("enabledFeatures", "enabled_features");
    if (enabledFeatures !== undefined) clientApp.enabledFeatures = enabledFeatures;
  
    const allowedOrigins = readBodyStringArray("allowedOrigins", "allowed_origins");
    if (allowedOrigins !== undefined) clientApp.allowedOrigins = allowedOrigins;
  
    const usageLimits = readBodyRecord("usageLimits", "usage_limits");
    if (usageLimits !== undefined) {
      if (!usageLimits) {
        res.status(400).json({ error: "usage_limits must be an object" });
        return;
      }
      clientApp.usageLimits = usageLimits;
    }
  
    const securitySettings = readBodyRecord("securitySettings", "security_settings");
    if (securitySettings !== undefined) {
      if (!securitySettings) {
        res.status(400).json({ error: "security_settings must be an object" });
        return;
      }
      clientApp.securitySettings = securitySettings;
    }
  
    const metadata = readBodyRecord("metadata");
    if (metadata !== undefined) {
      if (!metadata) {
        res.status(400).json({ error: "metadata must be an object" });
        return;
      }
      clientApp.metadata = metadata;
    }
  
    const requestedStatus = readBodyString("status", "serviceStatus", "service_status");
    if (requestedStatus !== undefined) {
      const normalizedStatus = normalizeServiceStatus(requestedStatus);
  
      if (!normalizedStatus) {
        res.status(400).json({ error: "status must be active or disabled" });
        return;
      }
  
      clientApp.status = normalizedStatus;
    }
  
    clientApp.updatedAt = new Date().toISOString();
    savePersistentPlatformStore();
  
    res.json({
      app: serializeClientApp(clientApp),
      project: serializeClientApp(clientApp),
      billingPackage: serializeBillingPackage(getBillingPackage(clientApp.billingPackageId)),
      billing_package: serializeBillingPackage(getBillingPackage(clientApp.billingPackageId)),
    });
  });
  
  app.delete("/admin/apps/:appId", requireAdminAuth, (req, res) => {
    const appId = readString(req.params.appId);
    const clientApp = clientApps.get(appId);
  
    if (!clientApp) {
      res.status(404).json({ deleted: false, error: "Client app not found" });
      return;
    }
  
    if (appId === DEFAULT_CLIENT_APP_ID) {
      res.status(400).json({
        deleted: false,
        error: "The default local development client app cannot be deleted",
      });
      return;
    }
  
    const deleted = deleteClientApp(appId);
  
    res.json({
      deleted: true,
      app: serializeClientApp(clientApp),
      ...deleted,
    });
  });
  
  app.get("/admin/apps/:appId/billing", requireAdminAuth, (req, res) => {
    const appId = readString(req.params.appId);
    const clientApp = clientApps.get(appId);
  
    if (!clientApp) {
      res.status(404).json({ error: "Client app not found" });
      return;
    }
  
    const generatedAt = new Date().toISOString();
  
    res.json({
      generatedAt,
      generated_at: generatedAt,
      billing: getCompanyBillingSummary(appId, {
        generatedAt,
        includeSessions: true,
      }),
    });
  });
  
  app.post("/admin/apps/:appId/keys", requireAdminAuth, (req, res) => {
    const appId = readString(req.params.appId);
    const clientApp = clientApps.get(appId);
  
    if (!clientApp) {
      res.status(404).json({ error: "Client app not found" });
      return;
    }
  
    const apiKey = createApiKey({
      appId,
      label: readString(req.body?.label) || readString(req.body?.key_label) || "Rotated App Secret",
    });
  
    res.status(201).json({
      app: serializeClientApp(clientApp),
      appSecret: apiKey.secret,
      app_secret: apiKey.secret,
      apiKey: serializeApiKey(apiKey, true),
      api_key: apiKey.secret,
      serverKey: serializeApiKey(apiKey, true),
      server_key: serializeApiKey(apiKey, true),
      serverSecret: apiKey.secret,
      server_secret: apiKey.secret,
    });
  });
  
  app.post("/admin/apps/:appId/keys/:keyId/revoke", requireAdminAuth, (req, res) => {
    const appId = readString(req.params.appId);
    const keyId = readString(req.params.keyId);
    const apiKey = findApiKeyById(appId, keyId);
  
    if (!apiKey) {
      res.status(404).json({ revoked: false, error: "App Secret not found" });
      return;
    }
  
    apiKey.revokedAt = new Date().toISOString();
    savePersistentPlatformStore();
  
    res.json({
      revoked: true,
      apiKey: serializeApiKey(apiKey),
    });
  });
  
  app.post("/rtc-token", (req, res) => {
    const requestedAppId = readString(req.body?.appId) || readString(req.body?.app_id);
    const requestedAppKey = readString(req.body?.appKey) || readString(req.body?.app_key);
    const roomId = readString(req.body?.roomId) || "room1";
    const userId = readString(req.body?.userId) || `web-${randomUUID()}`;
    const role = readString(req.body?.role) || "publisher";
    const rtcMode = readString(req.body?.rtcMode) || readString(req.body?.rtc_mode) || "video";
    const permissions = readPermissions(req.body?.permissions, defaultPermissionsForRtcMode(rtcMode));
    let tokenApp = clientApps.get(DEFAULT_CLIENT_APP_ID);
  
    if (requestedAppId || requestedAppKey) {
      if (!requestedAppId || !requestedAppKey) {
        res.status(400).json({ error: "appId and appKey are both required for app-scoped test tokens" });
        return;
      }
  
      tokenApp = clientApps.get(requestedAppId);
  
      if (!tokenApp) {
        res.status(404).json({ error: "RTC app was not found" });
        return;
      }
  
      if (tokenApp.appKey !== requestedAppKey) {
        res.status(403).json({ error: "appKey does not match the RTC app" });
        return;
      }
    }
  
    if (!tokenApp) {
      res.status(500).json({ error: "Default RTC app is not configured" });
      return;
    }
  
    if (!isClientAppActive(tokenApp)) {
      res.status(403).json({ error: "RTC app service is disabled" });
      return;
    }
  
    const appSecret = getPrimaryAppSecret(tokenApp.id);
  
    if (!appSecret) {
      res.status(500).json({ error: "RTC app does not have an active Server Secret" });
      return;
    }
  
    ensureExternalUser(tokenApp.id, userId);
    ensureRoomForRtcMode(tokenApp.id, roomId, rtcMode);
  
    res.json(issueToken({
      appId: tokenApp.id,
      appSecretId: appSecret.id,
      signingSecret: appSecret.secret,
      roomId,
      userId,
      externalUserId: userId,
      role,
      rtcMode,
      permissions,
    }));
  });
  
  app.get("/client/me", requireClientAuth, (req, res) => {
    const clientApp = getClientApp(req);
  
    res.json({
      app: serializeClientApp(clientApp),
      id: clientApp.id,
      name: clientApp.name,
      environment: process.env.NODE_ENV ?? "development",
      tokenIssuer: RTC_TOKEN_ISSUER,
      capabilities: [
        "users.sync",
        "rooms.create",
        "rooms.state",
        "project.credentials",
        "project.app_secret",
        "rtc.token",
        "rtc.session.start",
        "rtc.session.end",
        "rtc.signaling",
        "rtc.ice_servers",
        "rtc.media_state",
        "rtc.audio_room",
        "rtc.one_to_one_voice_call",
        "rtc.group_voice_chat",
        "rtc.video_call",
        "rtc.group_video_chat",
        "rtc.solo_video_live",
        "rtc.live_video_pk",
        "rtc.screen_share",
        "rtc.video_effects",
        "rtc.youtube_room",
        "rtc.ai_security",
        "rtc.token.saved_validation",
        "rtc.connection_indicator",
        "billing.usage",
      ],
    });
  });
  
  app.post("/client/users/sync", requireClientAuth, (req, res) => {
    const clientApp = getClientApp(req);
    const externalUserId = readString(req.body?.external_user_id) || readString(req.body?.externalUserId);
  
    if (!externalUserId) {
      res.status(400).json({ error: "external_user_id is required" });
      return;
    }
  
    const now = new Date().toISOString();
    const existing = users.get(scopedKey(clientApp.id, externalUserId));
    const user: ExternalUser = {
      appId: clientApp.id,
      externalUserId,
      name: readString(req.body?.name) || existing?.name || externalUserId,
      email: readString(req.body?.email) || existing?.email || "",
      avatarUrl: readString(req.body?.avatar_url) || readString(req.body?.avatarUrl) || existing?.avatarUrl,
      status: readString(req.body?.status) || existing?.status || "active",
      metadata: readRecord(req.body?.metadata) ?? existing?.metadata ?? {},
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
  
    users.set(scopedKey(clientApp.id, externalUserId), user);
    res.status(existing ? 200 : 201).json({ user });
  });
  
  app.get("/client/rooms", requireClientAuth, (req, res) => {
    const clientApp = getClientApp(req);
  
    res.json({
      rooms: Array.from(rooms.values())
        .filter((room) => room.appId === clientApp.id)
        .map(serializeClientRoom),
    });
  });
  
  app.post("/client/rooms", requireClientAuth, (req, res) => {
    const clientApp = getClientApp(req);
    const externalUserId = readString(req.body?.external_user_id) || readString(req.body?.externalUserId);
    const roomId = readString(req.body?.room_id) || readString(req.body?.roomId) || String(nextRoomId++);
    const roomType = readString(req.body?.room_type) || readString(req.body?.roomType) || "voice";
    const defaultCapacity = getDefaultRoomCapacityForMode(roomType);
    let room = ensureRoom(clientApp.id, roomId, {
      name: readString(req.body?.name) || `Room ${roomId}`,
      profilePictureUrl: readString(req.body?.profile_picture_url) || readString(req.body?.profilePictureUrl),
      roomType,
      privacyType: readString(req.body?.privacy_type) || readString(req.body?.privacyType) || "public",
      maxParticipants: readPositiveNumber(req.body?.max_participants)
        ?? readPositiveNumber(req.body?.maxParticipants)
        ?? readPositiveNumber(req.body?.max_mic_count)
        ?? readPositiveNumber(req.body?.maxMicCount)
        ?? defaultCapacity.maxParticipants,
      maxMicCount: readPositiveNumber(req.body?.max_mic_count)
        ?? readPositiveNumber(req.body?.maxMicCount)
        ?? defaultCapacity.maxMicCount,
      chatEnabled: readBoolean(req.body?.chat_enabled, readBoolean(req.body?.chatEnabled, true)),
      joinEnabled: readBoolean(req.body?.join_enabled, readBoolean(req.body?.joinEnabled, true)),
      entryNotificationsEnabled: readBoolean(
        req.body?.entry_notifications_enabled,
        readBoolean(req.body?.entryNotificationsEnabled, true),
      ),
      password: readString(req.body?.password) || readString(req.body?.room_password) || readString(req.body?.roomPassword),
      theme: readRecord(req.body?.theme) ?? {},
      announcement: readAnnouncement(req.body?.announcement, externalUserId || "system"),
      superAdmins: readStringArray(req.body?.super_admins ?? req.body?.superAdmins),
      admins: readStringArray(req.body?.admins),
      createdBy: externalUserId,
      metadata: readRecord(req.body?.metadata) ?? {},
    });
  
    if ((isOneToOneVoiceMode(roomType) || isOneToOneVideoMode(roomType)) && (room.maxParticipants !== 2 || room.maxMicCount !== 2 || room.roomType !== normalizeRtcMode(roomType))) {
      room = ensureRoom(clientApp.id, roomId, {
        roomType: normalizeRtcMode(roomType),
        maxParticipants: 2,
        maxMicCount: 2,
      });
    }
  
    res.status(201).json({
      room: serializeClientRoom(room),
      room_id: Number.isFinite(Number(room.id)) ? Number(room.id) : room.id,
    });
  });
  
  app.get("/client/rooms/:roomId", requireClientAuth, (req, res) => {
    const clientApp = getClientApp(req);
    const roomId = readString(req.params.roomId);
    const room = rooms.get(scopedKey(clientApp.id, roomId));
  
    if (!room) {
      res.status(404).json({ error: "Room not found" });
      return;
    }
  
    res.json({
      room: serializeClientRoom(room),
      state: getRoomState(clientApp.id, room.id),
    });
  });

  app.patch("/client/rooms/:roomId", requireClientAuth, (req, res) => {
    const clientApp = getClientApp(req);
    const roomId = readString(req.params.roomId);
    const existing = rooms.get(scopedKey(clientApp.id, roomId));
  
    if (!existing) {
      res.status(404).json({ error: "Room not found" });
      return;
    }
  
    const metadata = readRecord(req.body?.metadata);
    const room = ensureRoom(clientApp.id, roomId, {
      joinEnabled: readBoolean(
        req.body?.join_enabled ?? req.body?.joinEnabled,
        existing.joinEnabled,
      ),
      metadata: metadata ? { ...existing.metadata, ...metadata } : existing.metadata,
    });
    savePersistentPlatformStore();
  
    res.json({
      room: serializeClientRoom(room),
      state: getRoomState(clientApp.id, room.id),
    });
  });
  
  app.post("/client/rtc/token", requireClientAuth, (req, res) => {
    const clientApp = getClientApp(req);
    const clientSecret = (req as ClientAuthedRequest).clientApiKey;
    const requestedAppId =
      readString(req.body?.app_id) ||
      readString(req.body?.appId) ||
      readString(req.header("x-rtc-app-id"));
    const requestedAppKey =
      readString(req.body?.app_key) ||
      readString(req.body?.appKey) ||
      readString(req.header("x-rtc-app-key"));
    const appName = readString(req.body?.app_name) || readString(req.body?.appName);
    const externalUserId = readString(req.body?.external_user_id) || readString(req.body?.externalUserId) || appName;
    const roomId = readString(req.body?.room_id) || readString(req.body?.roomId);
  
    if (requestedAppId && requestedAppId !== clientApp.id) {
      res.status(403).json({ error: "app_id does not match the authenticated RTC project" });
      return;
    }
  
    if (requestedAppKey && requestedAppKey !== clientApp.appKey) {
      res.status(403).json({ error: "app_key does not match the authenticated RTC project" });
      return;
    }
  
    if (!externalUserId) {
      res.status(400).json({ error: "app_name or external_user_id is required" });
      return;
    }
  
    ensureExternalUser(clientApp.id, externalUserId);
  
    const role = readString(req.body?.role) || "publisher";
    const rtcMode = readString(req.body?.rtc_mode) || readString(req.body?.rtcMode) || "video";
    const permissions = readPermissions(req.body?.permissions, defaultPermissionsForRtcMode(rtcMode));
  
    if (roomId) {
      ensureRoomForRtcMode(clientApp.id, roomId, rtcMode);
    }
  
    res.json(issueToken({
      appId: clientApp.id,
      appSecretId: clientSecret?.id,
      signingSecret: clientSecret?.secret,
      ...(roomId ? { roomId } : {}),
      userId: externalUserId,
      externalUserId,
      role,
      rtcMode,
      permissions,
    }));
  });
  
  app.post("/client/rtc/session/start", requireClientAuth, (req, res) => {
    const clientApp = getClientApp(req);
    const clientSecret = (req as ClientAuthedRequest).clientApiKey;
    const externalUserId = readString(req.body?.external_user_id) || readString(req.body?.externalUserId);
    const roomId = readString(req.body?.room_id) || readString(req.body?.roomId);
  
    if (!externalUserId) {
      res.status(400).json({ error: "external_user_id is required" });
      return;
    }
  
    if (!roomId) {
      res.status(400).json({ error: "room_id is required" });
      return;
    }
  
    const role = readString(req.body?.role) || "publisher";
    const rtcMode = readString(req.body?.rtc_mode) || readString(req.body?.rtcMode) || "voice";
    ensureExternalUser(clientApp.id, externalUserId);
    ensureRoomForRtcMode(clientApp.id, roomId, rtcMode);
    const micEnabled = readBoolean(req.body?.mic_enabled, readBoolean(req.body?.micEnabled, true));
    const cameraEnabled = readBoolean(
      req.body?.camera_enabled,
      readBoolean(req.body?.cameraEnabled, !isAudioOnlyRtcMode(rtcMode)),
    );
    const noiseCancellationEnabled = readBoolean(
      req.body?.noise_cancellation_enabled,
      readBoolean(req.body?.noiseCancellationEnabled, true),
    );
    const voiceEffects = readVoiceEffectState(req.body?.voice_effects ?? req.body?.voiceEffects);
    const permissions = readPermissions(req.body?.permissions, defaultPermissionsForRtcMode(rtcMode, cameraEnabled));
  
    const session = startSession({
      appId: clientApp.id,
      roomId,
      userId: externalUserId,
      externalUserId,
      role,
      rtcMode,
      micEnabled,
      cameraEnabled,
      speakerEnabled: true,
      noiseCancellationEnabled,
      voiceEffects,
      permissions,
    });
  
    res.status(201).json({
      session,
      ...issueToken({
        appId: clientApp.id,
        appSecretId: clientSecret?.id,
        signingSecret: clientSecret?.secret,
        roomId,
        userId: externalUserId,
        externalUserId,
        role,
        rtcMode,
        permissions,
      }),
    });
  });
  
  app.post("/client/rtc/session/end", requireClientAuth, (req, res) => {
    const clientApp = getClientApp(req);
    const externalUserId = readString(req.body?.external_user_id) || readString(req.body?.externalUserId);
    const roomId = readString(req.body?.room_id) || readString(req.body?.roomId);
  
    if (!externalUserId || !roomId) {
      res.status(400).json({ error: "external_user_id and room_id are required" });
      return;
    }
  
    const session = endSession(clientApp.id, roomId, externalUserId);
    res.json({ ended: Boolean(session), session });
  });
  
  app.get("/client/billing/usage", requireClientAuth, (req, res) => {
    const clientApp = getClientApp(req);
    const generatedAt = new Date().toISOString();
  
    res.json({
      generatedAt,
      generated_at: generatedAt,
      billing: getCompanyBillingSummary(clientApp.id, {
        generatedAt,
        includeSessions: true,
      }),
    });
  });
  
  /**
   * Admin/dashboard helper:
   * List generated tokens that backend currently saved.
   */
  app.get("/client/rtc/tokens", requireClientAuth, (req, res) => {
    const clientApp = getClientApp(req);
  
    cleanupExpiredTokens();
  
    res.json({
      tokens: Array.from(issuedRtcTokens.values())
        .filter((token) => token.appId === clientApp.id)
        .map(serializeStoredToken),
    });
  });
  
  /**
   * Admin/dashboard/helper:
   * Verify whether a client token is the exact saved backend token.
   */
  app.post("/client/rtc/token/verify", requireClientAuth, (req, res) => {
    const clientApp = getClientApp(req);
    const token = readString(req.body?.token) || getBearerToken(req.header("authorization"));
  
    if (!token) {
      res.status(400).json({
        valid: false,
        error: "token is required",
      });
      return;
    }
  
    try {
      const decoded = verifyRtcToken(token);
      const storedToken = issuedRtcTokens.get(token)!;
  
      if (storedToken.appId !== clientApp.id) {
        res.status(403).json({
          valid: false,
          error: "RTC token belongs to another client app",
        });
        return;
      }
  
      res.json({
        valid: true,
        token: serializeStoredToken(storedToken),
        decoded,
      });
    } catch (error) {
      res.status(401).json({
        valid: false,
        error: error instanceof Error ? error.message : "Invalid token",
      });
    }
  });
  
  /**
   * Admin/dashboard/helper:
   * Revoke generated token so SDK/client can no longer connect.
   */
  app.post("/client/rtc/token/revoke", requireClientAuth, (req, res) => {
    const clientApp = getClientApp(req);
    const token = readString(req.body?.token);
  
    if (!token) {
      res.status(400).json({ revoked: false, error: "token is required" });
      return;
    }
  
    const storedToken = issuedRtcTokens.get(token);
  
    if (!storedToken || storedToken.appId !== clientApp.id) {
      res.status(404).json({ revoked: false, error: "Token was not found in backend" });
      return;
    }
  
    storedToken.revokedAt = new Date().toISOString();
  
    res.json({
      revoked: true,
      token: serializeStoredToken(storedToken),
    });
  });
  
  app.get("/client/security/incidents", requireClientAuth, (req, res) => {
    const clientApp = getClientApp(req);
  
    res.json({
      incidents: securityIncidents
        .filter((incident) => incident.appId === clientApp.id)
        .slice(-200)
        .reverse(),
    });
  });
}
