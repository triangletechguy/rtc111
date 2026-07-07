import { useEffect, useRef, useState } from "react";
import { ADMIN_EMAIL_STORAGE_KEY, DEFAULT_ADMIN_EMAIL } from "./constants.js";
import {
  adminMetrics,
  adminRows,
  apiMetrics,
  billingMetrics,
  billingRows,
  compactMetrics,
  emptyDeveloperForm,
  monitoringMetrics,
  monitoringRows,
  overviewMetrics,
  reportMetrics,
  reportRows,
  sdkCards,
  sdkReleases,
  securityMetrics,
  securityRows,
  serverMetrics,
  serverRows,
  settingsMenu,
  supportGroups,
  usageTrendLabels,
  usageTrendSeries,
  walletMetrics,
  walletRows,
} from "./staticTemplateData.js";
import {
  formatShortDate,
  formatMoney,
  getDashboardRecordValues,
  getDashboardRecordsByType,
  getPackageFormErrors,
  getStoredApiPublicKey,
  hasDraftContent,
  maskApiPublicKey,
  pickDashboardValue,
  validateAdminEditor,
  validateDeveloperAccount,
  validateDeveloperEditor,
  validateProjectEditor,
} from "./staticTemplateUtils.js";

const projectRegionOptions = ["Singapore", "Mumbai", "Dhaka", "Dubai", "global"];
const projectBackupRegionOptions = ["Auto", ...projectRegionOptions];
const projectPlatformOptions = [
  { value: "android, ios, web", label: "Android, iOS, Web" },
  { value: "android", label: "Android" },
  { value: "ios", label: "iOS" },
  { value: "web", label: "Web" },
  { value: "android, ios", label: "Android, iOS" },
  { value: "web, electron", label: "Web, Electron" },
  { value: "windows", label: "Windows" },
  { value: "unity", label: "Unity" },
];
const projectServiceOptions = [
  { value: "voice, video, chat", label: "Voice, Video, Chat" },
  { value: "voice, chat", label: "Voice, Chat" },
  { value: "video, recording", label: "Video, Recording" },
  { value: "voice, screen_share", label: "Voice, Screen Share" },
  { value: "live_streaming, chat", label: "Live Streaming, Chat" },
  { value: "voice, video, screen_share, recording, live_streaming, chat", label: "Voice, Video, Screen Share, Recording, Live Streaming, Chat" },
];

function normalizeOption(option) {
  if (typeof option === "object" && option !== null) {
    return {
      value: String(option.value),
      label: String(option.label || option.value),
    };
  }

  return {
    value: String(option),
    label: String(option),
  };
}

function addCurrentOption(options, currentValue) {
  const normalizedOptions = options.map(normalizeOption);
  const value = String(currentValue || "").trim();

  if (!value || normalizedOptions.some((option) => option.value === value)) {
    return normalizedOptions;
  }

  return [{ value, label: value }, ...normalizedOptions];
}

function getProjectPackageLabel(plan) {
  if (plan.id === "professional") return "Professional";
  return plan.badge || plan.id;
}

export function RouteContent({
  routeId,
  developerRows,
  developerDraft,
  developerEditorValues,
  existingDeveloperEmails,
  managementDeveloperRows,
  adminRows,
  projectRows,
  dashboardRecords,
  backendApiKeys,
  copiedValue,
  packageForm,
  packagePlans,
  selectedPackageId,
  selectedAdmin,
  selectedDeveloper,
  selectedProject,
  adminEditorValues,
  projectEditorValues,
  onAdminClose,
  onAdminEdit,
  onAdminEditorChange,
  onAdminSave,
  onDeveloperCreate,
  onDeveloperDraft,
  onDeveloperEditorChange,
  onDeveloperClose,
  onDeveloperEdit,
  onDeveloperSave,
  onNotify,
  onPackageDraft,
  onPackageEdit,
  onPackageFormChange,
  onPackageSave,
  onProjectClose,
  onProjectDelete,
  onProjectEditorChange,
  onProjectOpen,
  onProjectSave,
}) {
  switch (routeId) {
    case "developers":
      return (
        <>
          <MetricGrid metrics={compactMetrics.developers} compact className="four" />
          <DeveloperListCard />
          {selectedDeveloper ? (
            <DeveloperEditorPanel
              developer={selectedDeveloper}
              values={developerEditorValues}
              onChange={onDeveloperEditorChange}
              onClose={onDeveloperClose}
              onNotify={onNotify}
              onSave={onDeveloperSave}
            />
          ) : null}
          <DeveloperManagementTable rows={managementDeveloperRows} selectedDeveloper={selectedDeveloper} onEdit={onDeveloperEdit} />
        </>
      );
    case "projects":
      return (
        <>
          <MetricGrid metrics={compactMetrics.projects} compact className="four" />
          {selectedProject ? (
            <ProjectEditorPanel
              project={selectedProject}
              values={projectEditorValues}
              developerRows={managementDeveloperRows}
              packagePlans={packagePlans}
              onChange={onProjectEditorChange}
              onClose={onProjectClose}
              onDelete={() => onProjectDelete(selectedProject)}
              onNotify={onNotify}
              onSave={onProjectSave}
            />
          ) : null}
          <ProjectTable rows={projectRows} selectedProject={selectedProject} onOpen={onProjectOpen} />
        </>
      );
    case "createDeveloper":
      return (
        <Panel title="Developer Account Details" className="html-form-panel">
          <DeveloperAccountForm
            draft={developerDraft}
            existingEmails={existingDeveloperEmails}
            onCreate={onDeveloperCreate}
            onNotify={onNotify}
            onSaveDraft={onDeveloperDraft}
          />
        </Panel>
      );
    case "createProject":
      return (
        <Panel title="Project Details" className="html-form-panel">
          <ProjectForm developerRows={managementDeveloperRows} />
        </Panel>
      );
    case "admins":
      return (
        <>
          <MetricGrid metrics={adminMetrics} compact className="four" />
          {selectedAdmin ? (
            <AdminEditorPanel
              admin={selectedAdmin}
              values={adminEditorValues}
              onChange={onAdminEditorChange}
              onClose={onAdminClose}
              onNotify={onNotify}
              onSave={onAdminSave}
            />
          ) : null}
          <AdminAccountsTable rows={adminRows} selectedAdmin={selectedAdmin} onManage={onAdminEdit} />
        </>
      );
    case "createAdmin":
      return (
        <Panel title="Super Admin Account Details" className="html-form-panel">
          <SuperAdminForm />
        </Panel>
      );
    case "security":
      return <SecurityPage records={dashboardRecords} />;
    case "settings":
      return <SettingsPage records={dashboardRecords} />;
    case "packages":
      return (
        <>
          <PackageCards plans={packagePlans} selectedPackageId={selectedPackageId} onEdit={onPackageEdit} />
          <Panel title="Package Details" className="html-form-panel">
            <PackageForm form={packageForm} onChange={onPackageFormChange} onSaveDraft={onPackageDraft} onSubmit={onPackageSave} />
          </Panel>
        </>
      );
    case "sdk":
      return (
        <>
          <SdkDownloads />
          <SdkReleaseTable />
        </>
      );
    case "apiKeys":
      return <ApiKeysPage records={dashboardRecords} backendApiKeys={backendApiKeys} copiedValue={copiedValue} projectRows={projectRows} />;
    case "billing":
      return (
        <>
          <MetricGrid metrics={billingMetrics} compact className="four" />
          <section className="html-dashboard-grid html-billing-layout">
            <Panel title="Revenue Overview" action="2026"><RevenueOverview /></Panel>
            <Panel title="Billing Rules"><BillingRules /></Panel>
          </section>
          <BillingPage onNotify={onNotify} />
        </>
      );
    case "wallet":
      return <WalletPage records={dashboardRecords} />;
    case "monitoring":
      return (
        <>
          <MetricGrid metrics={monitoringMetrics} compact className="four" />
          <section className="html-dashboard-grid html-monitoring-layout">
            <Panel title="Real-time Minute Graph" action="Live RTC"><UsageTrend /></Panel>
            <Panel title="Session Type" action="Today"><SessionMix /></Panel>
          </section>
          <MonitoringTable />
        </>
      );
    case "servers":
      return <ServersPage records={dashboardRecords} onNotify={onNotify} />;
    case "reports":
      return (
        <>
          <MetricGrid metrics={reportMetrics} compact className="four" />
          <ReportsPage onNotify={onNotify} />
        </>
      );
    case "support":
      return <SupportPage records={dashboardRecords} />;
    default:
      return <OverviewContent developerRows={developerRows} onDeveloperView={onDeveloperEdit} />;
  }
}

function OverviewContent({ developerRows, onDeveloperView }) {
  return (
    <>
      <MetricGrid metrics={overviewMetrics} />
      <section className="html-dashboard-grid">
        <Panel title="Minute Usage Trend" action="Voice + Video"><UsageTrend /></Panel>
        <Panel title="Session Mix" action="Live"><SessionMix /></Panel>
      </section>
      <Panel title="Developers & Companies">
        <DeveloperTable rows={developerRows} onView={onDeveloperView} />
      </Panel>
    </>
  );
}

function MetricGrid({ metrics, compact = false, className = "" }) {
  return (
    <section className={`html-metrics ${compact ? "compact" : ""} ${className}`} aria-label="Dashboard metrics">
      {metrics.map((metric) => (
        <article className="html-metric-card" key={`${metric.label}-${metric.value}`}>
          <span className="html-metric-icon">{metric.icon}</span>
          <small>{metric.label}</small>
          <strong>{metric.value}</strong>
          <em className={metric.danger ? "down" : ""}>{metric.note}</em>
        </article>
      ))}
    </section>
  );
}

function Panel({ title, action, wide = false, className = "", children }) {
  return (
    <section className={`html-panel ${wide ? "wide" : ""} ${className}`}>
      <header>
        <h2>{title}</h2>
        {typeof action === "string" ? <span>{action}</span> : action}
      </header>
      <div className="html-panel-body">{children}</div>
    </section>
  );
}

