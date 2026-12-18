import React, { Suspense, lazy, useMemo } from "react";
import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { ESPACIO_THEME_TOKENS } from "@espacio/ui";
import { HttpWorkspaceRepository } from "./adapters/HttpWorkspaceRepository";
import { AuthSessionBar } from "./components/AuthSessionBar";
import { NetworkSyncBanner } from "./components/NetworkSyncBanner";
import { RemoteErrorBoundary } from "./components/RemoteErrorBoundary";
import { HttpCatalogRepository } from "./adapters/HttpCatalogRepository";
import { HttpVisitSchedulingRepository } from "./adapters/HttpVisitSchedulingRepository";
import { resolveGatewayConfig } from "./config/gatewayConfig";
import { usePropertyCatalog } from "./hooks/usePropertyCatalog";
import type { CatalogRepository } from "./ports/CatalogRepository";
import type { VisitSchedulingRepository } from "./ports/VisitSchedulingRepository";
import type { WorkspaceRepository } from "./ports/WorkspaceRepository";
import { useAuthSession } from "./stores/useShellStore";
import { Phase2FormsView } from "./views/Phase2FormsView";
import { PropertyCatalogView } from "./views/PropertyCatalogView";
import { VisitSchedulingView } from "./views/VisitSchedulingView";
import { WorkspaceOverviewView } from "./views/WorkspaceOverviewView";

const CatalogRoutes = lazy(() => import("mf_catalog/CatalogRoutes"));
const defaultWorkspaceRepository = new HttpWorkspaceRepository();
const defaultCatalogRepository = new HttpCatalogRepository();
const defaultVisitSchedulingRepository = new HttpVisitSchedulingRepository();

export interface AppProps {
  workspaceRepository?: WorkspaceRepository;
  catalogRepository?: CatalogRepository;
  visitSchedulingRepository?: VisitSchedulingRepository;
}

const navLinkStyle = ({ isActive }: { isActive: boolean }) => ({
  color: isActive ? ESPACIO_THEME_TOKENS.surface : ESPACIO_THEME_TOKENS.primary,
  backgroundColor: isActive ? ESPACIO_THEME_TOKENS.primary : "transparent",
  border: `1px solid ${isActive ? ESPACIO_THEME_TOKENS.primary : ESPACIO_THEME_TOKENS.border}`,
  borderRadius: "0.45rem",
  padding: "0.35rem 0.75rem",
  textDecoration: "none",
  fontWeight: 600,
  fontSize: "0.85rem",
});

/**
 * Top-level Module Federation host shell routing to federated remote modules
 * and composing MVVM repository adapters at the root.
 *
 * @returns The ESPACIO shell application.
 */
export function App({
  workspaceRepository = defaultWorkspaceRepository,
  catalogRepository = defaultCatalogRepository,
  visitSchedulingRepository = defaultVisitSchedulingRepository,
}: AppProps = {}) {
  const catalog = usePropertyCatalog(catalogRepository);
  const authSession = useAuthSession();
  const gatewayConfig = useMemo(() => resolveGatewayConfig(), []);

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
          flexWrap: "wrap",
          gap: "1rem",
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
        <nav aria-label="Main navigation" style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          <NavLink to="/catalog" style={navLinkStyle}>
            Catalog
          </NavLink>
          <NavLink to="/visits" style={navLinkStyle}>
            Schedule Visit
          </NavLink>
          <NavLink to="/space-fit" style={navLinkStyle}>
            Space-Fit
          </NavLink>
          <NavLink to="/workspace" style={navLinkStyle}>
            Workspace
          </NavLink>
        </nav>
      </header>

      <NetworkSyncBanner />
      <AuthSessionBar />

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
            path="/space-fit"
            element={<Phase2FormsView showLegacyVisitBooking={false} />}
          />
          <Route
            path="/workspace"
            element={<WorkspaceOverviewView repository={workspaceRepository} />}
          />
          <Route
            path="/catalog/*"
            element={
              <RemoteErrorBoundary
                remoteName="mf_catalog"
                fallback={<PropertyCatalogView repository={catalogRepository} />}
              >
                <Suspense fallback={<p>Loading Catalog remote...</p>}>
                  <CatalogRoutes
                    apiBaseUrl={gatewayConfig.gatewayBaseUrl}
                    accessToken={authSession.accessToken}
                    selectedPropertyId={catalog.selectedPropertyId}
                    onSelectProperty={catalog.setSelectedPropertyId}
                  />
                </Suspense>
              </RemoteErrorBoundary>
            }
          />
          <Route path="*" element={<Navigate to="/catalog" replace />} />
        </Routes>
      </main>
    </div>
  );
}

export default App;
