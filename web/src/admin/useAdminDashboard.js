import { useEffect, useMemo, useState } from "react";
import {
  RTC_DEFAULT_SIGNALING_URL,
  addAdminCompanyMinutes,
  createAdminApp,
  createAdminSession,
  createRtcToken,
  deleteAdminBillingPackage,
  getAdminApp,
  getAdminApps,
  getAdminBilling,
  getAdminBillingPackages,
  getAdminMonitoring,
  getAdminProfile,
  getRtcHealth,
  getSdkDownloads,
  saveAdminBillingPackage,
  updateAdminCompanyPackage,
  updateAdminCompanyService,
  updateAdminProfile,
  uploadAdminSdkDownload,
} from "../sdk/rtcServiceSdk.js";
import {
  COPY_FEEDBACK_MS,
  DEFAULT_ADMIN_EMAIL,
  DEFAULT_APP_NAME,
  DEFAULT_BILLING_PACKAGE_ID,
  DEFAULT_COMPANY_NAME,
  DEFAULT_PACKAGE_NAME,
  FALLBACK_BILLING_PACKAGES,
  FALLBACK_SDK_DOWNLOADS,
} from "./constants.js";
import {
  clearStoredAdminSession,
  findCompanyByName,
  formatMinutes,
  getAppId,
  getAppKey,
  getAppName,
  getBillingPackage,
  getBillingPackageId,
  getCompanyId,
  getCompanyName,
  getCompanyOptions,
  getCompanyServiceStatus,
  getDashboardSummary,
  getErrorMessage,
  getSdkEnvValues,
  groupAppsByCompany,
  isDefaultPackage,
  readApps,
  readBillingCompanies,
  readBillingPackages,
  readCredentials,
  readSdkDownloads,
  readStoredAdminEmail,
  readStoredAdminSession,
  saveStoredAdminEmail,
  saveStoredAdminSession,
  slugify,
  writeClipboardText,
} from "./utils.js";

function emptyPackageForm() {
  return {
    name: "",
    includedMinutes: "5000",
    ratePerMinute: "0.008",
    currency: "USD",
    description: "",
  };
}

