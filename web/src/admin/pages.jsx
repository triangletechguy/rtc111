import {
  AddMinutesForm,
  AdminProfileForm,
  ApiKeysTable,
  CompanyControl,
  CompanyTable,
  CreateProjectForm,
  CreatedCredentials,
  DeveloperCredentials,
  EmptyState,
  MetricCard,
  PackageCards,
  PackageForm,
  Panel,
  ProjectTable,
  ReportCards,
  RoomsTable,
  SdkDownloadList,
  SessionMix,
  SummaryGrid,
  UsageChart,
} from "./components.jsx";
import {
  formatCompact,
  formatMinutes,
  formatMoney,
  getAppCount,
  getAvailableMinutes,
  getBillableMinutes,
  getCompanyId,
  getCompanyName,
  getCompanyServiceStatus,
  getEstimatedAmount,
  getUsagePercent,
  getUsedMinutes,
} from "./utils.js";

export function DashboardPage({ route, dashboard }) {
  switch (route.id) {
    case "overview":
      return <OverviewPage dashboard={dashboard} />;
    case "developers":
      return <DevelopersPage dashboard={dashboard} />;
    case "createDeveloper":
      return <CreateProjectPage dashboard={dashboard} developerMode />;
    case "admins":
      return <AdminsPage dashboard={dashboard} />;
    case "createAdmin":
      return <CreateAdminPage />;
    case "projects":
      return <ProjectsPage dashboard={dashboard} />;
    case "createProject":
      return <CreateProjectPage dashboard={dashboard} />;
    case "packages":
      return <PackagesPage dashboard={dashboard} />;
    case "sdk":
      return <SdkPage dashboard={dashboard} />;
    case "apiKeys":
      return <ApiKeysPage dashboard={dashboard} />;
    case "billing":
      return <BillingPage dashboard={dashboard} />;
    case "wallet":
      return <WalletPage dashboard={dashboard} />;
    case "monitoring":
      return <MonitoringPage dashboard={dashboard} />;
    case "servers":
      return <ServersPage dashboard={dashboard} />;
    case "reports":
      return <ReportsPage dashboard={dashboard} />;
    case "security":
      return <SecurityPage dashboard={dashboard} />;
    case "settings":
      return <SettingsPage dashboard={dashboard} />;
    case "support":
      return <SupportPage dashboard={dashboard} />;
    default:
      return <OverviewPage dashboard={dashboard} />;
  }
}

function OverviewPage({ dashboard }) {
  return (
    <>
      <SummaryGrid dashboard={dashboard} />
      <section className="overview-grid">
        <Panel title="Minute Usage Trend" action={<span className="pill">Voice + Video</span>} className="wide-panel">
          <UsageChart companies={dashboard.billingCompanies} packages={dashboard.billingPackages} />
        </Panel>
        <Panel title="Session Mix" action={<span className="pill">Live</span>}>
          <SessionMix summary={dashboard.summary} />
        </Panel>
        <Panel title="Create RTC App" action={<span className="pill">Backend</span>}>
          <CreateProjectForm dashboard={dashboard} />
        </Panel>
        <Panel title="Minute Control" action={<span className="pill">Wallet</span>}>
          <CompanyControl dashboard={dashboard} />
        </Panel>
      </section>
      <Panel title="Developers & Companies">
        <CompanyTable dashboard={dashboard} />
      </Panel>
    </>
  );
}

function DevelopersPage({ dashboard }) {
  return (
    <>
      <section className="summary-grid compact">
        <MetricCard icon="DV" label="Developers" value={dashboard.summary.companyCount} note={`${dashboard.summary.activeCompanyCount} active`} />
        <MetricCard icon="OFF" label="Disabled" value={dashboard.summary.disabledCompanyCount} note="Blocked by admin" danger />
        <MetricCard icon="MIN" label="Used Minutes" value={formatCompact(dashboard.summary.usedMinutes)} note="Across developers" />
        <MetricCard icon="APP" label="Apps" value={dashboard.summary.appCount} note="Owned projects" />
      </section>
      <Panel title="Developer Conditions">
        <CompanyTable dashboard={dashboard} action="Select" />
      </Panel>
      <section className="two-column">
        <Panel title="Selected Developer Controls">
          <CompanyControl dashboard={dashboard} />
        </Panel>
        <Panel title="Wallet Top-up">
          <AddMinutesForm dashboard={dashboard} />
        </Panel>
      </section>
    </>
  );
}

