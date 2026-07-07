import { createHash } from "crypto";
import express, { type Express, type RequestHandler } from "express";
import { existsSync, mkdirSync, renameSync, statSync, writeFileSync } from "fs";
import path from "path";
import { findExistingFile } from "./files";
import { readString } from "./requestReaders";

type SdkDownloadEntry = {
  id: string;
  label: string;
  platform: string;
  version: string;
  updated: string;
  fileName: string;
  docsHref: string;
  clientVisible?: boolean;
  sourcePath: string;
  uploadTargets?: string[];
};

function buildSdkDownloadEntries(): SdkDownloadEntry[] {
  const androidPublicTargets = [
    path.resolve(process.cwd(), "web/public/sdk/android-sdk-4.2.1.aar"),
    path.resolve(process.cwd(), "../web/public/sdk/android-sdk-4.2.1.aar"),
    path.resolve(__dirname, "../web/public/sdk/android-sdk-4.2.1.aar"),
    path.resolve(__dirname, "../../web/public/sdk/android-sdk-4.2.1.aar"),
    path.resolve(__dirname, "../../../web/public/sdk/android-sdk-4.2.1.aar"),
  ];
  const androidFlutterPackageTargets = [
    path.resolve(process.cwd(), "rtc_flutter_sdk/android/libs/android-sdk-4.2.1.aar"),
    path.resolve(process.cwd(), "../rtc_flutter_sdk/android/libs/android-sdk-4.2.1.aar"),
    path.resolve(__dirname, "../rtc_flutter_sdk/android/libs/android-sdk-4.2.1.aar"),
    path.resolve(__dirname, "../../rtc_flutter_sdk/android/libs/android-sdk-4.2.1.aar"),
    path.resolve(__dirname, "../../../rtc_flutter_sdk/android/libs/android-sdk-4.2.1.aar"),
  ];

  return [
    {
      id: "android",
      label: "Android SDK (.aar)",
      platform: "Android",
      version: "4.2.1",
      updated: "Jul 2026",
      fileName: "android-sdk-4.2.1.aar",
      docsHref: "/sdk/android-sdk-4.2.1.md",
      clientVisible: false,
      sourcePath: findExistingFile([
        ...androidPublicTargets,
        path.resolve(
          process.cwd(),
          "rtc-android-sdk/rtc-default-sdk/build/outputs/aar/rtc-default-sdk-release-self-contained.aar",
        ),
        path.resolve(
          process.cwd(),
          "../rtc-android-sdk/rtc-default-sdk/build/outputs/aar/rtc-default-sdk-release-self-contained.aar",
        ),
        path.resolve(
          __dirname,
          "../../rtc-android-sdk/rtc-default-sdk/build/outputs/aar/rtc-default-sdk-release-self-contained.aar",
        ),
        path.resolve(
          __dirname,
          "../../../rtc-android-sdk/rtc-default-sdk/build/outputs/aar/rtc-default-sdk-release-self-contained.aar",
        ),
      ]),
      uploadTargets: [
        resolveUploadTarget(androidPublicTargets),
        resolveUploadTarget(androidFlutterPackageTargets),
      ].filter(Boolean),
    },
    {
      id: "flutter",
      label: "Flutter SDK",
      platform: "Mobile",
      version: "2.8.4",
      updated: "Jul 2026",
      fileName: "android-sdk-4.2.1.aar",
      docsHref: "/sdk/flutter-sdk-2.8.4.md",
      clientVisible: true,
      sourcePath: findExistingFile([
        ...androidPublicTargets,
        ...androidFlutterPackageTargets,
      ]),
    },
    {
      id: "api",
      label: "RTC API",
      platform: "Backend",
      version: "1.0.0",
      updated: "Jul 2026",
      fileName: "rtc-api-integration.md",
      docsHref: "/sdk/rtc-api-integration.md",
      clientVisible: true,
      sourcePath: findExistingFile([
        path.resolve(process.cwd(), "web/public/sdk/rtc-api-integration.md"),
        path.resolve(process.cwd(), "../web/public/sdk/rtc-api-integration.md"),
        path.resolve(__dirname, "../web/public/sdk/rtc-api-integration.md"),
        path.resolve(__dirname, "../../web/public/sdk/rtc-api-integration.md"),
        path.resolve(__dirname, "../../../web/public/sdk/rtc-api-integration.md"),
        path.resolve(process.cwd(), "docs/api-only-integration.md"),
        path.resolve(process.cwd(), "../docs/api-only-integration.md"),
        path.resolve(__dirname, "../docs/api-only-integration.md"),
        path.resolve(__dirname, "../../docs/api-only-integration.md"),
        path.resolve(__dirname, "../../../docs/api-only-integration.md"),
      ]),
    },
  ];
}

