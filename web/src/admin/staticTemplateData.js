export const profile = {
  name: "Ashik",
  role: "Super Admin",
  initials: "AR",
};

export const overviewMetrics = [
  { icon: "👨‍💻", label: "Total Developers", value: "1,520", note: "+12.5% this month" },
  { icon: "📡", label: "Active Projects", value: "1,205", note: "+86 new projects" },
  { icon: "⏱", label: "Minutes Used", value: "4.82M", note: "+18.2% from last week" },
  { icon: "💰", label: "Revenue", value: "$52.3K", note: "+9.7% this month" },
  { icon: "🟢", label: "Live Sessions", value: "982", note: "Currently connected" },
  { icon: "🖥", label: "Server Health", value: "99.98%", note: "All RTC nodes stable" },
  { icon: "🎥", label: "Video Calls", value: "28,411", note: "+5.1% today" },
  { icon: "⚠", label: "Failed Calls", value: "142", note: "-2.3% better", danger: true },
];

export const compactMetrics = {
  developers: [
    { icon: "👨‍💻", label: "Developers", value: "1,520", note: "52 new this week" },
    { icon: "📦", label: "Enterprise Clients", value: "184", note: "High value accounts" },
    { icon: "👛", label: "Total Wallet", value: "$824K", note: "Available balance" },
    { icon: "⛔", label: "Suspended", value: "19", note: "Auto suspend rules", danger: true },
  ],
  projects: [
    { icon: "📡", label: "Projects", value: "2,842", note: "Active apps" },
    { icon: "🎙", label: "Voice Enabled", value: "2,104", note: "Voice SDK projects" },
    { icon: "🎥", label: "Video Enabled", value: "1,762", note: "Video SDK projects" },
    { icon: "🔴", label: "Live Streaming", value: "528", note: "Live commerce / rooms" },
  ],
  finance: [
    { icon: "$", label: "Revenue", value: "$18.2K", note: "Estimated MTD" },
    { icon: "MN", label: "Billable", value: "1.1M", note: "Voice + video" },
    { icon: "INV", label: "Invoices", value: "42", note: "Ready to send" },
    { icon: "LOW", label: "Low Wallet", value: "7", note: "Needs top-up", danger: true },
  ],
  ops: [
    { icon: "ON", label: "Live Sessions", value: "982", note: "Across regions" },
    { icon: "CPU", label: "Server Load", value: "42%", note: "Healthy" },
    { icon: "RM", label: "Rooms", value: "314", note: "Active rooms" },
    { icon: "ERR", label: "Incidents", value: "2", note: "Under review", danger: true },
  ],
};

export const adminMetrics = [
  { icon: "🛡", label: "Super Admins", value: "8", note: "Full platform access" },
  { icon: "🔐", label: "Custom Roles", value: "14", note: "Granular permission" },
  { icon: "🧾", label: "Audit Logs", value: "12.8K", note: "All actions tracked" },
  { icon: "🌍", label: "IP Rules", value: "26", note: "Whitelist enabled" },
];

export const apiMetrics = [
  { icon: "🔑", label: "Active Keys", value: "842", note: "Restricted and scoped" },
  { icon: "🧾", label: "JWT Tokens", value: "2.4M", note: "Generated this month" },
  { icon: "🌍", label: "Origins", value: "1,203", note: "Domain restrictions" },
  { icon: "⛔", label: "Revoked", value: "48", note: "Security actions", danger: true },
];

export const billingMetrics = [
  { icon: "💰", label: "Monthly Revenue", value: "$52.3K", note: "+9.7% growth" },
  { icon: "🧾", label: "Invoices", value: "1,248", note: "Current month" },
  { icon: "👛", label: "Wallet Recharge", value: "$88.4K", note: "Gateway + manual" },
  { icon: "⛔", label: "Auto Suspended", value: "19", note: "Low balance", danger: true },
];

