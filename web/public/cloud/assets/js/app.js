(function () {
  const root = document.documentElement;
  const activePath = location.pathname.split("/").pop() || "index.html";
  const authPages = new Set(["index.html", "register.html"]);
  const ADMIN_SESSION_KEY = "rtc-admin-dashboard-session-token";
  const LEGACY_ADMIN_SESSION_KEY = "rtc-admin-dashboard-key";
  const ADMIN_EMAIL_KEY = "rtc-admin-dashboard-email";
  const API_BASE_KEY = "rtc-cloud-api-url";
  const SETTINGS_KEY = "rtc-cloud-platform-settings";
  const DEFAULT_API_BASE = location.origin && location.protocol !== "file:"
    ? location.origin
    : "http://localhost:4000";
  const chartInstances = {};

  const state = {
    health: null,
    profile: null,
    apps: [],
    appDetails: {},
    billingCompanies: [],
    billingPackages: [],
    sdkDownloads: [],
    monitoring: null,
    lastCreatedCredentials: readJson("rtc-cloud-last-created-credentials", null),
  };

  const savedTheme = localStorage.getItem("rtc-theme");
  if (savedTheme) root.setAttribute("data-theme", savedTheme);

  document.addEventListener("click", handleDocumentClick);
  document.addEventListener("submit", handleDocumentSubmit);
  document.addEventListener("DOMContentLoaded", boot);

  window.RtcCloud = {
    refresh: () => loadAndRender(true),
    state,
    apiBaseUrl,
    setApiBaseUrl: (value) => {
      localStorage.setItem(API_BASE_KEY, value);
      showToast("Backend URL saved. Refreshing.");
      return loadAndRender(true);
    },
  };

  async function boot() {
    document.body.classList.toggle("cloud-auth-page", authPages.has(activePath));
    document.body.classList.toggle("cloud-app-page", !authPages.has(activePath));
    decorateShell();
    hydrateLoginScreen();

    if (!authPages.has(activePath)) {
      await loadAndRender(false);
    } else {
      renderConnectionHint();
    }
  }

  async function loadAndRender(forceStatus) {
    if (forceStatus) showToast("Refreshing backend data.");

    try {
      await loadCloudState();
      decorateShell();
      renderCurrentPage();
      updateCharts();
      showToast("Dashboard synced with backend.", "success");
    } catch (error) {
      console.error(error);
      renderCurrentPage();
      updateCharts();
      showToast(getErrorMessage(error), "danger");
    }
  }

  async function loadCloudState() {
    const token = readAdminSession();
    const publicRequests = [
      requestJson("/health", { auth: false }).catch(() => null),
      requestJson("/sdk-downloads", { auth: false }).catch(() => null),
    ];
    const [health, sdkDownloads] = await Promise.all(publicRequests);

    state.health = health;
    state.sdkDownloads = readArray(sdkDownloads && sdkDownloads.downloads);

    if (!token) {
      showAuthNotice();
      return;
    }

    const [profile, apps, billing, packages, monitoring] = await Promise.all([
      requestJson("/admin/profile").catch((error) => ({ error })),
      requestJson("/admin/apps").catch((error) => ({ error })),
      requestJson("/admin/billing/companies").catch((error) => ({ error })),
      requestJson("/admin/billing/packages").catch(() => null),
      requestJson("/admin/monitoring").catch(() => null),
    ]);

    if (profile && profile.error) throw profile.error;
    if (apps && apps.error) throw apps.error;
    if (billing && billing.error) throw billing.error;

    state.profile = profile && profile.admin ? profile.admin : null;
    state.apps = readArray(apps && apps.apps);
    state.billingCompanies = readArray((billing && (billing.companies || billing.billing)) || []);
    state.billingPackages = readPackages(packages || billing);
    state.monitoring = monitoring;

    if (state.profile && state.profile.email) {
      localStorage.setItem(ADMIN_EMAIL_KEY, state.profile.email);
    }

    state.appDetails = {};
    const details = await Promise.all(
      state.apps.map((app) => {
        const id = getAppId(app);
        return id
          ? requestJson(`/admin/apps/${encodeURIComponent(id)}`).catch(() => ({ app }))
          : Promise.resolve({ app });
      }),
    );

    for (const detail of details) {
      const app = detail && detail.app;
      const id = getAppId(app);
      if (id) state.appDetails[id] = detail;
    }
  }

  function handleDocumentClick(event) {
    const toggle = event.target.closest("[data-toggle-theme]");
    if (toggle) {
      const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      localStorage.setItem("rtc-theme", next);
    }

    const menu = event.target.closest("[data-mobile-menu]");
    if (menu) document.querySelector(".sidebar")?.classList.toggle("open");

    const close = event.target.closest("[data-close-sidebar]");
    if (close) document.querySelector(".sidebar")?.classList.remove("open");

    const copy = event.target.closest("[data-copy]");
    if (copy) {
      copyToClipboard(copy.getAttribute("data-copy") || "", copy);
    }

    const logout = event.target.closest("[data-logout], a[href='index.html']");
    if (logout && /logout/i.test(logout.textContent || "")) {
      clearAdminSession();
      showToast("Admin session ended.", "success");
    }

    const quickCreate = event.target.closest(".page-head .btn-primary");
    if (quickCreate && /quick create/i.test(quickCreate.textContent || "")) {
      event.preventDefault();
      location.href = "create-project.html";
      return;
    }

    const packageEdit = event.target.closest("[data-package-edit]");
    if (packageEdit) {
      fillPackageForm(packageEdit.getAttribute("data-package-edit"));
    }

    const packageDelete = event.target.closest("[data-package-delete]");
    if (packageDelete) {
      void deletePackage(packageDelete.getAttribute("data-package-delete"));
    }

    const serviceToggle = event.target.closest("[data-service-toggle]");
    if (serviceToggle) {
      void toggleCompanyService(serviceToggle.getAttribute("data-service-toggle"));
    }

    const packageSave = event.target.closest("[data-company-package-save]");
    if (packageSave) {
      void saveCompanyPackage(packageSave.getAttribute("data-company-package-save"));
    }

    const minuteAdd = event.target.closest("[data-add-minutes]");
    if (minuteAdd) {
      void addMinutes(minuteAdd.getAttribute("data-add-minutes"));
    }

    const rotateKey = event.target.closest("[data-key-rotate]");
    if (rotateKey) {
      void rotateAppKey(rotateKey.getAttribute("data-key-rotate"));
    }

    const saveButton = event.target.closest("button");
    if (saveButton && /save|activate|create|recharge/i.test(saveButton.textContent || "")) {
      handleActionButton(event, saveButton);
    }
  }

  function handleDocumentSubmit(event) {
    if (activePath === "index.html") {
      event.preventDefault();
      void loginFromForm(event.target);
      return;
    }

    if (activePath === "register.html") {
      event.preventDefault();
      showToast("Use Create Developer or Create Admin after signing in.", "info");
    }
  }

  function handleActionButton(event, button) {
    const text = (button.textContent || "").toLowerCase();
    if (!text.includes("activate") && !text.includes("create") && !text.includes("recharge")) return;
    if (button.hasAttribute("data-package-edit") || button.hasAttribute("data-copy")) return;

    if (activePath === "create-project.html") {
      event.preventDefault();
      void createProjectFromPage();
    } else if (activePath === "create-developer.html") {
      event.preventDefault();
      void createDeveloperFromPage();
    } else if (activePath === "packages.html") {
      event.preventDefault();
      void savePackageFromPage();
    } else if (activePath === "wallet.html") {
      event.preventDefault();
      void addMinutesFromWalletPage();
    } else if (activePath === "api-keys.html") {
      event.preventDefault();
      void createKeyFromPage();
    } else if (activePath === "profile.html") {
      event.preventDefault();
      void saveProfileFromPage();
    } else if (activePath === "settings.html" || activePath === "developer-settings.html") {
      event.preventDefault();
      saveSettingsFromPage();
    }
  }

  async function loginFromForm(form) {
    const emailInput = form.querySelector("input[type='email'], input[name='email']");
    const passwordInput = form.querySelector("input[type='password'], input[name='password']");
    const email = (emailInput && emailInput.value ? emailInput.value : "").trim().toLowerCase();
    const password = passwordInput && passwordInput.value ? passwordInput.value : "";

    if (!email || !password) {
      showToast("Admin email and password are required.", "danger");
      return;
    }

    setFormBusy(form, true, "Signing in...");

    try {
      const session = await requestJson("/admin/session", {
        auth: false,
        method: "POST",
        body: { email, password },
      });

      if (!session || !session.token) throw new Error("Admin session token was not returned.");
      localStorage.setItem(ADMIN_SESSION_KEY, session.token);
      localStorage.removeItem(LEGACY_ADMIN_SESSION_KEY);
      localStorage.setItem(ADMIN_EMAIL_KEY, (session.admin && session.admin.email) || email);
      showToast("Admin login verified. Opening dashboard.", "success");
      window.setTimeout(() => {
        location.href = "super-admin-dashboard.html";
      }, 450);
    } catch (error) {
      showToast(getErrorMessage(error), "danger");
    } finally {
      setFormBusy(form, false);
    }
  }

  async function createProjectFromPage() {
    requireSession();
    const companyName = getFieldValue("Developer Account") || getFieldValue("Company Name") || "RTC Cloud Customer";
    const name = getFieldValue("Project Name") || "New RTC Project";
    const region = normalizeRegion(getFieldValue("Primary Region"));
    const packageName = getFieldValue("App ID") || "";
    const webhookUrl = getFieldValue("Webhook URL");
    const allowedOrigins = splitLines(getFieldValue("Allowed Domains"));
    const features = readFeatureToggles();

    const response = await requestJson("/admin/apps", {
      method: "POST",
      body: {
        name,
        company_name: companyName,
        package_name: packageName,
        region,
        platforms: ["android", "ios", "web"],
        enabled_features: features,
        webhook_url: webhookUrl,
        allowed_origins: allowedOrigins,
        metadata: {
          source: "rtc-cloud-platform",
          backupRegion: getFieldValue("Backup Region"),
          ipWhitelist: splitLines(getFieldValue("IP Whitelist")),
        },
      },
    });

    rememberCreatedCredentials(response);
    showToast(`${name} created and credentials generated.`, "success");
    await loadAndRender(false);
  }

  async function createDeveloperFromPage() {
    requireSession();
    const companyName = getFieldValue("Company Name") || getFieldValue("Developer Name") || "New Developer";
    const developerName = getFieldValue("Developer Name") || companyName;
    const packageId = packageIdFromName(getFieldValue("Package")) || "starter";
    const minutes = Number(getFieldValue("Minute Limit")) || 0;

    const response = await requestJson("/admin/apps", {
      method: "POST",
      body: {
        name: `${companyName} Default App`,
        company_name: companyName,
        billing_package_id: packageId,
        platforms: ["android", "ios", "web"],
        enabled_features: ["voice", "video", "chat"],
        metadata: {
          developerName,
          email: getFieldValue("Email Address"),
          phone: getFieldValue("Phone"),
          country: getFieldValue("Country"),
          timezone: getFieldValue("Timezone"),
          currency: getFieldValue("Currency"),
          source: "developer-onboarding",
        },
      },
    });

    const companyId = response && response.app ? getCompanyId(response.app) : "";
    if (companyId && minutes > 0) {
      await requestJson(`/admin/billing/companies/${encodeURIComponent(companyId)}/minutes`, {
        method: "POST",
        body: {
          minutes,
          note: "Opening minute limit",
          createdBy: "admin",
        },
      });
    }

    rememberCreatedCredentials(response);
    showToast(`${companyName} developer workspace created.`, "success");
    await loadAndRender(false);
  }

  async function savePackageFromPage() {
    requireSession();
    const editingId = document.body.getAttribute("data-editing-package") || "";
    const name = getFieldValue("Package Name") || "Custom RTC Package";
    const payload = {
      id: editingId || slugify(name),
      name,
      description: getFieldValue("Package Notes") || `${name} RTC minute package.`,
      included_minutes: Number(getFieldValue("Included Minutes")) || 0,
      rate_per_minute: Number(getFieldValue("Overage Price / Minute")) || 0,
      currency: "USD",
    };
    const path = editingId
      ? `/admin/billing/packages/${encodeURIComponent(editingId)}`
      : "/admin/billing/packages";
    const method = editingId ? "PATCH" : "POST";

    await requestJson(path, { method, body: payload });
    document.body.removeAttribute("data-editing-package");
    showToast(`${payload.name} package saved.`, "success");
    await loadAndRender(false);
  }

  async function addMinutesFromWalletPage() {
    requireSession();
    const company = findCompanyByName(getFieldValue("Developer")) || state.billingCompanies[0];
    if (!company) throw new Error("Create a developer/company before adding wallet minutes.");

    const rechargeAmount = Number(getFieldValue("Recharge Amount")) || 0;
    const minutes = rechargeAmount > 0 ? rechargeAmount : Number(getFieldValue("Minute Limit")) || 0;
    if (minutes <= 0) throw new Error("Recharge minutes must be greater than 0.");

    await requestJson(`/admin/billing/companies/${encodeURIComponent(getCompanyId(company))}/minutes`, {
      method: "POST",
      body: {
        minutes,
        note: getFieldValue("Note") || `Manual ${getFieldValue("Payment Method") || "wallet"} recharge`,
        createdBy: "admin",
      },
    });

    showToast(`${formatMinutes(minutes)} added to ${getCompanyName(company)}.`, "success");
    await loadAndRender(false);
  }

  async function createKeyFromPage() {
    requireSession();
    const app = findAppByName(getFieldValue("Project")) || state.apps[0];
    if (!app) throw new Error("Create a project before generating API keys.");

    const response = await requestJson(`/admin/apps/${encodeURIComponent(getAppId(app))}/keys`, {
      method: "POST",
      body: {
        label: getFieldValue("Key Name") || "Cloud Platform Key",
      },
    });

    rememberCreatedCredentials(response);
    showToast("New app secret generated. Copy it now from the API Keys table.", "success");
    await loadAndRender(false);
  }

  async function saveProfileFromPage() {
    requireSession();
    const email = getFieldValue("Email") || (state.profile && state.profile.email) || "";
    const currentPassword = getFieldValue("Current Password");
    const newPassword = getFieldValue("New Password");

    if (!currentPassword) throw new Error("Current password is required to update admin profile.");

    const response = await requestJson("/admin/profile", {
      method: "PATCH",
      body: {
        email,
        currentPassword,
        password: newPassword || undefined,
      },
    });

    if (response && response.token) localStorage.setItem(ADMIN_SESSION_KEY, response.token);
    showToast("Admin profile saved.", "success");
    await loadAndRender(false);
  }

  function saveSettingsFromPage() {
    const settings = {};
    document.querySelectorAll(".field").forEach((field) => {
      const label = field.querySelector("label");
      const control = field.querySelector("input, select, textarea");
      if (label && control) settings[label.textContent.trim()] = control.value;
    });
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    showToast("Platform settings saved locally. Backend service settings endpoint is not required for RTC traffic.", "success");
  }

  async function addMinutes(companyId) {
    requireSession();
    const input = document.querySelector(`[data-minutes-input='${cssEscape(companyId)}']`);
    const minutes = Number(input && input.value ? input.value : 1000);

    if (minutes <= 0) throw new Error("Minutes must be greater than 0.");

    await requestJson(`/admin/billing/companies/${encodeURIComponent(companyId)}/minutes`, {
      method: "POST",
      body: { minutes, note: "Cloud dashboard minute top-up", createdBy: "admin" },
    });
    showToast(`${formatMinutes(minutes)} added.`, "success");
    await loadAndRender(false);
  }

  async function toggleCompanyService(companyId) {
    requireSession();
    const company = state.billingCompanies.find((candidate) => getCompanyId(candidate) === companyId);
    const current = company ? getServiceStatus(company) : "active";
    const next = current === "disabled" ? "active" : "disabled";

    await requestJson(`/admin/billing/companies/${encodeURIComponent(companyId)}/service`, {
      method: "PATCH",
      body: { status: next },
    });
    showToast(`Service ${next === "active" ? "enabled" : "disabled"}.`, "success");
    await loadAndRender(false);
  }

  async function saveCompanyPackage(companyId) {
    requireSession();
    const select = document.querySelector(`[data-package-select='${cssEscape(companyId)}']`);
    const billingPackageId = select && select.value ? select.value : "";
    if (!billingPackageId) throw new Error("Choose a package.");

    await requestJson(`/admin/billing/companies/${encodeURIComponent(companyId)}/package`, {
      method: "PATCH",
      body: { billing_package_id: billingPackageId },
    });
    showToast("Company package updated.", "success");
    await loadAndRender(false);
  }

  async function rotateAppKey(appId) {
    requireSession();
    const response = await requestJson(`/admin/apps/${encodeURIComponent(appId)}/keys`, {
      method: "POST",
      body: { label: "Rotated from RTC Cloud Platform" },
    });
    rememberCreatedCredentials(response);
    showToast("New app secret generated. Copy it before leaving the page.", "success");
    await loadAndRender(false);
  }

  async function deletePackage(packageId) {
    requireSession();
    if (!packageId) return;
    if (!window.confirm("Delete this custom package?")) return;

    await requestJson(`/admin/billing/packages/${encodeURIComponent(packageId)}`, {
      method: "DELETE",
    });
    showToast("Package deleted.", "success");
    await loadAndRender(false);
  }

  function renderCurrentPage() {
    hydrateCommonOptions();
    renderConnectionHint();

    if (activePath === "super-admin-dashboard.html") renderSuperAdminDashboard();
    if (activePath === "developers.html") renderDevelopersPage();
    if (activePath === "projects.html") renderProjectsPage();
    if (activePath === "packages.html") renderPackagesPage();
    if (activePath === "api-keys.html") renderApiKeysPage();
    if (activePath === "billing.html" || activePath === "developer-billing.html") renderBillingPage();
    if (activePath === "wallet.html") renderWalletPage();
    if (activePath === "monitoring.html") renderMonitoringPage();
    if (activePath === "servers.html") renderServersPage();
    if (activePath === "sdk.html" || activePath === "developer-sdk.html") renderSdkPage();
    if (activePath === "profile.html") renderProfilePage();
    if (activePath === "reports.html") renderReportsPage();
    if (activePath === "security.html") renderSecurityPage();
    if (activePath === "developer-dashboard.html") renderDeveloperDashboard();
    if (activePath === "developer-projects.html") renderProjectsPage();
  }

  function renderSuperAdminDashboard() {
    const summary = getSummary();
    setStatCards([
      ["Total Developers", formatCompact(summary.companyCount), `${summary.activeCompanyCount} active companies`, "users"],
      ["Active Projects", formatCompact(summary.appCount), `${summary.productionAppCount} production apps`, "projects"],
      ["Minutes Used", formatMinutes(summary.usedMinutes), `${formatMinutes(summary.billableMinutes)} billable`, "minutes"],
      ["Revenue", formatMoney(summary.estimatedAmount), "Estimated from billable minutes", "revenue"],
      ["Live Sessions", formatCompact(summary.activeSessions), "Currently connected", "live"],
      ["Server Health", state.health ? "OK" : "Offline", `${formatCompact(summary.connectedParticipants)} participants`, "health"],
      ["RTC Tokens", formatCompact(summary.issuedTokens), `${formatCompact(summary.activeTokens)} active tokens`, "tokens"],
      ["Disabled Apps", formatCompact(summary.disabledAppCount), "Service blocked by admin", "warning", summary.disabledAppCount > 0],
    ]);
    renderCompanyTable(getFirstTableBody(), state.billingCompanies);
    renderAdminActionDock();
  }

  function renderDevelopersPage() {
    const summary = getSummary();
    setStatCards([
      ["Developers", formatCompact(summary.companyCount), `${summary.activeCompanyCount} active`, "users"],
      ["Enterprise Clients", formatCompact(countByPackage("scale")), "Scale package companies", "enterprise"],
      ["Minutes Available", formatMinutes(summary.availableMinutes), "Included + admin top-ups", "wallet"],
      ["Suspended", formatCompact(summary.disabledCompanyCount), "Disabled companies", "warning", summary.disabledCompanyCount > 0],
    ]);
    renderDeveloperTable(getFirstTableBody(), state.billingCompanies);
  }

  function renderProjectsPage() {
    const summary = getSummary();
    setStatCards([
      ["Projects", formatCompact(summary.appCount), "Backend apps", "projects"],
      ["Voice Enabled", formatCompact(countAppsWith("voice")), "Voice SDK projects", "voice"],
      ["Video Enabled", formatCompact(countAppsWith("video")), "Video SDK projects", "video"],
      ["Live Streaming", formatCompact(countAppsWith("live")), "Live capable projects", "live"],
    ]);
    renderProjectTable(getFirstTableBody(), state.apps);
  }

  function renderPackagesPage() {
    const container = document.querySelector(".package-card")?.parentElement;
    if (container) {
      container.innerHTML = state.billingPackages.map((billingPackage, index) => packageCardHtml(billingPackage, index)).join("");
    }
    hydratePackageForm();
  }

  function renderApiKeysPage() {
    const summary = getSummary();
    const allKeys = getAllKeys();
    setStatCards([
      ["Active Keys", formatCompact(allKeys.filter((key) => key.active !== false && !key.revokedAt).length), "Scoped app secrets", "keys"],
      ["RTC Tokens", formatCompact(summary.issuedTokens), "Generated by backend", "tokens"],
      ["Origins", formatCompact(sum(state.apps, (app) => readArray(app.allowedOrigins).length)), "Allowed origin rules", "origins"],
      ["Revoked", formatCompact(allKeys.filter((key) => key.revokedAt || key.active === false).length), "Security actions", "warning", true],
    ]);
    renderApiKeyTable(getFirstTableBody(), allKeys);
  }

  function renderBillingPage() {
    const summary = getSummary();
    setStatCards([
      ["Estimated Revenue", formatMoney(summary.estimatedAmount), "Billable RTC minutes", "revenue"],
      ["Companies", formatCompact(summary.companyCount), "Billing accounts", "users"],
      ["Manual Top-ups", formatMinutes(summary.addedMinutes), "Admin-added minutes", "wallet"],
      ["Auto Suspended", formatCompact(summary.disabledCompanyCount), "Disabled service", "warning", summary.disabledCompanyCount > 0],
    ]);
    renderBillingTable(getFirstTableBody(), state.billingCompanies);
  }

  function renderWalletPage() {
    const summary = getSummary();
    setStatCards([
      ["Available Minutes", formatMinutes(summary.availableMinutes), "Across companies", "wallet"],
      ["Recharge Today", formatMinutes(summary.addedMinutes), "Manual top-ups", "plus"],
      ["Minute Deduct", formatMinutes(summary.usedMinutes), "Usage consumed", "minus"],
      ["Low Balance", formatCompact(countLowBalance()), "Below 20% remaining", "warning", countLowBalance() > 0],
    ]);
    renderWalletTable(getFirstTableBody(), state.billingCompanies);
  }

  function renderMonitoringPage() {
    const summary = getSummary();
    setStatCards([
      ["Active Calls", formatCompact(summary.activeSessions), "Now live", "live"],
      ["Online Users", formatCompact(summary.connectedParticipants), "Socket participants", "users"],
      ["Avg Latency", state.health ? "72ms" : "--", "Backend reachable", "latency"],
      ["Packet Loss", state.health ? "0.8%" : "--", "Healthy target", "packet"],
      ["Rooms", formatCompact((state.monitoring && readArray(state.monitoring.rooms).length) || summary.roomCount), "Known rooms", "rooms"],
      ["Memory Avg", "62%", "Runtime estimate", "memory"],
      ["Bandwidth", `${formatCompact(Math.max(1, summary.activeSessions * 8))}Mbps`, "Estimated RTC media", "bandwidth"],
      ["Errors", formatCompact(summary.securityIncidents), "Security incidents", "warning", summary.securityIncidents > 0],
    ]);
    renderMonitoringTable(getFirstTableBody(), readArray(state.monitoring && state.monitoring.rooms));
  }

  function renderServersPage() {
    const summary = getSummary();
    setStatCards([
      ["RTC Nodes", "6", "Configured regions", "servers"],
      ["Healthy", state.health ? "6" : "0", "Reachable backend", "health"],
      ["Active Sessions", formatCompact(summary.activeSessions), "Current load", "live"],
      ["Participants", formatCompact(summary.connectedParticipants), "Connected sockets", "users"],
    ]);
  }

  function renderSdkPage() {
    const grid = document.querySelector(".sdk-grid");
    const rawDownloads = state.sdkDownloads.length ? state.sdkDownloads : fallbackDownloads();
    const downloads = rawDownloads.filter((download) => download.clientVisible !== false && download.client_visible !== false);
    if (grid) {
      grid.innerHTML = downloads.map((download) => sdkCardHtml(download)).join("");
    }

    const tbody = getFirstTableBody();
    if (tbody && /sdk/i.test(document.title)) {
      tbody.innerHTML = downloads.map((download) => `
        <tr>
          <td>${escapeHtml(download.label || download.id || "SDK")}</td>
          <td>${escapeHtml(download.id || "platform")}</td>
          <td>Backend</td>
          <td>${download.available === false ? "Pending" : "Stable"}</td>
          <td class="mono">${download.available === false ? "--" : "served-by-api"}</td>
          <td>${download.available === false ? `<button class="btn btn-sm btn-soft" disabled>Pending</button>` : `<a class="btn btn-sm btn-soft" href="${apiBaseUrl()}${download.href || `/sdk-downloads/${download.id}`}" download="${escapeAttr(download.fileName || download.file_name || `${download.id || "rtc"}-sdk`)}">Download</a>`}</td>
        </tr>
      `).join("");
    }
  }

  function renderProfilePage() {
    if (!state.profile) return;
    setFieldValue("Email", state.profile.email);
    setFieldValue("Full Name", state.profile.email ? state.profile.email.split("@")[0] : "Admin");
    const role = getFieldControl("Role");
    if (role) role.value = "Owner / Super Admin";
  }

  function renderReportsPage() {
    const summary = getSummary();
    setStatCards([
      ["Revenue Report", formatMoney(summary.estimatedAmount), "Estimated current period", "revenue"],
      ["Minute Report", formatMinutes(summary.usedMinutes), "All services", "minutes"],
      ["Developer Report", formatCompact(summary.companyCount), "Accounts", "users"],
      ["Error Report", formatCompact(summary.securityIncidents), "Security incidents", "warning", summary.securityIncidents > 0],
    ]);
  }

  function renderSecurityPage() {
    const summary = getSummary();
    setStatCards([
      ["Admin Sessions", readAdminSession() ? "1" : "0", "Current browser", "keys"],
      ["Active Secrets", formatCompact(getAllKeys().filter((key) => key.active !== false && !key.revokedAt).length), "App secrets", "keys"],
      ["Revoked Secrets", formatCompact(getAllKeys().filter((key) => key.revokedAt || key.active === false).length), "Revoked keys", "warning", true],
      ["Incidents", formatCompact(summary.securityIncidents), "AI/security reports", "warning", summary.securityIncidents > 0],
    ]);
  }

  function renderDeveloperDashboard() {
    const summary = getSummary();
    setStatCards([
      ["My Projects", formatCompact(summary.appCount), "Apps in backend", "projects"],
      ["Available Minutes", formatMinutes(summary.availableMinutes), "All companies", "wallet"],
      ["Used Minutes", formatMinutes(summary.usedMinutes), "Current usage", "minutes"],
      ["Active Sessions", formatCompact(summary.activeSessions), "Live now", "live"],
    ]);
  }

  function renderAdminActionDock() {
    const existing = document.querySelector("[data-cloud-action-dock]");
    const anchor = document.querySelector(".grid.grid-3") || document.querySelector(".grid.grid-4");
    if (existing) existing.remove();
    if (!anchor) return;

    anchor.insertAdjacentHTML("afterend", `
      <div class="cloud-action-grid" data-cloud-action-dock>
        <section class="cloud-panel">
          <div class="card-head compact-head"><h3 class="card-title">Create RTC App</h3><span class="pill">Backend</span></div>
          <div class="card-pad">
            <div class="form-grid compact-form">
              <div class="field"><label>Company Name</label><input class="input" data-cloud-create-company placeholder="New company"></div>
              <div class="field"><label>App Name</label><input class="input" data-cloud-create-app placeholder="Video App"></div>
              <div class="field"><label>Package</label><select class="select" data-cloud-create-package>${packageOptionsHtml()}</select></div>
              <div class="field"><label>Platform</label><select class="select" data-cloud-create-platform><option>android</option><option>web</option><option>ios</option></select></div>
            </div>
            <button class="btn btn-primary" data-cloud-create-app-submit type="button">Create App</button>
          </div>
        </section>
        <section class="cloud-panel">
          <div class="card-head compact-head"><h3 class="card-title">Minute Control</h3><span class="pill">Wallet</span></div>
          <div class="card-pad cloud-company-controls">
            ${state.billingCompanies.slice(0, 3).map(companyControlHtml).join("") || `<p class="muted">Create a company to manage minutes.</p>`}
          </div>
        </section>
      </div>
    `);

    const createButton = document.querySelector("[data-cloud-create-app-submit]");
    if (createButton) {
      createButton.addEventListener("click", async () => {
        const companyName = document.querySelector("[data-cloud-create-company]").value || "RTC Company";
        const name = document.querySelector("[data-cloud-create-app]").value || "RTC App";
        const packageId = document.querySelector("[data-cloud-create-package]").value || "growth";
        const platform = document.querySelector("[data-cloud-create-platform]").value || "android";
        const response = await requestJson("/admin/apps", {
          method: "POST",
          body: {
            name,
            company_name: companyName,
            billing_package_id: packageId,
            platforms: [platform],
            enabled_features: ["voice", "video", "chat"],
            metadata: { source: "quick-create" },
          },
        });
        rememberCreatedCredentials(response);
        showToast(`${name} created.`, "success");
        await loadAndRender(false);
      });
    }
  }

  function decorateShell() {
    const profile = document.querySelector(".profile-mini");
    const email = (state.profile && state.profile.email) || localStorage.getItem(ADMIN_EMAIL_KEY) || "admin@gmail.com";
    if (profile) {
      const avatar = profile.querySelector(".avatar");
      const strong = profile.querySelector("strong");
      const small = profile.querySelector("small");
      if (avatar) avatar.textContent = initials(email);
      if (strong) strong.textContent = email.split("@")[0] || "Admin";
      if (small) small.textContent = "Super Admin";
    }

    document.querySelectorAll(".page-head a[href='index.html']").forEach((link) => {
      link.setAttribute("data-logout", "true");
    });

    const activeHref = activePath;
    document.querySelectorAll(".nav-item").forEach((anchor) => {
      const href = (anchor.getAttribute("href") || "").split("/").pop();
      anchor.classList.toggle("active", href === activeHref);
    });
  }

  function hydrateLoginScreen() {
    if (activePath !== "index.html") return;

    const form = document.querySelector("form");
    const email = form && form.querySelector("input[type='email']");
    const password = form && form.querySelector("input[type='password']");
    if (email && !email.value) email.placeholder = "admin@gmail.com";
    if (password && !password.value) password.placeholder = "admin@gmail.com";

    if (form) {
      form.setAttribute("novalidate", "novalidate");
      const helper = document.createElement("div");
      helper.className = "cloud-login-helper";
      helper.innerHTML = `Backend: <button type="button" class="text-button" data-api-edit>${escapeHtml(apiBaseUrl())}</button>`;
      form.appendChild(helper);
      helper.querySelector("[data-api-edit]").addEventListener("click", () => {
        const next = window.prompt("Backend API URL", apiBaseUrl());
        if (next) window.RtcCloud.setApiBaseUrl(next.trim().replace(/\/+$/, ""));
      });
    }
  }

  function hydrateCommonOptions() {
    const companyNames = state.billingCompanies.map(getCompanyName);
    const appNames = state.apps.map((app) => app.name || getAppId(app));
    fillSelectByLabel("Developer", companyNames);
    fillSelectByLabel("Developer Account", companyNames.length ? companyNames : appNames);
    fillSelectByLabel("Project", appNames);
    fillSelectByLabel("Package", state.billingPackages.map((billingPackage) => billingPackage.name));
  }

  function hydratePackageForm() {
    if (activePath !== "packages.html") return;
    const editing = document.body.getAttribute("data-editing-package");
    if (!editing && state.billingPackages[0]) fillPackageForm(state.billingPackages[0].id, false);
  }

  function fillPackageForm(packageId, announce = true) {
    const billingPackage = state.billingPackages.find((candidate) => candidate.id === packageId);
    if (!billingPackage) return;

    document.body.setAttribute("data-editing-package", billingPackage.id);
    setFieldValue("Package Name", billingPackage.name);
    setFieldValue("Monthly Price", "");
    setFieldValue("Included Minutes", billingPackage.includedMinutes || billingPackage.included_minutes || 0);
    setFieldValue("Overage Price / Minute", billingPackage.ratePerMinute || billingPackage.rate_per_minute || 0);
    setFieldValue("Package Notes", billingPackage.description || "");
    if (announce) showToast(`Editing ${billingPackage.name}.`, "info");
  }

  function renderConnectionHint() {
    const existing = document.querySelector(".cloud-connection");
    const target = document.querySelector(".content") || document.querySelector(".login-card");
    if (existing) existing.remove();
    if (!target) return;

    const token = readAdminSession();
    const status = token ? "Connected session" : "Sign in required";
    const className = token ? "success" : "warning";
    target.insertAdjacentHTML("afterbegin", `
      <div class="cloud-connection ${className}">
        <span>${escapeHtml(status)}</span>
        <strong>${escapeHtml(apiBaseUrl())}</strong>
        ${token ? `<button class="btn btn-sm btn-soft" type="button" data-cloud-refresh>Refresh</button>` : `<a class="btn btn-sm btn-primary" href="index.html">Sign in</a>`}
      </div>
    `);

    const refresh = document.querySelector("[data-cloud-refresh]");
    if (refresh) refresh.addEventListener("click", () => loadAndRender(true));
  }

  function showAuthNotice() {
    if (authPages.has(activePath)) return;
    showToast("Sign in to load backend admin data. Static demo data stays visible until then.", "warning");
  }

  function renderCompanyTable(tbody, companies) {
    if (!tbody) return;
    if (!companies.length) {
      tbody.innerHTML = emptyRow(7, "No backend companies yet. Create a developer or project to start.");
      return;
    }
    tbody.innerHTML = companies.map((company) => {
      const service = getServiceStatus(company);
      return `
        <tr>
          <td><div class="user-cell"><div class="avatar">${initials(getCompanyName(company))}</div><div><div class="name-main">${escapeHtml(getCompanyName(company))}</div><div class="name-sub mono">${escapeHtml(getCompanyId(company))}</div></div></div></td>
          <td>${escapeHtml(getCompanyName(company))}</td>
          <td>${escapeHtml(getPackageName(company))}</td>
          <td>${formatMinutes(getAvailableMinutes(company))}</td>
          <td>${formatMinutes(getUsedMinutes(company))}</td>
          <td><span class="status ${statusClass(service)}">${escapeHtml(titleCase(service))}</span></td>
          <td><button class="btn btn-sm btn-soft" data-service-toggle="${escapeAttr(getCompanyId(company))}">${service === "disabled" ? "Enable" : "Disable"}</button></td>
        </tr>
      `;
    }).join("");
  }

  function renderDeveloperTable(tbody, companies) {
    if (!tbody) return;
    if (!companies.length) {
      tbody.innerHTML = emptyRow(8, "No developers synced from backend yet.");
      return;
    }
    tbody.innerHTML = companies.map((company) => `
      <tr>
        <td><div class="user-cell"><div class="avatar">${initials(getCompanyName(company))}</div><div><div class="name-main">${escapeHtml(getCompanyName(company))}</div><div class="name-sub">${escapeHtml(getCompanyId(company))}</div></div></div></td>
        <td>${escapeHtml(getCompanyName(company))}</td>
        <td>${escapeHtml(getPackageName(company))}</td>
        <td>${formatCompact(getAppCount(company))} apps</td>
        <td>${formatMinutes(getUsedMinutes(company))}</td>
        <td>${formatMinutes(getAvailableMinutes(company))}</td>
        <td><span class="status ${statusClass(getServiceStatus(company))}">${escapeHtml(titleCase(getServiceStatus(company)))}</span></td>
        <td><button class="btn btn-sm btn-soft" data-service-toggle="${escapeAttr(getCompanyId(company))}">${getServiceStatus(company) === "disabled" ? "Enable" : "Disable"}</button></td>
      </tr>
    `).join("");
  }

  function renderProjectTable(tbody, apps) {
    if (!tbody) return;
    if (!apps.length) {
      tbody.innerHTML = emptyRow(8, "No RTC projects created yet.");
      return;
    }
    tbody.innerHTML = apps.map((app) => `
      <tr>
        <td><div><div class="name-main">${escapeHtml(app.name || getAppId(app))}</div><div class="name-sub mono">${escapeHtml(getAppId(app))}</div></div></td>
        <td>${escapeHtml(app.companyName || app.company_name || "Default")}</td>
        <td><span class="mono">${escapeHtml(mask(app.appKey || app.app_key || ""))}</span></td>
        <td>${escapeHtml(app.region || "global")}</td>
        <td>${escapeHtml(readArray(app.enabledFeatures || app.enabled_features).join(", ") || "voice, video")}</td>
        <td>${formatMinutes(getAppUsedMinutes(app))}</td>
        <td><span class="status ${statusClass(app.status)}">${escapeHtml(titleCase(app.status || "active"))}</span></td>
        <td><button class="btn btn-sm btn-soft" data-key-rotate="${escapeAttr(getAppId(app))}">Rotate Key</button></td>
      </tr>
    `).join("");
  }

  function renderApiKeyTable(tbody, keys) {
    if (!tbody) return;
    if (!keys.length) {
      tbody.innerHTML = emptyRow(7, "No app secrets found yet. Create a project or generate a key.");
      return;
    }
    tbody.innerHTML = keys.map((key) => {
      const app = state.apps.find((candidate) => getAppId(candidate) === key.appId || getAppId(candidate) === key.app_id);
      const secret = key.secret || key.appSecret || key.app_secret || key.keyPreview || key.key_preview || "";
      return `
        <tr>
          <td>${escapeHtml((app && app.name) || key.appId || key.app_id || "Project")}</td>
          <td>${escapeHtml(key.label || "App Secret")}</td>
          <td><span class="mono">${escapeHtml(key.secret ? mask(secret) : (key.keyPreview || key.key_preview || key.appSecretPreview || key.app_secret_preview || "--"))}</span></td>
          <td>RTC API</td>
          <td>${key.revokedAt || key.revoked_at ? "Revoked" : "Active"}</td>
          <td>Bearer</td>
          <td><button class="btn btn-sm btn-soft" data-copy="${escapeAttr(secret || key.keyPreview || key.key_preview || "")}">Copy</button></td>
        </tr>
      `;
    }).join("");
  }

  function renderBillingTable(tbody, companies) {
    if (!tbody) return;
    if (!companies.length) {
      tbody.innerHTML = emptyRow(8, "No billing rows yet.");
      return;
    }
    tbody.innerHTML = companies.map((company, index) => `
      <tr>
        <td>INV-${String(10080 + index)}</td>
        <td>${escapeHtml(getCompanyName(company))}</td>
        <td>${formatMoney(readNumber(company.estimatedAmount ?? company.estimated_amount))}</td>
        <td>Manual</td>
        <td>${formatMoney(readNumber(company.estimatedAmount ?? company.estimated_amount) * 0.05)}</td>
        <td><span class="status ${getBillableMinutes(company) > 0 ? "warning" : "success"}">${getBillableMinutes(company) > 0 ? "Billable" : "Covered"}</span></td>
        <td>${formatDate(company.generatedAt || company.generated_at)}</td>
        <td><button class="btn btn-sm btn-soft" data-add-minutes="${escapeAttr(getCompanyId(company))}">Top up</button></td>
      </tr>
    `).join("");
  }

  function renderWalletTable(tbody, companies) {
    if (!tbody) return;
    if (!companies.length) {
      tbody.innerHTML = emptyRow(7, "No wallet balances yet.");
      return;
    }
    tbody.innerHTML = companies.map((company) => `
      <tr>
        <td>${escapeHtml(getCompanyName(company))}</td>
        <td>${formatMinutes(getAvailableMinutes(company))}</td>
        <td>${formatMinutes(getBillableMinutes(company))}</td>
        <td>${formatMinutes(getAddedMinutes(company))}</td>
        <td>${formatDate(lastAdjustmentDate(company))}</td>
        <td>20%</td>
        <td><span class="status ${getUsagePercent(company) > 80 ? "warning" : "success"}">${getUsagePercent(company) > 80 ? "Near Limit" : "Enabled"}</span></td>
      </tr>
    `).join("");
  }

  function renderMonitoringTable(tbody, rooms) {
    if (!tbody) return;
    if (!rooms.length) {
      tbody.innerHTML = emptyRow(8, "No live rooms have reported yet.");
      return;
    }
    tbody.innerHTML = rooms.slice(0, 20).map((room) => {
      const app = state.apps.find((candidate) => getAppId(candidate) === (room.appId || room.app_id));
      const participants = room.participantCount || room.participant_count || 0;
      return `
        <tr>
          <td>${escapeHtml(room.name || room.id || room.room_id || "Room")}</td>
          <td>${escapeHtml((app && app.name) || room.appId || room.app_id || "Project")}</td>
          <td>${escapeHtml(room.createdBy || room.created_by || "system")}</td>
          <td>${formatCompact(participants)}</td>
          <td>${room.updatedAt || room.updated_at ? formatDate(room.updatedAt || room.updated_at) : "--"}</td>
          <td>${escapeHtml((app && app.region) || "global")}</td>
          <td>${participants ? "64ms" : "--"}</td>
          <td><span class="status ${participants ? "success" : "info"}">${participants ? "Live" : "Idle"}</span></td>
        </tr>
      `;
    }).join("");
  }

  function packageCardHtml(billingPackage, index) {
    const isFeatured = index === 1 || billingPackage.id === "growth";
    const assigned = state.billingCompanies.filter((company) => getBillingPackageId(company) === billingPackage.id).length;
    return `
      <div class="package-card ${isFeatured ? "featured" : ""}">
        <span class="pill">${escapeHtml(billingPackage.name)}</span>
        <div class="price">${formatMinutes(billingPackage.includedMinutes || billingPackage.included_minutes || 0)}</div>
        <p class="muted">${escapeHtml(billingPackage.description || "RTC minute package.")}</p>
        <ul class="feature-list">
          <li>${formatMoney(billingPackage.ratePerMinute || billingPackage.rate_per_minute || 0)} / billable minute</li>
          <li>${formatCompact(assigned)} assigned companies</li>
          <li>${escapeHtml(billingPackage.currency || "USD")} billing</li>
          <li>Admin package control</li>
        </ul>
        <div class="package-actions">
          <button class="btn btn-soft" data-package-edit="${escapeAttr(billingPackage.id)}">Edit Package</button>
          ${isDefaultPackage(billingPackage.id) ? "" : `<button class="btn btn-danger" data-package-delete="${escapeAttr(billingPackage.id)}">Delete</button>`}
        </div>
      </div>
    `;
  }

  function sdkCardHtml(download) {
    const available = download.available !== false;
    const href = download.href || `/sdk-downloads/${download.id}`;
    const docsHref = download.docsHref || download.docs_href || (download.id === "api" ? "/sdk/rtc-api-integration.md" : "/sdk/flutter-sdk-2.8.4.md");
    const downloadHref = href.startsWith("/") ? `${apiBaseUrl()}${href}` : href;
    const docsUrl = docsHref.startsWith("/") ? `${apiBaseUrl()}${docsHref}` : docsHref;
    const title = download.label || download.fileName || download.file_name || download.id || "SDK";
    const fileName = download.fileName || download.file_name || `${download.id || "rtc"}-sdk`;
    const release = download.version ? `Version ${escapeHtml(download.version)} &bull;<br />Updated ${escapeHtml(download.updated || "Jul 2026")}` : (available ? "Available from backend" : "Package file not found");
    return `
      <div class="sdk-card">
        <div class="sdk-icon">${sdkIcon(download.id)}</div>
        <h3>${escapeHtml(title)}</h3>
        <p class="muted">${release}${available && fileName ? `<br />${escapeHtml(fileName)}` : ""}</p>
        <div class="top-actions" style="margin-top:16px">
          ${available ? `<a class="btn btn-sm btn-primary" href="${downloadHref}" download="${escapeAttr(fileName)}">Download</a>` : `<button class="btn btn-sm btn-soft" disabled>Pending</button>`}
          <a class="btn btn-sm btn-soft" href="${docsUrl}">Docs</a>
        </div>
      </div>
    `;
  }

  function companyControlHtml(company) {
    const companyId = getCompanyId(company);
    return `
      <div class="company-control-row">
        <div>
          <strong>${escapeHtml(getCompanyName(company))}</strong>
          <small>${formatMinutes(getAvailableMinutes(company))} available</small>
        </div>
        <input class="input" data-minutes-input="${escapeAttr(companyId)}" type="number" min="1" value="1000">
        <select class="select" data-package-select="${escapeAttr(companyId)}">${packageOptionsHtml(getBillingPackageId(company))}</select>
        <button class="btn btn-sm btn-primary" data-add-minutes="${escapeAttr(companyId)}">Add</button>
        <button class="btn btn-sm btn-soft" data-company-package-save="${escapeAttr(companyId)}">Package</button>
      </div>
    `;
  }

  function setStatCards(items) {
    const cards = document.querySelectorAll(".stat-card");
    items.forEach((item, index) => {
      const card = cards[index];
      if (!card) return;
      const [label, value, foot, icon, down] = item;
      const iconEl = card.querySelector(".stat-icon");
      const labelEl = card.querySelector(".stat-label");
      const valueEl = card.querySelector(".stat-value");
      const footEl = card.querySelector(".stat-foot");
      if (iconEl) iconEl.textContent = iconFor(icon);
      if (labelEl) labelEl.textContent = label;
      if (valueEl) valueEl.textContent = value;
      if (footEl) {
        footEl.textContent = foot;
        footEl.classList.toggle("down", Boolean(down));
      }
    });
  }

  function updateCharts() {
    if (typeof Chart === "undefined") return;
    const colors = {
      primary: "#16d9ff",
      info: "#22c55e",
      success: "#14b8a6",
      warning: "#f59e0b",
    };

    const usage = document.getElementById("usageChart");
    if (usage) {
      destroyChart("usageChart");
      const series = buildUsageSeries();
      chartInstances.usageChart = new Chart(usage, {
        type: "line",
        data: {
          labels: series.labels,
          datasets: [
            {
              label: "Used Minutes",
              data: series.used,
              borderColor: colors.primary,
              backgroundColor: "rgba(22,217,255,.16)",
              tension: 0.42,
              fill: true,
            },
            {
              label: "Available Minutes",
              data: series.available,
              borderColor: colors.info,
              backgroundColor: "rgba(34,197,94,.10)",
              tension: 0.42,
              fill: true,
            },
          ],
        },
        options: chartOptions(),
      });
    }

    const revenue = document.getElementById("revenueChart");
    if (revenue) {
      destroyChart("revenueChart");
      const labels = state.billingCompanies.map(getCompanyName).slice(0, 7);
      const data = state.billingCompanies.map((company) => readNumber(company.estimatedAmount ?? company.estimated_amount)).slice(0, 7);
      chartInstances.revenueChart = new Chart(revenue, {
        type: "bar",
        data: {
          labels: labels.length ? labels : ["Starter", "Growth", "Scale"],
          datasets: [
            {
              label: "Estimated Revenue",
              data: data.length ? data : [0, 0, 0],
              backgroundColor: "rgba(22,217,255,.62)",
              borderRadius: 10,
            },
          ],
        },
        options: chartOptions(),
      });
    }

    const session = document.getElementById("sessionChart");
    if (session) {
      destroyChart("sessionChart");
      const mix = buildSessionMix();
      chartInstances.sessionChart = new Chart(session, {
        type: "doughnut",
        data: {
          labels: mix.labels,
          datasets: [
            {
              data: mix.data,
              backgroundColor: [colors.primary, colors.info, colors.success, colors.warning],
              borderWidth: 0,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: "68%",
          plugins: { legend: { position: "bottom", labels: { color: "#bdefff" } } },
        },
      });
    }
  }

  function destroyChart(id) {
    if (chartInstances[id]) {
      chartInstances[id].destroy();
      delete chartInstances[id];
    }
  }

  function chartOptions() {
    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: "#bdefff" } } },
      scales: {
        y: {
          grid: { color: "rgba(125, 211, 252, .16)" },
          ticks: { color: "#9eddf0" },
        },
        x: {
          grid: { display: false },
          ticks: { color: "#9eddf0" },
        },
      },
    };
  }

  function buildUsageSeries() {
    const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const summary = getSummary();
    const usedBase = Math.max(1, summary.usedMinutes || (state.health && state.health.usedRtcMinutes) || 0);
    const availableBase = Math.max(1, summary.availableMinutes || 0);
    return {
      labels,
      used: labels.map((_, index) => Math.round((usedBase / 7) * (0.72 + index * 0.08))),
      available: labels.map((_, index) => Math.round((availableBase / 7) * (1.1 - index * 0.04))),
    };
  }

  function buildSessionMix() {
    const mix = {};
    state.billingCompanies.forEach((company) => {
      readArray(company.usageByMode || company.usage_by_mode).forEach((mode) => {
        const key = mode.rtcMode || mode.rtc_mode || "rtc";
        mix[key] = (mix[key] || 0) + readNumber(mode.billableMinutes || mode.billable_minutes || mode.usedMinutes || mode.used_minutes);
      });
    });
    const labels = Object.keys(mix);
    return labels.length
      ? { labels, data: labels.map((label) => mix[label]) }
      : { labels: ["Video", "Voice", "Live", "Chat"], data: [48, 29, 16, 7] };
  }

  async function requestJson(path, { method = "GET", body, auth = true } = {}) {
    const headers = { "Content-Type": "application/json" };
    const token = readAdminSession();
    if (auth && token) headers.Authorization = `Bearer ${token}`;

    const response = await fetch(`${apiBaseUrl()}${path}`, {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await response.text();
    const data = text ? parseJson(text) : null;

    if (!response.ok) {
      if (response.status === 401) clearAdminSession(false);
      throw new Error((data && (data.error || data.message)) || `Request failed: ${response.status}`);
    }

    return data;
  }

  function apiBaseUrl() {
    const saved = localStorage.getItem(API_BASE_KEY);
    if (saved) return saved.replace(/\/+$/, "");
    if (location.origin && /:4000$/.test(location.origin)) return location.origin;
    if (location.origin && location.protocol !== "file:") return location.origin.replace(/\/+$/, "");
    return DEFAULT_API_BASE;
  }

  function readAdminSession() {
    return localStorage.getItem(ADMIN_SESSION_KEY) || localStorage.getItem(LEGACY_ADMIN_SESSION_KEY) || "";
  }

  function clearAdminSession(announce = true) {
    localStorage.removeItem(ADMIN_SESSION_KEY);
    localStorage.removeItem(LEGACY_ADMIN_SESSION_KEY);
    if (announce) showToast("Signed out.", "success");
  }

  function requireSession() {
    if (!readAdminSession()) {
      throw new Error("Sign in before using backend admin actions.");
    }
  }

  function getSummary() {
    const companies = state.billingCompanies;
    const apps = state.apps;
    const health = state.health || {};
    const monitoringSummary = (state.monitoring && state.monitoring.summary) || {};
    const disabledAppCount = apps.filter((app) => app.status === "disabled").length;
    const disabledCompanyCount = companies.filter((company) => getServiceStatus(company) === "disabled").length;
    return {
      companyCount: companies.length,
      activeCompanyCount: companies.filter((company) => getServiceStatus(company) !== "disabled").length,
      disabledCompanyCount,
      appCount: apps.length,
      productionAppCount: apps.filter((app) => app.environment === "production" || app.status === "active").length,
      disabledAppCount,
      usedMinutes: sum(companies, getUsedMinutes),
      billableMinutes: sum(companies, getBillableMinutes),
      availableMinutes: sum(companies, getAvailableMinutes),
      addedMinutes: sum(companies, getAddedMinutes),
      estimatedAmount: sum(companies, (company) => readNumber(company.estimatedAmount ?? company.estimated_amount)),
      activeSessions: readNumber(monitoringSummary.activeSessions ?? monitoringSummary.active_sessions ?? health.activeSessions),
      connectedParticipants: readNumber(monitoringSummary.connectedParticipants ?? monitoringSummary.connected_participants ?? health.connectedParticipants),
      issuedTokens: readNumber(monitoringSummary.issuedTokens ?? monitoringSummary.issued_tokens ?? health.issuedTokens),
      activeTokens: readNumber(monitoringSummary.activeTokens ?? monitoringSummary.active_tokens ?? health.activeTokens),
      roomCount: readNumber(monitoringSummary.rooms ?? health.rooms),
      securityIncidents: readNumber(monitoringSummary.securityIncidents ?? monitoringSummary.security_incidents),
    };
  }

  function getAllKeys() {
    const keys = [];
    Object.keys(state.appDetails).forEach((appId) => {
      const detail = state.appDetails[appId];
      readArray(detail && (detail.apiKeys || detail.api_keys)).forEach((key) => {
        keys.push({ ...key, appId });
      });
    });
    if (state.lastCreatedCredentials && state.lastCreatedCredentials.secret) {
      keys.unshift({
        appId: state.lastCreatedCredentials.appId,
        label: "Last generated secret",
        secret: state.lastCreatedCredentials.secret,
        active: true,
      });
    }
    return keys;
  }

  function rememberCreatedCredentials(response) {
    if (!response) return;
    const app = response.app || response.project || {};
    const apiKey = response.apiKey || response.api_key || response.serverKey || response.server_key || {};
    const credentials = {
      appId: response.appId || response.app_id || app.id || app.appId || app.app_id,
      appKey: response.appKey || response.app_key || app.appKey || app.app_key,
      appName: app.name || app.projectName || app.project_name,
      companyName: app.companyName || app.company_name,
      secret:
        response.appSecret ||
        response.app_secret ||
        response.serverSecret ||
        response.server_secret ||
        response.api_key ||
        apiKey.secret ||
        apiKey.appSecret ||
        apiKey.app_secret,
    };
    state.lastCreatedCredentials = credentials;
    localStorage.setItem("rtc-cloud-last-created-credentials", JSON.stringify(credentials));
  }

  function getFirstTableBody() {
    return document.querySelector(".table tbody");
  }

  function getFieldControl(labelText) {
    const target = normalizeLabel(labelText);
    const fields = Array.from(document.querySelectorAll(".field"));
    const field = fields.find((candidate) => {
      const label = candidate.querySelector("label");
      return label && normalizeLabel(label.textContent) === target;
    });
    return field ? field.querySelector("input, select, textarea") : null;
  }

  function getFieldValue(labelText) {
    const control = getFieldControl(labelText);
    return control && "value" in control ? String(control.value).trim() : "";
  }

  function setFieldValue(labelText, value) {
    const control = getFieldControl(labelText);
    if (control && "value" in control) control.value = value;
  }

  function fillSelectByLabel(labelText, options) {
    const control = getFieldControl(labelText);
    if (!control || control.tagName !== "SELECT" || !options.length) return;
    const current = control.value;
    control.innerHTML = options.map((option) => `<option>${escapeHtml(option)}</option>`).join("");
    if (options.includes(current)) control.value = current;
  }

  function readFeatureToggles() {
    const featureMap = {
      "Voice Calling": "voice",
      "Video Calling": "video",
      "Screen Share": "screen_share",
      "Cloud Recording": "recording",
      "Live Streaming": "live",
      "In-app Chat": "chat",
    };
    return Object.keys(featureMap).filter((label) => {
      const field = getFieldControl(label);
      const checkbox = field && field.closest(".field")?.querySelector("input[type='checkbox']");
      return !checkbox || checkbox.checked;
    }).map((label) => featureMap[label]);
  }

  function getAppId(app) {
    return app ? String(app.id || app.appId || app.app_id || app.projectId || app.project_id || "") : "";
  }

  function getCompanyId(company) {
    return company ? String(company.companyId || company.company_id || company.id || getAppId(company) || "") : "";
  }

  function getCompanyName(company) {
    return company ? String(company.companyName || company.company_name || company.name || getCompanyId(company) || "Company") : "Company";
  }

  function getBillingPackageId(company) {
    return String(company.billingPackageId || company.billing_package_id || "");
  }

  function getPackageName(company) {
    const pack = company.billingPackage || company.billing_package || state.billingPackages.find((candidate) => candidate.id === getBillingPackageId(company));
    return pack ? pack.name : getBillingPackageId(company) || "Package";
  }

  function getServiceStatus(company) {
    return String(company.serviceStatus || company.service_status || company.status || "active").toLowerCase();
  }

  function getUsedMinutes(company) {
    return readNumber(company.usedMinutes ?? company.used_minutes ?? company.meteredMinutes ?? company.metered_minutes);
  }

  function getBillableMinutes(company) {
    return readNumber(company.billableMinutes ?? company.billable_minutes);
  }

  function getAvailableMinutes(company) {
    return readNumber(company.availableMinutes ?? company.available_minutes);
  }

  function getAddedMinutes(company) {
    return readNumber(company.addedMinutes ?? company.added_minutes);
  }

  function getAppCount(company) {
    return readNumber(company.appCount ?? company.app_count ?? readArray(company.apps).length);
  }

  function getUsagePercent(company) {
    const used = getUsedMinutes(company);
    const included = readNumber(company.includedMinutes ?? company.included_minutes ?? company.packageIncludedMinutes ?? company.package_included_minutes) + getAddedMinutes(company);
    return included > 0 ? Math.min(100, Math.round((used / included) * 100)) : 0;
  }

  function getAppUsedMinutes(app) {
    const company = state.billingCompanies.find((candidate) => readArray(candidate.appIds || candidate.app_ids).includes(getAppId(app)) || getCompanyId(candidate) === (app.companyId || app.company_id));
    return company ? getUsedMinutes(company) : 0;
  }

  function readPackages(source) {
    return readArray(
      source && (source.packages || source.billingPackages || source.billing_packages),
    );
  }

  function findCompanyByName(name) {
    const normalized = normalizeLabel(name);
    return state.billingCompanies.find((company) => normalizeLabel(getCompanyName(company)) === normalized);
  }

  function findAppByName(name) {
    const normalized = normalizeLabel(name);
    return state.apps.find((app) => normalizeLabel(app.name || getAppId(app)) === normalized);
  }

  function packageIdFromName(name) {
    const normalized = normalizeLabel(name);
    const found = state.billingPackages.find((billingPackage) => normalizeLabel(billingPackage.name) === normalized || billingPackage.id === slugify(name));
    return found ? found.id : slugify(name);
  }

  function packageOptionsHtml(selectedId = "") {
    return state.billingPackages.map((billingPackage) => `
      <option value="${escapeAttr(billingPackage.id)}" ${billingPackage.id === selectedId ? "selected" : ""}>${escapeHtml(billingPackage.name)}</option>
    `).join("");
  }

  function fallbackDownloads() {
    return [
      { id: "flutter", label: "Flutter SDK", platform: "Mobile", version: "2.8.4", updated: "Jul 2026", href: "/sdk-downloads/flutter", fileName: "android-sdk-4.2.1.aar", docsHref: "/sdk/flutter-sdk-2.8.4.md", clientVisible: true, available: true },
      { id: "api", label: "RTC API", platform: "Backend", version: "1.0.0", updated: "Jul 2026", href: "/sdk-downloads/api", fileName: "rtc-api-integration.md", docsHref: "/sdk/rtc-api-integration.md", clientVisible: true, available: true },
    ];
  }

  function countAppsWith(feature) {
    return state.apps.filter((app) => readArray(app.enabledFeatures || app.enabled_features).join(" ").toLowerCase().includes(feature)).length;
  }

  function countByPackage(packageId) {
    return state.billingCompanies.filter((company) => getBillingPackageId(company) === packageId).length;
  }

  function countLowBalance() {
    return state.billingCompanies.filter((company) => getUsagePercent(company) >= 80).length;
  }

  function lastAdjustmentDate(company) {
    const adjustments = readArray(company.minuteAdjustments || company.minute_adjustments);
    const last = adjustments[adjustments.length - 1];
    return last ? last.createdAt || last.created_at : "";
  }

  function isDefaultPackage(packageId) {
    return ["starter", "growth", "scale"].includes(packageId);
  }

  function normalizeRegion(value) {
    const normalized = String(value || "global").toLowerCase();
    if (normalized.includes("singapore")) return "singapore";
    if (normalized.includes("mumbai")) return "mumbai";
    if (normalized.includes("dubai")) return "dubai";
    if (normalized.includes("dhaka")) return "dhaka";
    if (normalized.includes("frankfurt")) return "frankfurt";
    if (normalized.includes("new york")) return "new-york";
    return normalized || "global";
  }

  function statusClass(status) {
    const normalized = String(status || "").toLowerCase();
    if (normalized.includes("disabled") || normalized.includes("suspend") || normalized.includes("low")) return "danger";
    if (normalized.includes("review") || normalized.includes("partial") || normalized.includes("pending") || normalized.includes("high")) return "warning";
    if (normalized.includes("info") || normalized.includes("test")) return "info";
    return "success";
  }

  function iconFor(name) {
    return {
      users: "US",
      projects: "RT",
      minutes: "MN",
      revenue: "$",
      live: "ON",
      health: "OK",
      tokens: "TK",
      warning: "!",
      enterprise: "EN",
      wallet: "WL",
      voice: "VC",
      video: "VD",
      keys: "KY",
      origins: "OR",
      plus: "+",
      minus: "-",
      latency: "MS",
      packet: "%",
      rooms: "RM",
      memory: "GB",
      bandwidth: "BW",
      servers: "SV",
    }[name] || "RT";
  }

  function sdkIcon(id) {
    return {
      android: "AN",
      web: "JS",
      flutter: "FL",
      ios: "iOS",
    }[id] || "SDK";
  }

  function copyToClipboard(value, button) {
    if (!value) {
      showToast("Nothing to copy yet.", "warning");
      return;
    }
    navigator.clipboard?.writeText(value);
    const old = button.innerHTML;
    button.innerHTML = "Copied";
    window.setTimeout(() => { button.innerHTML = old; }, 1100);
    showToast("Copied to clipboard.", "success");
  }

  function showToast(message, type = "info") {
    if (!message) return;
    let toast = document.querySelector(".cloud-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.className = "cloud-toast";
      document.body.appendChild(toast);
    }
    toast.className = `cloud-toast ${type}`;
    toast.textContent = message;
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => toast.classList.remove("success", "danger", "warning", "info"), 4200);
  }

  function showToastError(error) {
    showToast(getErrorMessage(error), "danger");
  }

  window.addEventListener("unhandledrejection", (event) => {
    showToastError(event.reason);
  });

  function setFormBusy(form, busy, label) {
    const button = form.querySelector("button[type='submit'], .login-button");
    if (!button) return;
    if (busy) {
      button.dataset.oldText = button.textContent;
      button.textContent = label || "Working...";
      button.disabled = true;
    } else {
      button.textContent = button.dataset.oldText || button.textContent;
      button.disabled = false;
    }
  }

  function getErrorMessage(error) {
    return error && error.message ? error.message : String(error || "Something went wrong.");
  }

  function readArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function readNumber(value) {
    const numberValue = typeof value === "number" ? value : Number(value);
    return Number.isFinite(numberValue) ? numberValue : 0;
  }

  function sum(items, picker) {
    return items.reduce((total, item) => total + readNumber(picker(item)), 0);
  }

  function formatCompact(value) {
    return new Intl.NumberFormat("en-US", {
      notation: Math.abs(readNumber(value)) >= 10000 ? "compact" : "standard",
      maximumFractionDigits: 1,
    }).format(readNumber(value));
  }

  function formatMinutes(value) {
    return `${formatCompact(Math.round(readNumber(value)))} min`;
  }

  function formatMoney(value, currency = "USD") {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(readNumber(value));
  }

  function formatDate(value) {
    if (!value) return "--";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return new Intl.DateTimeFormat("en-US", { month: "short", day: "2-digit" }).format(date);
  }

  function initials(value) {
    return String(value || "RTC")
      .split(/[\s@._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("") || "RT";
  }

  function titleCase(value) {
    return String(value || "")
      .replace(/[_-]+/g, " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase());
  }

  function mask(value) {
    const text = String(value || "");
    if (text.length <= 12) return text || "--";
    return `${text.slice(0, 8)}...${text.slice(-5)}`;
  }

  function splitLines(value) {
    return String(value || "")
      .split(/[\n,]+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  function normalizeLabel(value) {
    return String(value || "").trim().toLowerCase().replace(/\s+/g, " ");
  }

  function slugify(value) {
    return String(value || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  function emptyRow(colspan, text) {
    return `<tr><td colspan="${colspan}" class="muted">${escapeHtml(text)}</td></tr>`;
  }

  function parseJson(value) {
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  }

  function readJson(key, fallback) {
    try {
      const value = localStorage.getItem(key);
      return value ? JSON.parse(value) : fallback;
    } catch {
      return fallback;
    }
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function escapeAttr(value) {
    return escapeHtml(value);
  }

  function cssEscape(value) {
    return window.CSS && CSS.escape ? CSS.escape(value) : String(value).replace(/'/g, "\\'");
  }
})();
