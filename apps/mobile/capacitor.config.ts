import type { CapacitorConfig } from "@capacitor/cli";
import { buildCapacitorConfig } from "./config/capacitorConfig.mjs";

const config: CapacitorConfig = buildCapacitorConfig(process.env);

export default config;
