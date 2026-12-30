import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    dedupe: ["react", "react-dom"],
    alias: {
      "mf_catalog/CatalogRoutes": fileURLToPath(
        new URL("../mf-catalog/src/CatalogRoutes.tsx", import.meta.url)
      ),
    },
  },
  test: {
    environment: "jsdom",
    exclude: ["**/node_modules/**", "**/dist/**", "e2e/**"],
  },
});
