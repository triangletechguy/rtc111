import { useEffect, useMemo, useRef, useState } from "react";
import { ADMIN_EMAIL_STORAGE_KEY, ADMIN_SESSION_STORAGE_KEY, DEFAULT_ADMIN_EMAIL, LEGACY_ADMIN_SESSION_STORAGE_KEY } from "./constants.js";
import { getRouteForPath, normalizeAdminPath } from "./routes.js";
import { RouteContent } from "./StaticAdminTemplateComponents.jsx";
import { Footer, HtmlLoginScreen, PageHeader, Sidebar, Toast, Topbar } from "./staticLayout.jsx";
import {
  adminRows,
  developerDraftKey,
  developers,
  emptyDeveloperForm,
  genericFormDraftPrefix,
  genericFormRules,
  genericFormSavedPrefix,
  managementRows,
  packageDraftKey,
  packagePlans,
  storedDevelopersKey,
} from "./staticTemplateData.js";
import {
  adminToEditorValues,
  applyPackageForm,
  buildAdminPayload,
  buildDeveloperPayload,
  clearGenericFormErrors,
  createDeveloperRecord,
  dedupeAdminRows,
  dedupeProjectRows,
  developerToEditorValues,
  getPageConfig,
  getStoredAdminKey,
  isValidEmail,
  normalizeAdminUserRecord,
  normalizeDeveloperRecord,
  normalizeProjectRecord,
  packageToForm,
  parseProjectJsonField,
  projectToEditorValues,
  readCurrentRoute,
  readDeveloperDraft,
  readPackageDraft,
  readResponseList,
  readSelectedAdminIdFromUrl,
  readSelectedDeveloperIdFromUrl,
  readSelectedProjectIdFromUrl,
  readStoredDevelopers,
  resetDashboardScale,
  serializeGenericForm,
  setGenericFieldError,
  splitProjectList,
  validateAdminEditor,
  validateDeveloperEditor,
  validateGenericForm,
  validatePackageForm,
  withGeneratedApiKey,
} from "./staticTemplateUtils.js";
import {
  RTC_DEFAULT_ADMIN_KEY,
  createAdminApp,
  createAdminDeveloper,
  createAdminSession,
  createDashboardAdminUser,
  deleteAdminApp,
  createAdminAppKey,
  getAdminApp,
  getAdminApps,
  getAdminBillingPackages,
  getAdminDashboardRecords,
  getAdminDevelopers,
  getDashboardAdminUsers,
  saveAdminBillingPackage,
  saveAdminDashboardRecord,
  updateAdminApp,
  updateDashboardAdminUser,
  updateAdminDeveloper,
} from "../sdk/rtcServiceSdk.js";

function normalizeDeveloperKey(value) {
  return String(value || "").trim().toLowerCase();
}

function getDeveloperKeys(developer) {
  return [developer?.id, developer?.email, developer?.sourceEmail]
    .map(normalizeDeveloperKey)
    .filter(Boolean);
}

function hasDeveloperKey(developer, keys) {
  return getDeveloperKeys(developer).some((key) => keys.has(key));
}

function upsertDeveloperRow(rows, developer) {
  const keys = new Set(getDeveloperKeys(developer));
  return [
    developer,
    ...rows.filter((row) => !hasDeveloperKey(row, keys)),
  ];
}

function removeDeveloperRows(rows, developersToRemove) {
  const keys = new Set(developersToRemove.flatMap(getDeveloperKeys));
  return rows.filter((row) => !hasDeveloperKey(row, keys));
}

function mergeBackendAndLocalDevelopers(apiDevelopers, currentDevelopers) {
  return currentDevelopers
    .filter((developer) => developer.backend === false)
    .reduce((rows, developer) => upsertDeveloperRow(rows, developer), apiDevelopers);
}

function isDeveloperShadowed(developer, shadowedEmails, shadowedIds) {
  const email = normalizeDeveloperKey(developer.email);
  const sourceEmail = normalizeDeveloperKey(developer.sourceEmail);
  const id = normalizeDeveloperKey(developer.id);

  return (
    (email && shadowedEmails.has(email)) ||
    (sourceEmail && shadowedEmails.has(sourceEmail)) ||
    (id && shadowedIds.has(id))
  );
}

function readProjectKey(project) {
  return String(project?.id || project?.projectId || project?.code || project?.name || "").trim();
}

function readApiSecret(value) {
  if (!value || typeof value !== "object") return "";

  return String(
    value.secret ||
    value.appSecret ||
    value.app_secret ||
    value.apiKey?.secret ||
    value.apiKey?.apiKey ||
    value.apiKey?.api_key ||
    value.api_key ||
    value.serverSecret ||
    value.server_secret ||
    value.serverKey?.secret ||
    value.serverKey?.apiKey ||
    value.server_key?.secret ||
    value.server_key?.api_key ||
    "",
  );
}

function readApiKeyId(value) {
  if (!value || typeof value !== "object") return "";

  return String(
    value.id ||
    value.keyId ||
    value.key_id ||
    value.appSecretId ||
    value.app_secret_id ||
    "",
  );
}

function readApiKeyPreview(value, secret = "") {
  if (!value || typeof value !== "object") {
    return secret ? `${secret.slice(0, 10)}••••${secret.slice(-8)}` : "";
  }

  return String(
    value.appSecretPreview ||
    value.app_secret_preview ||
    value.keyPreview ||
    value.key_preview ||
    (secret ? `${secret.slice(0, 10)}••••${secret.slice(-8)}` : ""),
  );
}