export function useAdminDashboard() {
  const [statusMessage, setStatusMessage] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isAddingMinutes, setIsAddingMinutes] = useState(false);
  const [isUpdatingCompanyService, setIsUpdatingCompanyService] = useState(false);
  const [isUpdatingCompanyPackage, setIsUpdatingCompanyPackage] = useState(false);
  const [isUpdatingAdminProfile, setIsUpdatingAdminProfile] = useState(false);
  const [isSavingPackage, setIsSavingPackage] = useState(false);
  const [uploadingSdkId, setUploadingSdkId] = useState("");
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(() => Boolean(readStoredAdminSession()));
  const [adminKey, setAdminKey] = useState(() => readStoredAdminSession());
  const [adminEmailInput, setAdminEmailInput] = useState(() => readStoredAdminEmail() || DEFAULT_ADMIN_EMAIL);
  const [adminPasswordInput, setAdminPasswordInput] = useState("");
  const [adminProfile, setAdminProfile] = useState(null);
  const [profileEmail, setProfileEmail] = useState("");
  const [profileCurrentPassword, setProfileCurrentPassword] = useState("");
  const [profileNewPassword, setProfileNewPassword] = useState("");
  const [profileConfirmPassword, setProfileConfirmPassword] = useState("");
  const [health, setHealth] = useState(null);
  const [monitoring, setMonitoring] = useState(null);
  const [apps, setApps] = useState([]);
  const [billingCompanies, setBillingCompanies] = useState([]);
  const [billingPackages, setBillingPackages] = useState(FALLBACK_BILLING_PACKAGES);
  const [sdkDownloads, setSdkDownloads] = useState(FALLBACK_SDK_DOWNLOADS);
  const [createdCredentials, setCreatedCredentials] = useState(null);
  const [credentialCheck, setCredentialCheck] = useState(null);
  const [copiedKey, setCopiedKey] = useState("");
  const [companyName, setCompanyName] = useState(DEFAULT_COMPANY_NAME);
  const [appName, setAppName] = useState(DEFAULT_APP_NAME);
  const [packageName, setPackageName] = useState(DEFAULT_PACKAGE_NAME);
  const [platform, setPlatform] = useState("android");
  const [billingPackageId, setBillingPackageId] = useState(DEFAULT_BILLING_PACKAGE_ID);
  const [selectedCompanyId, setSelectedCompanyId] = useState("");
  const [selectedCompanyPackageId, setSelectedCompanyPackageId] = useState(DEFAULT_BILLING_PACKAGE_ID);
  const [addMinutesValue, setAddMinutesValue] = useState("1000");
  const [addMinutesNote, setAddMinutesNote] = useState("Admin minute top-up");
  const [developerAppId, setDeveloperAppId] = useState("");
  const [editingPackageId, setEditingPackageId] = useState("");
  const [packageForm, setPackageForm] = useState(emptyPackageForm);

  const companyOptions = useMemo(
    () => getCompanyOptions({ apps, billingCompanies }),
    [apps, billingCompanies],
  );
  const selectedCompany = useMemo(
    () => findCompanyByName(companyOptions, companyName),
    [companyName, companyOptions],
  );
  const selectedPackage = useMemo(
    () => getBillingPackage(billingPackageId, billingPackages),
    [billingPackageId, billingPackages],
  );
  const groupedApps = useMemo(() => groupAppsByCompany(apps), [apps]);
  const selectedMinutesCompany = useMemo(
    () => billingCompanies.find((company) => getCompanyId(company) === selectedCompanyId) ?? billingCompanies[0] ?? null,
    [billingCompanies, selectedCompanyId],
  );
  const developerApp = useMemo(
    () => apps.find((app) => getAppId(app) === developerAppId) ?? apps[0] ?? null,
    [apps, developerAppId],
  );
  const summary = useMemo(
    () => getDashboardSummary({ apps, billingCompanies, companyOptions, health, monitoring, sdkDownloads }),
    [apps, billingCompanies, companyOptions, health, monitoring, sdkDownloads],
  );
  const developerEnvValues = useMemo(
    () => getSdkEnvValues(developerApp ?? createdCredentials, RTC_DEFAULT_SIGNALING_URL),
    [createdCredentials, developerApp],
  );
  const createdSdkValues = useMemo(
    () => getSdkEnvValues(createdCredentials, RTC_DEFAULT_SIGNALING_URL),
    [createdCredentials],
  );
  const rooms = useMemo(() => (Array.isArray(monitoring?.rooms) ? monitoring.rooms : []), [monitoring]);
  const sessions = useMemo(() => (Array.isArray(monitoring?.sessions) ? monitoring.sessions : []), [monitoring]);

  useEffect(() => {
    if (!isAdminAuthenticated || !adminKey) return;
    void refreshDashboard({ adminKeyOverride: adminKey, keepStatus: true });
  }, [adminKey, isAdminAuthenticated]);

  useEffect(() => {
    if (selectedCompany?.billingPackageId && selectedCompany.billingPackageId !== billingPackageId) {
      setBillingPackageId(selectedCompany.billingPackageId);
    }
  }, [billingPackageId, selectedCompany]);

  useEffect(() => {
    const companyIds = billingCompanies.map(getCompanyId).filter(Boolean);

    if (!companyIds.length) {
      setSelectedCompanyId("");
      return;
    }

    if (!selectedCompanyId || !companyIds.includes(selectedCompanyId)) {
      setSelectedCompanyId(companyIds[0]);
    }
  }, [billingCompanies, selectedCompanyId]);

  useEffect(() => {
    if (selectedMinutesCompany) {
      setSelectedCompanyPackageId(getBillingPackageId(selectedMinutesCompany));
    }
  }, [selectedMinutesCompany]);

  useEffect(() => {
    if (createdCredentials?.appId) {
      setDeveloperAppId(createdCredentials.appId);
      return;
    }

    if (!developerAppId && apps[0]) {
      setDeveloperAppId(getAppId(apps[0]));
    }
  }, [apps, createdCredentials, developerAppId]);

  useEffect(() => {
    if (adminProfile?.email) setProfileEmail(adminProfile.email);
  }, [adminProfile]);

  async function refreshDashboard({ keepStatus = false, adminKeyOverride = adminKey } = {}) {
    if (!adminKeyOverride) {
      setStatusMessage("Sign in with the admin email and password to load the dashboard.");
      return false;
    }

    setIsRefreshing(true);
    if (!keepStatus) setStatusMessage("");

    try {
      const [healthResponse, sdkResponse] = await Promise.all([
        getRtcHealth().catch(() => null),
        getSdkDownloads().catch(() => null),
      ]);

      setHealth(healthResponse);
      const downloads = readSdkDownloads(sdkResponse);
      setSdkDownloads(downloads.length ? downloads : FALLBACK_SDK_DOWNLOADS);

      const [profileResponse, appsResponse, billingResponse, packageResponse, monitoringResponse] = await Promise.all([
        getAdminProfile({ adminKey: adminKeyOverride }),
        getAdminApps({ adminKey: adminKeyOverride }),
        getAdminBilling({ adminKey: adminKeyOverride }),
        getAdminBillingPackages({ adminKey: adminKeyOverride }).catch(() => null),
        getAdminMonitoring({ adminKey: adminKeyOverride }).catch(() => null),
      ]);

      const appList = readApps(appsResponse);
      const appsWithDetails = await Promise.all(
        appList.map(async (app) => {
          const appId = getAppId(app);
          if (!appId) return app;

          try {
            const details = await getAdminApp({ appId, adminKey: adminKeyOverride });
            return details.app ?? app;
          } catch {
            return app;
          }
        }),
      );

      if (profileResponse?.admin) {
        setAdminProfile(profileResponse.admin);
        saveStoredAdminEmail(profileResponse.admin.email);
      }

      setApps(appsWithDetails);
      setBillingCompanies(readBillingCompanies(billingResponse));
      setBillingPackages(readBillingPackages(packageResponse || billingResponse));
      setMonitoring(monitoringResponse);
      return true;
    } catch (error) {
      setStatusMessage(getErrorMessage(error));
      return false;
    } finally {
      setIsRefreshing(false);
    }
  }

  async function handleAdminLogin(event) {
    event.preventDefault();

    const email = adminEmailInput.trim().toLowerCase();
    const password = adminPasswordInput;

    if (!email) {
      setStatusMessage("Admin email is required.");
      return;
    }

    if (!password) {
      setStatusMessage("Admin password is required.");
      return;
    }

    setIsAuthenticating(true);
    setStatusMessage("Signing in.");

    try {
      const session = await createAdminSession({ email, password });
      const token = session?.token;

      if (!token) throw new Error("Admin session token was not returned.");

      const verified = await refreshDashboard({ adminKeyOverride: token, keepStatus: true });
      if (!verified) return;

      saveStoredAdminSession(token);
      saveStoredAdminEmail(session?.admin?.email ?? email);
      setAdminKey(token);
      setAdminProfile(session?.admin ?? { email });
      setAdminPasswordInput("");
      setIsAdminAuthenticated(true);
      setStatusMessage("");
    } catch (error) {
      setStatusMessage(getErrorMessage(error));
    } finally {
      setIsAuthenticating(false);
    }
  }

  function handleAdminLogout() {
    clearStoredAdminSession();
    setAdminKey("");
    setAdminPasswordInput("");
    setAdminProfile(null);
    setProfileEmail("");
    setProfileCurrentPassword("");
    setProfileNewPassword("");
    setProfileConfirmPassword("");
    setIsAdminAuthenticated(false);
    setApps([]);
    setBillingCompanies([]);
    setCreatedCredentials(null);
    setCredentialCheck(null);
    setStatusMessage("Admin session ended.");
  }

  async function handleUpdateAdminProfile(event) {
    event.preventDefault();

    const email = profileEmail.trim().toLowerCase();

    if (!email) {
      setStatusMessage("Admin email is required.");
      return;
    }

    if (!profileCurrentPassword) {
      setStatusMessage("Current admin password is required.");
      return;
    }

    if (profileNewPassword && profileNewPassword.length < 6) {
      setStatusMessage("New admin password must be at least 6 characters.");
      return;
    }

    if (profileNewPassword !== profileConfirmPassword) {
      setStatusMessage("New password and confirmation do not match.");
      return;
    }

    setIsUpdatingAdminProfile(true);
    setStatusMessage("");

    try {
      const response = await updateAdminProfile({
        adminKey,
        email,
        currentPassword: profileCurrentPassword,
        password: profileNewPassword || undefined,
      });
      const nextToken = response?.token || adminKey;
      const nextProfile = response?.admin ?? { email };

      saveStoredAdminSession(nextToken);
      saveStoredAdminEmail(nextProfile.email);
      setAdminKey(nextToken);
      setAdminProfile(nextProfile);
      setProfileCurrentPassword("");
      setProfileNewPassword("");
      setProfileConfirmPassword("");
      setStatusMessage("Admin login updated.");
    } catch (error) {
      setStatusMessage(getErrorMessage(error));
    } finally {
      setIsUpdatingAdminProfile(false);
    }
  }

  async function handleCreateApp(event) {
    event.preventDefault();

    const trimmedCompanyName = companyName.trim();
    const trimmedAppName = appName.trim();
    const trimmedPackageName = packageName.trim();

    if (!trimmedCompanyName) {
      setStatusMessage("Company name is required.");
      return;
    }

    if (!trimmedAppName) {
      setStatusMessage("App name is required.");
      return;
    }

    setIsCreating(true);
    setCreatedCredentials(null);
    setCredentialCheck(null);
    setStatusMessage("");

    try {
      const response = await createAdminApp({
        adminKey,
        name: trimmedAppName,
        companyId: selectedCompany?.id,
        companyName: trimmedCompanyName,
        billingPackageId,
        packageName: trimmedPackageName || undefined,
        environment: "production",
        platforms: [platform],
        metadata: {
          createdFrom: "component-admin-dashboard",
          billingModel: "company_used_minutes",
        },
      });
      const credentials = readCredentials(response);
      const verification = await verifyCreatedRtcApp(credentials);

      setCreatedCredentials(credentials);
      setCredentialCheck(verification);
      setDeveloperAppId(credentials.appId);
      await refreshDashboard({ keepStatus: true });
      setCompanyName(credentials.companyName || trimmedCompanyName);
      setStatusMessage(
        verification.status === "verified"
          ? "Project created and RTC credentials verified."
          : `Project created, but RTC verification failed: ${verification.message}`,
      );
    } catch (error) {
      setStatusMessage(getErrorMessage(error));
    } finally {
      setIsCreating(false);
    }
  }

  async function verifyCreatedRtcApp(credentials) {
    if (!credentials.appId || !credentials.appKey) {
      return {
        status: "failed",
        message: "App ID or App Key was missing from the create response.",
      };
    }

    try {
      const response = await createRtcToken({
        appId: credentials.appId,
        appKey: credentials.appKey,
        roomId: `admin-dashboard-${Date.now()}`,
        userId: `admin-dashboard-${Date.now()}`,
        rtcMode: "voice",
        permissions: ["join", "publish_audio", "chat", "signal"],
      });
      const token = response?.token ?? response?.accessToken ?? response?.access_token;

      if (!token) {
        return {
          status: "failed",
          message: "RTC token endpoint did not return an access token.",
        };
      }

      return {
        status: "verified",
        message: "RTC token issued for this project.",
      };
    } catch (error) {
      return {
        status: "failed",
        message: getErrorMessage(error),
      };
    }
  }

  async function handleAddMinutes(event) {
    event.preventDefault();

    if (!selectedMinutesCompany) {
      setStatusMessage("Choose a company before adding minutes.");
      return;
    }

    const minutes = Number(addMinutesValue);

    if (!Number.isFinite(minutes) || minutes <= 0) {
      setStatusMessage("Minutes must be greater than 0.");
      return;
    }

    setIsAddingMinutes(true);
    setStatusMessage("");

    try {
      await addAdminCompanyMinutes({
        adminKey,
        companyId: getCompanyId(selectedMinutesCompany),
        minutes,
        note: addMinutesNote.trim() || "Admin minute top-up",
      });
      await refreshDashboard({ keepStatus: true });
      setStatusMessage(`${formatMinutes(minutes)} minutes added to ${getCompanyName(selectedMinutesCompany)}.`);
    } catch (error) {
      setStatusMessage(getErrorMessage(error));
    } finally {
      setIsAddingMinutes(false);
    }
  }

  async function handleUpdateCompanyPackage(event) {
    event.preventDefault();

    if (!selectedMinutesCompany) {
      setStatusMessage("Choose a company before editing the package.");
      return;
    }

    if (!selectedCompanyPackageId) {
      setStatusMessage("Choose a billing package.");
      return;
    }

    setIsUpdatingCompanyPackage(true);
    setStatusMessage("");

    try {
      await updateAdminCompanyPackage({
        adminKey,
        companyId: getCompanyId(selectedMinutesCompany),
        billingPackageId: selectedCompanyPackageId,
      });
      await refreshDashboard({ keepStatus: true });
      setStatusMessage(`${getCompanyName(selectedMinutesCompany)} package updated.`);
    } catch (error) {
      setStatusMessage(getErrorMessage(error));
    } finally {
      setIsUpdatingCompanyPackage(false);
    }
  }

  async function handleToggleCompanyService(companyOverride = selectedMinutesCompany) {
    if (!companyOverride) {
      setStatusMessage("Choose a company before changing service status.");
      return;
    }

    const currentStatus = getCompanyServiceStatus(companyOverride);
    const nextStatus = currentStatus === "disabled" ? "active" : "disabled";

    if (
      nextStatus === "disabled" &&
      !window.confirm(`Disable RTC service for ${getCompanyName(companyOverride)}? New tokens and client API calls will be blocked.`)
    ) {
      return;
    }

    setIsUpdatingCompanyService(true);
    setStatusMessage("");

    try {
      await updateAdminCompanyService({
        adminKey,
        companyId: getCompanyId(companyOverride),
        status: nextStatus,
      });
      await refreshDashboard({ keepStatus: true });
      setStatusMessage(`${getCompanyName(companyOverride)} service ${nextStatus === "active" ? "enabled" : "disabled"}.`);
    } catch (error) {
      setStatusMessage(getErrorMessage(error));
    } finally {
      setIsUpdatingCompanyService(false);
    }
  }

  function editPackage(packageId) {
    const billingPackage = getBillingPackage(packageId, billingPackages);
    setEditingPackageId(packageId);
    setPackageForm({
      name: billingPackage.name,
      includedMinutes: String(billingPackage.includedMinutes ?? billingPackage.included_minutes ?? 0),
      ratePerMinute: String(billingPackage.ratePerMinute ?? billingPackage.rate_per_minute ?? 0),
      currency: billingPackage.currency ?? "USD",
      description: billingPackage.description ?? "",
    });
  }

  function resetPackageForm() {
    setEditingPackageId("");
    setPackageForm(emptyPackageForm());
  }

  async function handleSavePackage(event) {
    event.preventDefault();

    if (!packageForm.name.trim()) {
      setStatusMessage("Package name is required.");
      return;
    }

    setIsSavingPackage(true);
    setStatusMessage("");

    try {
      await saveAdminBillingPackage({
        adminKey,
        packageId: editingPackageId || undefined,
        name: packageForm.name.trim(),
        description: packageForm.description.trim(),
        includedMinutes: Number(packageForm.includedMinutes),
        ratePerMinute: Number(packageForm.ratePerMinute),
        currency: packageForm.currency || "USD",
      });
      await refreshDashboard({ keepStatus: true });
      setStatusMessage(`${packageForm.name.trim()} package saved.`);
      if (!editingPackageId) resetPackageForm();
    } catch (error) {
      setStatusMessage(getErrorMessage(error));
    } finally {
      setIsSavingPackage(false);
    }
  }

  async function handleDeletePackage(packageId) {
    if (!packageId || isDefaultPackage(packageId)) return;
    if (!window.confirm("Delete this billing package? Existing companies should be moved first.")) return;

    setIsSavingPackage(true);
    setStatusMessage("");

    try {
      await deleteAdminBillingPackage({ adminKey, packageId });
      await refreshDashboard({ keepStatus: true });
      if (editingPackageId === packageId) resetPackageForm();
      setStatusMessage("Package deleted.");
    } catch (error) {
      setStatusMessage(getErrorMessage(error));
    } finally {
      setIsSavingPackage(false);
    }
  }

  async function handleUploadSdk(downloadId, file) {
    if (!adminKey) {
      setStatusMessage("Sign in before uploading SDK files.");
      return;
    }

    if (!downloadId) {
      setStatusMessage("Choose an SDK slot before uploading.");
      return;
    }

    if (!file) {
      return;
    }

    if (downloadId === "android" && !file.name.toLowerCase().endsWith(".aar")) {
      setStatusMessage("Android SDK upload must be an .aar file.");
      return;
    }

    setUploadingSdkId(downloadId);
    setStatusMessage("");

    try {
      const response = await uploadAdminSdkDownload({
        adminKey,
        downloadId,
        file,
      });
      await refreshDashboard({ keepStatus: true });
      setStatusMessage(`${response.fileName || response.file_name || file.name} uploaded to SDK downloads.`);
    } catch (error) {
      setStatusMessage(getErrorMessage(error));
    } finally {
      setUploadingSdkId("");
    }
  }

  async function copyValue(value, label, key = label) {
    if (!value) return;

    try {
      await writeClipboardText(value);
      setCopiedKey(key);
      setStatusMessage(`${label} copied.`);
      window.setTimeout(() => {
        setCopiedKey((currentKey) => (currentKey === key ? "" : currentKey));
      }, COPY_FEEDBACK_MS);
    } catch {
      setStatusMessage(`Copy failed. Select the ${label.toLowerCase()} manually.`);
    }
  }

  return {
    statusMessage,
    isRefreshing,
    isAuthenticating,
    isCreating,
    isAddingMinutes,
    isUpdatingCompanyService,
    isUpdatingCompanyPackage,
    isUpdatingAdminProfile,
    isSavingPackage,
    uploadingSdkId,
    isAdminAuthenticated,
    adminEmailInput,
    adminPasswordInput,
    adminProfile,
    profileEmail,
    profileCurrentPassword,
    profileNewPassword,
    profileConfirmPassword,
    health,
    monitoring,
    rooms,
    sessions,
    apps,
    billingCompanies,
    billingPackages,
    sdkDownloads,
    createdCredentials,
    credentialCheck,
    copiedKey,
    companyName,
    appName,
    packageName,
    platform,
    billingPackageId,
    selectedCompanyId,
    selectedCompany,
    selectedPackage,
    selectedMinutesCompany,
    selectedCompanyPackageId,
    addMinutesValue,
    addMinutesNote,
    developerApp,
    developerAppId,
    developerEnvValues,
    createdSdkValues,
    groupedApps,
    companyOptions,
    summary,
    packageForm,
    editingPackageId,
    setAdminEmailInput,
    setAdminPasswordInput,
    setProfileEmail,
    setProfileCurrentPassword,
    setProfileNewPassword,
    setProfileConfirmPassword,
    setCompanyName,
    setAppName,
    setPackageName,
    setPlatform,
    setBillingPackageId,
    setSelectedCompanyId,
    setSelectedCompanyPackageId,
    setAddMinutesValue,
    setAddMinutesNote,
    setDeveloperAppId,
    setPackageForm,
    refreshDashboard,
    handleAdminLogin,
    handleAdminLogout,
    handleUpdateAdminProfile,
    handleCreateApp,
    handleAddMinutes,
    handleUpdateCompanyPackage,
    handleToggleCompanyService,
    handleSavePackage,
    handleDeletePackage,
    handleUploadSdk,
    editPackage,
    resetPackageForm,
    copyValue,
    slugify,
    getAppKey,
    getAppName,
  };
}
