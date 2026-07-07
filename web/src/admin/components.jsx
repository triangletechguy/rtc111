import { useEffect, useState } from "react";
import { groupedRoutes } from "./routes.js";
import { QUICK_MINUTE_AMOUNTS } from "./constants.js";
import {
  findCompanyByName,
  formatCompact,
  formatMinutes,
  formatMoney,
  getAddedMinutes,
  getAppId,
  getAppKey,
  getAppName,
  getAppStatus,
  getAvailableMinutes,
  getBillingPackage,
  getBillingPackageId,
  getBillingPackageInfo,
  getCompanyId,
  getCompanyName,
  getCompanyServiceStatus,
  getIncludedMinutes,
  getPackageName,
  getUsagePercent,
  getUsedMinutes,
  isDefaultPackage,
} from "./utils.js";

const THEME_STORAGE_KEY = "rtc-admin-dashboard-theme";

function getStoredThemeMode() {
  if (typeof window === "undefined") {
    return "day";
  }

  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === "night" ? "night" : "day";
  } catch {
    return "day";
  }
}

export function LoginScreen({
  email,
  password,
  isAuthenticating,
  statusMessage,
  onEmailChange,
  onPasswordChange,
  onLogin,
}) {
  return (
    <main className="hero-login">
      <section className="login-card" aria-label="Admin login">
        <div className="login-brand">
          <div className="brand-logo" aria-hidden="true">◉</div>
          <div>
            <strong>RTC Cloud</strong>
            <span>Super Admin Console</span>
          </div>
        </div>

        <div>
          <h1>Sign in</h1>
          <p>Use the platform admin account to open the component dashboard.</p>
        </div>

        <form className="login-form" onSubmit={onLogin}>
          <label className="login-field">
            <span>Email</span>
            <input
              value={email}
              onChange={(event) => onEmailChange(event.target.value)}
              placeholder="admin@gmail.com"
              type="email"
              autoComplete="username"
              autoFocus
            />
          </label>
          <label className="login-field">
            <span>Password</span>
            <input
              value={password}
              onChange={(event) => onPasswordChange(event.target.value)}
              placeholder="Enter password"
              type="password"
              autoComplete="current-password"
            />
          </label>
          <button className="login-button" type="submit" disabled={isAuthenticating}>
            {isAuthenticating ? "Signing in" : "Sign in"}
          </button>
          {statusMessage ? <p className="status-message login-status" role="status">{statusMessage}</p> : null}
        </form>
      </section>
    </main>
  );
}

export function AdminShell({
  activeRoute,
  dashboard,
  routeCounts,
  onNavigate,
  children,
}) {
  const [isNavOpen, setIsNavOpen] = useState(false);
  const [themeMode, setThemeMode] = useState(getStoredThemeMode);

  useEffect(() => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, themeMode);
    } catch {
      // Ignore storage failures; the visible theme still updates for this session.
    }
  }, [themeMode]);

  function handleNavigate(event, path) {
    onNavigate(event, path);
    setIsNavOpen(false);
  }

  function handleThemeToggle() {
    setThemeMode((currentMode) => currentMode === "night" ? "day" : "night");
  }

  return (
    <main className="app-shell" data-theme={themeMode}>
      <Sidebar activeRoute={activeRoute} counts={routeCounts} onNavigate={handleNavigate} isOpen={isNavOpen} />
      <section className="main" aria-label="RTC admin dashboard">
        <Topbar
          dashboard={dashboard}
          onMenuClick={() => setIsNavOpen((currentValue) => !currentValue)}
          onThemeToggle={handleThemeToggle}
          themeMode={themeMode}
        />
        <section className="content">
          <PageHeader route={activeRoute} dashboard={dashboard} />
          {children}
          <Footer />
          {dashboard.statusMessage ? (
            <p className="status-message floating-status" role="status" aria-live="polite">
              {dashboard.statusMessage}
            </p>
          ) : null}
        </section>
      </section>
    </main>
  );
}