export const walletMetrics = [
  { icon: "👛", label: "Total Wallet", value: "$824K", note: "Across all developers" },
  { icon: "➕", label: "Recharge Today", value: "$8,940", note: "Manual + gateway" },
  { icon: "➖", label: "Minute Deduct", value: "$4,812", note: "Today usage cost" },
  { icon: "🎟", label: "Coupons Used", value: "128", note: "Promo billing" },
];

export const monitoringMetrics = [
  { icon: "🟢", label: "Active Calls", value: "982", note: "Now live" },
  { icon: "👥", label: "Online Users", value: "42,812", note: "Across all projects" },
  { icon: "📶", label: "Avg Latency", value: "72ms", note: "Global network" },
  { icon: "⚠", label: "Packet Loss", value: "0.8%", note: "Healthy" },
  { icon: "🧠", label: "CPU Avg", value: "46%", note: "RTC nodes" },
  { icon: "💾", label: "Memory Avg", value: "62%", note: "Cluster usage" },
  { icon: "🌐", label: "Bandwidth", value: "8.4Gbps", note: "Inbound + outbound" },
  { icon: "🚨", label: "Errors", value: "31", note: "Last 24 hours", danger: true },
];

export const serverMetrics = [
  { icon: "🖥", label: "RTC Nodes", value: "18", note: "14 active, 4 standby" },
  { icon: "🧊", label: "TURN Servers", value: "9", note: "Global relay" },
  { icon: "🌐", label: "STUN Servers", value: "7", note: "Discovery ready" },
  { icon: "⚖", label: "Load Balance", value: "Auto", note: "Region based routing" },
];

export const reportMetrics = [
  { icon: "📈", label: "Revenue Report", value: "$52.3K", note: "Current month" },
  { icon: "⏱", label: "Minute Report", value: "4.82M", note: "All services" },
  { icon: "👨‍💻", label: "Developer Report", value: "1,520", note: "Accounts" },
  { icon: "🚨", label: "Error Report", value: "31", note: "24h incidents", danger: true },
];

export const securityMetrics = [
  { icon: "🔐", label: "2FA Enabled", value: "89%", note: "Admin and developer" },
  { icon: "🌍", label: "IP Rules", value: "1,203", note: "Whitelisted origins" },
  { icon: "🧾", label: "Audit Events", value: "12.8K", note: "This month" },
  { icon: "🚨", label: "Blocked Login", value: "48", note: "Suspicious attempts", danger: true },
];

export const developers = [
  { initials: "RA", name: "Rana Ahmed", email: "rana@app.dev", company: "Orbit Apps", package: "Enterprise", wallet: "$1,240", minutes: "482K", status: "Active" },
  { initials: "NM", name: "Nadia Media", email: "nadia@live.io", company: "NLive", package: "Pro", wallet: "$620", minutes: "120K", status: "Active" },
  { initials: "SS", name: "Speedo Soft", email: "speedo@rtc.ai", company: "Speedo VPN", package: "Custom", wallet: "$2,180", minutes: "970K", status: "Review" },
  { initials: "BC", name: "Biyebee Cloud", email: "tech@biyebee.com", company: "Biyebee", package: "Starter", wallet: "$88", minutes: "22K", status: "Low Wallet" },
];

export const managementRows = [
  { initials: "RO", name: "Rana Ahmed", email: "dev1@example.com", company: "Orbit Apps", package: "Enterprise", projects: "7 apps", minutes: "104,200", wallet: "$240", status: "Active" },
  { initials: "NN", name: "Nadia Islam", email: "dev2@example.com", company: "NLive", package: "Professional", projects: "14 apps", minutes: "208,400", wallet: "$480", status: "Active" },
  { initials: "SS", name: "Speedo Soft", email: "dev3@example.com", company: "Speedo VPN", package: "Custom", projects: "21 apps", minutes: "312,600", wallet: "$720", status: "Review" },
  { initials: "BB", name: "Biyebee Cloud", email: "dev4@example.com", company: "Biyebee", package: "Starter", projects: "28 apps", minutes: "416,800", wallet: "$960", status: "Low Wallet" },
  { initials: "CE", name: "Chadnichok Team", email: "dev5@example.com", company: "Ecom Media", package: "Professional", projects: "35 apps", minutes: "521,000", wallet: "$1200", status: "Active" },
  { initials: "GG", name: "GameXpress", email: "dev6@example.com", company: "Gaming Ltd", package: "Enterprise", projects: "42 apps", minutes: "625,200", wallet: "$1440", status: "Active" },
];