function normalizeAdminApiKeyRecord(record, project, response = {}) {
  const secret = readApiSecret(record) || readApiSecret(response);
  const id = readApiKeyId(record) || readApiKeyId(response.apiKey) || readApiKeyId(response.serverKey) || secret || `${readProjectKey(project)}-key`;
  const projectId = String(record?.appId || record?.app_id || project?.id || project?.projectId || response.appId || response.app_id || "");
  const appKey = String(project?.appKey || response.appKey || response.app_key || "");

  return {
    id,
    project: project?.name || response.app?.name || response.project?.name || projectId || "RTC Project",
    projectId,
    appKey,
    name: record?.label || record?.name || "Production App Secret",
    publicKey: secret || readApiKeyPreview(record, secret),
    copyValue: secret,
    keyPreview: readApiKeyPreview(record, secret),
    scope: Array.isArray(project?.enabledFeatures) && project.enabledFeatures.length
      ? project.enabledFeatures.join(", ")
      : project?.services || "Voice, Video",
    expire: "Server secret",
    restriction: Array.isArray(project?.allowedOrigins) && project.allowedOrigins.length
      ? project.allowedOrigins.join(", ")
      : "Project scoped",
    active: record?.active ?? !record?.revokedAt,
    backend: true,
  };
}

function upsertAdminApiKey(rows, apiKey) {
  const apiKeyId = String(apiKey.id || "").trim();
  const copyValue = String(apiKey.copyValue || "").trim();

  return [
    apiKey,
    ...rows.filter((row) => {
      if (apiKeyId && String(row.id || "").trim() === apiKeyId) return false;
      if (copyValue && String(row.copyValue || "").trim() === copyValue) return false;
      return true;
    }),
  ];
}