function Sidebar({ activeRoute, onNavigate, isOpen }) {
  return (
    <aside className={`sidebar ${isOpen ? "open" : ""}`} aria-label="RTC admin navigation">
      <a className="brand" href="/admin" onClick={(event) => onNavigate(event, "/admin")}>
        <div className="brand-logo" aria-hidden="true">◉</div>
        <div>
          <h1>RTC Cloud</h1>
          <p>Super Admin Console</p>
        </div>
      </a>

      <nav className="sidebar-nav">
        {groupedRoutes().map((group) => (
          <section className="nav-group" key={group.name}>
            <div className="sidebar-section">{group.name}</div>
            <div className="nav-list">
            {group.routes.map((route) => (
              <a
                href={route.path}
                className={`nav-item ${activeRoute.id === route.id ? "active" : ""}`}
                key={route.id}
                onClick={(event) => onNavigate(event, route.path)}
              >
                <span className="nav-icon">{route.icon}</span>
                <span>{route.label}</span>
              </a>
            ))}
            </div>
          </section>
        ))}
      </nav>

      <div className="sidebar-card">
        <strong>RTC Minute Engine</strong>
        <p>Per-minute charging, auto suspend, wallet recharge, package upgrade and SDK access are ready for backend integration.</p>
        <a className="btn btn-sm btn-primary sidebar-card-action" href="/admin/settings" onClick={(event) => onNavigate(event, "/admin/settings")}>
          Configure
        </a>
      </div>
    </aside>
  );
}

function Topbar({ dashboard, onMenuClick, onThemeToggle, themeMode }) {
  const isNightMode = themeMode === "night";
  const themeLabel = isNightMode ? "Switch to day theme" : "Switch to night theme";

  return (
    <header className="topbar">
      <div className="top-actions">
        <button className="icon-btn mobile-menu" type="button" aria-label="Open navigation" onClick={onMenuClick}>☰</button>
        <div className="search" aria-label="Search">
          <span aria-hidden="true">⌕</span>
          <input placeholder="Search developer, project, invoice, API key..." />
        </div>
      </div>
      <div className="top-actions">
        <button className="icon-btn" type="button" aria-label={themeLabel} title={themeLabel} onClick={onThemeToggle}>
          {isNightMode ? "☀" : "☾"}
        </button>
        <button className="icon-btn" type="button" aria-label="Notifications">🔔</button>
        <button className="icon-btn" type="button" aria-label="Messages">✉</button>
        <a className="profile-mini" href="/admin/settings">
          <div className="avatar">{dashboard.adminProfile?.email?.slice(0, 2).toUpperCase() || "AR"}</div>
          <div>
            <strong>{dashboard.adminProfile?.email?.split("@")[0] || "Ashik"}</strong>
            <small>Super Admin</small>
          </div>
        </a>
      </div>
    </header>
  );
}

function PageHeader({ route, dashboard }) {
  return (
    <header className="page-head">
      <div>
        <div className="page-kicker">{route.id === "createAdmin" ? "Admin Onboarding" : route.id === "packages" ? "Pricing & Upgrade" : "RTC SaaS Control Center"}</div>
        <h1 className="page-title">{route.title}</h1>
        <p className="page-desc">{route.description}</p>
      </div>
      <div className="top-actions">
        <button className="btn btn-soft" type="button" onClick={dashboard.handleAdminLogout}>Logout</button>
        <a className="btn btn-primary" href="/admin/create-project">+ Quick Create</a>
      </div>
    </header>
  );
}

export function Panel({ title, action, children, className = "" }) {
  return (
    <section className={`card ${className}`}>
      <header className="card-head">
        <h3 className="card-title">{title}</h3>
        {action}
      </header>
      <div className="card-pad">{children}</div>
    </section>
  );
}

export function MetricCard({ label, value, note, icon = "•", danger = false }) {
  return (
    <article className="stat-card">
      <div className="stat-icon">{icon}</div>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {note ? <div className={`stat-foot ${danger ? "down" : ""}`}>{note}</div> : null}
    </article>
  );
}