export const adminRows = [
  { initials: "AZ", name: "Ashik Azzague", email: "ashik@rtccloud.com", department: "Founder Office", role: "Owner", twoFactor: "Enabled", lastLogin: "Today 10:12", status: "Active" },
  { initials: "SA", name: "Support Admin", email: "support@rtccloud.com", department: "Support", role: "Support Manager", twoFactor: "Enabled", lastLogin: "Yesterday", status: "Active" },
  { initials: "FA", name: "Finance Admin", email: "finance@rtccloud.com", department: "Finance", role: "Billing Admin", twoFactor: "Disabled", lastLogin: "Jun 27", status: "Active" },
];

export const projectRows = [
  { name: "Speed Voice", code: "APP-A1F8K-RT99", developer: "Speedo Soft", appId: "ak_live_••••", region: "Singapore", services: "Voice, Video, Chat", usage: "482K min", status: "Production" },
  { name: "Biyebee Meet", code: "APP-B2F8K-RT38", developer: "Biyebee", appId: "ak_live_••••", region: "Mumbai", services: "Video, Recording", usage: "120K min", status: "Production" },
  { name: "Game Live", code: "APP-C8F8K-RT71", developer: "GameXpress", appId: "ak_live_••••", region: "Dubai", services: "Live, Chat", usage: "970K min", status: "High Usage" },
  { name: "Shop Support", code: "APP-D5F8K-RT22", developer: "Chadnichok Team", appId: "ak_live_••••", region: "Dhaka", services: "Voice, Screen Share", usage: "38K min", status: "Testing" },
];

export const apiKeyRows = [
  { project: "Speed Voice", name: "Production Key", publicKey: "pub_8x92••••rtc", copyValue: "pub_8x92p4k7n2v6rtc", scope: "Voice, Video", expire: "2027-01-01", restriction: "IP + Domain" },
  { project: "Biyebee Meet", name: "Mobile App", publicKey: "pub_7n33••••rtc", copyValue: "pub_7n33m8x2r5c1rtc", scope: "Video", expire: "Never", restriction: "Domain" },
  { project: "Game Live", name: "Live SDK", publicKey: "pub_1k27••••rtc", copyValue: "pub_1k27l9s4d8q3rtc", scope: "Live, Chat", expire: "2026-12-01", restriction: "IP" },
];

export const packagePlans = [
  {
    id: "starter",
    badge: "Starter",
    price: "$29",
    monthlyPrice: "29",
    includedMinutes: "50000",
    overagePrice: "0.01",
    maxProjects: "2",
    recordingStorage: "10",
    liveStreaming: false,
    cloudRecording: false,
    prioritySupport: false,
    description: "For testing and small apps.",
    features: ["50,000 minutes", "2 projects", "Voice + Chat", "Email support"],
    action: "Edit Package",
  },
  {
    id: "professional",
    badge: "Most Popular",
    price: "$149",
    monthlyPrice: "149",
    includedMinutes: "500000",
    overagePrice: "0.002",
    maxProjects: "20",
    recordingStorage: "100",
    liveStreaming: true,
    cloudRecording: true,
    prioritySupport: true,
    description: "For production developers.",
    features: ["500,000 minutes", "20 projects", "Voice + Video + Recording", "Priority support"],
    action: "Edit Package",
    featured: true,
  },
  {
    id: "enterprise",
    badge: "Enterprise",
    price: "$499",
    monthlyPrice: "499",
    includedMinutes: "3000000",
    overagePrice: "0.001",
    maxProjects: "Unlimited",
    recordingStorage: "500",
    liveStreaming: true,
    cloudRecording: true,
    prioritySupport: true,
    description: "High-scale RTC business.",
    features: ["3M minutes", "Unlimited projects", "Live streaming", "SLA + dedicated node"],
    action: "Edit Package",
  },
  {
    id: "custom",
    badge: "Custom",
    price: "Deal",
    monthlyPrice: "",
    includedMinutes: "",
    overagePrice: "",
    maxProjects: "Custom",
    recordingStorage: "Custom",
    liveStreaming: true,
    cloudRecording: true,
    prioritySupport: true,
    description: "Manual upgrade by admin.",
    features: ["Custom minutes", "Custom price", "Dedicated billing", "White label"],
    action: "Create Offer",
  },
];