function UsageTrend() {
  const chart = buildUsageTrendChart();

  return (
    <div className="html-chart">
      <div className="html-legend">
        <span><b className="purple" /> Voice Minutes</span>
        <span><b className="cyan" /> Video Minutes</span>
      </div>
      <svg viewBox="0 0 1920 760" role="img" aria-label="Minute usage trend chart">
        <defs>
          <linearGradient id="usageVoiceFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#6c63ff" stopOpacity="0.36" />
            <stop offset="100%" stopColor="#6c63ff" stopOpacity="0.16" />
          </linearGradient>
          <linearGradient id="usageVideoFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#66d5f0" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#66d5f0" stopOpacity="0.16" />
          </linearGradient>
        </defs>
        <g className="grid">
          {chart.yTicks.slice(0, -1).map((tick) => <line x1={chart.plot.left} x2={chart.plot.right} y1={tick.y} y2={tick.y} key={tick.label} />)}
        </g>
        <g className="axis">
          {chart.yTicks.map((tick) => <text x="32" y={tick.y + 10} key={tick.label}>{tick.label}</text>)}
          {chart.points.voice.map((point, index) => <text x={point.x - 6} y="718" key={usageTrendLabels[index]}>{usageTrendLabels[index]}</text>)}
        </g>
        <path className="area voice" d={chart.area.voice} />
        <path className="area video" d={chart.area.video} />
        <path className="line voice" d={chart.path.voice} />
        <path className="line video" d={chart.path.video} />
        {chart.points.voice.map((point) => <circle className="dot voice" cx={point.x} cy={point.y} r="13" key={`voice-${point.x}`} />)}
        {chart.points.video.map((point) => <circle className="dot video" cx={point.x} cy={point.y} r="13" key={`video-${point.x}`} />)}
      </svg>
    </div>
  );
}

function buildUsageTrendChart() {
  const plot = { left: 190, right: 1810, top: 230, bottom: 640 };
  const yMin = 10000;
  const yMax = 35000;
  const step = (plot.right - plot.left) / (usageTrendLabels.length - 1);
  const toY = (value) => plot.bottom - ((value - yMin) / (yMax - yMin)) * (plot.bottom - plot.top);
  const toPoints = (values) => values.map((value, index) => ({ x: plot.left + step * index, y: toY(value) }));
  const voice = toPoints(usageTrendSeries.voice);
  const video = toPoints(usageTrendSeries.video);

  return {
    plot,
    points: { voice, video },
    path: { voice: smoothSvgPath(voice), video: smoothSvgPath(video) },
    area: { voice: areaSvgPath(voice, plot.bottom), video: areaSvgPath(video, plot.bottom) },
    yTicks: [35000, 30000, 25000, 20000, 15000, 10000].map((value) => ({
      label: value.toLocaleString("en-US"),
      y: toY(value),
    })),
  };
}

function smoothSvgPath(points) {
  if (points.length < 2) return "";
  const smoothing = 0.18;

  return points.reduce((path, point, index) => {
    if (index === 0) return `M${point.x} ${point.y}`;

    const previous = points[index - 1];
    const next = points[index + 1] || point;
    const previousPrevious = points[index - 2] || previous;
    const controlOneX = previous.x + (point.x - previousPrevious.x) * smoothing;
    const controlOneY = previous.y + (point.y - previousPrevious.y) * smoothing;
    const controlTwoX = point.x - (next.x - previous.x) * smoothing;
    const controlTwoY = point.y - (next.y - previous.y) * smoothing;

    return `${path} C${controlOneX} ${controlOneY} ${controlTwoX} ${controlTwoY} ${point.x} ${point.y}`;
  }, "");
}

function areaSvgPath(points, baseline) {
  const first = points[0];
  const last = points[points.length - 1];
  return `${smoothSvgPath(points)} L${last.x} ${baseline} L${first.x} ${baseline} Z`;
}

function SessionMix() {
  return (
    <div className="html-session">
      <div className="html-donut" aria-label="Session mix chart" />
      <div className="html-session-legend">
        <span><b className="video" /> Video</span>
        <span><b className="voice" /> Voice</span>
        <span><b className="live" /> Live</span>
        <span><b className="recording" /> Recording</span>
      </div>
    </div>
  );
}

function RevenueOverview() {
  const months = [
    { month: "Jan", revenue: 34, recharge: 20 },
    { month: "Feb", revenue: 40, recharge: 24 },
    { month: "Mar", revenue: 48, recharge: 27 },
    { month: "Apr", revenue: 58, recharge: 36 },
    { month: "May", revenue: 70, recharge: 42 },
    { month: "Jun", revenue: 84, recharge: 48 },
    { month: "Jul", revenue: 96, recharge: 62 },
  ];

  return (
    <div className="html-revenue-chart" aria-label="Revenue overview chart">
      <div className="html-chart-legend">
        <span><b className="revenue" /> Revenue</span>
        <span><b className="recharge" /> Recharge</span>
      </div>
      <div className="html-bar-chart">
        <div className="html-bar-axis">
          {["60,000", "50,000", "40,000", "30,000", "20,000", "10,000", "0"].map((label) => <span key={label}>{label}</span>)}
        </div>
        <div className="html-bar-plot">
          {months.map((item) => (
            <div className="html-bar-group" key={item.month}>
              <span className="html-bar revenue" style={{ height: `${item.revenue}%` }} />
              <span className="html-bar recharge" style={{ height: `${item.recharge}%` }} />
              <small>{item.month}</small>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function BillingRules() {
  const rules = [
    ["1", "Deduct per minute", "Voice/video/recording have separate rate."],
    ["2", "Low balance alert", "Email/SMS before auto suspend."],
    ["3", "Auto invoice", "Generate PDF invoice after recharge."],
  ];

  return (
    <div className="html-rule-list">
      {rules.map(([number, title, text]) => (
        <div className="html-rule-item" key={number}>
          <b>{number}</b>
          <span><strong>{title}</strong><small>{text}</small></span>
        </div>
      ))}
    </div>
  );
}

function BillingPage({ onNotify }) {
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [approvedInvoices, setApprovedInvoices] = useState(new Set());
  const rows = billingRows.map((row) => {
    if (!approvedInvoices.has(row.invoice)) return row;
    return { ...row, status: "Paid", action: "View" };
  });

  function viewInvoice(row) {
    setSelectedInvoice(row);
    onNotify?.(`${row.invoice} invoice opened.`, "info");
  }

  function approveInvoice(row) {
    const approvedRow = { ...row, status: "Paid", action: "View" };
    setApprovedInvoices((current) => new Set([...current, row.invoice]));
    setSelectedInvoice(approvedRow);
    onNotify?.(`${row.invoice} approved.`, "success");
  }

  return (
    <>
      {selectedInvoice ? (
        <InvoiceDetailPanel
          invoice={selectedInvoice}
          onApprove={() => approveInvoice(selectedInvoice)}
          onClose={() => setSelectedInvoice(null)}
        />
      ) : null}
      <BillingTable rows={rows} onApprove={approveInvoice} onView={viewInvoice} />
    </>
  );
}

function InvoiceDetailPanel({ invoice, onApprove, onClose }) {
  const isPending = invoice.status.toLowerCase() === "pending";

  return (
    <Panel title={`${invoice.invoice} Invoice Details`} className="html-form-panel html-action-detail-panel">
      <div className="html-detail-grid">
        <DetailItem label="Developer" value={invoice.developer} />
        <DetailItem label="Amount" value={invoice.amount} />
        <DetailItem label="Method" value={invoice.method} />
        <DetailItem label="VAT" value={invoice.vat} />
        <DetailItem label="Date" value={invoice.date} />
        <DetailItem label="Status" value={<Status status={invoice.status} />} />
        <DetailItem label="Invoice ID" value={invoice.invoice} />
        <DetailItem label="Settlement" value={isPending ? "Awaiting approval" : "Ready for records"} />
      </div>
      <div className="html-form-actions">
        <button type="button" onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          onClose();
        }}>Close</button>
        {isPending ? <button className="primary" type="button" onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          onApprove();
        }}>Approve</button> : null}
      </div>
    </Panel>
  );
}

function BillingTable({ rows = billingRows, onApprove, onView }) {
  return (
    <div className="html-table-wrap html-standalone-table html-wide-table">
      <table className="html-table">
        <thead>
          <tr>
            <th>Invoice</th>
            <th>Developer</th>
            <th>Amount</th>
            <th>Method</th>
            <th>VAT</th>
            <th>Status</th>
            <th>Date</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.invoice}>
              <td>{row.invoice}</td>
              <td>{row.developer}</td>
              <td>{row.amount}</td>
              <td>{row.method}</td>
              <td>{row.vat}</td>
              <td><Status status={row.status} /></td>
              <td>{row.date}</td>
              <td>
                <button
                  className="html-row-button"
                  type="button"
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    if (row.action === "Approve") {
                      onApprove?.(row);
                    } else {
                      onView?.(row);
                    }
                  }}
                >
                  {row.action}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function WalletPage({ records = [] }) {
  const savedRows = getDashboardRecordsByType(records, "wallet").map((record) => {
    const values = getDashboardRecordValues(record);
    const amount = Number(pickDashboardValue(values, ["Recharge Amount"], 0));
    const bonus = Number(pickDashboardValue(values, ["Bonus Amount"], 0));

    return {
      developer: pickDashboardValue(values, ["Developer"], "Developer"),
      wallet: formatMoney(amount, "USD"),
      reserved: "$0",
      bonus: formatMoney(bonus, "USD"),
      lastRecharge: formatShortDate(record.createdAt || record.created_at),
      threshold: "$100",
      status: "Enabled",
    };
  });

  return (
    <>
      <MetricGrid metrics={walletMetrics} compact className="four" />
      <WalletTable rows={[...savedRows, ...walletRows]} />
      <Panel title="Wallet Recharge" className="html-form-panel">
        <WalletRechargeForm />
      </Panel>
    </>
  );
}

