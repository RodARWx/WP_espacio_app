import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { copyFrontendDist } from "../scripts/copy-dist.mjs";

const require = createRequire(import.meta.url);
const { resolveStaticAsset, startDesktopStaticServer } = require("../electron/staticServer.cjs");
const { resolveDesktopConfig, isAllowedExternalUrl } = require("../electron/main.cjs");

test("resolveDesktopConfig defaults to PROD and supports QA override", () => {
  const prod = resolveDesktopConfig({});
  assert.equal(prod.targetEnv, "prod");
  assert.equal(prod.appTitle, "ESPACIO");
  assert.equal(
    prod.apiBaseUrl,
    "http://espacio-alb-595386178.us-east-1.elb.amazonaws.com"
  );

  const custom = resolveDesktopConfig({
    ESPACIO_ENV: "prod",
    ESPACIO_API_BASE_URL: "https://api.espacio.app/",
  });
  assert.equal(custom.apiBaseUrl, "https://api.espacio.app");

  const qa = resolveDesktopConfig({ ESPACIO_ENV: "qa" });
  assert.equal(qa.targetEnv, "qa");
  assert.equal(qa.appTitle, "ESPACIO QA");
});

test("isAllowedExternalUrl permits only http/https URLs", () => {
  assert.equal(isAllowedExternalUrl("https://auth-qa.espacio.app/realms/espacio-qa"), true);
  assert.equal(isAllowedExternalUrl("http://localhost:8443"), true);
  assert.equal(isAllowedExternalUrl("file:///C:/Windows/System32"), false);
  assert.equal(isAllowedExternalUrl("javascript:alert(1)"), false);
});

test("copyFrontendDist bundles shell and mf-catalog while stripping sourcemaps", () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "espacio-desktop-copy-"));
  try {
    const shellDist = path.join(tmpRoot, "shell-dist");
    const catalogDist = path.join(tmpRoot, "catalog-dist");
    const targetDist = path.join(tmpRoot, "target-dist");

    fs.mkdirSync(path.join(shellDist, "assets"), { recursive: true });
    fs.writeFileSync(path.join(shellDist, "index.html"), "<html>shell</html>");
    fs.writeFileSync(path.join(shellDist, "assets", "app.js"), "console.log('shell');");
    fs.writeFileSync(path.join(shellDist, "assets", "app.js.map"), "{}");

    fs.mkdirSync(catalogDist, { recursive: true });
    fs.writeFileSync(path.join(catalogDist, "remoteEntry.js"), "export default {};");
    fs.writeFileSync(path.join(catalogDist, "remoteEntry.js.map"), "{}");

    copyFrontendDist({ shellDist, catalogDist, targetDist });

    assert.equal(fs.existsSync(path.join(targetDist, "index.html")), true);
    assert.equal(fs.existsSync(path.join(targetDist, "mf-catalog", "remoteEntry.js")), true);
    assert.equal(fs.existsSync(path.join(targetDist, "assets", "app.js.map")), false);
    assert.equal(fs.existsSync(path.join(targetDist, "mf-catalog", "remoteEntry.js.map")), false);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test("desktop static server serves SPA routes, mf-catalog assets, and blocks traversal", async () => {
  const tmpDist = fs.mkdtempSync(path.join(os.tmpdir(), "espacio-desktop-srv-"));
  fs.mkdirSync(path.join(tmpDist, "mf-catalog"), { recursive: true });
  fs.writeFileSync(path.join(tmpDist, "index.html"), "<!doctype html><html><body>ESPACIO</body></html>");
  fs.writeFileSync(path.join(tmpDist, "mf-catalog", "remoteEntry.js"), "export const ok = true;");

  assert.equal(resolveStaticAsset(tmpDist, "/../../etc/passwd").status, 403);
  assert.equal(resolveStaticAsset(tmpDist, "/missing.js").status, 404);
  assert.equal(
    resolveStaticAsset(tmpDist, "/catalog").filePath,
    path.join(tmpDist, "index.html")
  );

  const server = await startDesktopStaticServer(tmpDist, [0]);
  try {
    const spaRes = await fetch(`${server.url}/visits`);
    assert.equal(spaRes.status, 200);
    assert.match(await spaRes.text(), /ESPACIO/);

    const remoteRes = await fetch(`${server.url}/mf-catalog/remoteEntry.js`);
    assert.equal(remoteRes.status, 200);
    assert.match(await remoteRes.text(), /export const ok = true/);

    const missingRes = await fetch(`${server.url}/assets/not-found.js`);
    assert.equal(missingRes.status, 404);
  } finally {
    await server.close();
    fs.rmSync(tmpDist, { recursive: true, force: true });
  }
});
