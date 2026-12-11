import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const desktopRoot = path.resolve(__dirname, "..");
const shellDist = path.resolve(desktopRoot, "..", "shell", "dist");
const targetDist = path.resolve(desktopRoot, "dist");

if (!fs.existsSync(shellDist)) {
  throw new Error(`Missing shell build output at ${shellDist}. Run 'pnpm --filter shell build' first.`);
}

fs.rmSync(targetDist, { recursive: true, force: true });
fs.cpSync(shellDist, targetDist, { recursive: true });
console.log(`[desktop] Copied ${shellDist} -> ${targetDist}`);
