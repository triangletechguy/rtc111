import type { Express } from "express";
import { existsSync } from "fs";

type RootRouteOptions = {
  port: number;
  webIndexFile: string;
};

export function registerRootRoute(app: Express, { port, webIndexFile }: RootRouteOptions) {
  app.get("/", (_req, res) => {
    if (webIndexFile && existsSync(webIndexFile)) {
      res.sendFile(webIndexFile);
      return;
    }

    res.type("html").send(`
      <!doctype html>
      <html lang="en">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <title>RTC Backend</title>
          <style>
            body {
              margin: 0;
              min-height: 100vh;
              display: grid;
              place-items: center;
              background: #f6f8fb;
              color: #172026;
              font: 16px/1.5 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
            }
            main {
              width: min(720px, calc(100% - 32px));
              padding: 28px;
              border: 1px solid #d9e0e8;
              border-radius: 8px;
              background: #fff;
              box-shadow: 0 18px 45px rgba(21, 34, 50, 0.08);
            }
            h1 {
              margin: 0 0 8px;
              font-size: 32px;
              line-height: 1.1;
            }
            p {
              margin: 0 0 14px;
              color: #52606c;
            }
            code {
              display: inline-block;
              padding: 3px 6px;
              border-radius: 4px;
              background: #eef2f7;
              color: #172026;
            }
          </style>
        </head>
        <body>
          <main>
            <h1>RTC Backend is running</h1>
            <p>Socket.IO signaling is listening on <code>localhost:${port}</code>.</p>
            <p>Health check: <code>/health</code></p>
            <p>Cloud dashboard: <code>/cloud/index.html</code> or <code>/admin-dashboard</code></p>
            <p>Admin API: <code>/admin/apps</code>, <code>/admin/billing/companies</code></p>
            <p>Compatibility token endpoint: <code>POST /rtc-token</code></p>
            <p>Client API: <code>/client/me</code>, <code>/client/users/sync</code>, <code>/client/rooms</code>, <code>/client/rtc/token</code>, <code>/client/rtc/session/start</code>, <code>/client/rtc/session/end</code>, <code>/client/billing/usage</code></p>
          </main>
        </body>
      </html>
    `);
  });
}
