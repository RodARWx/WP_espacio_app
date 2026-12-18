import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { federation } from "@module-federation/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "");
  const base = env.VITE_MF_CATALOG_BASE?.trim() || "/";

  return {
    base,
    plugins: [
      react(),
      federation({
        name: "mf_catalog",
        filename: "remoteEntry.js",
        exposes: {
          "./CatalogRoutes": "./src/CatalogRoutes.tsx",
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
    server: {
      port: 5001,
      strictPort: true,
      cors: true,
    },
    preview: {
      port: 5001,
      strictPort: true,
      cors: true,
    },
    build: {
      target: "esnext",
    },
  };
});
