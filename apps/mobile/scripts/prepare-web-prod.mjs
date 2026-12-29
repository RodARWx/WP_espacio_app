import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..", "..", "..");

const PROD_DEFAULTS = {
  VITE_API_GATEWAY_URL: "http://espacio-alb-595386178.us-east-1.elb.amazonaws.com",
  VITE_KEYCLOAK_URL: "https://auth-qa.espacio.app",
  VITE_KEYCLOAK_REALM: "espacio-qa",
  VITE_KEYCLOAK_CLIENT_ID: "espacio-web-qa",
  VITE_APP_ENV: "prod",
};

const env = {
  ...process.env,
  VITE_API_GATEWAY_URL: process.env.VITE_API_GATEWAY_URL || PROD_DEFAULTS.VITE_API_GATEWAY_URL,
  VITE_KEYCLOAK_URL: process.env.VITE_KEYCLOAK_URL || PROD_DEFAULTS.VITE_KEYCLOAK_URL,
  VITE_KEYCLOAK_REALM: process.env.VITE_KEYCLOAK_REALM || PROD_DEFAULTS.VITE_KEYCLOAK_REALM,
  VITE_KEYCLOAK_CLIENT_ID: process.env.VITE_KEYCLOAK_CLIENT_ID || PROD_DEFAULTS.VITE_KEYCLOAK_CLIENT_ID,
  VITE_APP_ENV: process.env.VITE_APP_ENV || PROD_DEFAULTS.VITE_APP_ENV,
};

function runPnpm(args, extraEnv = {}) {
  const command = process.platform === "win32" ? "cmd.exe" : "pnpm";
  const commandArgs =
    process.platform === "win32" ? ["/c", "npx", "--yes", "pnpm@9.15.0", ...args] : args;

  execFileSync(command, commandArgs, {
    cwd: repoRoot,
    stdio: "inherit",
    env: { ...env, ...extraEnv },
  });
}

runPnpm(["--filter", "@espacio/mf-catalog", "build"], {
  VITE_MF_CATALOG_BASE: "/mf-catalog/",
});

runPnpm(["--filter", "shell", "build"], {
  VITE_MF_CATALOG_URL: "/mf-catalog/remoteEntry.js",
});

const catalogDist = path.join(repoRoot, "apps", "mf-catalog", "dist");
const shellCatalogTarget = path.join(repoRoot, "apps", "shell", "dist", "mf-catalog");
fs.rmSync(shellCatalogTarget, { recursive: true, force: true });
fs.mkdirSync(shellCatalogTarget, { recursive: true });
fs.cpSync(catalogDist, shellCatalogTarget, { recursive: true });
console.log(`[mobile] Synced mf-catalog dist into ${shellCatalogTarget}`);