export const sdkCards = [
  { icon: "📱", title: "Flutter SDK", platform: "Mobile", version: "2.8.4", updated: "Jul 2026", file: "/sdk-downloads/flutter", docs: "/sdk/flutter-sdk-2.8.4.md", downloadName: "android-sdk-4.2.1.aar", downloadLabel: "Download AAR", checksum: "sha256:bcb838028cb4904cb20e0d39212fbbdfd0431184c41d7be5acc6047c3c14a6df" },
  { icon: "API", title: "RTC API", platform: "Backend", version: "1.0.0", updated: "Jul 2026", file: "/sdk-downloads/api", docs: "/sdk/rtc-api-integration.md", downloadName: "rtc-api-integration.md", checksum: "sha256:617e1c596ba9145792f14aac7a7d318a040d173c2cd65d6367ae42c2cbce5c20" },
];

export const sdkReleases = [
  sdkCards[0],
  sdkCards[1],
];

export const billingRows = [
  { invoice: "INV-10081", developer: "Speedo Soft", amount: "$1,200", method: "Stripe", vat: "$60", status: "Paid", date: "Jul 01", action: "View" },
  { invoice: "INV-10082", developer: "Biyebee Cloud", amount: "$90", method: "Bkash", vat: "$4.5", status: "Pending", date: "Jun 30", action: "Approve" },
  { invoice: "INV-10083", developer: "NLive", amount: "$650", method: "SSLCommerz", vat: "$32", status: "Paid", date: "Jun 29", action: "View" },
];

export const walletRows = [
  { developer: "Speedo Soft", wallet: "$2,180", reserved: "$180", bonus: "$50", lastRecharge: "Today", threshold: "$100", status: "Enabled" },
  { developer: "Biyebee Cloud", wallet: "$88", reserved: "$12", bonus: "$0", lastRecharge: "Jun 29", threshold: "$100", status: "Near Limit" },
  { developer: "NLive", wallet: "$620", reserved: "$80", bonus: "$25", lastRecharge: "Jun 28", threshold: "$100", status: "Enabled" },
];

export const monitoringRows = [
  { room: "ROOM-9981", project: "Speed Voice", host: "user_812", users: "42", duration: "00:18:29", region: "Singapore", latency: "64ms", status: "Live" },
  { room: "ROOM-9982", project: "Game Live", host: "host_21", users: "1,240", duration: "01:38:20", region: "Dubai", latency: "91ms", status: "High Load" },
  { room: "ROOM-9983", project: "Biyebee Meet", host: "agent_16", users: "8", duration: "00:07:09", region: "Mumbai", latency: "52ms", status: "Live" },
];

export const serverRows = [
  { node: "rtc-sg-01", type: "RTC Media", region: "Singapore", cpu: "42%", memory: "61%", bandwidth: "1.8Gbps", status: "Healthy", action: "Inspect" },
  { node: "turn-dubai-02", type: "TURN Relay", region: "Dubai", cpu: "66%", memory: "71%", bandwidth: "2.4Gbps", status: "Busy", action: "Scale" },
  { node: "stun-mumbai-01", type: "STUN", region: "Mumbai", cpu: "22%", memory: "34%", bandwidth: "620Mbps", status: "Healthy", action: "Inspect" },
];