function CreateProjectPage({ dashboard, developerMode = false }) {
  return (
    <section className="two-column">
      <Panel title={developerMode ? "Create Developer Workspace" : "Create RTC Project"}>
        <CreateProjectForm dashboard={dashboard} developerMode={developerMode} />
      </Panel>
      <Panel title="Credentials After Create">
        <CreatedCredentials dashboard={dashboard} />
      </Panel>
      <Panel title="Project Creation Conditions" className="wide-panel">
        <div className="condition-grid">
          <ConditionCard title="Existing company" active={Boolean(dashboard.selectedCompany)} description="New project inherits the company wallet, package and service status." />
          <ConditionCard title="New company" active={!dashboard.selectedCompany} description="Backend creates the company record, default wallet condition and app credential set." />
          <ConditionCard title="Token verification" active={dashboard.credentialCheck?.status === "verified"} description="The app key is checked by issuing a real RTC token after creation." />
        </div>
      </Panel>
    </section>
  );
}

function AdminsPage({ dashboard }) {
  return (
    <section className="two-column">
      <Panel title="Current Super Admin">
        <div className="admin-profile-summary tall">
          <span>Signed in admin</span>
          <strong>{dashboard.adminProfile?.email || "admin"}</strong>
          <small>Session token is stored locally and verified against `/admin/profile`.</small>
        </div>
      </Panel>
      <Panel title="Admin Access Conditions">
        <div className="condition-grid single">
          <ConditionCard title="Session verified" active={dashboard.isAdminAuthenticated} description="Dashboard data is loaded only after session validation." />
          <ConditionCard title="Profile editable" active={Boolean(dashboard.adminProfile)} description="Email and password updates go through the backend profile endpoint." />
        </div>
      </Panel>
    </section>
  );
}

function CreateAdminPage() {
  return (
    <section className="card card-pad">
      <div className="form-grid">
        <label className="field">
          <span>Admin Name</span>
          <input className="input" type="text" placeholder="Full name" />
        </label>
        <label className="field">
          <span>Email Address</span>
          <input className="input" type="email" placeholder="admin@rtccloud.com" />
        </label>
        <label className="field">
          <span>Password</span>
          <input className="input" type="password" placeholder="Temporary password" />
        </label>
        <label className="field">
          <span>Phone</span>
          <input className="input" type="text" placeholder="+880..." />
        </label>
        <label className="field">
          <span>Department</span>
          <select className="select" defaultValue="Founder Office">
            <option>Founder Office</option>
            <option>Support</option>
            <option>Finance</option>
            <option>Technical</option>
            <option>Compliance</option>
          </select>
        </label>
        <label className="field">
          <span>Role</span>
          <select className="select" defaultValue="Owner">
            <option>Owner</option>
            <option>Super Admin</option>
            <option>Billing Admin</option>
            <option>Support Manager</option>
            <option>Read Only</option>
          </select>
        </label>
        <div className="field">
          <span>2FA Required</span>
          <div className="toggle-row">
            <span>Force two-factor authentication</span>
            <label className="switch" aria-label="Force two-factor authentication">
              <input type="checkbox" defaultChecked />
              <span className="slider" />
            </label>
          </div>
        </div>
        <div className="field">
          <span>IP Whitelist</span>
          <div className="toggle-row">
            <span>Require trusted IP login</span>
            <label className="switch" aria-label="Require trusted IP login">
              <input type="checkbox" defaultChecked />
              <span className="slider" />
            </label>
          </div>
        </div>
        <label className="field full">
          <span>Permissions</span>
          <textarea className="textarea" placeholder="developers.create, billing.manage, settings.update, servers.view" />
        </label>
      </div>
      <div className="top-actions form-actions">
        <button className="btn btn-soft" type="button">Save Draft</button>
        <button className="btn btn-primary" type="button">Save & Activate</button>
      </div>
    </section>
  );
}

function ProjectsPage({ dashboard }) {
  return (
    <>
      <section className="summary-grid compact">
        <MetricCard icon="RT" label="Projects" value={dashboard.summary.appCount} note={`${dashboard.summary.activeAppCount} active`} />
        <MetricCard icon="KEY" label="API Keys" value={dashboard.summary.activeApiKeys} note="Active credentials" />
        <MetricCard icon="CO" label="Companies" value={dashboard.summary.companyCount} note="Owning apps" />
        <MetricCard icon="SDK" label="SDK Ready" value={dashboard.summary.sdkAvailable} note="Download channels" />
      </section>
      <Panel title="RTC Projects">
        <ProjectTable dashboard={dashboard} />
      </Panel>
      <section className="two-column">
        <Panel title="Developer Credential Panel">
          <DeveloperCredentials dashboard={dashboard} />
        </Panel>
        <Panel title="SDK Downloads">
          <SdkDownloadList dashboard={dashboard} compact />
        </Panel>
      </section>
    </>
  );
}

