import React, { Suspense, lazy } from "react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { ESPACIO_THEME_TOKENS } from "@espacio/ui";
import { HttpWorkspaceRepository } from "./adapters/HttpWorkspaceRepository";
import { AuthSessionBar } from "./components/AuthSessionBar";
import { NetworkSyncBanner } from "./components/NetworkSyncBanner";
import { RemoteErrorBoundary } from "./components/RemoteErrorBoundary";
import { HttpCatalogRepository } from "./adapters/HttpCatalogRepository";
import { HttpVisitSchedulingRepository } from "./adapters/HttpVisitSchedulingRepository";
import { usePropertyCatalog } from "./hooks/usePropertyCatalog";
import { PropertyCatalogView } from "./views/PropertyCatalogView";
import { Phase2FormsView } from "./views/Phase2FormsView";
import { VisitSchedulingView } from "./views/VisitSchedulingView";
import { WorkspaceOverviewView } from "./views/WorkspaceOverviewView";

const CatalogRoutes = lazy(() => import("mf_catalog/CatalogRoutes"));
const workspaceRepository = new HttpWorkspaceRepository();
const catalogRepository = new HttpCatalogRepository();
const visitSchedulingRepository = new HttpVisitSchedulingRepository();

/**
 * Top-level Module Federation host shell routing to federated remote modules
 * and composing MVVM repository adapters at the root.
 *
 * @returns The ESPACIO shell application.
 */
export function App() {
  const location = useLocation();
  const hideLegacyVisitBooking = location.pathname.startsWith("/visits");
  const catalog = usePropertyCatalog(catalogRepository);
  const livePropertyOptions = catalog.items.map((item) => ({
    id: item.propertyId,
    label: item.title
      ? `${item.title} (${item.propertyId.slice(0, 8)}...)`
      : item.propertyId,
  }));
  const propertyOptions = livePropertyOptions.length > 0 ? livePropertyOptions : undefined;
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
          <Link to="/visits" style={{ color: ESPACIO_THEME_TOKENS.primary, fontWeight: 600 }}>
            Schedule Visit
          </Link>
        </nav>
      </header>

      <NetworkSyncBanner />
      <AuthSessionBar />
      <WorkspaceOverviewView repository={workspaceRepository} />
      <PropertyCatalogView repository={catalogRepository} />
      <Phase2FormsView showLegacyVisitBooking={!hideLegacyVisitBooking} />

      <main>
        <Routes>
          <Route path="/" element={<Navigate to="/catalog" replace />} />
          <Route
            path="/visits"
            element={
              <VisitSchedulingView
                repository={visitSchedulingRepository}
                properties={propertyOptions}
              />
            }
          />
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
