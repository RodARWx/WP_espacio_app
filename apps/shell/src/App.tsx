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
import "./styles/shell.css";

const CatalogRoutes = lazy(() => import("mf_catalog/CatalogRoutes"));
const HostRoutes = lazy(() => import("mf_host/HostRoutes"));
const AdminRoutes = lazy(() => import("mf_admin/AdminRoutes"));
const defaultWorkspaceRepository = new HttpWorkspaceRepository();
const defaultCatalogRepository = new HttpCatalogRepository();
const defaultVisitSchedulingRepository = new HttpVisitSchedulingRepository();

export interface AppProps {
  workspaceRepository?: WorkspaceRepository;
  catalogRepository?: CatalogRepository;
  visitSchedulingRepository?: VisitSchedulingRepository;
}

const navClass = ({ isActive }: { isActive: boolean }) =>
  isActive ? "shell-nav__link shell-nav__link--active" : "shell-nav__link";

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
      className="shell-layout"
      style={{
        backgroundColor: ESPACIO_THEME_TOKENS.background,
        color: ESPACIO_THEME_TOKENS.text,
      }}
    >
      <header className="shell-topbar">
        <div className="shell-topbar__inner">
          <div className="shell-brand">
            <span className="shell-brand__mark" aria-hidden="true">
              E²
            </span>
            <div>
              <h1 style={{ margin: 0, fontSize: "1.1rem", color: "#ffffff", lineHeight: 1.15 }}>
                ESPACIO Shell
              </h1>
              <small className="shell-brand__subtitle">
                React {React.version} &bull; Vite Module Federation Host
              </small>
            </div>
          </div>
          <nav aria-label="Main navigation" className="shell-nav">
            <NavLink to="/catalog" className={navClass}>
              Catalog
            </NavLink>
            <NavLink to="/visits" className={navClass}>
              Schedule Visit
            </NavLink>
            <NavLink to="/space-fit" className={navClass}>
              Space-Fit
            </NavLink>
            <NavLink to="/workspace" className={navClass}>
              Workspace
            </NavLink>
            <NavLink to="/host" className={navClass}>
              Arrendador
            </NavLink>
            <NavLink to="/admin" className={navClass}>
              Admin
            </NavLink>
          </nav>
        </div>
      </header>

      <main className="shell-main">
        <NetworkSyncBanner />
        <AuthSessionBar />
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
          <Route
            path="/host/*"
            element={
              <RemoteErrorBoundary remoteName="mf_host">
                <Suspense fallback={<p>Cargando Portal del Arrendador...</p>}>
                  <HostRoutes />
                </Suspense>
              </RemoteErrorBoundary>
            }
          />
          <Route
            path="/admin/*"
            element={
              <RemoteErrorBoundary remoteName="mf_admin">
                <Suspense fallback={<p>Cargando Consola Admin...</p>}>
                  <AdminRoutes />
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
