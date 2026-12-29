import assert from "node:assert/strict";
import test from "node:test";
import { buildCapacitorConfig } from "../config/capacitorConfig.mjs";

test("buildCapacitorConfig defaults to PROD appId, name, and ALB/domain allowlist", () => {
  const cfg = buildCapacitorConfig({});
  assert.equal(cfg.appId, "ec.edu.uce.espacio");
  assert.equal(cfg.appName, "ESPACIO");
  assert.equal(cfg.webDir, "../shell/dist");
  assert.equal(cfg.server.androidScheme, "https");
  assert.ok(cfg.server.allowNavigation.includes("espacio.app"));
  assert.ok(cfg.server.allowNavigation.includes("api.espacio.app"));
  assert.ok(
    cfg.server.allowNavigation.includes("espacio-alb-595386178.us-east-1.elb.amazonaws.com")
  );
});

test("buildCapacitorConfig supports QA override and extra CAPACITOR_ALLOW_NAVIGATION", () => {
  const cfg = buildCapacitorConfig({
    ESPACIO_ENV: "qa",
    CAPACITOR_ALLOW_NAVIGATION: "custom.espacio.app, extra.espacio.app",
  });
  assert.equal(cfg.appId, "ec.edu.uce.espacio.qa");
  assert.equal(cfg.appName, "ESPACIO QA");
  assert.ok(cfg.server.allowNavigation.includes("qa.espacio.app"));
  assert.ok(cfg.server.allowNavigation.includes("custom.espacio.app"));
  assert.ok(cfg.server.allowNavigation.includes("extra.espacio.app"));
});
