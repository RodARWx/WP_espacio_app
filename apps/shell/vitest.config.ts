import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    dedupe: ["react", "react-dom"],
    alias: {
      "mf_catalog/CatalogRoutes": fileURLToPath(
        new URL("../mf-catalog/src/CatalogRoutes.tsx", import.meta.url)
      ),
      "mf_host/HostRoutes": fileURLToPath(
        new URL("../mf-host/src/HostRoutes.tsx", import.meta.url)
      ),
      "mf_admin/AdminRoutes": fileURLToPath(
        new URL("../mf-admin/src/AdminRoutes.tsx", import.meta.url)
      ),
    },
  },
  test: {
    environment: "jsdom",
  },
});
