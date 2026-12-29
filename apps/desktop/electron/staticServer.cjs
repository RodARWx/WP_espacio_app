const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
};

function getMimeType(filePath) {
  return MIME_TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream";
}

function isPathInside(rootDir, targetPath) {
  const relative = path.relative(rootDir, targetPath);
  return relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative);
}

/**
 * Resolves a request pathname within distDir safely (preventing path traversal)
 * and falls back to index.html for client-side SPA routes (e.g. /catalog, /visits).
 */
function resolveStaticAsset(distDir, requestUrl = "/") {
  const rootDir = path.resolve(distDir);
  const rawPathname = (requestUrl.split("?")[0] || "/").replace(/^\/+/, "");

  let decodedPathname;
  try {
    decodedPathname = decodeURIComponent(rawPathname);
  } catch {
    return { status: 400, filePath: null };
  }

  const normalizedRel = path.posix.normalize(decodedPathname.replace(/\\/g, "/"));
  if (normalizedRel.startsWith("..")) {
    return { status: 403, filePath: null };
  }

  const candidate = path.resolve(rootDir, normalizedRel === "." ? "index.html" : normalizedRel);
  if (candidate !== path.join(rootDir, "index.html") && !isPathInside(rootDir, candidate)) {
    return { status: 403, filePath: null };
  }

  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    return { status: 200, filePath: candidate };
  }

  // Missing explicit asset file (e.g. .js / .css / .map) must return 404 rather than HTML.
  if (path.extname(normalizedRel)) {
    return { status: 404, filePath: null };
  }

  const spaIndex = path.join(rootDir, "index.html");
  if (fs.existsSync(spaIndex) && fs.statSync(spaIndex).isFile()) {
    return { status: 200, filePath: spaIndex };
  }

  return { status: 404, filePath: null };
}

function listenOnPort(server, host, port) {
  return new Promise((resolve, reject) => {
    const onError = (err) => {
      server.off("listening", onListening);
      reject(err);
    };
    const onListening = () => {
      server.off("error", onError);
      resolve(server.address());
    };
    server.once("error", onError);
    server.once("listening", onListening);
    server.listen(port, host);
  });
}

/**
 * Starts a loopback-only HTTP server for the bundled Electron frontend dist.
 * Prefers port 5173/3000 so Keycloak OIDC redirect_uri allowlists match cleanly.
 */
async function startDesktopStaticServer(distDir, preferredPorts = [5173, 3000, 0]) {
  const server = http.createServer((req, res) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Method Not Allowed");
      return;
    }

    const resolved = resolveStaticAsset(distDir, req.url || "/");
    if (!resolved.filePath) {
      res.writeHead(resolved.status, { "Content-Type": "text/plain; charset=utf-8" });
      res.end(resolved.status === 403 ? "Forbidden" : "Not Found");
      return;
    }

    res.writeHead(200, {
      "Content-Type": getMimeType(resolved.filePath),
      "X-Content-Type-Options": "nosniff",
    });

    if (req.method === "HEAD") {
      res.end();
      return;
    }

    fs.createReadStream(resolved.filePath).pipe(res);
  });

  let boundAddress = null;
  let lastError = null;
  for (const port of preferredPorts) {
    try {
      boundAddress = await listenOnPort(server, "127.0.0.1", port);
      break;
    } catch (err) {
      lastError = err;
    }
  }

  if (!boundAddress) {
    throw lastError || new Error("Unable to bind desktop static HTTP server");
  }

  return {
    server,
    port: boundAddress.port,
    url: `http://localhost:${boundAddress.port}`,
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
      }),
  };
}

module.exports = {
  resolveStaticAsset,
  startDesktopStaticServer,
};
