import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "ec.edu.uce.espacio.qa",
  appName: "ESPACIO QA",
  webDir: "../shell/dist",
  server: {
    androidScheme: "https",
    allowNavigation: ["qa.espacio.app", "qa-api.espacio.app"],
  },
};

export default config;
