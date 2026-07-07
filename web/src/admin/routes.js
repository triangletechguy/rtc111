export const ADMIN_ROOT = "/admin";

export const ROUTES = [
  {
    id: "overview",
    path: "/admin",
    label: "Overview",
    group: "Main",
    title: "Super Admin Dashboard",
    description: "Manage developer accounts, packages, minute-wise billing, SDK access, live calls and RTC infrastructure from one console.",
    icon: "⌘",
  },
  {
    id: "developers",
    path: "/admin/developers",
    label: "Developers",
    group: "Main",
    title: "Developers",
    description: "Review companies, developer workspaces, service status, packages and usage thresholds.",
    icon: "👨‍💻",
  },
  {
    id: "createDeveloper",
    path: "/admin/create-developer",
    label: "Create Developer",
    group: "Main",
    title: "Create Developer Workspace",
    description: "Create a company workspace, attach the first RTC app and hand off live SDK credentials.",
    icon: "＋",
  },
  {
    id: "admins",
    path: "/admin/admins",
    label: "Super Admins",
    group: "Main",
    title: "Super Admins",
    description: "Current admin identity, secure session status and access control readiness.",
    icon: "🛡",
  },
  {
    id: "createAdmin",
    path: "/admin/create-admin",
    label: "Create Admin",
    group: "Main",
    title: "Create Super Admin",
    description: "Create separate Super Admin account for operations, billing, support or technical team.",
    icon: "＋",
  },
  {
    id: "projects",
    path: "/admin/projects",
    label: "RTC Projects",
    group: "RTC Business",
    title: "RTC Projects",
    description: "Inspect production RTC apps, API credentials, company ownership and package assignment.",
    icon: "📡",
  },
  {
    id: "createProject",
    path: "/admin/create-project",
    label: "Create Project",
    group: "RTC Business",
    title: "Create RTC Project",
    description: "Create an Android, web or cross-platform RTC project and verify token issuance immediately.",
    icon: "＋",
  },
  {
    id: "packages",
    path: "/admin/packages",
    label: "Packages",
    group: "RTC Business",
    title: "Package Management",
    description: "Create minute-wise RTC packages and let Super Admin upgrade or customize package for any developer.",
    icon: "📦",
  },
  {
    id: "sdk",
    path: "/admin/sdk",
    label: "SDK Center",
    group: "RTC Business",
    title: "SDK Center",
    description: "Download platform SDKs and copy environment values for selected apps.",
    icon: "⬇",
  },
  {
    id: "apiKeys",
    path: "/admin/api-keys",
    label: "API Keys",
    group: "RTC Business",
    title: "API Keys",
    description: "Audit app IDs, app keys, scopes and key availability for every RTC project.",
    icon: "🔑",
  },
  {
    id: "billing",
    path: "/admin/billing",
    label: "Billing",
    group: "Finance & Ops",
    title: "Billing",
    description: "Monitor estimated revenue, billable minutes, package rates and invoice readiness.",
    icon: "💳",
  },
  {
    id: "wallet",
    path: "/admin/wallet",
    label: "Wallet",
    group: "Finance & Ops",
    title: "Wallet & Minute Control",
    description: "Top up company minutes, control packages and suspend or restore RTC service.",
    icon: "👛",
  },
  {
    id: "monitoring",
    path: "/admin/live-monitoring",
    label: "Live Monitoring",
    group: "Finance & Ops",
    title: "Live Monitoring",
    description: "Track active sessions, connected users, rooms, issued tokens and live server load.",
    icon: "📊",
  },
  {
    id: "servers",
    path: "/admin/servers",
    label: "Servers",
    group: "Finance & Ops",
    title: "Servers",
    description: "Backend health, signaling uptime and current room/session pressure.",
    icon: "🖥",
  },
  {
    id: "reports",
    path: "/admin/reports",
    label: "Reports",
    group: "Finance & Ops",
    title: "Reports",
    description: "Operational report cards generated from current companies, apps and usage data.",
    icon: "📈",
  },
  {
    id: "security",
    path: "/admin/security",
    label: "Security",
    group: "Control",
    title: "Security",
    description: "Review disabled apps, key exposure, token issuance and admin session coverage.",
    icon: "🔐",
  },
  {
    id: "settings",
    path: "/admin/settings",
    label: "Settings",
    group: "Control",
    title: "Settings",
    description: "Update the admin login and operational defaults used by the console.",
    icon: "⚙",
  },
  {
    id: "support",
    path: "/admin/support",
    label: "Support",
    group: "Control",
    title: "Support",
    description: "Condition-based support queues for low balance, disabled service and SDK readiness.",
    icon: "🎧",
  },
];

export const ROUTE_ALIASES = new Map([
  ["/admin-dashboard", "/admin"],
  ["/admin/dashboard", "/admin"],
  ["/admin/super-admin-dashboard", "/admin"],
  ["/admin/monitoring", "/admin/live-monitoring"],
  ["/admin/profile", "/admin/settings"],
  ["/admin/developer-dashboard", "/admin"],
  ["/admin/developer-projects", "/admin/projects"],
  ["/admin/developer-sdk", "/admin/sdk"],
  ["/admin/developer-billing", "/admin/billing"],
  ["/overview", "/admin"],
  ["/developers", "/admin/developers"],
  ["/create-developer", "/admin/create-developer"],
  ["/admins", "/admin/admins"],
  ["/create-admin", "/admin/create-admin"],
  ["/projects", "/admin/projects"],
  ["/create-project", "/admin/create-project"],
  ["/packages", "/admin/packages"],
  ["/sdk", "/admin/sdk"],
  ["/api-keys", "/admin/api-keys"],
  ["/billing", "/admin/billing"],
  ["/wallet", "/admin/wallet"],
  ["/live-monitoring", "/admin/live-monitoring"],
  ["/servers", "/admin/servers"],
  ["/reports", "/admin/reports"],
  ["/security", "/admin/security"],
  ["/settings", "/admin/settings"],
  ["/support", "/admin/support"],
]);

export function normalizeAdminPath(pathname) {
  let path = pathname || ADMIN_ROOT;

  if (path.endsWith("/") && path !== "/") {
    path = path.slice(0, -1);
  }

  const cloudMatch = path.match(/^\/cloud\/(.+)\.html$/);
  if (cloudMatch) {
    const page = cloudMatch[1];
    if (page === "index" || page === "super-admin-dashboard") return ADMIN_ROOT;
    return `${ADMIN_ROOT}/${page}`;
  }

  if (path.endsWith(".html")) {
    path = path.slice(0, -5);
  }

  return ROUTE_ALIASES.get(path) || path;
}

export function getRouteForPath(pathname) {
  const normalizedPath = normalizeAdminPath(pathname);
  return ROUTES.find((route) => route.path === normalizedPath) || ROUTES[0];
}

export function groupedRoutes() {
  return ROUTES.reduce((groups, route) => {
    const group = groups.find((item) => item.name === route.group);
    if (group) {
      group.routes.push(route);
    } else {
      groups.push({ name: route.group, routes: [route] });
    }
    return groups;
  }, []);
}