export const reportRows = [
  { name: "Monthly Revenue", type: "Finance", period: "June 2026", by: "System", format: "PDF / CSV", status: "Ready", action: "Download" },
  { name: "Usage by Developer", type: "RTC Usage", period: "Last 7 days", by: "Ashik", format: "CSV", status: "Ready", action: "Download" },
  { name: "Server Health", type: "Infrastructure", period: "Today", by: "System", format: "PDF", status: "Generating", action: "View" },
];

export const securityRows = [
  { time: "Today 10:15", user: "admin@rtccloud.com", action: "settings.update", ip: "103.45.12.8", device: "Chrome Windows", risk: "Low", status: "Allowed" },
  { time: "Today 09:12", user: "unknown", action: "login.failed", ip: "185.22.1.9", device: "Linux Bot", risk: "High", status: "Blocked" },
];

export const settingsMenu = [
  "General",
  "Branding",
  "SMTP",
  "SMS Gateway",
  "Payment Gateway",
  "Storage",
  "Notification",
  "Maintenance",
];

export const supportGroups = [
  {
    title: "Open Tickets",
    tickets: [
      { title: "#T-1092 SDK integration issue", text: "Developer cannot generate Flutter token.", status: "Priority" },
      { title: "#T-1094 Billing recharge pending", text: "Manual bank payment verification.", status: "Finance" },
    ],
  },
  {
    title: "In Progress",
    tickets: [
      { title: "#T-1091 Packet loss Dubai", text: "TURN relay overloaded during live show.", status: "Technical" },
    ],
  },
  {
    title: "Resolved",
    tickets: [
      { title: "#T-1088 API key rotation", text: "Production key regenerated successfully.", status: "Done" },
    ],
  },
];

export const usageTrendLabels = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"];
export const usageTrendSeries = {
  voice: [15000, 19000, 16800, 24500, 28000, 31200, 34300],
  video: [13200, 14500, 16600, 20300, 21900, 25200, 28000],
};

export const storedDevelopersKey = "rtc-admin-html-created-developers";
export const developerDraftKey = "rtc-admin-html-developer-draft";
export const packageDraftKey = "rtc-admin-html-package-draft";
export const genericFormDraftPrefix = "rtc-admin-html-form-draft:";
export const genericFormSavedPrefix = "rtc-admin-html-form-saved:";

export const genericFormRules = {
  project: {
    title: "RTC project",
    required: ["Project Name", "Developer Account", "Primary Region"],
  },
  superAdmin: {
    title: "super admin account",
    required: ["Admin Name", "Email Address", "Password", "Phone", "Department", "Role", "Permissions"],
  },
  wallet: {
    title: "wallet recharge",
    required: ["Developer", "Recharge Amount", "Payment Method", "Transaction ID"],
  },
  server: {
    title: "server configuration",
    required: ["Server Name", "Server Type", "Region", "Public IP", "API Endpoint", "Health Check URL"],
  },
  security: {
    title: "security policy",
    required: ["Password Policy", "Session Timeout", "Login IP Whitelist"],
  },
  settings: {
    title: "platform settings",
    required: ["Platform Name", "Support Email", "Website URL", "Invoice Prefix", "VAT / Tax %", "SMTP Host", "SMTP Port", "Payment Gateway", "Storage Driver"],
  },
  support: {
    title: "support ticket",
    required: ["Ticket Subject", "Priority", "Department", "Message"],
  },
  apiKey: {
    title: "API token policy",
    required: ["Key Name", "Project"],
  },
};

export const emptyDeveloperForm = {
  name: "",
  company: "",
  email: "",
  password: "",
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

export const emptyAdminEditorForm = {
  name: "",
  email: "",
  phone: "",
  department: "Founder Office",
  role: "Owner",
  twoFactor: true,
  ipWhitelist: true,
  permissions: "",
  status: "Active",
};