function WalletTable({ rows = walletRows }) {
  return (
    <div className="html-table-wrap html-standalone-table html-wide-table">
      <table className="html-table">
        <thead>
          <tr>
            <th>Developer</th>
            <th>Wallet</th>
            <th>Reserved</th>
            <th>Bonus</th>
            <th>Last Recharge</th>
            <th>Threshold</th>
            <th>Auto Suspend</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={`${row.developer}-${row.lastRecharge}-${row.wallet}`}>
              <td>{row.developer}</td>
              <td>{row.wallet}</td>
              <td>{row.reserved}</td>
              <td>{row.bonus}</td>
              <td>{row.lastRecharge}</td>
              <td>{row.threshold}</td>
              <td><Status status={row.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function WalletRechargeForm() {
  return (
    <form className="html-form two html-large-form" data-form-id="wallet" noValidate onSubmit={(event) => event.preventDefault()}>
      <label><span>Developer</span><select defaultValue="Speedo Soft"><option>Speedo Soft</option><option>Biyebee Cloud</option><option>NLive</option></select></label>
      <label><span>Recharge Amount</span><input placeholder="500" /></label>
      <label><span>Payment Method</span><select defaultValue="Manual"><option>Manual</option><option>Stripe</option><option>Bkash</option><option>SSLCommerz</option></select></label>
      <label><span>Transaction ID</span><input placeholder="TRX-XXXXXXXX" /></label>
      <label><span>Bonus Amount</span><input placeholder="50" /></label>
      <label><span>Note</span><input placeholder="Manual recharge note" /></label>
      <div className="html-form-actions wide">
        <button type="button">Save Draft</button>
        <button className="primary" type="submit">Save & Activate</button>
      </div>
    </form>
  );
}

function MonitoringTable() {
  return (
    <div className="html-table-wrap html-standalone-table html-wide-table">
      <table className="html-table">
        <thead>
          <tr>
            <th>Room</th>
            <th>Project</th>
            <th>Host</th>
            <th>Users</th>
            <th>Duration</th>
            <th>Region</th>
            <th>Latency</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {monitoringRows.map((row) => (
            <tr key={row.room}>
              <td>{row.room}</td>
              <td>{row.project}</td>
              <td>{row.host}</td>
              <td>{row.users}</td>
              <td>{row.duration}</td>
              <td>{row.region}</td>
              <td>{row.latency}</td>
              <td><Status status={row.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ServersPage({ records = [], onNotify }) {
  const savedRows = getDashboardRecordsByType(records, "server").map((record) => {
    const values = getDashboardRecordValues(record);

    return {
      node: pickDashboardValue(values, ["Server Name"], "rtc-node"),
      type: pickDashboardValue(values, ["Server Type"], "RTC Media Node"),
      region: pickDashboardValue(values, ["Region"], "Global"),
      cpu: "0%",
      memory: "0%",
      bandwidth: "Ready",
      status: "Healthy",
      action: "Inspect",
    };
  });
  const rows = [...savedRows, ...serverRows];
  const [selectedServer, setSelectedServer] = useState(null);
  const [serverMode, setServerMode] = useState("inspect");

  function handleServerAction(row) {
    const mode = row.action === "Scale" ? "scale" : "inspect";
    setSelectedServer(row);
    setServerMode(mode);
    onNotify?.(`${row.node} ${mode === "scale" ? "scaling workflow" : "inspection panel"} opened.`, "info");
  }

  return (
    <>
      <MetricGrid metrics={serverMetrics} compact className="four" />
      <ServerTable rows={rows} selectedServer={selectedServer} onAction={handleServerAction} />
      {selectedServer ? <ServerActionPanel server={selectedServer} mode={serverMode} onClose={() => setSelectedServer(null)} /> : null}
      <Panel title="Server Configuration" className="html-form-panel">
        <ServerForm server={selectedServer} mode={serverMode} />
      </Panel>
    </>
  );
}

function ServerTable({ rows = serverRows, selectedServer, onAction }) {
  return (
    <div className="html-table-wrap html-standalone-table html-wide-table">
      <table className="html-table">
        <thead>
          <tr>
            <th>Node</th>
            <th>Type</th>
            <th>Region</th>
            <th>CPU</th>
            <th>Memory</th>
            <th>Bandwidth</th>
            <th>Status</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const isSelected = selectedServer?.node === row.node;

            return (
              <tr key={row.node}>
                <td>{row.node}</td>
                <td>{row.type}</td>
                <td>{row.region}</td>
                <td>{row.cpu}</td>
                <td>{row.memory}</td>
                <td>{row.bandwidth}</td>
                <td><Status status={row.status} /></td>
                <td>
                  <button
                    className={`html-row-button ${isSelected ? "active" : ""}`}
                    type="button"
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      onAction?.(row);
                    }}
                  >
                    {row.action}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ServerActionPanel({ server, mode, onClose }) {
  const isScale = mode === "scale";

  return (
    <Panel title={`${server.node} ${isScale ? "Scaling Plan" : "Inspection Summary"}`} className="html-form-panel html-action-detail-panel">
      <div className="html-detail-grid">
        <DetailItem label="Node" value={server.node} />
        <DetailItem label="Type" value={server.type} />
        <DetailItem label="Region" value={server.region} />
        <DetailItem label="CPU" value={server.cpu} />
        <DetailItem label="Memory" value={server.memory} />
        <DetailItem label="Bandwidth" value={server.bandwidth} />
        <DetailItem label="Status" value={<Status status={server.status} />} />
        <DetailItem label="Workflow" value={isScale ? "Scale capacity and failover" : "Health check and node inspection"} />
      </div>
      <div className="html-form-actions">
        <button type="button" onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          onClose();
        }}>Close</button>
        <button className="primary" type="button" onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          onClose();
        }}>{isScale ? "Apply Scale Plan" : "Inspection Done"}</button>
      </div>
    </Panel>
  );
}

function serverFormDefaults(server, mode) {
  const node = server?.node || "rtc-sg-02";
  const region = server?.region || "Singapore";
  const type = server?.type || "RTC Media Node";

  return {
    name: node,
    type,
    region,
    publicIp: node.includes("dubai") ? "51.79.250.62" : node.includes("mumbai") ? "51.79.250.63" : "51.79.250.61",
    endpoint: `https://${node}.funint.online`,
    health: `https://${node}.funint.online/health`,
    autoScaling: mode === "scale" || server?.action === "Scale",
    failover: mode === "scale" || type !== "STUN",
  };
}

function ServerForm({ server, mode = "inspect" }) {
  const defaults = serverFormDefaults(server, mode);

  return (
    <form className="html-form two html-large-form" data-form-id="server" noValidate onSubmit={(event) => event.preventDefault()} key={`${defaults.name}-${mode}`}>
      <label><span>Server Name</span><input defaultValue={defaults.name} placeholder="rtc-sg-02" /></label>
      <label><span>Server Type</span><select defaultValue={defaults.type}><option>RTC Media Node</option><option>TURN Relay</option><option>STUN Server</option></select></label>
      <label><span>Region</span><select defaultValue={defaults.region}><option>Singapore</option><option>Dubai</option><option>Mumbai</option><option>Frankfurt</option></select></label>
      <label><span>Public IP</span><input defaultValue={defaults.publicIp} placeholder="51.79.250.61" /></label>
      <label><span>API Endpoint</span><input defaultValue={defaults.endpoint} placeholder="https://node.example.com" /></label>
      <label><span>Health Check URL</span><input defaultValue={defaults.health} placeholder="https://node.example.com/health" /></label>
      <Toggle label="Auto Scaling" text="Enable auto scale rule" defaultChecked={defaults.autoScaling} />
      <Toggle label="Failover" text="Allow failover routing" defaultChecked={defaults.failover} />
      <div className="html-form-actions wide">
        <button type="button">Save Draft</button>
        <button className="primary" type="submit">Save & Activate</button>
      </div>
    </form>
  );
}

function ReportsPage({ onNotify }) {
  const [selectedReport, setSelectedReport] = useState(null);
  const [downloadedReports, setDownloadedReports] = useState(new Set());
  const rows = reportRows.map((row) => downloadedReports.has(row.name) ? { ...row, action: "View" } : row);

  function viewReport(row) {
    setSelectedReport(row);
    onNotify?.(`${row.name} report opened.`, "info");
  }

  function downloadReport(row) {
    downloadReportFile(row);
    setDownloadedReports((current) => new Set([...current, row.name]));
    setSelectedReport({ ...row, action: "View" });
    onNotify?.(`${row.name} downloaded.`, "success");
  }

  return (
    <>
      {selectedReport ? <ReportDetailPanel report={selectedReport} onClose={() => setSelectedReport(null)} onDownload={() => downloadReport(selectedReport)} /> : null}
      <ReportsTable rows={rows} onDownload={downloadReport} onView={viewReport} />
    </>
  );
}

function ReportDetailPanel({ report, onClose, onDownload }) {
  return (
    <Panel title={`${report.name} Report`} className="html-form-panel html-action-detail-panel">
      <div className="html-detail-grid">
        <DetailItem label="Type" value={report.type} />
        <DetailItem label="Period" value={report.period} />
        <DetailItem label="Generated By" value={report.by} />
        <DetailItem label="Format" value={report.format} />
        <DetailItem label="Status" value={<Status status={report.status} />} />
        <DetailItem label="Export Scope" value={report.name} />
        <DetailItem label="Records" value={report.status === "Generating" ? "Queued" : "Ready"} />
        <DetailItem label="Destination" value="Local download" />
      </div>
      <div className="html-form-actions">
        <button type="button" onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          onClose();
        }}>Close</button>
        <button className="primary" type="button" onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          onDownload();
        }}>Download</button>
      </div>
    </Panel>
  );
}

function downloadReportFile(row) {
  const safeName = row.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  const extension = row.format.includes("CSV") ? "csv" : "txt";
  const lines = [
    "report_name,type,period,generated_by,status",
    `"${row.name}","${row.type}","${row.period}","${row.by}","${row.status}"`,
  ];
  const blob = new Blob([lines.join("\n")], { type: extension === "csv" ? "text/csv" : "text/plain" });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `${safeName || "rtc-report"}.${extension}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}

function ReportsTable({ rows = reportRows, onDownload, onView }) {
  return (
    <div className="html-table-wrap html-standalone-table html-wide-table">
      <table className="html-table">
        <thead>
          <tr>
            <th>Report Name</th>
            <th>Type</th>
            <th>Period</th>
            <th>Generated By</th>
            <th>Format</th>
            <th>Status</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name}>
              <td>{row.name}</td>
              <td>{row.type}</td>
              <td>{row.period}</td>
              <td>{row.by}</td>
              <td>{row.format}</td>
              <td><Status status={row.status} /></td>
              <td>
                <button
                  className="html-row-button"
                  type="button"
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    if (row.action === "Download") {
                      onDownload?.(row);
                    } else {
                      onView?.(row);
                    }
                  }}
                >
                  {row.action}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SecurityPage({ records = [] }) {
  const savedRows = getDashboardRecordsByType(records, "security").map((record) => ({
    id: record.id,
    time: formatShortDate(record.createdAt || record.created_at),
    user: window.localStorage.getItem(ADMIN_EMAIL_STORAGE_KEY) || DEFAULT_ADMIN_EMAIL,
    action: "security.policy.save",
    ip: "Admin Console",
    device: "Dashboard",
    risk: "Low",
    status: "Allowed",
  }));

  return (
    <>
      <MetricGrid metrics={securityMetrics} compact className="four" />
      <Panel title="Security Policy" className="html-form-panel">
        <SecurityForm />
      </Panel>
      <SecurityLogTable rows={[...savedRows, ...securityRows]} />
    </>
  );
}

function SecurityForm() {
  return (
    <form className="html-form two html-large-form" data-form-id="security" noValidate onSubmit={(event) => event.preventDefault()}>
      <label><span>Password Policy</span><select defaultValue="Strong: 12 chars + symbol"><option>Strong: 12 chars + symbol</option><option>Medium: 8 chars</option><option>Custom</option></select></label>
      <label><span>Session Timeout</span><select defaultValue="15 minutes"><option>15 minutes</option><option>1 hour</option><option>6 hours</option><option>24 hours</option></select></label>
      <Toggle label="Force 2FA" text="Require 2FA for all admins" />
      <Toggle label="Developer 2FA" text="Require 2FA for developer accounts" />
      <label className="wide"><span>Login IP Whitelist</span><textarea placeholder="Allowed admin IP addresses" /></label>
      <label className="wide"><span>Blocked Countries</span><textarea placeholder="Add countries or regions" /></label>
      <div className="html-form-actions wide">
        <button type="button">Save Draft</button>
        <button className="primary" type="submit">Save & Activate</button>
      </div>
    </form>
  );
}

function SecurityLogTable({ rows = securityRows }) {
  return (
    <div className="html-table-wrap html-standalone-table html-wide-table">
      <table className="html-table">
        <thead>
          <tr>
            <th>Time</th>
            <th>User</th>
            <th>Action</th>
            <th>IP</th>
            <th>Device</th>
            <th>Risk</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id || `${row.time}-${row.ip}`}>
              <td>{row.time}</td>
              <td>{row.user}</td>
              <td>{row.action}</td>
              <td>{row.ip}</td>
              <td>{row.device}</td>
              <td>{row.risk}</td>
              <td><Status status={row.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SettingsPage({ records = [] }) {
  const latestSettings = getDashboardRecordsByType(records, "settings")[0];
  const defaults = latestSettings ? getDashboardRecordValues(latestSettings) : {};

  return (
    <section className="html-settings-layout">
      <aside className="html-settings-card">
        <nav className="html-settings-menu" aria-label="Settings sections">
          {settingsMenu.map((item, index) => (
            <a className={index === 0 ? "active" : ""} href="#settings" key={item}>{item}</a>
          ))}
        </nav>
      </aside>
      <Panel title="Platform Settings" className="html-form-panel">
        <SettingsForm defaults={defaults} />
      </Panel>
    </section>
  );
}

function SettingsForm({ defaults = {} }) {
  return (
    <form className="html-form two html-large-form" data-form-id="settings" noValidate onSubmit={(event) => event.preventDefault()}>
      <label><span>Platform Name</span><input defaultValue={defaults["Platform Name"] || ""} placeholder="RTC Cloud Platform" /></label>
      <label><span>Support Email</span><input defaultValue={defaults["Support Email"] || ""} type="email" placeholder="support@rtccloud.com" /></label>
      <label><span>Website URL</span><input defaultValue={defaults["Website URL"] || ""} placeholder="https://rtccloud.com" /></label>
      <label><span>Default Currency</span><select defaultValue={defaults["Default Currency"] || "USD"}><option>USD</option><option>BDT</option><option>SAR</option><option>AED</option><option>EUR</option></select></label>
      <label><span>Invoice Prefix</span><input defaultValue={defaults["Invoice Prefix"] || ""} placeholder="INV-" /></label>
      <label><span>VAT / Tax %</span><input defaultValue={defaults["VAT / Tax %"] || ""} placeholder="5" /></label>
      <Toggle label="Maintenance Mode" text="Put platform in maintenance mode" />
      <Toggle label="Developer Registration" text="Allow public developer signup" />
      <label><span>SMTP Host</span><input defaultValue={defaults["SMTP Host"] || ""} placeholder="smtp.mailserver.com" /></label>
      <label><span>SMTP Port</span><input defaultValue={defaults["SMTP Port"] || ""} placeholder="587" /></label>
      <label><span>Payment Gateway</span><select defaultValue={defaults["Payment Gateway"] || "Stripe"}><option>Stripe</option><option>PayPal</option><option>SSLCommerz</option><option>Bkash</option><option>Nagad</option><option>Razorpay</option><option>Manual Bank</option></select></label>
      <label><span>Storage Driver</span><select defaultValue={defaults["Storage Driver"] || "AWS S3"}><option>AWS S3</option><option>Cloudflare R2</option><option>Google Cloud</option><option>Azure Blob</option><option>Local</option></select></label>
      <label className="wide"><span>Terms & Privacy</span><textarea defaultValue={defaults["Terms & Privacy"] || ""} placeholder="Policy URL or text" /></label>
      <div className="html-form-actions wide">
        <button type="button">Save Draft</button>
        <button className="primary" type="submit">Save & Activate</button>
      </div>
    </form>
  );
}

function SupportPage({ records = [] }) {
  const savedTickets = getDashboardRecordsByType(records, "support").map((record) => {
    const values = getDashboardRecordValues(record);

    return {
      title: `#${record.id.slice(-6).toUpperCase()} ${pickDashboardValue(values, ["Ticket Subject"], "Support ticket")}`,
      text: pickDashboardValue(values, ["Message"], "No details provided."),
      status: pickDashboardValue(values, ["Priority"], "Low"),
    };
  });
  const groups = supportGroups.map((group, index) => index === 0
    ? { ...group, tickets: [...savedTickets, ...group.tickets] }
    : group);

  return (
    <>
      <section className="html-support-grid">
        {groups.map((group) => (
          <article className="html-ticket-column" key={group.title}>
            <h2>{group.title}</h2>
            {group.tickets.map((ticket) => <TicketCard ticket={ticket} key={ticket.title} />)}
          </article>
        ))}
      </section>
      <Panel title="Support Ticket" className="html-form-panel">
        <SupportForm />
      </Panel>
    </>
  );
}