function PackagesPage({ dashboard }) {
  return (
    <>
      <PackageCards dashboard={dashboard} />
      <section className="two-column">
        <Panel title={dashboard.editingPackageId ? "Edit Package" : "Create Package"}>
          <PackageForm dashboard={dashboard} />
        </Panel>
        <Panel title="Package Assignment Conditions">
          <div className="condition-list">
            {dashboard.billingCompanies.map((company) => (
              <div className="condition-row" key={getCompanyId(company)}>
                <span>{getCompanyName(company)}</span>
                <strong>{formatMinutes(getAvailableMinutes(company, dashboard.billingPackages))} min available</strong>
                <small>{getUsagePercent(company, dashboard.billingPackages)}% used</small>
              </div>
            ))}
            {!dashboard.billingCompanies.length ? <EmptyState>No companies assigned yet.</EmptyState> : null}
          </div>
        </Panel>
      </section>
    </>
  );
}

function SdkPage({ dashboard }) {
  return (
    <section className="two-column">
      <Panel title="SDK Downloads">
        <SdkDownloadList dashboard={dashboard} allowUpload />
      </Panel>
      <Panel title="Developer ENV Values">
        <DeveloperCredentials dashboard={dashboard} />
      </Panel>
      <Panel title="Integration Checklist" className="wide-panel">
        <div className="checklist">
          <span>Download the target platform SDK.</span>
          <span>Create or select an RTC project.</span>
          <span>Copy App ID and App Key from the developer panel.</span>
          <span>Use the backend token endpoint before joining rooms.</span>
        </div>
      </Panel>
    </section>
  );
}

function ApiKeysPage({ dashboard }) {
  return (
    <>
      <section className="summary-grid compact">
        <MetricCard icon="KEY" label="Active Keys" value={dashboard.summary.activeApiKeys} note="Scoped by app" />
        <MetricCard icon="APP" label="Projects" value={dashboard.summary.appCount} note="Credential owners" />
        <MetricCard icon="TK" label="Issued Tokens" value={dashboard.summary.issuedTokens} note={`${dashboard.summary.activeTokens} active`} />
        <MetricCard icon="OFF" label="Disabled" value={dashboard.summary.disabledCompanyCount} note="Cannot issue tokens" danger />
      </section>
      <Panel title="API Keys & Tokens">
        <ApiKeysTable dashboard={dashboard} />
      </Panel>
    </>
  );
}