export function SummaryGrid({ dashboard }) {
  const { summary } = dashboard;

  return (
    <section className="summary-grid" aria-label="Admin service summary">
      <MetricCard icon="👨‍💻" label="Total Developers" value={summary.companyCount} note={`${summary.activeCompanyCount} active companies`} />
      <MetricCard icon="📡" label="Active Projects" value={summary.appCount} note={`${summary.activeAppCount} production apps`} />
      <MetricCard icon="⏱" label="Minutes Used" value={`${formatCompact(summary.usedMinutes)} min`} note={`${formatMinutes(summary.billableMinutes)} min billable`} />
      <MetricCard icon="💰" label="Revenue" value={formatMoney(summary.estimatedRevenue)} note="Estimated from billable minutes" />
      <MetricCard icon="🟢" label="Live Sessions" value={summary.activeSessions} note={`${summary.connectedParticipants} participants`} />
      <MetricCard icon="🖥" label="Server Health" value="OK" note={`${summary.roomCount} rooms tracked`} />
      <MetricCard icon="🎥" label="RTC Tokens" value={summary.issuedTokens} note={`${summary.activeTokens} active tokens`} />
      <MetricCard icon="⚠" label="Disabled Apps" value={summary.disabledCompanyCount} note="Service blocked by admin" danger />
    </section>
  );
}

function Footer() {
  return (
    <div className="footer">
      © 2026 RTC Cloud Platform ©
    </div>
  );
}

export function EmptyState({ children }) {
  return <div className="empty-state">{children}</div>;
}

export function StatusPill({ status }) {
  return (
    <span className={`status-pill ${status}`}>
      {status === "disabled" ? "Disabled" : status === "partial" ? "Partial" : "Active"}
    </span>
  );
}

export function UsageMeter({ company, packages }) {
  const percentage = getUsagePercent(company, packages);

  return (
    <div className={`usage-meter ${percentage >= 80 ? "warning" : ""}`}>
      <div>
        <strong>{formatMinutes(getUsedMinutes(company))}</strong>
        <span>{percentage}% of {formatMinutes(getIncludedMinutes(company, packages))}</span>
      </div>
      <div className="usage-bar" aria-hidden="true">
        <span style={{ width: `${percentage}%` }} />
      </div>
    </div>
  );
}

export function UsageChart({ companies, packages }) {
  const visibleCompanies = companies
    .slice()
    .sort((a, b) => getUsedMinutes(b) - getUsedMinutes(a))
    .slice(0, 7);

  if (!visibleCompanies.length) return <EmptyState>No company usage yet.</EmptyState>;

  return (
    <div className="usage-chart">
      {visibleCompanies.map((company) => (
        <div className="usage-row" key={getCompanyId(company)}>
          <div>
            <strong>{getCompanyName(company)}</strong>
            <span>{formatMinutes(getUsedMinutes(company))} of {formatMinutes(getIncludedMinutes(company, packages))} minutes</span>
          </div>
          <div className="usage-bar" aria-hidden="true">
            <span style={{ width: `${getUsagePercent(company, packages)}%` }} />
          </div>
          <strong>{getUsagePercent(company, packages)}%</strong>
        </div>
      ))}
    </div>
  );
}

export function SessionMix({ summary }) {
  const voice = Math.max(1, summary.roomCount || summary.activeSessions || 1);
  const live = Math.max(1, summary.connectedParticipants || 1);
  const total = voice + live;
  const voicePercent = Math.round((voice / total) * 100);

  return (
    <div className="donut-wrap">
      <div className="donut" style={{ "--voice": `${voicePercent}%` }} aria-label={`Voice ${voicePercent}%`} />
      <div className="legend">
        <span><b className="cyan-dot" /> voice</span>
        <span><b className="green-dot" /> live_pk</span>
      </div>
    </div>
  );
}