function TicketCard({ ticket }) {
  return (
    <div className="html-ticket-card">
      <strong>{ticket.title}</strong>
      <span>{ticket.text}</span>
      <Status status={ticket.status} />
    </div>
  );
}

function SupportForm() {
  return (
    <form className="html-form two html-large-form" data-form-id="support" noValidate onSubmit={(event) => event.preventDefault()}>
      <label><span>Ticket Subject</span><input placeholder="Describe issue" /></label>
      <label><span>Priority</span><select defaultValue="Low"><option>Low</option><option>Medium</option><option>High</option><option>Urgent</option></select></label>
      <label><span>Department</span><select defaultValue="Technical"><option>Technical</option><option>Billing</option><option>SDK</option><option>Account</option><option>Server</option></select></label>
      <label className="wide"><span>Message</span><textarea placeholder="Write details" /></label>
      <div className="html-form-actions wide">
        <button type="button">Save Draft</button>
        <button className="primary" type="submit">Save & Activate</button>
      </div>
    </form>
  );
}

function DeveloperTable({ rows, onView }) {
  return (
    <div className="html-table-wrap">
      <table className="html-table">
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
          {rows.map((developer) => (
            <tr key={developer.email}>
              <td>
                <span className="html-user">
                  <b>{developer.initials}</b>
                  <span><strong>{developer.name}</strong><small>{developer.email}</small></span>
                </span>
              </td>
              <td>{developer.company}</td>
              <td>{developer.package}</td>
              <td>{developer.wallet}</td>
              <td>{developer.minutes}</td>
              <td><Status status={developer.status} /></td>
              <td>
                <button
                  className="html-row-button"
                  type="button"
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    onView?.(developer);
                  }}
                >
                  View
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DeveloperListCard() {
  return (
    <section className="html-developer-list-card" aria-label="Developer list actions">
      <div>
        <h2>Developer List</h2>
        <p>Manage developer users, package upgrade, minute limit, wallet and project permission.</p>
      </div>
      <button className="primary" type="button">+ Create Developer</button>
    </section>
  );
}

function DeveloperManagementTable({ rows, selectedDeveloper, onEdit }) {
  return (
    <div className="html-table-wrap html-standalone-table html-developer-management-wrap">
      <table className="html-table html-developer-management-table">
        <thead>
          <tr>
            <th>Developer</th>
            <th>Company</th>
            <th>Package</th>
            <th>Projects</th>
            <th>Minutes</th>
            <th>Wallet</th>
            <th>Status</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((developer) => {
            const isSelected = selectedDeveloper && [developer.id, developer.email].includes(selectedDeveloper.id || selectedDeveloper.email);

            return (
            <tr key={developer.email}>
              <td>
                <span className="html-user">
                  <b>{developer.initials}</b>
                  <span><strong>{developer.name}</strong><small>{developer.email}</small></span>
                </span>
              </td>
              <td>{developer.company}</td>
              <td>{developer.package}</td>
              <td>{developer.projects}</td>
              <td>{developer.minutes}</td>
              <td>{developer.wallet}</td>
              <td><Status status={developer.status || "Active"} /></td>
              <td>
                <button
                  className={`html-row-button html-edit-button ${isSelected ? "active" : ""}`}
                  type="button"
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    onEdit?.(developer);
                  }}
                >
                  Edit
                </button>
              </td>
            </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function DeveloperEditorPanel({ developer, values, onChange, onClose, onNotify, onSave }) {
  const panelRef = useRef(null);
  const formRef = useRef(null);
  const [showErrors, setShowErrors] = useState(false);
  const errors = validateDeveloperEditor(values);

  useEffect(() => {
    setShowErrors(false);
    window.requestAnimationFrame(() => {
      panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      panelRef.current?.querySelector("input[name='name']")?.focus({ preventScroll: true });
    });
  }, [developer?.id, developer?.email]);

  function getError(field) {
    return showErrors ? errors[field] : "";
  }

  function focusFirstError() {
    const firstField = Object.keys(errors)[0];
    if (!firstField) return;
    window.requestAnimationFrame(() => {
      formRef.current?.querySelector(`[name="${firstField}"]`)?.focus();
    });
  }

  function renderTextField(field, label, props = {}) {
    const error = getError(field);
    const errorId = `developer-editor-${field}-error`;

    return (
      <label className={error ? "has-error" : ""}>
        <span>{label}</span>
        <input
          name={field}
          value={values[field] || ""}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => onChange(field, event.target.value)}
          {...props}
        />
        {error ? <small className="html-field-error" id={errorId}>{error}</small> : null}
      </label>
    );
  }

  function renderSelectField(field, label, options) {
    return (
      <label>
        <span>{label}</span>
        <select name={field} value={values[field] || options[0]} onChange={(event) => onChange(field, event.target.value)}>
          {options.map((option) => <option key={option}>{option}</option>)}
        </select>
      </label>
    );
  }

  async function submitDeveloper(event) {
    event.preventDefault();
    event.stopPropagation();
    setShowErrors(true);

    if (Object.keys(errors).length > 0) {
      focusFirstError();
      onNotify?.("Fix the highlighted developer fields before saving.", "danger");
      return;
    }

    await onSave(values);
  }

  function closeDeveloper(event) {
    event.preventDefault();
    event.stopPropagation();
    onClose();
  }

  const notesError = getError("notes");

  return (
    <div className="html-developer-editor-anchor" ref={panelRef}>
      <Panel title={`${developer.name} Developer Editor`} className="html-form-panel html-project-editor-panel">
        <form className="html-form two html-large-form" noValidate onSubmit={submitDeveloper} ref={formRef}>
          {renderTextField("name", "Developer Name", { placeholder: "Full name" })}
          {renderTextField("company", "Company Name", { placeholder: "Company / App business" })}
          {renderTextField("email", "Email Address", { placeholder: "developer@company.com", type: "email" })}
          {renderTextField("phone", "Phone", { placeholder: "+880..." })}
          {renderSelectField("country", "Country", ["Bangladesh", "United States", "India"])}
          {renderSelectField("timezone", "Timezone", ["Asia/Dhaka", "America/New_York", "UTC"])}
          {renderSelectField("currency", "Currency", ["USD", "BDT", "EUR"])}
          {renderSelectField("package", "Package", ["Starter", "Professional", "Enterprise", "Custom"])}
          {renderTextField("wallet", "Wallet Balance", { placeholder: "500.00", inputMode: "decimal" })}
          {renderTextField("minuteLimit", "Minute Limit", { placeholder: "100000", inputMode: "numeric" })}
          {renderSelectField("status", "Status", ["Active", "Review", "Suspended", "Low Wallet"])}
          <Toggle label="Project Permission" text="Allow project creation" checked={values.projectPermission} onChange={(next) => onChange("projectPermission", next)} />
          <Toggle label="SDK Download" text="Allow SDK download" checked={values.sdkDownload} onChange={(next) => onChange("sdkDownload", next)} />
          <Toggle label="Billing Access" text="Developer can view invoice" checked={values.billingAccess} onChange={(next) => onChange("billingAccess", next)} />
          <label className={`wide ${notesError ? "has-error" : ""}`}>
            <span>Notes</span>
            <textarea
              name="notes"
              placeholder="Internal notes for this developer"
              value={values.notes || ""}
              aria-invalid={Boolean(notesError)}
              aria-describedby={notesError ? "developer-editor-notes-error" : undefined}
              onChange={(event) => onChange("notes", event.target.value)}
            />
            {notesError ? <small className="html-field-error" id="developer-editor-notes-error">{notesError}</small> : null}
          </label>
          <div className="html-form-actions wide">
            <button type="button" onClick={closeDeveloper}>Close</button>
            <button className="primary" type="submit">Save Changes</button>
          </div>
        </form>
      </Panel>
    </div>
  );
}

function AdminEditorPanel({ admin, values, onChange, onClose, onNotify, onSave }) {
  const panelRef = useRef(null);
  const formRef = useRef(null);
  const [showErrors, setShowErrors] = useState(false);
  const errors = validateAdminEditor(values);

  useEffect(() => {
    setShowErrors(false);
    window.requestAnimationFrame(() => {
      panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      panelRef.current?.querySelector("input[name='name']")?.focus({ preventScroll: true });
    });
  }, [admin?.id, admin?.email]);

  function getError(field) {
    return showErrors ? errors[field] : "";
  }

  function focusFirstError() {
    const firstField = Object.keys(errors)[0];
    if (!firstField) return;
    window.requestAnimationFrame(() => {
      formRef.current?.querySelector(`[name="${firstField}"]`)?.focus();
    });
  }

  function renderTextField(field, label, props = {}) {
    const error = getError(field);
    const errorId = `admin-editor-${field}-error`;

    return (
      <label className={error ? "has-error" : ""}>
        <span>{label}</span>
        <input
          name={field}
          value={values[field] || ""}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => onChange(field, event.target.value)}
          {...props}
        />
        {error ? <small className="html-field-error" id={errorId}>{error}</small> : null}
      </label>
    );
  }

  function renderSelectField(field, label, options) {
    const error = getError(field);
    const errorId = `admin-editor-${field}-error`;

    return (
      <label className={error ? "has-error" : ""}>
        <span>{label}</span>
        <select
          name={field}
          value={values[field] || options[0]}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => onChange(field, event.target.value)}
        >
          {options.map((option) => <option value={option} key={option}>{option}</option>)}
        </select>
        {error ? <small className="html-field-error" id={errorId}>{error}</small> : null}
      </label>
    );
  }

  async function submitAdmin(event) {
    event.preventDefault();
    event.stopPropagation();
    setShowErrors(true);

    if (Object.keys(errors).length > 0) {
      focusFirstError();
      onNotify?.("Fix the highlighted admin fields before saving.", "danger");
      return;
    }

    await onSave(values);
  }

  function closeAdmin(event) {
    event.preventDefault();
    event.stopPropagation();
    onClose();
  }

  const permissionsError = getError("permissions");

  return (
    <div className="html-admin-editor-anchor" ref={panelRef}>
      <Panel title={`${admin.name} Admin Editor`} className="html-form-panel html-project-editor-panel">
        <form className="html-form two html-large-form" noValidate onSubmit={submitAdmin} ref={formRef}>
          {renderTextField("name", "Admin Name", { placeholder: "Full name" })}
          {renderTextField("email", "Email Address", { placeholder: "admin@rtccloud.com", type: "email" })}
          {renderTextField("phone", "Phone", { placeholder: "+880..." })}
          {renderSelectField("department", "Department", ["Founder Office", "Support", "Finance", "Technical", "Operations"])}
          {renderSelectField("role", "Role", ["Owner", "Super Admin", "Billing Admin", "Support Manager", "Technical Admin"])}
          {renderSelectField("status", "Status", ["Active", "Review", "Suspended"])}
          <Toggle label="2FA Required" text="Force two-factor authentication" checked={values.twoFactor} onChange={(next) => onChange("twoFactor", next)} />
          <Toggle label="IP Whitelist" text="Require trusted IP login" checked={values.ipWhitelist} onChange={(next) => onChange("ipWhitelist", next)} />
          <label className={`wide ${permissionsError ? "has-error" : ""}`}>
            <span>Permissions</span>
            <textarea
              name="permissions"
              placeholder="developers.create, billing.manage, settings.update, servers.view"
              value={values.permissions || ""}
              aria-invalid={Boolean(permissionsError)}
              aria-describedby={permissionsError ? "admin-editor-permissions-error" : undefined}
              onChange={(event) => onChange("permissions", event.target.value)}
            />
            {permissionsError ? <small className="html-field-error" id="admin-editor-permissions-error">{permissionsError}</small> : null}
          </label>
          <div className="html-form-actions wide">
            <button type="button" onClick={closeAdmin}>Close</button>
            <button className="primary" type="submit">Save Changes</button>
          </div>
        </form>
      </Panel>
    </div>
  );
}

function AdminAccountsTable({ rows = adminRows, selectedAdmin, onManage }) {
  return (
    <div className="html-table-wrap html-standalone-table">
      <table className="html-table">
        <thead>
          <tr>
            <th>Admin</th>
            <th>Department</th>
            <th>Role</th>
            <th>2FA</th>
            <th>Last Login</th>
            <th>Status</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((admin) => {
            const selectedKey = selectedAdmin?.id || selectedAdmin?.email;
            const adminKeys = [admin.id, admin.email].filter(Boolean).map((value) => String(value));
            const isSelected = Boolean(selectedKey && adminKeys.includes(String(selectedKey)));

            return (
              <tr key={admin.email}>
                <td>
                  <span className="html-user">
                    <b>{admin.initials}</b>
                    <span><strong>{admin.name}</strong><small>{admin.email}</small></span>
                  </span>
                </td>
                <td>{admin.department}</td>
                <td>{admin.role}</td>
                <td>{admin.twoFactor}</td>
                <td>{admin.lastLogin}</td>
                <td><Status status={admin.status} /></td>
                <td>
                  <button
                    className={`html-row-button ${isSelected ? "active" : ""}`}
                    type="button"
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      onManage?.(admin);
                    }}
                  >
                    Manage
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ProjectTable({ rows = [], selectedProject, onOpen }) {
  return (
    <div className="html-table-wrap html-standalone-table html-wide-table">
      <table className="html-table html-project-table">
        <thead>
          <tr>
            <th>Project</th>
            <th>Developer</th>
            <th>App ID</th>
            <th>App Secret Key</th>
            <th>Region</th>
            <th>Enabled Services</th>
            <th>Usage</th>
            <th>Status</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((project) => {
            const selectedKey = selectedProject?.id || selectedProject?.projectId || selectedProject?.code;
            const projectKeys = [project.id, project.projectId, project.code].filter(Boolean).map((value) => String(value));
            const isSelected = Boolean(selectedKey && projectKeys.includes(String(selectedKey)));
            const appId = project.projectId || project.id || project.code || project.appId || "Auto";
            const appSecretKey = project.appKey || project.appId || "Open project";

            return (
              <tr key={project.id || project.projectId || project.code || project.name}>
                <td><strong>{project.name}</strong><small>{project.code}</small></td>
                <td>{project.developer}</td>
                <td><code>{appId}</code></td>
                <td><code>{appSecretKey}</code></td>
                <td>{project.region}</td>
                <td>{project.services}</td>
                <td>{project.usage}</td>
                <td><Status status={project.status} /></td>
                <td>
                  <button
                    className={`html-row-button ${isSelected ? "active" : ""}`}
                    type="button"
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      onOpen?.(project);
                    }}
                  >
                    Open
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ProjectEditorPanel({
  project,
  values,
  developerRows = [],
  packagePlans = [],
  onChange,
  onClose,
  onDelete,
  onNotify,
  onSave,
}) {
  const panelRef = useRef(null);
  const formRef = useRef(null);
  const [showErrors, setShowErrors] = useState(false);
  const errors = validateProjectEditor(values);

  useEffect(() => {
    setShowErrors(false);
    window.requestAnimationFrame(() => {
      panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      panelRef.current?.querySelector("input[name='name']")?.focus({ preventScroll: true });
    });
  }, [project?.id, project?.projectId, project?.code]);

  function getError(field) {
    return showErrors ? errors[field] : "";
  }

  function focusFirstError() {
    const firstField = Object.keys(errors)[0];
    if (!firstField) return;
    window.requestAnimationFrame(() => {
      formRef.current?.querySelector(`[name="${firstField}"]`)?.focus();
    });
  }

  function renderTextField(field, label, props = {}) {
    const error = getError(field);
    const errorId = `project-editor-${field}-error`;

    return (
      <label className={error ? "has-error" : ""}>
        <span>{label}</span>
        <input
          name={field}
          value={values[field] || ""}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => onChange(field, event.target.value)}
          {...props}
        />
        {error ? <small className="html-field-error" id={errorId}>{error}</small> : null}
      </label>
    );
  }

  function renderTextarea(field, label, props = {}) {
    const error = getError(field);
    const errorId = `project-editor-${field}-error`;

    return (
      <label className={`wide ${error ? "has-error" : ""}`}>
        <span>{label}</span>
        <textarea
          name={field}
          value={values[field] || ""}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => onChange(field, event.target.value)}
          {...props}
        />
        {error ? <small className="html-field-error" id={errorId}>{error}</small> : null}
      </label>
    );
  }

  function renderSelectField(field, label, options, props = {}) {
    const fieldOptions = addCurrentOption(options, values[field]);
    const selectValue = values[field] || fieldOptions[0]?.value || "";

    return (
      <label>
        <span>{label}</span>
        <select
          name={field}
          value={selectValue}
          onChange={(event) => {
            const nextValue = event.target.value;
            onChange(field, nextValue);
            props.onSelect?.(nextValue);
          }}
        >
          {fieldOptions.map((option) => (
            <option value={option.value} key={option.value}>{option.label}</option>
          ))}
        </select>
      </label>
    );
  }

  async function submitProject(event) {
    event.preventDefault();
    event.stopPropagation();
    setShowErrors(true);

    if (Object.keys(errors).length > 0) {
      focusFirstError();
      onNotify?.("Fix the highlighted project fields before saving.", "danger");
      return;
    }

    await onSave(values);
  }

  function closeProject(event) {
    event.preventDefault();
    event.stopPropagation();
    onClose();
  }

  function deleteProject(event) {
    event.preventDefault();
    event.stopPropagation();
    onDelete();
  }

  const developerOptions = addCurrentOption(developerRows.map((developer) => ({
    value: developer.name,
    label: developer.company ? `${developer.name} (${developer.company})` : developer.name,
  })), values.developer);
  const billingPackageOptions = addCurrentOption(packagePlans.map((plan) => ({
    value: plan.id,
    label: getProjectPackageLabel(plan),
  })), values.billingPackageId);
  const packageNameOptions = addCurrentOption(packagePlans.map((plan) => getProjectPackageLabel(plan)), values.packageName);

  function syncDeveloper(nextDeveloperName) {
    const developer = developerRows.find((row) => (
      row.company === nextDeveloperName ||
      row.name === nextDeveloperName ||
      row.email === nextDeveloperName
    ));

    if (developer) onChange("companyId", developer.id || developer.email || developer.company || "");
  }

  function syncPackageName(nextPackageId) {
    const plan = packagePlans.find((candidate) => candidate.id === nextPackageId);
    if (plan) onChange("packageName", getProjectPackageLabel(plan));
  }

  function syncBillingPackage(nextPackageName) {
    const plan = packagePlans.find((candidate) => getProjectPackageLabel(candidate) === nextPackageName);
    if (plan) onChange("billingPackageId", plan.id);
  }

  return (
    <div className="html-project-editor-anchor" ref={panelRef}>
      <Panel title={`${project.name} Project Editor`} className="html-form-panel html-project-editor-panel">
        <form className="html-form two html-large-form" noValidate onSubmit={submitProject} ref={formRef}>
          {renderTextField("name", "Project Name", { placeholder: "My Voice App" })}
          {renderSelectField("developer", "Developer Account", developerOptions, { onSelect: syncDeveloper })}
          {renderTextField("companyId", "Company ID", { placeholder: "company-id" })}
          {renderTextField("appId", "App ID", { readOnly: true })}
          {renderTextField("appKey", "App Key", { readOnly: true })}
          {renderSelectField("region", "Primary Region", projectRegionOptions)}
          {renderSelectField("environment", "Environment", ["development", "staging", "production"])}
          {renderSelectField("status", "Status", ["active", "disabled"])}
          {renderSelectField("platforms", "Platforms", projectPlatformOptions)}
          {renderSelectField("enabledFeatures", "Enabled Services", projectServiceOptions)}
          {renderSelectField("billingPackageId", "Billing Package ID", billingPackageOptions, { onSelect: syncPackageName })}
          {renderSelectField("packageName", "Package Name", packageNameOptions, { onSelect: syncBillingPackage })}
          {renderTextField("bundleId", "Bundle ID", { placeholder: "com.company.app" })}
          {renderTextField("webhookUrl", "Webhook URL", { placeholder: "https://domain.com/rtc/webhook" })}
          {renderSelectField("backupRegion", "Backup Region", projectBackupRegionOptions)}
          {renderTextField("callbackUrl", "Callback URL", { placeholder: "https://domain.com/rtc/callback" })}
          {renderTextarea("allowedOrigins", "Allowed Domains", { placeholder: "example.com\napp.example.com" })}
          {renderTextarea("ipWhitelist", "IP Whitelist", { placeholder: "103.00.00.00\n51.79.250.61" })}
          {renderTextarea("usageLimitsJson", "Usage Limits JSON", { spellCheck: "false" })}
          {renderTextarea("securitySettingsJson", "Security Settings JSON", { spellCheck: "false" })}
          {renderTextarea("metadataJson", "Metadata JSON", { spellCheck: "false" })}
          <div className="html-form-actions wide">
            <button type="button" onClick={closeProject}>Close</button>
            <button className="danger" type="button" onClick={deleteProject}>Delete</button>
            <button className="primary" type="submit">Save Changes</button>
          </div>
        </form>
      </Panel>
    </div>
  );
}

function DeveloperAccountForm({ draft, existingEmails, onCreate, onNotify, onSaveDraft }) {
  const formRef = useRef(null);
  const [values, setValues] = useState(() => ({ ...emptyDeveloperForm, ...draft }));
  const [touched, setTouched] = useState({});
  const [showAllErrors, setShowAllErrors] = useState(false);

  useEffect(() => {
    setValues({ ...emptyDeveloperForm, ...draft });
  }, [draft]);

  const validationErrors = validateDeveloperAccount(values, existingEmails, "activate");

  function updateField(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function markTouched(field) {
    setTouched((current) => ({ ...current, [field]: true }));
  }

  function markErrorsTouched(errors) {
    setTouched((current) => ({
      ...current,
      ...Object.keys(errors).reduce((next, field) => ({ ...next, [field]: true }), {}),
    }));
  }

  function getError(field) {
    return showAllErrors || touched[field] ? validationErrors[field] : "";
  }

  function focusFirstError(errors) {
    const firstField = Object.keys(errors)[0];
    if (!firstField) return;
    window.requestAnimationFrame(() => {
      formRef.current?.querySelector(`[name="${firstField}"]`)?.focus();
    });
  }

  async function saveDraft(event) {
    event.preventDefault();
    event.stopPropagation();

    const draftErrors = validateDeveloperAccount(values, existingEmails, "draft");
    markErrorsTouched(draftErrors);

    if (Object.keys(draftErrors).length > 0) {
      onNotify("Fix the highlighted draft fields before saving.", "danger");
      focusFirstError(draftErrors);
      return;
    }

    if (!hasDraftContent(values)) {
      onNotify("Add at least one field before saving a draft.", "danger");
      return;
    }

    setShowAllErrors(false);
    await onSaveDraft(values);
  }

  async function activateDeveloper(event) {
    event.preventDefault();
    event.stopPropagation();
    setShowAllErrors(true);
    markErrorsTouched(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      onNotify("Fix the highlighted fields before activation.", "danger");
      focusFirstError(validationErrors);
      return;
    }

    await onCreate(values);
  }

  function renderTextField(field, label, props = {}) {
    const error = getError(field);
    const errorId = `developer-${field}-error`;

    return (
      <label className={error ? "has-error" : ""}>
        <span>{label}</span>
        <input
          name={field}
          value={values[field]}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          onBlur={() => markTouched(field)}
          onChange={(event) => updateField(field, event.target.value)}
          {...props}
        />
        {error ? <small className="html-field-error" id={errorId}>{error}</small> : null}
      </label>
    );
  }

  function renderSelectField(field, label, options) {
    return (
      <label>
        <span>{label}</span>
        <select name={field} value={values[field]} onChange={(event) => updateField(field, event.target.value)}>
          {options.map((option) => <option key={option}>{option}</option>)}
        </select>
      </label>
    );
  }

  const notesError = getError("notes");

  return (
    <form className="html-form two html-large-form" noValidate onSubmit={activateDeveloper} ref={formRef}>
      {renderTextField("name", "Developer Name", { placeholder: "Full name", autoComplete: "name" })}
      {renderTextField("company", "Company Name", { placeholder: "Company / App business" })}
      {renderTextField("email", "Email Address", { placeholder: "developer@company.com", type: "email", autoComplete: "email" })}
      {renderTextField("password", "Temporary Password", { placeholder: "Generate strong password", type: "password", autoComplete: "new-password" })}
      {renderTextField("phone", "Phone", { placeholder: "+880...", autoComplete: "tel" })}
      {renderSelectField("country", "Country", ["Bangladesh", "United States", "India"])}
      {renderSelectField("timezone", "Timezone", ["Asia/Dhaka", "America/New_York", "UTC"])}
      {renderSelectField("currency", "Currency", ["USD", "BDT", "EUR"])}
      {renderSelectField("package", "Package", ["Starter", "Professional", "Enterprise"])}
      {renderTextField("wallet", "Opening Wallet Balance", { placeholder: "500.00", inputMode: "decimal" })}
      {renderTextField("minuteLimit", "Minute Limit", { placeholder: "100000", inputMode: "numeric" })}
      {renderSelectField("status", "Status", ["Active", "Review", "Suspended"])}
      <Toggle label="Project Permission" text="Allow project creation" checked={values.projectPermission} onChange={(next) => updateField("projectPermission", next)} />
      <Toggle label="SDK Download" text="Allow SDK download" checked={values.sdkDownload} onChange={(next) => updateField("sdkDownload", next)} />
      <Toggle label="Billing Access" text="Developer can view invoice" checked={values.billingAccess} onChange={(next) => updateField("billingAccess", next)} />
      <label className={`wide ${notesError ? "has-error" : ""}`}>
        <span>Notes</span>
        <textarea
          name="notes"
          placeholder="Internal notes for this developer"
          value={values.notes}
          aria-invalid={Boolean(notesError)}
          aria-describedby={notesError ? "developer-notes-error" : undefined}
          onBlur={() => markTouched("notes")}
          onChange={(event) => updateField("notes", event.target.value)}
        />
        {notesError ? <small className="html-field-error" id="developer-notes-error">{notesError}</small> : null}
      </label>
      <div className="html-form-actions wide">
        <button type="button" onClick={saveDraft}>Save Draft</button>
        <button className="primary" type="submit">Save & Activate</button>
      </div>
    </form>
  );
}

function ProjectForm({ developerRows = [] }) {
  const developerOptions = Array.from(
    new Set([...developerRows.map((developer) => developer.company || developer.name).filter(Boolean), "Speedo Soft", "Biyebee", "Chadnichok Team"]),
  );

  return (
    <form className="html-form two html-large-form" data-form-id="project" noValidate onSubmit={(event) => event.preventDefault()}>
      <label><span>Project Name</span><input placeholder="My Voice App" /></label>
      <label><span>Developer Account</span><select defaultValue={developerOptions[0]}>{developerOptions.map((option) => <option key={option}>{option}</option>)}</select></label>
      <label><span>Primary Region</span><select defaultValue="Singapore"><option>Singapore</option><option>Mumbai</option><option>Dhaka</option><option>Dubai</option></select></label>
      <label><span>Backup Region</span><select defaultValue="Auto"><option>Auto</option><option>Singapore</option><option>Mumbai</option></select></label>
      <Toggle label="Voice Calling" text="Enable audio call" />
      <Toggle label="Video Calling" text="Enable video call" />
      <Toggle label="Screen Share" text="Enable screen sharing" />
      <Toggle label="Cloud Recording" text="Enable recording storage" />
      <Toggle label="Live Streaming" text="Enable host-audience live" />
      <Toggle label="In-app Chat" text="Enable RTC chat" />
      <label><span>Webhook URL</span><input placeholder="https://domain.com/rtc/webhook" /></label>
      <label><span>Callback URL</span><input placeholder="https://domain.com/rtc/callback" /></label>
      <label className="wide"><span>Allowed Domains</span><textarea placeholder={`example.com\napp.example.com`} /></label>
      <label className="wide"><span>IP Whitelist</span><textarea placeholder={`103.00.00.00\n51.79.250.61`} /></label>
      <div className="html-form-actions wide">
        <button type="button">Save Draft</button>
        <button className="primary" type="submit">Save & Activate</button>
      </div>
    </form>
  );
}

function Toggle({ label, text, defaultChecked = true, checked: controlledChecked, onChange }) {
  const [internalChecked, setInternalChecked] = useState(defaultChecked);
  const isControlled = typeof controlledChecked === "boolean";
  const isChecked = isControlled ? controlledChecked : internalChecked;

  function handleToggle() {
    const nextValue = !isChecked;
    if (isControlled) {
      onChange?.(nextValue);
      return;
    }

    setInternalChecked(nextValue);
  }

  return (
    <div className={`html-toggle-field ${isChecked ? "checked" : ""}`}>
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={isChecked}
        onClick={handleToggle}
      >
        <strong>{text}</strong>
        <i aria-hidden="true" />
      </button>
    </div>
  );
}

function SuperAdminForm({ compact = false }) {
  return (
    <form className={`html-form two html-large-form ${compact ? "compact" : ""}`} data-form-id="superAdmin" noValidate onSubmit={(event) => event.preventDefault()}>
      <label><span>Admin Name</span><input placeholder="Full name" /></label>
      <label><span>Email Address</span><input placeholder="admin@rtccloud.com" /></label>
      <label><span>Password</span><input placeholder="Temporary password" type="password" /></label>
      <label><span>Phone</span><input placeholder="+880..." /></label>
      <label><span>Department</span><select defaultValue="Founder Office"><option>Founder Office</option><option>Support</option><option>Finance</option><option>Technical</option></select></label>
      <label><span>Role</span><select defaultValue="Owner"><option>Owner</option><option>Super Admin</option><option>Billing Admin</option><option>Support Manager</option></select></label>
      <Toggle label="2FA Required" text="Force two-factor authentication" />
      <Toggle label="IP Whitelist" text="Require trusted IP login" />
      <label className="wide"><span>Permissions</span><textarea placeholder="developers.create, billing.manage, settings.update, servers.view" /></label>
      <div className="html-form-actions wide">
        <button type="button">Save Draft</button>
        <button className="primary" type="submit">Save & Activate</button>
      </div>
    </form>
  );
}

function PackageForm({ form, onChange, onSaveDraft, onSubmit }) {
  const [showErrors, setShowErrors] = useState(false);
  const errors = getPackageFormErrors(form);

  function updateField(field, value) {
    onChange({ ...form, [field]: value });
  }

  function getError(field) {
    return showErrors ? errors[field] : "";
  }

  async function handleDraft(event) {
    setShowErrors(true);
    await onSaveDraft(form, event);
  }

  async function handleSubmit(event) {
    setShowErrors(true);
    await onSubmit(form, event);
  }

  function renderField(field, label, props = {}) {
    const error = getError(field);
    const errorId = `package-${field}-error`;

    return (
      <label className={error ? "has-error" : ""}>
        <span>{label}</span>
        <input
          value={form[field]}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => updateField(field, event.target.value)}
          {...props}
        />
        {error ? <small className="html-field-error" id={errorId}>{error}</small> : null}
      </label>
    );
  }

  return (
    <form className="html-form two html-large-form" noValidate onSubmit={handleSubmit}>
      {renderField("packageName", "Package Name", { placeholder: "Professional Plus" })}
      {renderField("monthlyPrice", "Monthly Price", { placeholder: "149", inputMode: "decimal" })}
      {renderField("includedMinutes", "Included Minutes", { placeholder: "500000", inputMode: "numeric" })}
      {renderField("overagePrice", "Overage Price / Minute", { placeholder: "0.002", inputMode: "decimal" })}
      {renderField("maxProjects", "Max Projects", { placeholder: "20" })}
      {renderField("recordingStorage", "Recording Storage GB", { placeholder: "100" })}
      <Toggle label="Live Streaming" text="Allow live streaming" checked={form.liveStreaming} onChange={(next) => updateField("liveStreaming", next)} />
      <Toggle label="Cloud Recording" text="Allow cloud recording" checked={form.cloudRecording} onChange={(next) => updateField("cloudRecording", next)} />
      <Toggle label="Priority Support" text="Enable priority support" checked={form.prioritySupport} onChange={(next) => updateField("prioritySupport", next)} />
      <label className="wide"><span>Package Notes</span><textarea value={form.notes} onChange={(event) => updateField("notes", event.target.value)} placeholder="Package description and internal conditions" /></label>
      <div className="html-form-actions wide">
        <button type="button" onClick={handleDraft}>Save Draft</button>
        <button className="primary" type="submit">Save & Activate</button>
      </div>
    </form>
  );
}

function SdkDownloads() {
  return (
    <section className="html-sdk-grid" aria-label="SDK downloads">
      {sdkCards.map((sdk) => (
        <article className="html-sdk-card" key={sdk.title}>
          <span>{sdk.icon}</span>
          <strong>{sdk.title}</strong>
          <p>Version {sdk.version} •<br />Updated {sdk.updated}</p>
          <div>
            <a className="html-download-button primary" href={sdk.file} download={sdk.downloadName ?? true}>{sdk.downloadLabel || "Download"}</a>
            <a className="html-download-button" href={sdk.docs || sdk.file}>Docs</a>
          </div>
        </article>
      ))}
    </section>
  );
}

function SdkReleaseTable() {
  return (
    <div className="html-table-wrap html-standalone-table html-wide-table">
      <table className="html-table html-sdk-table">
        <thead>
          <tr>
            <th>SDK</th>
            <th>Platform</th>
            <th>Version</th>
            <th>Release Type</th>
            <th>Checksum</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {sdkReleases.map((sdk) => (
            <tr key={sdk.title}>
              <td>{sdk.title}</td>
              <td>{sdk.platform}</td>
              <td>{sdk.version}</td>
              <td>Stable</td>
              <td><code>{sdk.checksum}</code></td>
              <td><a className="html-row-button" href={sdk.file} download={sdk.downloadName ?? true}>{sdk.downloadLabel || "Download"}</a></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PackageCards({ plans, selectedPackageId, onEdit }) {
  return (
    <section className="html-package-grid">
      {plans.map((item) => {
        const isSelected = item.id === selectedPackageId;

        return (
        <article className={`html-package-card ${item.featured ? "featured" : ""} ${isSelected ? "selected" : ""}`} key={item.id}>
          <span>{item.badge}</span>
          <strong>{item.price}</strong>
          <p>{item.description}</p>
          <ul>
            {item.features.map((feature) => <li key={feature}>{feature}</li>)}
          </ul>
          <button
            className={isSelected ? "primary" : undefined}
            type="button"
            aria-pressed={isSelected}
            onClick={(event) => onEdit(item, event)}
          >
            {item.action}
          </button>
        </article>
        );
      })}
    </section>
  );
}

function ApiKeysPage({ records = [], backendApiKeys = [], copiedValue = "", projectRows: availableProjectRows = [] }) {
  const projectOptions = availableProjectRows
    .filter((project) => project.backend)
    .map((project) => ({
      value: project.id || project.projectId || project.code || project.name,
      label: `${project.name} (${project.id || project.projectId || project.code})`,
    }));
  const selectableProjects = projectOptions.length
    ? projectOptions
    : [{ value: "", label: "Create a backend project first" }];
  const savedKeys = getDashboardRecordsByType(records, "apikey").map((record) => {
    const values = getDashboardRecordValues(record);
    const keyName = pickDashboardValue(values, ["Key Name"], "API Key");
    const project = pickDashboardValue(values, ["Project"], "RTC Project");
    const fullPublicKey = getStoredApiPublicKey(values, record.id);
    const apiSecret = pickDashboardValue(values, ["API Key", "Server Secret", "App Secret", "Client API Key"], fullPublicKey);

    return {
      id: pickDashboardValue(values, ["Key ID"], record.id),
      project,
      projectId: pickDashboardValue(values, ["Project ID", "App ID"], ""),
      appKey: pickDashboardValue(values, ["App Key"], ""),
      name: keyName,
      publicKey: maskApiPublicKey(apiSecret),
      copyValue: apiSecret,
      scope: pickDashboardValue(values, ["Scope"], "Voice Only"),
      expire: pickDashboardValue(values, ["Token Lifetime"], "Never"),
      restriction: pickDashboardValue(values, ["Origin Restriction", "IP Restriction"], "Domain"),
      keyPreview: pickDashboardValue(values, ["Key Preview"], maskApiPublicKey(apiSecret)),
    };
  });
  const savedKeyIds = new Set(savedKeys.map((key) => String(key.id || "").trim()).filter(Boolean));
  const savedCopyValues = new Set(savedKeys.map((key) => String(key.copyValue || "").trim()).filter(Boolean));
  const backendRows = backendApiKeys.filter((key) => {
    const keyId = String(key.id || "").trim();
    const copyValue = String(key.copyValue || "").trim();
    return (!keyId || !savedKeyIds.has(keyId)) && (!copyValue || !savedCopyValues.has(copyValue));
  });
  const rows = [...savedKeys, ...backendRows].filter((key) => {
    const appId = String(key.projectId || "").trim().toLowerCase();
    const appKey = String(key.appKey || "").trim().toLowerCase();
    const apiKey = String(key.copyValue || key.publicKey || "").trim().toLowerCase();
    return appId && appId !== "template" && appKey && appKey !== "template" && apiKey && apiKey !== "template" && !/[•.]{3,}/.test(apiKey);
  });
  const latestCopyableKey = rows.find((key) => key.copyValue && !/[•.]{3,}/.test(key.copyValue));
  const integrationEnv = latestCopyableKey
    ? [
      `RTC_SIGNALING_URL=${window.location.origin}`,
      `RTC_APP_ID=${latestCopyableKey.projectId}`,
      `RTC_APP_KEY=${latestCopyableKey.appKey}`,
      `RTC_API_KEY=${latestCopyableKey.copyValue}`,
    ].join("\n")
    : "";

  return (
    <>
      <MetricGrid metrics={apiMetrics} compact className="four" />
      {latestCopyableKey ? (
        <Panel title="SDK Integration Values" className="html-form-panel html-token-panel">
          <div className="html-integration-grid">
            <DetailItem label="Project" value={latestCopyableKey.project} />
            <DetailItem label="App ID" value={latestCopyableKey.projectId || "Not linked"} />
            <DetailItem label="App Key" value={latestCopyableKey.appKey || "Not linked"} />
            <DetailItem label="API Key / Server Secret" value={maskApiPublicKey(latestCopyableKey.copyValue)} />
          </div>
          <div className="html-env-box">
            <pre>{integrationEnv}</pre>
            <button
              className="html-row-button"
              type="button"
              data-copy-value={integrationEnv}
              data-copy-label="SDK integration values"
            >
              {copiedValue === integrationEnv ? "Copied" : "Copy ENV"}
            </button>
          </div>
        </Panel>
      ) : null}
      <div className="html-table-wrap html-standalone-table html-wide-table">
        <table className="html-table html-api-table">
          <thead>
            <tr>
              <th>Project</th>
              <th>App ID</th>
              <th>App Key</th>
              <th>Key Name</th>
              <th>API Key / Secret</th>
              <th>Scope</th>
              <th>Expire</th>
              <th>Restriction</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((key) => {
              const apiCopyValue = key.copyValue || key.publicKey;
              const isAppKeyCopied = copiedValue === key.appKey;
              const isApiKeyCopied = copiedValue === apiCopyValue;

              return (
                <tr key={key.id || `${key.projectId}-${key.name}`}>
                  <td>{key.project}</td>
                  <td><code>{key.projectId}</code></td>
                  <td>
                    <span className="html-copyable-key">
                      <code>{maskApiPublicKey(key.appKey)}</code>
                      <button
                        className={`html-row-button html-inline-copy ${isAppKeyCopied ? "copied" : ""}`}
                        type="button"
                        data-copy-value={key.appKey}
                        data-copy-label={`${key.project} app key`}
                      >
                        {isAppKeyCopied ? "Copied" : "Copy"}
                      </button>
                    </span>
                  </td>
                  <td>{key.name}</td>
                  <td>
                    <span className="html-copyable-key">
                      <code>{key.keyPreview || key.publicKey}</code>
                      <button
                        className={`html-row-button html-inline-copy ${isApiKeyCopied ? "copied" : ""}`}
                        type="button"
                        data-copy-value={apiCopyValue}
                        data-copy-label={`${key.project} API key`}
                      >
                        {isApiKeyCopied ? "Copied" : "Copy"}
                      </button>
                    </span>
                  </td>
                  <td>{key.scope}</td>
                  <td>{key.expire}</td>
                  <td>{key.restriction}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Panel title="API Token Policy" className="html-form-panel html-token-panel">
        <form className="html-form two html-large-form" data-form-id="apiKey" noValidate onSubmit={(event) => event.preventDefault()}>
          <label><span>Key Name</span><input placeholder="Production API Key" /></label>
          <label>
            <span>Project</span>
            <select defaultValue={selectableProjects[0]?.value || ""}>
              {selectableProjects.map((project) => (
                <option value={project.value} key={project.value}>{project.label}</option>
              ))}
            </select>
          </label>
          <label><span>Token Lifetime</span><select defaultValue="15 minutes"><option>15 minutes</option><option>1 hour</option><option>24 hours</option></select></label>
          <label><span>Scope</span><select defaultValue="Voice Only"><option>Voice Only</option><option>Voice, Video</option><option>Live, Chat</option></select></label>
          <label className="wide"><span>IP Restriction</span><textarea placeholder="Allowed IP list" /></label>
          <label className="wide"><span>Origin Restriction</span><textarea placeholder="https://app.example.com" /></label>
          <div className="html-form-actions wide">
            <button type="button">Save Draft</button>
            <button className="primary" type="submit">Save & Activate</button>
          </div>
        </form>
      </Panel>
    </>
  );
}

function DetailItem({ label, value }) {
  return (
    <span className="html-detail-item">
      <small>{label}</small>
      <strong>{value}</strong>
    </span>
  );
}

function Status({ status }) {
  const className = status.toLowerCase().replace(/\s+/g, "-");
  return <span className={`html-status ${className}`}><b />{status}</span>;
}
