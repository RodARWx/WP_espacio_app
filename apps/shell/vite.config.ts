import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { federation } from "@module-federation/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "");
  const catalogEntry =
    env.VITE_MF_CATALOG_URL || "http://localhost:5001/remoteEntry.js";
  const hostEntry =
    env.VITE_MF_HOST_URL || "http://localhost:5003/remoteEntry.js";
  const adminEntry =
    env.VITE_MF_ADMIN_URL || "http://localhost:5004/remoteEntry.js";

  return {
    plugins: [
      react(),
      federation({
        name: "shell",
        remotes: {
          mf_catalog: {
            type: "module",
            name: "mf_catalog",
            entry: catalogEntry,
            entryGlobalName: "mf_catalog",
            shareScope: "default",
          },
          mf_host: {
            type: "module",
            name: "mf_host",
            entry: hostEntry,
            entryGlobalName: "mf_host",
            shareScope: "default",
          },
          mf_admin: {
            type: "module",
            name: "mf_admin",
            entry: adminEntry,
            entryGlobalName: "mf_admin",
            shareScope: "default",
          },
        },
        shared: {
          react: {
            singleton: true,
            requiredVersion: "^19.0.0",
            strictVersion: true,
          },
          "react-dom": {
            singleton: true,
            requiredVersion: "^19.0.0",
            strictVersion: true,
          },
          "react-router-dom": {
            singleton: true,
            requiredVersion: "^7.0.0",
          },
        },
      }),
    ],
    resolve: {
      dedupe: ["react", "react-dom"],
    },
    server: {
      port: 5000,
      strictPort: true,
    },
    preview: {
      port: 5000,
      strictPort: true,
    },
    build: {
      target: "esnext",
    },
  };
});
