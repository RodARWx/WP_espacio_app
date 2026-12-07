import React, { Suspense, lazy } from "react";
import { Link, Navigate, Route, Routes } from "react-router-dom";
import { ESPACIO_THEME_TOKENS } from "@espacio/ui";
import { HttpWorkspaceRepository } from "./adapters/HttpWorkspaceRepository";
import { NetworkSyncBanner } from "./components/NetworkSyncBanner";
import { RemoteErrorBoundary } from "./components/RemoteErrorBoundary";
import { Phase2FormsView } from "./views/Phase2FormsView";
import { WorkspaceOverviewView } from "./views/WorkspaceOverviewView";

const CatalogRoutes = lazy(() => import("mf_catalog/CatalogRoutes"));
const workspaceRepository = new HttpWorkspaceRepository();

/**
 * Top-level Module Federation host shell routing to federated remote modules
 * and composing MVVM repository adapters at the root.
 */
export function App() {
  return (
    <div
      style={{
        fontFamily: "system-ui, sans-serif",
        margin: "0 auto",
        maxWidth: "64rem",
        padding: "1.5rem",
        backgroundColor: ESPACIO_THEME_TOKENS.background,
        color: ESPACIO_THEME_TOKENS.text,
        minHeight: "100vh",
      }}
    >
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: `2px solid ${ESPACIO_THEME_TOKENS.accent}`,
          paddingBottom: "1rem",
          marginBottom: "1.5rem",
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: "1.5rem", color: ESPACIO_THEME_TOKENS.primary }}>
            ESPACIO Shell
          </h1>
          <small style={{ color: ESPACIO_THEME_TOKENS.muted }}>
            React {React.version} &bull; Vite Module Federation Host
          </small>
        </div>
        <nav style={{ display: "flex", gap: "1rem" }}>
          <Link to="/catalog" style={{ color: ESPACIO_THEME_TOKENS.primary, fontWeight: 600 }}>
            Catalog Remote
          </Link>
        </nav>
      </header>

      <NetworkSyncBanner />
      <WorkspaceOverviewView repository={workspaceRepository} />
      <Phase2FormsView />

      <main>
        <Routes>
          <Route path="/" element={<Navigate to="/catalog" replace />} />
          <Route
            path="/catalog/*"
            element={
              <RemoteErrorBoundary remoteName="mf_catalog">
                <Suspense fallback={<p>Loading Catalog remote...</p>}>
                  <CatalogRoutes />
                </Suspense>
              </RemoteErrorBoundary>
            }
          />
        </Routes>
      </main>
    </div>
  );
}

export default App;
