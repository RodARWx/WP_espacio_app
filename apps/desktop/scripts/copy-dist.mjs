import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const desktopRoot = path.resolve(__dirname, "..");

function removeSourceMaps(dirPath) {
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      removeSourceMaps(fullPath);
    } else if (entry.isFile() && entry.name.endsWith(".map")) {
      fs.rmSync(fullPath, { force: true });
    }
  }
}

export function copyFrontendDist({
  shellDist = path.resolve(desktopRoot, "..", "shell", "dist"),
  catalogDist = path.resolve(desktopRoot, "..", "mf-catalog", "dist"),
  targetDist = path.resolve(desktopRoot, "dist"),
} = {}) {
  if (!fs.existsSync(shellDist)) {
    throw new Error(
      `Missing shell build output at ${shellDist}. Run 'pnpm --filter shell build' first.`
    );
  }

  fs.rmSync(targetDist, { recursive: true, force: true });
  fs.cpSync(shellDist, targetDist, { recursive: true });

  if (fs.existsSync(catalogDist)) {
    const catalogTarget = path.join(targetDist, "mf-catalog");
    fs.mkdirSync(catalogTarget, { recursive: true });
    fs.cpSync(catalogDist, catalogTarget, { recursive: true });
  }

  removeSourceMaps(targetDist);
  return targetDist;
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const outputDir = copyFrontendDist();
  console.log(`[desktop] Copied shell + mf-catalog dist -> ${outputDir}`);
}
