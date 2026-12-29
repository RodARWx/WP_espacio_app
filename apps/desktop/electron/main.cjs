const { app, BrowserWindow, shell } = require("electron");
const path = require("node:path");
const { startDesktopStaticServer } = require("./staticServer.cjs");

const DEFAULT_PROD_API_URL = "http://espacio-alb-595386178.us-east-1.elb.amazonaws.com";
const DEFAULT_QA_API_URL = "http://espacio-alb-qa-1139937850.us-east-1.elb.amazonaws.com:8080";

function resolveDesktopConfig(env = process.env) {
  const targetEnv = (env.ESPACIO_ENV || "prod").trim().toLowerCase() === "qa" ? "qa" : "prod";
  const defaultApiUrl = targetEnv === "qa" ? DEFAULT_QA_API_URL : DEFAULT_PROD_API_URL;
  const apiBaseUrl = (env.ESPACIO_API_BASE_URL || env.VITE_API_GATEWAY_URL || defaultApiUrl)
    .trim()
    .replace(/\/+$/, "");

  return {
    targetEnv,
    appTitle: targetEnv === "qa" ? "ESPACIO QA" : "ESPACIO",
    apiBaseUrl,
  };
}

function isAllowedExternalUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

let activeStaticServer = null;

async function createMainWindow() {
  const config = resolveDesktopConfig(process.env);
  const distDir = path.join(__dirname, "..", "dist");

  if (!activeStaticServer) {
    activeStaticServer = await startDesktopStaticServer(distDir);
  }

  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    title: `${config.appTitle} (${config.apiBaseUrl})`,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedExternalUrl(url)) {
      void shell.openExternal(url);
    }
    return { action: "deny" };
  });

  await mainWindow.loadURL(`${activeStaticServer.url}/catalog`);
}

if (require.main === module) {
  app.whenReady().then(async () => {
    await createMainWindow();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        void createMainWindow();
      }
    });
  });

  app.on("will-quit", () => {
    if (activeStaticServer) {
      void activeStaticServer.close();
      activeStaticServer = null;
    }
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
      app.quit();
    }
  });
}

module.exports = {
  resolveDesktopConfig,
  isAllowedExternalUrl,
};
