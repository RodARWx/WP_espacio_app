import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { federation } from "@module-federation/vite";

export default defineConfig({
  plugins: [
    react(),
    federation({
      name: "mf_admin",
      filename: "remoteEntry.js",
      exposes: {
        "./AdminRoutes": "./src/AdminRoutes.tsx",
      },
      shared: {
        react: { singleton: true, requiredVersion: "^19.0.0", strictVersion: true },
        "react-dom": { singleton: true, requiredVersion: "^19.0.0", strictVersion: true },
        "react-router-dom": { singleton: true, requiredVersion: "^7.0.0" },
      },
    }),
  ],
  server: { port: 5004, strictPort: true, cors: true },
  preview: { port: 5004, strictPort: true, cors: true },
  build: { target: "esnext" },
});
