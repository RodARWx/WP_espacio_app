import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appsDir = path.resolve(__dirname, "..", "..");
const require = createRequire(import.meta.url);

const appArg = process.argv[2];

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

function startPublicQrServer(port = 4321) {
  const distDir = path.join(appsDir, "public-qr", "dist");
  const server = http.createServer((req, res) => {
    const pathname = (req.url || "/").split("?")[0];
    const rel = decodeURIComponent(pathname).replace(/^\/+/, "");
    const candidate = path.resolve(distDir, rel || "index.html");

    let filePath = null;
    if (candidate.startsWith(path.resolve(distDir)) && fs.existsSync(candidate)) {
      const stat = fs.statSync(candidate);
      if (stat.isFile()) {
        filePath = candidate;
      } else if (stat.isDirectory() && fs.existsSync(path.join(candidate, "index.html"))) {
        filePath = path.join(candidate, "index.html");
      }
    }

    if (!filePath && pathname.startsWith("/p/")) {
      const pIndex = path.join(distDir, "p", "index.html");
      if (fs.existsSync(pIndex)) {
        filePath = pIndex;
      }
    }

    if (!filePath && !path.extname(rel)) {
      const rootIndex = path.join(distDir, "index.html");
      if (fs.existsSync(rootIndex)) {
        filePath = rootIndex;
      }
    }

    if (!filePath) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }

    const mime = MIME_TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": mime });
    fs.createReadStream(filePath).pipe(res);
  });

  server.listen(port, "127.0.0.1", () => {
    console.log(`[e2e-preview] public-qr listening on http://localhost:${port}`);
  });
}

function startVitePreview(appFolder, port) {
  const appPath = path.join(appsDir, appFolder);
  const vitePkgPath = require.resolve("vite/package.json", { paths: [appPath] });
  const viteBin = path.join(path.dirname(vitePkgPath), "bin", "vite.js");
  const child = spawn(process.execPath, [viteBin, "preview", "--port", String(port), "--strictPort"], {
    cwd: appPath,
    stdio: "inherit",
  });
  child.on("exit", (code) => process.exit(code ?? 0));
  process.on("SIGTERM", () => child.kill("SIGTERM"));
  process.on("SIGINT", () => child.kill("SIGINT"));
}

if (appArg === "mf-catalog") {
  startVitePreview("mf-catalog", 5001);
} else if (appArg === "shell") {
  startVitePreview("shell", 5000);
} else if (appArg === "public-qr") {
  startPublicQrServer(4321);
} else {
  console.error("Usage: node preview-server.mjs <mf-catalog|shell|public-qr>");
  process.exit(1);
}
