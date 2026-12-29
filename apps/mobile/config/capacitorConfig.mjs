export const DEFAULT_PROD_ALLOW_NAVIGATION = [
  "espacio.app",
  "api.espacio.app",
  "auth.espacio.app",
  "auth-qa.espacio.app",
  "espacio-alb-595386178.us-east-1.elb.amazonaws.com",
];

export const DEFAULT_QA_ALLOW_NAVIGATION = [
  "qa.espacio.app",
  "qa-api.espacio.app",
  "auth-qa.espacio.app",
  "espacio-alb-qa-1139937850.us-east-1.elb.amazonaws.com",
];

export function buildCapacitorConfig(env = process.env) {
  const targetEnv = (env.ESPACIO_ENV || "prod").trim().toLowerCase() === "qa" ? "qa" : "prod";
  const isQa = targetEnv === "qa";

  const extraNav = (env.CAPACITOR_ALLOW_NAVIGATION || "")
    .split(",")
    .map((host) => host.trim())
    .filter(Boolean);

  const allowNavigation = Array.from(
    new Set([
      ...(isQa ? DEFAULT_QA_ALLOW_NAVIGATION : DEFAULT_PROD_ALLOW_NAVIGATION),
      ...extraNav,
    ])
  );

  return {
    appId: isQa ? "ec.edu.uce.espacio.qa" : "ec.edu.uce.espacio",
    appName: isQa ? "ESPACIO QA" : "ESPACIO",
    webDir: "../shell/dist",
    server: {
      androidScheme: "https",
      allowNavigation,
    },
  };
}
