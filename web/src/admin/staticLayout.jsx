import { groupedRoutes } from "./routes.js";
import { profile } from "./staticTemplateData.js";

export function Sidebar({ activeRoute, onNavigate }) {
  return (
    <aside className="html-sidebar" aria-label="RTC Cloud navigation">
      <a className="html-brand" href="/admin" onClick={(event) => onNavigate(event, "/admin")}>
        <span className="html-brand-mark" aria-hidden="true"><span /></span>
        <span>
          <strong>RTC Cloud</strong>
          <small>Super Admin Console</small>
        </span>
      </a>

      <nav className="html-nav">
        {groupedRoutes().map((group) => (
          <section className="html-nav-group" key={group.name}>
            <p>{group.name}</p>
            {group.routes.map((route) => (
              <a
                href={route.path}
                className={`html-nav-item ${activeRoute.id === route.id ? "active" : ""}`}
                key={route.id}
                onClick={(event) => onNavigate(event, route.path)}
              >
                <span className="html-nav-icon">{route.icon}</span>
                <span>{route.label}</span>
              </a>
            ))}
          </section>
        ))}
      </nav>

      <div className="html-sidebar-card">
        <strong>RTC Minute Engine</strong>
        <p>Per-minute charging, auto suspend, wallet recharge, package upgrade and SDK access are ready for backend integration.</p>
        <a href="/admin/settings" onClick={(event) => onNavigate(event, "/admin/settings")}>Configure</a>
      </div>
    </aside>
  );
}

export function Topbar({ theme, onThemeToggle }) {
  return (
    <header className="html-topbar">
      <label className="html-search" aria-label="Search">
        <SearchIcon />
        <input type="search" placeholder="Search developer, project, invoice, API key..." />
      </label>
      <div className="html-top-actions">
        <button
          className="html-icon-button"
          type="button"
          aria-label={theme === "night" ? "Switch to day style" : "Switch to night style"}
          aria-pressed={theme === "night"}
          title={theme === "night" ? "Switch to day style" : "Switch to night style"}
          onClick={onThemeToggle}
        >
          <MoonIcon />
        </button>
        <button className="html-icon-button" type="button" aria-label="Notifications"><BellIcon /></button>
        <button className="html-icon-button" type="button" aria-label="Messages"><MailIcon /></button>
        <a className="html-profile" href="/admin/settings">
          <span>{profile.initials}</span>
          <strong>{profile.name}<small>{profile.role}</small></strong>
        </a>
      </div>
    </header>
  );
}

export function PageHeader({ page, onLogout, onQuickCreate }) {
  return (
    <header className="html-page-head">
      <div>
        <p>{page.kicker}</p>
        <h1>{page.title}</h1>
        <span>{page.description}</span>
      </div>
      <div className="html-head-actions">
        <button type="button" onClick={onLogout}>Logout</button>
        <button className="primary" type="button" onClick={onQuickCreate}>+ Quick Create</button>
      </div>
    </header>
  );
}

export function Footer() {
  return <footer className="html-footer">© 2026 RTC Cloud Platform ©</footer>;
}

export function HtmlLoginScreen({
  theme,
  email,
  password,
  statusMessage,
  isAuthenticating,
  onEmailChange,
  onPasswordChange,
  onLogin,
}) {
  return (
    <main className="html-admin html-login-page" data-theme={theme}>
      <section className="html-login-card" aria-label="Admin login">
        <div className="html-login-brand">
          <span className="html-brand-mark" aria-hidden="true"><span /></span>
          <span>
            <strong>RTC Cloud</strong>
            <small>Super Admin Console</small>
          </span>
        </div>
        <div>
          <p>Admin Access</p>
          <h1>Sign In</h1>
          <small>Use the platform admin account to continue managing RTC Cloud.</small>
        </div>
        <form className="html-login-form" onSubmit={onLogin} noValidate>
          <label>
            <span>Email Address</span>
            <input
              value={email}
              onChange={(event) => onEmailChange(event.target.value)}
              type="email"
              placeholder="admin@gmail.com"
              autoComplete="username"
              autoFocus
            />
          </label>
          <label>
            <span>Password</span>
            <input
              value={password}
              onChange={(event) => onPasswordChange(event.target.value)}
              type="password"
              placeholder="Enter admin password"
              autoComplete="current-password"
            />
          </label>
          <button className="primary" type="submit" disabled={isAuthenticating}>
            {isAuthenticating ? "Signing In" : "Sign In"}
          </button>
          {statusMessage ? <p className="html-login-status" role="status">{statusMessage}</p> : null}
        </form>
      </section>
    </main>
  );
}

export function Toast({ toast, onDismiss }) {
  if (!toast) return null;

  return (
    <aside className={`html-toast ${toast.tone}`} role="status" aria-live="polite" key={toast.id}>
      <span>{toast.message}</span>
      <button type="button" aria-label="Dismiss notification" onClick={onDismiss}>x</button>
    </aside>
  );
}

function SearchIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.8 17.2a6.4 6.4 0 1 1 0-12.8 6.4 6.4 0 0 1 0 12.8Zm5-1.4 4 4" /></svg>;
}

function MoonIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16.8 15.7A6.9 6.9 0 0 1 8.3 7.2 7 7 0 1 0 16.8 15.7Z" /></svg>;
}

function BellIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 16H6l1.3-1.7V10a4.7 4.7 0 0 1 9.4 0v4.3L18 16ZM10 19h4" /></svg>;
}

function MailIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7.5h15v10h-15z" /><path d="m5 8 7 5 7-5" /></svg>;
}