export default function StaticAdminTemplate() {
  const [activeRoute, setActiveRoute] = useState(readCurrentRoute);
  const [theme, setTheme] = useState(() => window.localStorage.getItem("rtc-admin-html-theme") || "night");
  const [toast, setToast] = useState(null);
  const [createdDevelopers, setCreatedDevelopers] = useState(readStoredDevelopers);
  const [backendProjects, setBackendProjects] = useState([]);
  const [backendApiKeys, setBackendApiKeys] = useState([]);
  const [backendAdmins, setBackendAdmins] = useState([]);
  const [dashboardRecords, setDashboardRecords] = useState([]);
  const [backendPackageIds, setBackendPackageIds] = useState(new Set());
  const [adminKey, setAdminKey] = useState(getStoredAdminKey);
  const [developerDraft, setDeveloperDraft] = useState(readDeveloperDraft);
  const [isLoggedOut, setIsLoggedOut] = useState(false);
  const [loginEmail, setLoginEmail] = useState(() => window.localStorage.getItem(ADMIN_EMAIL_STORAGE_KEY) || DEFAULT_ADMIN_EMAIL);
  const [loginPassword, setLoginPassword] = useState("");
  const [loginStatus, setLoginStatus] = useState("");
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [editablePackagePlans, setEditablePackagePlans] = useState(packagePlans);
  const [selectedPackageId, setSelectedPackageId] = useState(() => readPackageDraft().id || "professional");
  const [packageForm, setPackageForm] = useState(readPackageDraft);
  const [selectedProjectId, setSelectedProjectId] = useState(readSelectedProjectIdFromUrl);
  const [projectEditorValues, setProjectEditorValues] = useState(() => projectToEditorValues(null));
  const [selectedDeveloperId, setSelectedDeveloperId] = useState(readSelectedDeveloperIdFromUrl);
  const [developerEditorValues, setDeveloperEditorValues] = useState(() => developerToEditorValues(null));
  const [selectedAdminId, setSelectedAdminId] = useState(readSelectedAdminIdFromUrl);
  const [adminEditorValues, setAdminEditorValues] = useState(() => adminToEditorValues(null));
  const [copiedValue, setCopiedValue] = useState("");
  const copiedResetTimerRef = useRef(null);

  useEffect(() => {
    resetDashboardScale();

    const normalizedPath = normalizeAdminPath(window.location.pathname);
    if (normalizedPath !== window.location.pathname) {
      window.history.replaceState({}, "", normalizedPath);
      setActiveRoute(getRouteForPath(normalizedPath));
    }

    function handlePopState() {
      resetDashboardScale();
      setActiveRoute(readCurrentRoute());
      setSelectedProjectId(readSelectedProjectIdFromUrl());
      setSelectedDeveloperId(readSelectedDeveloperIdFromUrl());
      setSelectedAdminId(readSelectedAdminIdFromUrl());
    }

    function handlePageShow() {
      resetDashboardScale();
    }

    window.addEventListener("popstate", handlePopState);
    window.addEventListener("pageshow", handlePageShow);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, []);

  useEffect(() => {
    void refreshBackendDashboard(adminKey, { quiet: true });
  }, [adminKey]);

  useEffect(() => {
    window.localStorage.setItem("rtc-admin-html-theme", theme);
  }, [theme]);

  useEffect(() => {
    return () => {
      if (copiedResetTimerRef.current) {
        window.clearTimeout(copiedResetTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!toast) return undefined;

    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    window.localStorage.setItem(storedDevelopersKey, JSON.stringify(createdDevelopers));
  }, [createdDevelopers]);

  const page = useMemo(() => getPageConfig(activeRoute.id), [activeRoute.id]);
  const createdDeveloperEmails = useMemo(() => {
    return new Set(createdDevelopers.flatMap((developer) => [
      developer.email,
      developer.sourceEmail,
    ]).map(normalizeDeveloperKey).filter(Boolean));
  }, [createdDevelopers]);
  const createdDeveloperIds = useMemo(() => {
    return new Set(createdDevelopers.map((developer) => normalizeDeveloperKey(developer.id)).filter(Boolean));
  }, [createdDevelopers]);
  const developerRows = useMemo(() => [
    ...createdDevelopers,
    ...developers.filter((developer) => !isDeveloperShadowed(developer, createdDeveloperEmails, createdDeveloperIds)),
  ], [createdDeveloperEmails, createdDeveloperIds, createdDevelopers]);
  const managementDeveloperRows = useMemo(() => [
    ...createdDevelopers,
    ...managementRows.filter((developer) => !isDeveloperShadowed(developer, createdDeveloperEmails, createdDeveloperIds)),
  ], [createdDeveloperEmails, createdDeveloperIds, createdDevelopers]);
  const adminAccountRows = useMemo(() => dedupeAdminRows([...backendAdmins, ...adminRows]), [backendAdmins]);
  const rtcProjectRows = useMemo(() => {
    return dedupeProjectRows(backendProjects);
  }, [backendProjects]);
  const selectedDeveloper = useMemo(() => {
    if (!selectedDeveloperId) return null;
    return managementDeveloperRows.find((developer) => {
      const developerKeys = [developer.id, developer.email].filter(Boolean).map((value) => String(value));
      return developerKeys.includes(String(selectedDeveloperId));
    }) || null;
  }, [managementDeveloperRows, selectedDeveloperId]);
  const selectedProject = useMemo(() => {
    if (!selectedProjectId) return null;
    return rtcProjectRows.find((project) => {
      const projectKeys = [project.id, project.projectId, project.code].filter(Boolean).map((value) => String(value));
      return projectKeys.includes(String(selectedProjectId));
    }) || null;
  }, [rtcProjectRows, selectedProjectId]);
  const selectedAdmin = useMemo(() => {
    if (!selectedAdminId) return null;
    return adminAccountRows.find((admin) => {
      const adminKeys = [admin.id, admin.email].filter(Boolean).map((value) => String(value));
      return adminKeys.includes(String(selectedAdminId));
    }) || null;
  }, [adminAccountRows, selectedAdminId]);
  const existingDeveloperEmails = useMemo(() => {
    return new Set(developerRows.map((developer) => developer.email.toLowerCase()));
  }, [developerRows]);

  useEffect(() => {
    if (!selectedProject) return;
    setProjectEditorValues(projectToEditorValues(selectedProject));
  }, [selectedProject]);

  useEffect(() => {
    if (!selectedDeveloper) return;
    setDeveloperEditorValues(developerToEditorValues(selectedDeveloper));
  }, [selectedDeveloper]);

  useEffect(() => {
    if (!selectedAdmin) return;
    setAdminEditorValues(adminToEditorValues(selectedAdmin));
  }, [selectedAdmin]);

  function showToast(message, tone = "success") {
    setToast({ id: Date.now(), message, tone });
  }

  async function refreshBackendDashboard(key = adminKey, { quiet = false } = {}) {
    if (!key) return false;

    try {
      const [developerResponse, adminResponse, projectResponse, packageResponse, recordResponse] = await Promise.all([
        getAdminDevelopers({ adminKey: key }),
        getDashboardAdminUsers({ adminKey: key }),
        getAdminApps({ adminKey: key }),
        getAdminBillingPackages({ adminKey: key }),
        getAdminDashboardRecords({ adminKey: key }),
      ]);

      const apiDevelopers = readResponseList(developerResponse, ["developers"]).map(normalizeDeveloperRecord);
      const apiAdmins = readResponseList(adminResponse, ["admins", "adminUsers", "admin_users"]).map(normalizeAdminUserRecord);
      const apiProjects = readResponseList(projectResponse, ["apps", "projects"]).map(normalizeProjectRecord);
      const apiPackages = readResponseList(packageResponse, ["packages", "billingPackages", "billing_packages"]);
      const apiRecords = readResponseList(recordResponse, ["records", "dashboardRecords", "dashboard_records"]);
      const apiKeyResponses = await Promise.allSettled(apiProjects.map((project) => (
        getAdminApp({ adminKey: key, appId: readProjectKey(project) })
      )));
      const apiKeys = apiKeyResponses.flatMap((result, index) => {
        if (result.status !== "fulfilled") return [];
        const project = apiProjects[index];
        return readResponseList(result.value, ["apiKeys", "api_keys"]).map((apiKey) => (
          normalizeAdminApiKeyRecord(apiKey, project)
        ));
      });

      setCreatedDevelopers((current) => mergeBackendAndLocalDevelopers(apiDevelopers, current));
      setBackendAdmins(apiAdmins);
      setBackendProjects(apiProjects);
      setBackendApiKeys((current) => apiKeys.reduce((rows, apiKey) => upsertAdminApiKey(rows, apiKey), current.filter((apiKey) => apiKey.copyValue)));
      setDashboardRecords(apiRecords);
      setBackendPackageIds(new Set(apiPackages.map((billingPackage) => billingPackage.id).filter(Boolean)));
      return true;
    } catch (error) {
      if (key !== RTC_DEFAULT_ADMIN_KEY) {
        window.localStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
        window.localStorage.removeItem(LEGACY_ADMIN_SESSION_STORAGE_KEY);
        setAdminKey(RTC_DEFAULT_ADMIN_KEY);
        return refreshBackendDashboard(RTC_DEFAULT_ADMIN_KEY, { quiet });
      }

      if (!quiet) showToast(error.message || "Backend dashboard data could not be loaded.", "danger");
      return false;
    }
  }

  function navigateTo(path) {
    resetDashboardScale();
    const route = getRouteForPath(path);
    window.history.pushState({}, "", route.path);
    setActiveRoute(route);
    if (route.id !== "projects") {
      setSelectedProjectId("");
    }
    if (route.id !== "developers") {
      setSelectedDeveloperId("");
    }
    if (route.id !== "admins") {
      setSelectedAdminId("");
    }
  }

  function openDeveloperEditor(developer) {
    const developerId = developer.id || developer.email;
    resetDashboardScale();
    window.history.pushState({}, "", `/admin/developers?developer=${encodeURIComponent(developerId)}`);
    setActiveRoute(getRouteForPath("/admin/developers"));
    setSelectedDeveloperId(developerId);
    setDeveloperEditorValues(developerToEditorValues(developer));
  }

  function closeDeveloperEditor() {
    resetDashboardScale();
    window.history.pushState({}, "", "/admin/developers");
    setSelectedDeveloperId("");
    setDeveloperEditorValues(developerToEditorValues(null));
  }

  function openProjectEditor(project) {
    const projectId = project.id || project.projectId || project.code;
    resetDashboardScale();
    window.history.pushState({}, "", `/admin/projects?project=${encodeURIComponent(projectId)}`);
    setActiveRoute(getRouteForPath("/admin/projects"));
    setSelectedProjectId(projectId);
    setProjectEditorValues(projectToEditorValues(project));
  }

  function closeProjectEditor() {
    resetDashboardScale();
    window.history.pushState({}, "", "/admin/projects");
    setSelectedProjectId("");
    setProjectEditorValues(projectToEditorValues(null));
  }

  function openAdminEditor(admin) {
    const adminId = admin.id || admin.email;
    resetDashboardScale();
    window.history.pushState({}, "", `/admin/admins?admin=${encodeURIComponent(adminId)}`);
    setActiveRoute(getRouteForPath("/admin/admins"));
    setSelectedAdminId(adminId);
    setAdminEditorValues(adminToEditorValues(admin));
  }

  function closeAdminEditor() {
    resetDashboardScale();
    window.history.pushState({}, "", "/admin/admins");
    setSelectedAdminId("");
    setAdminEditorValues(adminToEditorValues(null));
  }

  function navigate(event, path) {
    event.preventDefault();
    navigateTo(path);
  }

  function handleLogout(event) {
    event?.preventDefault();
    event?.stopPropagation();
    window.localStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_ADMIN_SESSION_STORAGE_KEY);
    window.localStorage.removeItem(ADMIN_EMAIL_STORAGE_KEY);
    setLoginPassword("");
    setLoginStatus("Admin session ended. Sign in to continue.");
    setIsLoggedOut(true);
    setAdminKey(RTC_DEFAULT_ADMIN_KEY);
    window.history.replaceState({}, "", "/admin");
    setActiveRoute(getRouteForPath("/admin"));
  }

  async function handleLogin(event) {
    event.preventDefault();
    const email = loginEmail.trim().toLowerCase();
    const password = loginPassword.trim();

    if (!isValidEmail(email)) {
      setLoginStatus("Enter a valid admin email address.");
      return;
    }

    if (password.length < 4) {
      setLoginStatus("Enter the admin password.");
      return;
    }

    setIsAuthenticating(true);

    try {
      const session = await createAdminSession({ email, password });
      const token = session?.token;
      if (!token) throw new Error("Admin session token was not returned.");

      window.localStorage.setItem(ADMIN_SESSION_STORAGE_KEY, token);
      window.localStorage.removeItem(LEGACY_ADMIN_SESSION_STORAGE_KEY);
      window.localStorage.setItem(ADMIN_EMAIL_STORAGE_KEY, session?.admin?.email || email);
      setAdminKey(token);
      await refreshBackendDashboard(token, { quiet: false });
      setLoginStatus("");
      setIsLoggedOut(false);
      window.history.replaceState({}, "", "/admin");
      setActiveRoute(getRouteForPath("/admin"));
      showToast("Signed in successfully.", "success");
    } catch (error) {
      setLoginStatus(error.message || "Admin sign in failed.");
    } finally {
      setIsAuthenticating(false);
    }
  }

  function handleQuickCreate(event) {
    event?.preventDefault();
    event?.stopPropagation();
    navigateTo("/admin/create-project");
    showToast("Project builder opened.", "info");
  }

  async function copyToClipboard(value, label) {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard unavailable");
      }

      await navigator.clipboard.writeText(value);
      setCopiedValue(value);
      if (copiedResetTimerRef.current) {
        window.clearTimeout(copiedResetTimerRef.current);
      }
      copiedResetTimerRef.current = window.setTimeout(() => {
        setCopiedValue((current) => current === value ? "" : current);
      }, 1800);
      showToast(`${label} copied to clipboard.`);
    } catch {
      showToast(`${label}: ${value}`, "info");
    }
  }

  function handleAdminClick(event) {
    if (!(event.target instanceof Element)) return;

    const profileLink = event.target.closest(".html-profile");
    if (profileLink) {
      event.preventDefault();
      navigateTo(profileLink.getAttribute("href") || "/admin/settings");
      showToast("Settings opened.", "info");
      return;
    }

    const copyButton = event.target.closest("[data-copy-value]");
    if (copyButton) {
      event.preventDefault();
      const value = copyButton.getAttribute("data-copy-value") || "";
      const label = copyButton.getAttribute("data-copy-label") || "Value";
      void copyToClipboard(value, label);
      return;
    }

    const button = event.target.closest("button");
    if (!button) return;

    const text = button.textContent.trim().replace(/\s+/g, " ");
    const label = button.getAttribute("aria-label") || "";

    if (label === "Notifications") {
      showToast("No new notifications.", "info");
      return;
    }

    if (label === "Messages") {
      showToast("Message center opened.", "info");
      return;
    }

    if (text === "Logout") {
      handleLogout(event);
      return;
    }

    if (text.includes("Quick Create")) {
      handleQuickCreate(event);
      return;
    }

    if (text.includes("Create Developer")) {
      navigateTo("/admin/create-developer");
      showToast("Developer onboarding opened.", "info");
      return;
    }

    if (text === "Save Draft") {
      const form = button.closest("form");
      if (form) {
        event.preventDefault();
        event.stopPropagation();
        void handleGenericFormAction(form, "draft");
        return;
      }

      showToast("Draft saved locally.", "info");
      return;
    }

    const messages = {
      View: "Details opened.",
      Manage: "Management controls opened.",
      Open: "Project workspace opened.",
      Approve: "Approval action queued.",
      Inspect: "Inspection panel opened.",
      Scale: "Scaling workflow opened.",
      Download: "Download started.",
      Edit: "Developer editor opened.",
      "Edit Package": "Package editor selected.",
      "Create Offer": "Custom offer builder opened.",
    };

    if (messages[text]) {
      showToast(messages[text], "info");
    }
  }

  async function handleAdminSubmit(event) {
    event.preventDefault();
    event.stopPropagation();
    await handleGenericFormAction(event.target, "activate");
  }

  async function handleGenericFormAction(form, mode) {
    if (!(form instanceof HTMLFormElement) || !form.dataset.formId) {
      showToast(mode === "draft" ? "Draft saved locally." : "Changes saved and activated.");
      return;
    }

    const rules = genericFormRules[form.dataset.formId] || { title: "form" };
    const errors = validateGenericForm(form, mode);
    clearGenericFormErrors(form);

    if (errors.length > 0) {
      errors.forEach((error, index) => setGenericFieldError(error.field, error.message, index));
      window.requestAnimationFrame(() => errors[0]?.field?.focus());
      showToast(mode === "draft" ? "Fix the highlighted fields before saving a draft." : "Fix the highlighted fields before activation.", "danger");
      return;
    }

    const formValues = serializeGenericForm(form);
    const storageKey = `${mode === "draft" ? genericFormDraftPrefix : genericFormSavedPrefix}${form.dataset.formId}`;

    try {
      let savedValues = form.dataset.formId === "apiKey" && mode === "draft"
        ? withGeneratedApiKey(formValues, `${form.dataset.formId}-${Date.now()}`)
        : formValues;

      if (form.dataset.formId === "project" && mode === "activate") {
        savedValues = await saveProjectFormToBackend(formValues);
      } else if (form.dataset.formId === "apiKey" && mode === "activate") {
        savedValues = await saveApiKeyFormToBackend(formValues);
      } else if (form.dataset.formId === "superAdmin" && mode === "activate") {
        await saveSuperAdminFormToBackend(savedValues);
      } else {
        await saveDashboardFormRecord(form.dataset.formId, rules.title, mode, savedValues);
      }

      const payload = {
        id: `${form.dataset.formId}-${Date.now()}`,
        title: rules.title,
        values: savedValues,
        status: mode === "draft" ? "draft" : "active",
        savedAt: new Date().toISOString(),
      };
      window.localStorage.setItem(storageKey, JSON.stringify(payload));
      form.dataset.savedState = mode;
      showToast(mode === "draft" ? `${rules.title} draft saved to backend.` : `${rules.title} saved and activated.`);
    } catch (error) {
      showToast(error.message || "Backend save failed.", "danger");
    }
  }

  async function saveDashboardFormRecord(type, title, mode, values) {
    const response = await saveAdminDashboardRecord({
      adminKey,
      type,
      title,
      status: mode === "draft" ? "draft" : "active",
      values,
    });
    const nextRecords = readResponseList(response, ["records"]);

    if (nextRecords.length) {
      setDashboardRecords(nextRecords);
    } else if (response?.record) {
      setDashboardRecords((current) => [response.record, ...current]);
    }

    return response;
  }

  async function saveProjectFormToBackend(values) {
    const enabledFeatures = [
      values["Voice Calling"] ? "voice" : "",
      values["Video Calling"] ? "video" : "",
      values["Screen Share"] ? "screen_share" : "",
      values["Cloud Recording"] ? "recording" : "",
      values["Live Streaming"] ? "live_streaming" : "",
      values["In-app Chat"] ? "chat" : "",
    ].filter(Boolean);
    const allowedOrigins = String(values["Allowed Domains"] || "")
      .split(/\s+/)
      .map((origin) => origin.trim())
      .filter(Boolean);

    const response = await createAdminApp({
      adminKey,
      appId: values["App ID"],
      name: values["Project Name"],
      companyName: values["Developer Account"],
      region: values["Primary Region"],
      enabledFeatures,
      webhookUrl: values["Webhook URL"],
      allowedOrigins,
      keyLabel: "Production App Secret",
      metadata: {
        backupRegion: values["Backup Region"],
        callbackUrl: values["Callback URL"],
        ipWhitelist: values["IP Whitelist"],
        createdFrom: "html-admin-dashboard",
      },
    });
    const appRecord = normalizeProjectRecord(response.app || response.project || {
      id: response.appId || response.app_id || values["App ID"],
      appKey: response.appKey || response.app_key,
      name: values["Project Name"],
      companyName: values["Developer Account"],
      region: values["Primary Region"],
      enabledFeatures,
      webhookUrl: values["Webhook URL"],
      allowedOrigins,
    });
    const secretRecord = response.apiKey || response.serverKey || response.server_key || {};
    const apiSecret = readApiSecret(response) || readApiSecret(secretRecord);
    const apiKeyRow = normalizeAdminApiKeyRecord(secretRecord, appRecord, response);
    const enrichedProjectValues = {
      ...values,
      Project: appRecord.name,
      "Project ID": appRecord.id,
      "App ID": appRecord.id,
      "App Key": response.appKey || response.app_key || appRecord.appKey,
      "API Key": apiSecret,
      "Server Secret": apiSecret,
      "Key Name": apiKeyRow.name,
      "Key ID": apiKeyRow.id,
      "Key Preview": apiKeyRow.keyPreview || apiKeyRow.publicKey,
      "SDK API Base URL": window.location.origin,
      "SDK Authorization Header": apiSecret ? `Bearer ${apiSecret}` : "",
    };
    const enrichedApiKeyValues = {
      "Key Name": apiKeyRow.name,
      Project: appRecord.name,
      "Project ID": appRecord.id,
      "App ID": appRecord.id,
      "App Key": response.appKey || response.app_key || appRecord.appKey,
      "API Key": apiSecret,
      "Server Secret": apiSecret,
      "Key ID": apiKeyRow.id,
      "Key Preview": apiKeyRow.keyPreview || apiKeyRow.publicKey,
      Scope: enabledFeatures.join(", ") || "Voice, Video",
      "Token Lifetime": "Server issued",
      "Origin Restriction": allowedOrigins.join("\n"),
    };

    setBackendProjects((current) => dedupeProjectRows([appRecord, ...current]));
    if (apiSecret) {
      setBackendApiKeys((current) => upsertAdminApiKey(current, apiKeyRow));
    }

    await saveDashboardFormRecord("project", genericFormRules.project.title, "activate", enrichedProjectValues);
    if (apiSecret) {
      await saveDashboardFormRecord("apiKey", genericFormRules.apiKey.title, "activate", enrichedApiKeyValues);
    }
    await refreshBackendDashboard(adminKey, { quiet: false });
    navigateTo(`/admin/projects?project=${encodeURIComponent(appRecord.id)}`);

    return enrichedProjectValues;
  }

  async function saveApiKeyFormToBackend(values) {
    const selectedProjectValue = String(values.Project || "").trim();
    const project = rtcProjectRows.find((candidate) => {
      const projectKeys = [candidate.id, candidate.projectId, candidate.code, candidate.name]
        .filter(Boolean)
        .map((value) => String(value).trim());
      return projectKeys.includes(selectedProjectValue);
    });

    if (!project?.backend) {
      throw new Error("Choose a backend-created project before creating an API key.");
    }

    const response = await createAdminAppKey({
      adminKey,
      appId: readProjectKey(project),
      label: values["Key Name"],
    });
    const secretRecord = response.apiKey || response.serverKey || response.server_key || {};
    const apiSecret = readApiSecret(response) || readApiSecret(secretRecord);
    const appRecord = normalizeProjectRecord(response.app || response.project || project);
    const apiKeyRow = normalizeAdminApiKeyRecord(secretRecord, appRecord, response);
    const enrichedValues = {
      ...values,
      Project: appRecord.name,
      "Project ID": appRecord.id,
      "App ID": appRecord.id,
      "App Key": response.appKey || response.app_key || appRecord.appKey,
      "API Key": apiSecret,
      "Server Secret": apiSecret,
      "Key ID": apiKeyRow.id,
      "Key Preview": apiKeyRow.keyPreview || apiKeyRow.publicKey,
      "SDK API Base URL": window.location.origin,
      "SDK Authorization Header": apiSecret ? `Bearer ${apiSecret}` : "",
    };

    setBackendApiKeys((current) => upsertAdminApiKey(current, apiKeyRow));
    await saveDashboardFormRecord("apiKey", genericFormRules.apiKey.title, "activate", enrichedValues);

    return enrichedValues;
  }

  async function saveSuperAdminFormToBackend(values) {
    const response = await createDashboardAdminUser({
      adminKey,
      adminUser: {
        name: values["Admin Name"],
        email: values["Email Address"],
        phone: values.Phone,
        department: values.Department,
        role: values.Role,
        twoFactor: values["2FA Required"],
        ipWhitelist: values["IP Whitelist"],
        permissions: values.Permissions,
        status: "Active",
      },
    });
    const admins = readResponseList(response, ["admins", "adminUsers", "admin_users"]);

    if (admins.length) {
      setBackendAdmins(admins.map(normalizeAdminUserRecord));
    } else if (response?.admin || response?.adminUser) {
      setBackendAdmins((current) => [normalizeAdminUserRecord(response.admin || response.adminUser), ...current]);
    }

    await saveDashboardFormRecord("super-admin", genericFormRules.superAdmin.title, "activate", values);
    navigateTo("/admin/admins");
  }

  async function handleDeveloperDraft(values) {
    const draft = { ...emptyDeveloperForm, ...values };
    try {
      await saveAdminDashboardRecord({
        adminKey,
        type: "developer",
        title: "developer account",
        status: "draft",
        values: draft,
      });
      setDeveloperDraft(draft);
      window.localStorage.setItem(developerDraftKey, JSON.stringify(draft));
      showToast("Developer draft saved to backend.");
    } catch (error) {
      showToast(error.message || "Developer draft could not be saved.", "danger");
    }
  }

  async function handleDeveloperCreate(values) {
    try {
      const response = await createAdminDeveloper({
        adminKey,
        developer: {
          name: values.name,
          company: values.company,
          email: values.email,
          phone: values.phone,
          country: values.country,
          timezone: values.timezone,
          currency: values.currency,
          packageName: values.package,
          wallet: Number(values.wallet),
          minuteLimit: Number(values.minuteLimit),
          status: values.status,
          projectPermission: values.projectPermission,
          sdkDownload: values.sdkDownload,
          billingAccess: values.billingAccess,
          notes: values.notes,
        },
      });
      const apiDevelopers = readResponseList(response, ["developers"]).map(normalizeDeveloperRecord);
      const developer = normalizeDeveloperRecord(response.developer || createDeveloperRecord(values));

      setCreatedDevelopers((current) => (
        apiDevelopers.length
          ? mergeBackendAndLocalDevelopers(apiDevelopers, current)
          : upsertDeveloperRow(current, developer)
      ));
      setDeveloperDraft(emptyDeveloperForm);
      window.localStorage.removeItem(developerDraftKey);
      await saveAdminDashboardRecord({
        adminKey,
        type: "developer",
        title: "developer account",
        status: "active",
        values,
      });
      navigateTo("/admin/developers");
      showToast(`${developer.name} created in backend and activated.`);
    } catch (error) {
      showToast(error.message || "Developer could not be created.", "danger");
    }
  }

  function handleDeveloperEditorChange(field, value) {
    setDeveloperEditorValues((current) => ({ ...current, [field]: value }));
  }

  function handleAdminEditorChange(field, value) {
    setAdminEditorValues((current) => ({ ...current, [field]: value }));
  }

  async function handleAdminSave(values) {
    if (!selectedAdmin) {
      showToast("Choose an admin before saving changes.", "danger");
      return;
    }

    const errors = validateAdminEditor(values);

    if (Object.keys(errors).length > 0) {
      showToast("Fix the highlighted admin fields before saving.", "danger");
      return;
    }

    try {
      const payload = buildAdminPayload(values, selectedAdmin);
      const response = selectedAdmin.backend
        ? await updateDashboardAdminUser({
          adminKey,
          adminUserId: selectedAdmin.id,
          adminUser: payload,
        })
        : await createDashboardAdminUser({
          adminKey,
          adminUser: payload,
        });
      const apiAdmins = readResponseList(response, ["admins", "adminUsers", "admin_users"]).map(normalizeAdminUserRecord);
      const savedAdmin = normalizeAdminUserRecord(response.admin || response.adminUser || {
        id: selectedAdmin.backend ? selectedAdmin.id : undefined,
        ...payload,
      });

      setBackendAdmins(apiAdmins.length ? apiAdmins : (current) => {
        const nextAdmins = current.filter((admin) => admin.id !== savedAdmin.id && admin.email !== savedAdmin.email);
        return [savedAdmin, ...nextAdmins];
      });

      await saveAdminDashboardRecord({
        adminKey,
        type: "super-admin",
        title: "super admin account",
        status: "active",
        values: payload,
      });

      setSelectedAdminId(savedAdmin.id);
      setAdminEditorValues(adminToEditorValues(savedAdmin));
      window.history.replaceState({}, "", `/admin/admins?admin=${encodeURIComponent(savedAdmin.id)}`);
      showToast(`${savedAdmin.name} updated in backend.`);
    } catch (error) {
      showToast(error.message || "Admin account could not be updated.", "danger");
    }
  }

  async function handleDeveloperSave(values) {
    if (!selectedDeveloper) {
      showToast("Choose a developer before saving changes.", "danger");
      return;
    }

    const errors = validateDeveloperEditor(values);

    if (Object.keys(errors).length > 0) {
      showToast("Fix the highlighted developer fields before saving.", "danger");
      return;
    }

    const payload = buildDeveloperPayload(values);
    const localDeveloper = createDeveloperRecord(values, selectedDeveloper);
    const localDeveloperId = localDeveloper.id || localDeveloper.email;

    if (!selectedDeveloper.backend) {
      setCreatedDevelopers((current) => upsertDeveloperRow(current, localDeveloper));
      setSelectedDeveloperId(localDeveloperId);
      setDeveloperEditorValues(developerToEditorValues(localDeveloper));
      window.history.replaceState({}, "", `/admin/developers?developer=${encodeURIComponent(localDeveloperId)}`);
    }

    try {
      let response;

      if (selectedDeveloper.backend) {
        response = await updateAdminDeveloper({
          adminKey,
          developerId: selectedDeveloper.id,
          developer: payload,
        });
      } else {
        try {
          response = await createAdminDeveloper({
            adminKey,
            developer: payload,
          });
        } catch (error) {
          const isExistingEmail = String(error.message || "").toLowerCase().includes("already exists");
          if (!isExistingEmail) throw error;

          const developerResponse = await getAdminDevelopers({ adminKey });
          const apiDevelopers = readResponseList(developerResponse, ["developers"]).map(normalizeDeveloperRecord);
          const matchingDeveloper = apiDevelopers.find((developer) => (
            normalizeDeveloperKey(developer.email) === normalizeDeveloperKey(payload.email) ||
            normalizeDeveloperKey(developer.email) === normalizeDeveloperKey(localDeveloper.sourceEmail)
          ));

          if (!matchingDeveloper?.id) throw error;

          response = await updateAdminDeveloper({
            adminKey,
            developerId: matchingDeveloper.id,
            developer: payload,
          });
        }
      }

      const apiDevelopers = readResponseList(response, ["developers"]).map(normalizeDeveloperRecord);
      const savedDeveloper = normalizeDeveloperRecord(response.developer
        ? { sourceEmail: localDeveloper.sourceEmail, ...response.developer }
        : {
          id: selectedDeveloper.backend ? selectedDeveloper.id : localDeveloper.id,
          sourceEmail: localDeveloper.sourceEmail,
          ...payload,
        });
      const mergedApiDevelopers = apiDevelopers.length
        ? upsertDeveloperRow(apiDevelopers, savedDeveloper)
        : [];

      setCreatedDevelopers((current) => {
        const currentWithoutLocal = removeDeveloperRows(current, [localDeveloper, savedDeveloper]);
        return mergedApiDevelopers.length
          ? mergeBackendAndLocalDevelopers(mergedApiDevelopers, currentWithoutLocal)
          : upsertDeveloperRow(currentWithoutLocal, savedDeveloper);
      });

      await saveAdminDashboardRecord({
        adminKey,
        type: "developer",
        title: "developer account",
        status: "active",
        values: payload,
      });

      setSelectedDeveloperId(savedDeveloper.id);
      setDeveloperEditorValues(developerToEditorValues(savedDeveloper));
      window.history.replaceState({}, "", `/admin/developers?developer=${encodeURIComponent(savedDeveloper.id)}`);
      showToast(`${savedDeveloper.name} saved in backend.`);
    } catch (error) {
      if (selectedDeveloper.backend) {
        showToast(error.message || "Developer could not be updated.", "danger");
        return;
      }

      await saveAdminDashboardRecord({
        adminKey,
        type: "developer",
        title: "developer account",
        status: "active",
        values: payload,
      }).catch(() => null);

      showToast(`${localDeveloper.name} saved locally. Backend sync failed: ${error.message || "Developer could not be updated."}`, "info");
    }
  }

  function handleProjectEditorChange(field, value) {
    setProjectEditorValues((current) => ({ ...current, [field]: value }));
  }

  async function handleProjectSave(values) {
    if (!selectedProject) {
      showToast("Open a project before saving changes.", "danger");
      return;
    }

    if (!selectedProject.backend) {
      showToast("This project is not linked to a backend app. Open a backend-created project to save changes.", "danger");
      return;
    }

    const usageLimits = parseProjectJsonField(values.usageLimitsJson, "Usage limits");
    const securitySettings = parseProjectJsonField(values.securitySettingsJson, "Security settings");
    const metadata = parseProjectJsonField(values.metadataJson, "Metadata");

    if (usageLimits.error || securitySettings.error || metadata.error) {
      showToast(usageLimits.error || securitySettings.error || metadata.error, "danger");
      return;
    }

    try {
      await updateAdminApp({
        adminKey,
        appId: selectedProject.id || selectedProject.projectId,
        name: values.name,
        companyName: values.developer,
        companyId: values.companyId,
        billingPackageId: values.billingPackageId,
        packageName: values.packageName,
        bundleId: values.bundleId,
        environment: values.environment,
        region: values.region,
        platforms: splitProjectList(values.platforms),
        enabledFeatures: splitProjectList(values.enabledFeatures),
        webhookUrl: values.webhookUrl,
        allowedOrigins: splitProjectList(values.allowedOrigins),
        status: values.status,
        usageLimits: usageLimits.value,
        securitySettings: securitySettings.value,
        metadata: {
          ...metadata.value,
          backupRegion: values.backupRegion,
          callbackUrl: values.callbackUrl,
          ipWhitelist: values.ipWhitelist,
        },
      });
      await refreshBackendDashboard(adminKey, { quiet: false });
      showToast(`${values.name} updated in backend.`);
    } catch (error) {
      showToast(error.message || "Project could not be updated.", "danger");
    }
  }

  async function handleProjectDelete(project) {
    const targetProject = project || selectedProject;

    if (!targetProject) {
      showToast("Open a project before deleting.", "danger");
      return;
    }

    if (!targetProject.backend) {
      showToast("This project is not linked to a backend app. Open a backend-created project to delete it.", "danger");
      return;
    }

    if (!window.confirm(`Delete ${targetProject.name}? This removes the project, keys, rooms, sessions and tokens from the backend.`)) {
      return;
    }

    try {
      await deleteAdminApp({ adminKey, appId: targetProject.id || targetProject.projectId });
      await refreshBackendDashboard(adminKey, { quiet: false });
      closeProjectEditor();
      showToast(`${targetProject.name} deleted from backend.`);
    } catch (error) {
      showToast(error.message || "Project could not be deleted.", "danger");
    }
  }

  function handlePackageEdit(plan, event) {
    event?.preventDefault();
    event?.stopPropagation();
    const nextForm = packageToForm(plan);
    setSelectedPackageId(plan.id);
    setPackageForm(nextForm);
    window.localStorage.setItem(packageDraftKey, JSON.stringify(nextForm));
    showToast(`${plan.badge} package loaded for editing.`, "info");
  }

  async function handlePackageDraft(form, event) {
    event.preventDefault();
    event.stopPropagation();
    const error = validatePackageForm(form);
    if (error) {
      showToast(error, "danger");
      return;
    }

    try {
      await saveAdminDashboardRecord({
        adminKey,
        type: "package",
        title: "billing package",
        status: "draft",
        values: form,
      });
      window.localStorage.setItem(packageDraftKey, JSON.stringify(form));
      showToast("Package draft saved to backend.");
    } catch (error) {
      showToast(error.message || "Package draft could not be saved.", "danger");
    }
  }

  async function handlePackageSave(form, event) {
    event.preventDefault();
    event.stopPropagation();
    const error = validatePackageForm(form);
    if (error) {
      showToast(error, "danger");
      return;
    }

    try {
      await saveAdminBillingPackage({
        adminKey,
        id: selectedPackageId,
        packageId: backendPackageIds.has(selectedPackageId) ? selectedPackageId : undefined,
        name: form.packageName.trim(),
        description: form.notes.trim(),
        includedMinutes: Number(form.includedMinutes || 0),
        ratePerMinute: Number(form.overagePrice || 0),
        currency: "USD",
      });
      await saveAdminDashboardRecord({
        adminKey,
        type: "package",
        title: "billing package",
        status: "active",
        values: form,
      });

      let savedPackageName = form.packageName;
      setEditablePackagePlans((current) => current.map((plan) => {
        if (plan.id !== selectedPackageId) return plan;
        const updatedPlan = applyPackageForm(plan, form);
        savedPackageName = updatedPlan.badge;
        return updatedPlan;
      }));
      setBackendPackageIds((current) => new Set([...current, selectedPackageId]));
      setPackageForm(form);
      window.localStorage.removeItem(packageDraftKey);
      showToast(`${savedPackageName} package saved to backend.`);
    } catch (error) {
      showToast(error.message || "Package could not be saved.", "danger");
    }
  }

  if (isLoggedOut) {
    return (
      <HtmlLoginScreen
        theme={theme}
        email={loginEmail}
        password={loginPassword}
        statusMessage={loginStatus}
        isAuthenticating={isAuthenticating}
        onEmailChange={setLoginEmail}
        onPasswordChange={setLoginPassword}
        onLogin={handleLogin}
      />
    );
  }

  return (
    <main className="html-admin" data-theme={theme} onClick={handleAdminClick} onSubmit={handleAdminSubmit}>
      <Sidebar activeRoute={activeRoute} onNavigate={navigate} />
      <section className="html-main" aria-label="RTC Cloud admin dashboard">
        <Topbar theme={theme} onThemeToggle={() => setTheme((current) => current === "night" ? "day" : "night")} />
        <section className="html-content">
          <PageHeader page={page} onLogout={handleLogout} onQuickCreate={handleQuickCreate} />
          <RouteContent
            routeId={activeRoute.id}
            developerRows={developerRows}
            developerDraft={developerDraft}
            developerEditorValues={developerEditorValues}
            existingDeveloperEmails={existingDeveloperEmails}
            managementDeveloperRows={managementDeveloperRows}
            adminRows={adminAccountRows}
            projectRows={rtcProjectRows}
            dashboardRecords={dashboardRecords}
            backendApiKeys={backendApiKeys}
            copiedValue={copiedValue}
            packageForm={packageForm}
            packagePlans={editablePackagePlans}
            selectedPackageId={selectedPackageId}
            selectedAdmin={selectedAdmin}
            selectedDeveloper={selectedDeveloper}
            selectedProject={selectedProject}
            adminEditorValues={adminEditorValues}
            projectEditorValues={projectEditorValues}
            onAdminClose={closeAdminEditor}
            onAdminEdit={openAdminEditor}
            onAdminEditorChange={handleAdminEditorChange}
            onAdminSave={handleAdminSave}
            onDeveloperCreate={handleDeveloperCreate}
            onDeveloperDraft={handleDeveloperDraft}
            onDeveloperEditorChange={handleDeveloperEditorChange}
            onDeveloperClose={closeDeveloperEditor}
            onDeveloperEdit={openDeveloperEditor}
            onDeveloperSave={handleDeveloperSave}
            onNotify={showToast}
            onPackageDraft={handlePackageDraft}
            onPackageEdit={handlePackageEdit}
            onPackageFormChange={setPackageForm}
            onPackageSave={handlePackageSave}
            onProjectClose={closeProjectEditor}
            onProjectDelete={handleProjectDelete}
            onProjectEditorChange={handleProjectEditorChange}
            onProjectOpen={openProjectEditor}
            onProjectSave={handleProjectSave}
          />
          <Footer />
        </section>
      </section>
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </main>
  );
}