export function registerSdkDownloadRoutes(
  app: Express,
  options: { requireAdminAuth?: RequestHandler } = {},
) {
  const requireAdminAuth = options.requireAdminAuth ?? ((_req, _res, next) => next());

  app.get("/sdk-downloads", (_req, res) => {
    const sdkDownloadEntries = buildSdkDownloadEntries();

    res.json({
      downloads: sdkDownloadEntries.map((entry) => ({
        id: entry.id,
        label: entry.label,
        platform: entry.platform,
        version: entry.version,
        updated: entry.updated,
        fileName: entry.fileName,
        file_name: entry.fileName,
        docsHref: entry.docsHref,
        docs_href: entry.docsHref,
        clientVisible: entry.clientVisible !== false,
        client_visible: entry.clientVisible !== false,
        available: Boolean(entry.sourcePath),
        href: `/sdk-downloads/${entry.id}`,
        uploadable: Boolean(entry.uploadTargets?.length),
      })),
    });
  });

  app.get("/sdk-downloads/:downloadId", (req, res) => {
    const sdkDownloadEntries = buildSdkDownloadEntries();
    const downloadId = readString(req.params.downloadId);
    const entry = sdkDownloadEntries.find((candidate) => candidate.id === downloadId);

    if (!entry || !entry.sourcePath) {
      res.status(404).json({ error: "SDK download not found" });
      return;
    }

    res.download(entry.sourcePath, entry.fileName);
  });

  app.put(
    "/admin/sdk-downloads/:downloadId",
    requireAdminAuth,
    express.raw({
      type: "*/*",
      limit: "256mb",
    }),
    (req, res) => {
      const sdkDownloadEntries = buildSdkDownloadEntries();
      const downloadId = readString(req.params.downloadId);
      const entry = sdkDownloadEntries.find((candidate) => candidate.id === downloadId);
      const fileName = readString(req.header("x-sdk-file-name")) || entry?.fileName || "";
      const body = req.body;

      if (!entry || !entry.uploadTargets?.length) {
        res.status(404).json({ error: "SDK upload target not found" });
        return;
      }

      if (!Buffer.isBuffer(body) || body.length === 0) {
        res.status(400).json({ error: "SDK file body is required" });
        return;
      }

      if (entry.id === "android") {
        if (!fileName.toLowerCase().endsWith(".aar")) {
          res.status(400).json({ error: "Android SDK upload must be an .aar file" });
          return;
        }

        if (!isZipArchive(body)) {
          res.status(400).json({ error: "Android SDK AAR must be a valid zip archive" });
          return;
        }
      }

      const uniqueTargets = Array.from(new Set(entry.uploadTargets));

      for (const targetPath of uniqueTargets) {
        writeArtifactAtomically(targetPath, body);
      }

      const sourcePath = findExistingFile(uniqueTargets);
      const stat = sourcePath ? statSync(sourcePath) : undefined;
      const sha256 = createHash("sha256").update(body).digest("hex");

      res.json({
        uploaded: true,
        id: entry.id,
        label: entry.label,
        platform: entry.platform,
        version: entry.version,
        updated: entry.updated,
        fileName: entry.fileName,
        file_name: entry.fileName,
        docsHref: entry.docsHref,
        docs_href: entry.docsHref,
        clientVisible: entry.clientVisible !== false,
        client_visible: entry.clientVisible !== false,
        href: `/sdk-downloads/${entry.id}`,
        size: body.length,
        storedSize: stat?.size ?? body.length,
        stored_size: stat?.size ?? body.length,
        sha256,
        targets: uniqueTargets,
      });
    },
  );
}

function resolveUploadTarget(candidates: string[]) {
  return (
    candidates.find((candidate) => existsSync(candidate)) ||
    candidates.find((candidate) => existsSync(path.dirname(candidate))) ||
    candidates[0] ||
    ""
  );
}

function writeArtifactAtomically(targetPath: string, body: Buffer) {
  mkdirSync(path.dirname(targetPath), { recursive: true });
  const tempPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;

  writeFileSync(tempPath, body);
  renameSync(tempPath, targetPath);
}

function isZipArchive(body: Buffer) {
  return body.length >= 4 &&
    body[0] === 0x50 &&
    body[1] === 0x4b &&
    [0x03, 0x05, 0x07].includes(body[2]) &&
    [0x04, 0x06, 0x08].includes(body[3]);
}