export function CompanyTable({ dashboard, action = "Manage" }) {
  const { billingCompanies, billingPackages, setSelectedCompanyId } = dashboard;

  if (!billingCompanies.length) return <EmptyState>No companies yet.</EmptyState>;

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Developer</th>
            <th>Company</th>
            <th>Package</th>
            <th>Wallet</th>
            <th>Minute Used</th>
            <th>Status</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {billingCompanies.map((company) => (
            <tr key={getCompanyId(company)}>
              <td>
                <UserCell title={getCompanyName(company)} subtitle={getCompanyId(company)} />
              </td>
              <td>{getCompanyName(company)}</td>
              <td>{getBillingPackageInfo(company, billingPackages).name}</td>
              <td>{formatMinutes(getAvailableMinutes(company, billingPackages))} min</td>
              <td>{formatMinutes(getUsedMinutes(company))} min</td>
              <td><StatusPill status={getCompanyServiceStatus(company)} /></td>
              <td>
                <button type="button" className="table-action" onClick={() => setSelectedCompanyId(getCompanyId(company))}>
                  {action}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ProjectTable({ dashboard }) {
  const { apps, copiedKey, copyValue } = dashboard;

  if (!apps.length) return <EmptyState>No RTC projects created yet.</EmptyState>;

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Project</th>
            <th>Company</th>
            <th>Platform</th>
            <th>App ID</th>
            <th>App Key</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {apps.map((app) => (
            <tr key={getAppId(app)}>
              <td><UserCell title={getAppName(app)} subtitle={getPackageName(app) || "No package name"} /></td>
              <td>{getCompanyName(app)}</td>
              <td>{Array.isArray(app.platforms) && app.platforms.length ? app.platforms.join(", ") : "android"}</td>
              <td><CopyInline value={getAppId(app)} label="App ID" copyKey={`project-${getAppId(app)}-id`} copiedKey={copiedKey} onCopy={copyValue} /></td>
              <td><CopyInline value={getAppKey(app)} label="App Key" copyKey={`project-${getAppId(app)}-key`} copiedKey={copiedKey} onCopy={copyValue} masked /></td>
              <td><StatusPill status={getAppStatus(app)} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ApiKeysTable({ dashboard }) {
  const { apps, copiedKey, copyValue } = dashboard;

  if (!apps.length) return <EmptyState>No API keys available yet.</EmptyState>;

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Project</th>
            <th>Key Name</th>
            <th>Public ID</th>
            <th>Scope</th>
            <th>Restriction</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {apps.map((app) => (
            <tr key={getAppId(app)}>
              <td>{getAppName(app)}</td>
              <td>Production App Secret</td>
              <td><code>{getAppId(app)}</code></td>
              <td>Voice, Video, Signal</td>
              <td>{Array.isArray(app.allowedOrigins) && app.allowedOrigins.length ? "Domain" : "Backend verified"}</td>
              <td>
                <button
                  type="button"
                  className={copiedKey === `api-${getAppId(app)}` ? "copied-button" : "table-action"}
                  onClick={() => copyValue(getAppKey(app), "App Key", `api-${getAppId(app)}`)}
                >
                  {copiedKey === `api-${getAppId(app)}` ? "Copied" : "Copy"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CreateProjectForm({ dashboard, developerMode = false }) {
  const selectedCompanyExists = findCompanyByName(dashboard.companyOptions, dashboard.companyName);

  return (
    <form className="stacked-form" onSubmit={dashboard.handleCreateApp}>
      <label>
        <span>{developerMode ? "Developer company" : "Company name"}</span>
        <input
          value={dashboard.companyName}
          onChange={(event) => dashboard.setCompanyName(event.target.value)}
          placeholder="New company or existing company"
          list="company-options"
        />
        <datalist id="company-options">
          {dashboard.companyOptions.map((company) => (
            <option value={company.name} key={company.id} />
          ))}
        </datalist>
      </label>

      <div className={`condition-box ${selectedCompanyExists ? "success" : ""}`}>
        <strong>{selectedCompanyExists ? "Existing company selected" : "New company will be created"}</strong>
        <p>{selectedCompanyExists ? "The new app will inherit this company billing condition." : "The company, wallet condition and first project will be created together."}</p>
      </div>

      <div className="form-grid">
        <label>
          <span>Project name</span>
          <input value={dashboard.appName} onChange={(event) => dashboard.setAppName(event.target.value)} placeholder="Video App" />
        </label>
        <label>
          <span>Platform</span>
          <select value={dashboard.platform} onChange={(event) => dashboard.setPlatform(event.target.value)}>
            <option value="android">Android</option>
            <option value="web">Web</option>
            <option value="flutter">Flutter</option>
            <option value="ios">iOS</option>
          </select>
        </label>
        <label>
          <span>Package / bundle ID</span>
          <input value={dashboard.packageName} onChange={(event) => dashboard.setPackageName(event.target.value)} placeholder="com.example.app" />
        </label>
        <label>
          <span>Minute package</span>
          <select value={dashboard.billingPackageId} onChange={(event) => dashboard.setBillingPackageId(event.target.value)}>
            {dashboard.billingPackages.map((billingPackage) => (
              <option value={billingPackage.id} key={billingPackage.id}>{billingPackage.name}</option>
            ))}
          </select>
        </label>
      </div>

      <PackagePreview billingPackage={dashboard.selectedPackage} />
      <button type="submit" disabled={dashboard.isCreating}>
        {dashboard.isCreating ? "Creating" : developerMode ? "Create Developer Workspace" : "Create Project"}
      </button>
    </form>
  );
}

export function CreatedCredentials({ dashboard }) {
  if (!dashboard.createdCredentials) return <EmptyState>Create a project to show App ID and App Key here.</EmptyState>;

  const credentials = dashboard.createdCredentials;

  return (
    <div className="credential-stack">
      <div className={`credential-status ${dashboard.credentialCheck?.status || "verified"}`}>
        <strong>{dashboard.credentialCheck?.status === "failed" ? "RTC check failed" : "RTC verified"}</strong>
        <small>{dashboard.credentialCheck?.message || "Credentials ready."}</small>
      </div>
      <CopyCode label="App ID" value={credentials.appId} copyKey="created-app-id" dashboard={dashboard} />
      <CopyCode label="App Key" value={credentials.appKey} copyKey="created-app-key" dashboard={dashboard} />
      <div className="env-box">
        <pre>{dashboard.createdSdkValues}</pre>
        <button type="button" onClick={() => dashboard.copyValue(dashboard.createdSdkValues, "SDK values", "created-env")}>
          {dashboard.copiedKey === "created-env" ? "Copied" : "Copy ENV"}
        </button>
      </div>
    </div>
  );
}

export function DeveloperCredentials({ dashboard }) {
  const { developerApp } = dashboard;

  if (!developerApp) return <EmptyState>Create or select a project to unlock developer credentials.</EmptyState>;

  return (
    <div className="developer-panel">
      <label>
        <span>Developer project</span>
        <select value={getAppId(developerApp)} onChange={(event) => dashboard.setDeveloperAppId(event.target.value)}>
          {dashboard.apps.map((app) => (
            <option value={getAppId(app)} key={getAppId(app)}>{getAppName(app)}</option>
          ))}
        </select>
      </label>
      <div className="credential-grid">
        <CopyCode label="App ID" value={getAppId(developerApp)} copyKey={`developer-${getAppId(developerApp)}-id`} dashboard={dashboard} />
        <CopyCode label="App Key" value={getAppKey(developerApp)} copyKey={`developer-${getAppId(developerApp)}-key`} dashboard={dashboard} />
      </div>
      <div className="env-box">
        <pre>{dashboard.developerEnvValues}</pre>
        <button type="button" onClick={() => dashboard.copyValue(dashboard.developerEnvValues, "ENV values", "developer-env")}>
          {dashboard.copiedKey === "developer-env" ? "Copied" : "Copy ENV"}
        </button>
      </div>
    </div>
  );
}

export function AddMinutesForm({ dashboard }) {
  const company = dashboard.selectedMinutesCompany;

  return (
    <form className="stacked-form" onSubmit={dashboard.handleAddMinutes}>
      <label>
        <span>Company</span>
        <select value={dashboard.selectedCompanyId} onChange={(event) => dashboard.setSelectedCompanyId(event.target.value)} disabled={!dashboard.billingCompanies.length}>
          {dashboard.billingCompanies.length ? dashboard.billingCompanies.map((item) => (
            <option value={getCompanyId(item)} key={getCompanyId(item)}>{getCompanyName(item)}</option>
          )) : <option value="">No companies</option>}
        </select>
      </label>

      {company ? (
        <div className="minute-snapshot">
          <div><span>Used</span><strong>{formatMinutes(getUsedMinutes(company))}</strong></div>
          <div><span>Available</span><strong>{formatMinutes(getAvailableMinutes(company, dashboard.billingPackages))}</strong></div>
          <div><span>Added</span><strong>{formatMinutes(getAddedMinutes(company))}</strong></div>
        </div>
      ) : null}

      <label>
        <span>Minutes to add</span>
        <input min="1" step="1" type="number" value={dashboard.addMinutesValue} onChange={(event) => dashboard.setAddMinutesValue(event.target.value)} />
      </label>

      <div className="quick-minutes">
        {QUICK_MINUTE_AMOUNTS.map((amount) => (
          <button type="button" className="chip-button" key={amount} onClick={() => dashboard.setAddMinutesValue(String(amount))}>
            {formatMinutes(amount)}
          </button>
        ))}
      </div>

      <label>
        <span>Admin note</span>
        <input value={dashboard.addMinutesNote} onChange={(event) => dashboard.setAddMinutesNote(event.target.value)} placeholder="Reason for top-up" />
      </label>

      <button type="submit" disabled={dashboard.isAddingMinutes || !company}>
        {dashboard.isAddingMinutes ? "Adding" : "Add Minutes"}
      </button>
    </form>
  );
}

export function CompanyControl({ dashboard }) {
  const company = dashboard.selectedMinutesCompany;

  if (!company) return <EmptyState>Select a company to control service and package.</EmptyState>;

  const status = getCompanyServiceStatus(company);
  const companyName = getCompanyName(company);
  const companyId = getCompanyId(company);
  const showCompanyId = companyId && companyId.toLowerCase() !== companyName.toLowerCase();

  return (
    <div className="company-control">
      <div className="control-summary">
        <div className="detail-stack">
          <span>Selected company</span>
          <strong>{companyName}</strong>
          {showCompanyId ? <small>{companyId}</small> : null}
        </div>
        <StatusPill status={status} />
      </div>

      <div className="service-control-box">
        <div>
          <span>Service condition</span>
          <strong>{status === "disabled" ? "Client service blocked" : "Client service active"}</strong>
          <p>{status === "disabled" ? "Tokens and client API calls are blocked." : "Apps can create tokens, rooms and RTC sessions."}</p>
        </div>
        <button
          type="button"
          className={status === "disabled" ? "secondary-button" : "danger-button"}
          onClick={() => dashboard.handleToggleCompanyService(company)}
          disabled={dashboard.isUpdatingCompanyService}
        >
          {status === "disabled" ? "Enable Service" : "Disable Service"}
        </button>
      </div>

      <form className="stacked-form" onSubmit={dashboard.handleUpdateCompanyPackage}>
        <label>
          <span>Package condition</span>
          <select value={dashboard.selectedCompanyPackageId} onChange={(event) => dashboard.setSelectedCompanyPackageId(event.target.value)}>
            {dashboard.billingPackages.map((billingPackage) => (
              <option value={billingPackage.id} key={billingPackage.id}>{billingPackage.name}</option>
            ))}
          </select>
        </label>
        <PackagePreview billingPackage={getBillingPackage(dashboard.selectedCompanyPackageId, dashboard.billingPackages)} />
        <button type="submit" disabled={dashboard.isUpdatingCompanyPackage || dashboard.selectedCompanyPackageId === getBillingPackageId(company)}>
          {dashboard.isUpdatingCompanyPackage ? "Saving" : "Save Package"}
        </button>
      </form>
    </div>
  );
}

export function PackageCards({ dashboard }) {
  return (
    <div className="package-grid">
      {dashboard.billingPackages.map((billingPackage) => {
        const assigned = dashboard.billingCompanies.filter((company) => getBillingPackageId(company) === billingPackage.id).length;

        return (
          <article className={`package-card ${billingPackage.id === "growth" ? "featured" : ""}`} key={billingPackage.id}>
            <span>{billingPackage.name}</span>
            <strong>{formatMinutes(billingPackage.includedMinutes ?? billingPackage.included_minutes ?? 0)} min</strong>
            <p>{billingPackage.description || "RTC minute package."}</p>
            <ul>
              <li>{formatMoney(billingPackage.ratePerMinute ?? billingPackage.rate_per_minute ?? 0, billingPackage.currency || "USD")} / minute</li>
              <li>{assigned} assigned companies</li>
              <li>{billingPackage.currency || "USD"} billing</li>
            </ul>
            <div className="row-actions">
              <button type="button" className="secondary-button" onClick={() => dashboard.editPackage(billingPackage.id)}>Edit</button>
              {isDefaultPackage(billingPackage.id) ? null : (
                <button type="button" className="danger-button" onClick={() => dashboard.handleDeletePackage(billingPackage.id)}>Delete</button>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function PackageForm({ dashboard }) {
  return (
    <form className="stacked-form" onSubmit={dashboard.handleSavePackage}>
      <div className="form-grid">
        <label>
          <span>Package name</span>
          <input value={dashboard.packageForm.name} onChange={(event) => dashboard.setPackageForm({ ...dashboard.packageForm, name: event.target.value })} placeholder="Enterprise Minutes" />
        </label>
        <label>
          <span>Currency</span>
          <input value={dashboard.packageForm.currency} onChange={(event) => dashboard.setPackageForm({ ...dashboard.packageForm, currency: event.target.value.toUpperCase() })} placeholder="USD" />
        </label>
        <label>
          <span>Included minutes</span>
          <input value={dashboard.packageForm.includedMinutes} onChange={(event) => dashboard.setPackageForm({ ...dashboard.packageForm, includedMinutes: event.target.value })} type="number" min="0" />
        </label>
        <label>
          <span>Overage price / minute</span>
          <input value={dashboard.packageForm.ratePerMinute} onChange={(event) => dashboard.setPackageForm({ ...dashboard.packageForm, ratePerMinute: event.target.value })} type="number" min="0" step="0.001" />
        </label>
      </div>
      <label>
        <span>Package notes</span>
        <textarea value={dashboard.packageForm.description} onChange={(event) => dashboard.setPackageForm({ ...dashboard.packageForm, description: event.target.value })} placeholder="Who should use this package?" />
      </label>
      <div className="row-actions">
        <button type="submit" disabled={dashboard.isSavingPackage}>{dashboard.isSavingPackage ? "Saving" : dashboard.editingPackageId ? "Update Package" : "Create Package"}</button>
        {dashboard.editingPackageId ? <button type="button" className="secondary-button" onClick={dashboard.resetPackageForm}>New Package</button> : null}
      </div>
    </form>
  );
}

export function SdkDownloadList({ dashboard, compact = false, allowUpload = false }) {
  return (
    <div className={`sdk-list ${compact ? "compact" : ""}`}>
      {dashboard.sdkDownloads.filter((download) => download.clientVisible !== false && download.client_visible !== false).map((download) => {
        const available = download.available !== false;
        const href = download.href || `/sdk-downloads/${download.id}`;
        const docsHref = download.docsHref || download.docs_href;
        const label = download.label || download.fileName || download.file_name || download.id;
        const fileName = download.fileName || download.file_name || `${download.id || "rtc"}-sdk`;
        const icon = String(download.platform || download.id || "sdk").slice(0, 2).toUpperCase();
        const isUploading = dashboard.uploadingSdkId === download.id;
        const canUpload = allowUpload && download.uploadable && dashboard.isAdminAuthenticated;
        const uploadInputId = `sdk-upload-${download.id}`;

        return (
          <article className={`sdk-card ${available ? "" : "disabled"}`} key={download.id}>
            <div className="sdk-icon">{icon}</div>
            <div className="sdk-copy">
              <strong>{label}</strong>
              <p>{download.version ? `Version ${download.version} - Updated ${download.updated || "Jul 2026"}` : available ? "Available from backend" : "Package file not found"}</p>
            </div>
            <div className="sdk-actions">
              {available ? (
                <a
                  className="primary-link"
                  href={href}
                  download={fileName}
                  data-download-id={download.id}
                  aria-label={`Download ${label}`}
                >
                  Download
                </a>
              ) : (
                <button type="button" disabled>Pending</button>
              )}
              {docsHref ? (
                <a className="primary-link secondary" href={docsHref} aria-label={`Open ${label} docs`}>
                  Docs
                </a>
              ) : null}
              {canUpload ? (
                <>
                  <input
                    id={uploadInputId}
                    className="sdk-upload-input"
                    type="file"
                    accept={download.id === "android" ? ".aar,application/zip,application/vnd.android.package-archive" : undefined}
                    disabled={isUploading}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      void dashboard.handleUploadSdk(download.id, file);
                      event.target.value = "";
                    }}
                  />
                  <label className={`sdk-upload-button ${isUploading ? "disabled" : ""}`} htmlFor={uploadInputId}>
                    {isUploading ? "Uploading" : "Upload"}
                  </label>
                </>
              ) : null}
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function AdminProfileForm({ dashboard }) {
  return (
    <form className="stacked-form" onSubmit={dashboard.handleUpdateAdminProfile}>
      <div className="admin-profile-summary detail-stack">
        <span>Signed in as</span>
        <strong>{dashboard.adminProfile?.email ?? dashboard.profileEmail}</strong>
      </div>
      <label>
        <span>Admin email</span>
        <input value={dashboard.profileEmail} onChange={(event) => dashboard.setProfileEmail(event.target.value)} type="email" autoComplete="username" />
      </label>
      <label>
        <span>Current password</span>
        <input value={dashboard.profileCurrentPassword} onChange={(event) => dashboard.setProfileCurrentPassword(event.target.value)} type="password" autoComplete="current-password" />
      </label>
      <div className="form-grid">
        <label>
          <span>New password</span>
          <input value={dashboard.profileNewPassword} onChange={(event) => dashboard.setProfileNewPassword(event.target.value)} type="password" autoComplete="new-password" placeholder="Leave blank to keep" />
        </label>
        <label>
          <span>Confirm new password</span>
          <input value={dashboard.profileConfirmPassword} onChange={(event) => dashboard.setProfileConfirmPassword(event.target.value)} type="password" autoComplete="new-password" />
        </label>
      </div>
      <button type="submit" disabled={dashboard.isUpdatingAdminProfile}>
        {dashboard.isUpdatingAdminProfile ? "Saving" : "Save Admin Login"}
      </button>
    </form>
  );
}

export function RoomsTable({ dashboard }) {
  if (!dashboard.rooms.length) return <EmptyState>No active rooms reported by monitoring.</EmptyState>;

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Room</th>
            <th>Type</th>
            <th>Participants</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {dashboard.rooms.map((room) => (
            <tr key={room.id || room.roomId || room.room_id}>
              <td>{room.name || room.id || room.roomId || room.room_id}</td>
              <td>{room.roomType || room.room_type || "rtc"}</td>
              <td>{room.participants || room.participantCount || room.participant_count || 0}</td>
              <td><StatusPill status={room.status || "active"} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ReportCards({ dashboard }) {
  const reports = [
    ["Monthly Revenue", formatMoney(dashboard.summary.estimatedRevenue), "Finance", dashboard.summary.estimatedRevenue > 0 ? "Ready" : "Waiting for billable usage"],
    ["Minute Usage", `${formatCompact(dashboard.summary.usedMinutes)} min`, "RTC Usage", dashboard.summary.usedMinutes > 0 ? "Ready" : "No usage yet"],
    ["Developer Accounts", dashboard.summary.companyCount, "Accounts", dashboard.summary.companyCount > 0 ? "Ready" : "No developers"],
    ["Security Actions", dashboard.summary.disabledCompanyCount, "Control", dashboard.summary.disabledCompanyCount > 0 ? "Review" : "Clear"],
  ];

  return (
    <div className="report-grid">
      {reports.map(([name, value, type, status]) => (
        <article className="report-card" key={name}>
          <span>{type}</span>
          <strong>{name}</strong>
          <b>{value}</b>
          <small>{status}</small>
        </article>
      ))}
    </div>
  );
}

function PackagePreview({ billingPackage }) {
  if (!billingPackage) return null;

  return (
    <div className="package-preview">
      <div>
        <strong>{billingPackage.name}</strong>
        <span>{billingPackage.description}</span>
      </div>
      <dl>
        <div><dt>Included</dt><dd>{formatMinutes(billingPackage.includedMinutes ?? billingPackage.included_minutes ?? 0)}</dd></div>
        <div><dt>Rate</dt><dd>{formatMoney(billingPackage.ratePerMinute ?? billingPackage.rate_per_minute ?? 0, billingPackage.currency || "USD")}/min</dd></div>
      </dl>
    </div>
  );
}

function CopyCode({ label, value, copyKey, dashboard }) {
  const copied = dashboard.copiedKey === copyKey;

  return (
    <div className="copy-code">
      <span>{label}</span>
      <code>{value || "Unavailable"}</code>
      <button type="button" className={copied ? "copied-button" : ""} onClick={() => dashboard.copyValue(value, label, copyKey)} disabled={!value}>
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

function CopyInline({ value, label, copyKey, copiedKey, onCopy, masked = false }) {
  const display = masked && value ? `${value.slice(0, 8)}...${value.slice(-4)}` : value || "Unavailable";

  return (
    <span className="copy-inline">
      <code>{display}</code>
      <button type="button" onClick={() => onCopy(value, label, copyKey)} disabled={!value}>
        {copiedKey === copyKey ? "Copied" : "Copy"}
      </button>
    </span>
  );
}

function UserCell({ title, subtitle }) {
  return (
    <span className="user-cell">
      <b>{String(title || "RT").slice(0, 2).toUpperCase()}</b>
      <span>
        <strong>{title}</strong>
        <small>{subtitle}</small>
      </span>
    </span>
  );
}