function BillingPage({ dashboard }) {
  return (
    <>
      <section className="summary-grid compact">
        <MetricCard icon="$" label="Estimated Revenue" value={formatMoney(dashboard.summary.estimatedRevenue)} note="Current backend state" />
        <MetricCard icon="MN" label="Billable Minutes" value={formatMinutes(dashboard.summary.billableMinutes)} note="Over included package minutes" />
        <MetricCard icon="PK" label="Packages" value={dashboard.billingPackages.length} note="Billing plans" />
        <MetricCard icon="OFF" label="Suspended" value={dashboard.summary.disabledCompanyCount} note="Low balance or admin block" danger />
      </section>
      <Panel title="Billing Rows">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Company</th>
                <th>Apps</th>
                <th>Used</th>
                <th>Billable</th>
                <th>Estimate</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {dashboard.billingCompanies.map((company) => (
                <tr key={getCompanyId(company)}>
                  <td>{getCompanyName(company)}</td>
                  <td>{getAppCount(company)}</td>
                  <td>{formatMinutes(getUsedMinutes(company))} min</td>
                  <td>{formatMinutes(getBillableMinutes(company))} min</td>
                  <td>{formatMoney(getEstimatedAmount(company))}</td>
                  <td>{getCompanyServiceStatus(company)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!dashboard.billingCompanies.length ? <EmptyState>No billing rows yet.</EmptyState> : null}
        </div>
      </Panel>
    </>
  );
}

function WalletPage({ dashboard }) {
  return (
    <section className="two-column">
      <Panel title="Wallet Top-up">
        <AddMinutesForm dashboard={dashboard} />
      </Panel>
      <Panel title="Company Service Control">
        <CompanyControl dashboard={dashboard} />
      </Panel>
      <Panel title="Wallet Conditions" className="wide-panel">
        <CompanyTable dashboard={dashboard} action="Select" />
      </Panel>
    </section>
  );
}

function MonitoringPage({ dashboard }) {
  return (
    <>
      <section className="summary-grid compact">
        <MetricCard icon="ON" label="Active Sessions" value={dashboard.summary.activeSessions} note="Current load" />
        <MetricCard icon="US" label="Participants" value={dashboard.summary.connectedParticipants} note="Connected users" />
        <MetricCard icon="RM" label="Rooms" value={dashboard.summary.roomCount} note="Known rooms" />
        <MetricCard icon="TK" label="Tokens" value={dashboard.summary.issuedTokens} note={`${dashboard.summary.activeTokens} active`} />
      </section>
      <section className="two-column">
        <Panel title="Live Rooms">
          <RoomsTable dashboard={dashboard} />
        </Panel>
        <Panel title="Session Mix">
          <SessionMix summary={dashboard.summary} />
        </Panel>
      </section>
    </>
  );
}

function ServersPage({ dashboard }) {
  return (
    <section className="two-column">
      <Panel title="Backend Health">
        <div className="server-health">
          <strong>OK</strong>
          <span>{dashboard.health ? "Health endpoint responded." : "Waiting for health response."}</span>
          <small>{dashboard.summary.activeSessions} active sessions, {dashboard.summary.roomCount} rooms</small>
        </div>
      </Panel>
      <Panel title="Server Conditions">
        <div className="condition-grid single">
          <ConditionCard title="Token service" active description={`${dashboard.summary.issuedTokens} issued tokens reported.`} />
          <ConditionCard title="SDK downloads" active={dashboard.summary.sdkAvailable > 0} description={`${dashboard.summary.sdkAvailable} SDK download endpoints available.`} />
          <ConditionCard title="RTC rooms" active={dashboard.summary.roomCount > 0} description={dashboard.summary.roomCount > 0 ? "Rooms are currently tracked." : "No active rooms at this moment."} />
        </div>
      </Panel>
    </section>
  );
}

function ReportsPage({ dashboard }) {
  return (
    <>
      <ReportCards dashboard={dashboard} />
      <Panel title="Report Data Conditions">
        <div className="checklist">
          <span>Revenue reports become meaningful when billable minutes are greater than zero.</span>
          <span>Usage reports use current company minute records from the backend store.</span>
          <span>Security reports flag disabled companies and token activity.</span>
        </div>
      </Panel>
    </>
  );
}

function SecurityPage({ dashboard }) {
  return (
    <section className="two-column">
      <Panel title="Security Summary">
        <div className="condition-grid single">
          <ConditionCard title="Admin session" active={dashboard.isAdminAuthenticated} description="Authenticated route access is required before admin data loads." />
          <ConditionCard title="Disabled service" active={dashboard.summary.disabledCompanyCount > 0} description={`${dashboard.summary.disabledCompanyCount} companies currently blocked.`} />
          <ConditionCard title="API credentials" active={dashboard.summary.activeApiKeys > 0} description={`${dashboard.summary.activeApiKeys} active app credentials found.`} />
        </div>
      </Panel>
      <Panel title="API Key Audit">
        <ApiKeysTable dashboard={dashboard} />
      </Panel>
    </section>
  );
}

function SettingsPage({ dashboard }) {
  return (
    <section className="two-column">
      <Panel title="Admin Login">
        <AdminProfileForm dashboard={dashboard} />
      </Panel>
      <Panel title="Runtime Settings">
        <div className="condition-list">
          <div className="condition-row">
            <span>Frontend route mode</span>
            <strong>Component SPA</strong>
            <small>Clean `/admin/...` URLs</small>
          </div>
          <div className="condition-row">
            <span>Backend source</span>
            <strong>{window.location.origin}</strong>
            <small>Same-origin API calls</small>
          </div>
        </div>
      </Panel>
    </section>
  );
}

function SupportPage({ dashboard }) {
  const lowBalance = dashboard.billingCompanies.filter((company) => getAvailableMinutes(company, dashboard.billingPackages) < 1000);
  const disabled = dashboard.billingCompanies.filter((company) => getCompanyServiceStatus(company) === "disabled");

  return (
    <section className="two-column">
      <Panel title="Support Queue">
        <div className="condition-list">
          <SupportRow label="Low balance" items={lowBalance} empty="No low-balance companies." />
          <SupportRow label="Disabled service" items={disabled} empty="No disabled service cases." />
          <SupportRow label="SDK readiness" items={dashboard.sdkDownloads.filter((download) => download.available === false)} empty="All configured SDK downloads are available." />
        </div>
      </Panel>
      <Panel title="Support Context">
        <div className="checklist">
          <span>Low balance appears when available minutes drop below 1,000.</span>
          <span>Disabled service appears when an admin blocks company token/client access.</span>
          <span>SDK readiness follows file availability from `/sdk-downloads`.</span>
        </div>
      </Panel>
    </section>
  );
}

function SupportRow({ label, items, empty }) {
  return (
    <div className="condition-row">
      <span>{label}</span>
      <strong>{items.length ? `${items.length} needs review` : empty}</strong>
      <small>{items.slice(0, 3).map((item) => getCompanyName(item) === "Untitled company" ? item.label || item.id : getCompanyName(item)).join(", ")}</small>
    </div>
  );
}

function ConditionCard({ title, description, active }) {
  return (
    <article className={`condition-card ${active ? "active" : ""}`}>
      <span>{active ? "Active" : "Inactive"}</span>
      <strong>{title}</strong>
      <p>{description}</p>
    </article>
  );
}
