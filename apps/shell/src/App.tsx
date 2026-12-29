import { Suspense, lazy, useMemo } from "react";
import { NavLink, Navigate, Route, Routes, useSearchParams } from "react-router-dom";
import { ESPACIO_THEME_TOKENS } from "@espacio/ui";
import { AuthSessionBar } from "./components/AuthSessionBar";
import { NetworkSyncBanner } from "./components/NetworkSyncBanner";
import { RemoteErrorBoundary } from "./components/RemoteErrorBoundary";
import { HttpCatalogRepository } from "./adapters/HttpCatalogRepository";
import { HttpVisitSchedulingRepository } from "./adapters/HttpVisitSchedulingRepository";
import { resolveGatewayConfig } from "./config/gatewayConfig";
import { usePropertyCatalog } from "./hooks/usePropertyCatalog";
import type { CatalogRepository } from "./ports/CatalogRepository";
import type { VisitSchedulingRepository } from "./ports/VisitSchedulingRepository";
import { useAuthSession } from "./stores/useShellStore";
import { PropertyCatalogView } from "./views/PropertyCatalogView";
import { VisitSchedulingView } from "./views/VisitSchedulingView";

const CatalogRoutes = lazy(() => import("mf_catalog/CatalogRoutes"));
const defaultCatalogRepository = new HttpCatalogRepository();
const defaultVisitSchedulingRepository = new HttpVisitSchedulingRepository();

export interface AppProps {
  catalogRepository?: CatalogRepository;
  visitSchedulingRepository?: VisitSchedulingRepository;
}

function toDerivedPublicCode(propertyId: string): string {
  return `ESP-${propertyId.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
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
  catalogRepository = defaultCatalogRepository,
  visitSchedulingRepository = defaultVisitSchedulingRepository,
}: AppProps = {}) {
  const catalog = usePropertyCatalog(catalogRepository);
  const authSession = useAuthSession();
  const [searchParams] = useSearchParams();
  const gatewayConfig = useMemo(() => resolveGatewayConfig(), []);

  const livePropertyOptions = catalog.items.map((item) => ({
    id: item.propertyId,
    label: item.title
      ? `${item.title} (${item.propertyId.slice(0, 8)}...)`
      : item.propertyId,
  }));
  const propertyOptions = livePropertyOptions.length > 0 ? livePropertyOptions : undefined;

  const requestedPropertyId = searchParams.get("propertyId")?.trim() || null;
  const requestedPropertyCode = searchParams.get("propertyCode")?.trim() || null;
  const matchedByCode = requestedPropertyCode
    ? catalog.items.find(
        (item) =>
          item.propertyId.toLowerCase() === requestedPropertyCode.toLowerCase() ||
          toDerivedPublicCode(item.propertyId) === requestedPropertyCode.toUpperCase()
      )?.propertyId ?? null
    : null;
  const preselectedPropertyId =
    requestedPropertyId ?? matchedByCode ?? catalog.selectedPropertyId;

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
            ESPACIO
          </h1>
          <small style={{ color: ESPACIO_THEME_TOKENS.muted }}>
            Verified Commercial Spaces &amp; Visit Scheduling
          </small>
        </div>
        <nav aria-label="Main navigation" style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          <NavLink to="/catalog" style={navLinkStyle}>
            Catalog
          </NavLink>
          <NavLink to="/visits" style={navLinkStyle}>
            Schedule Visit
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
                selectedPropertyId={preselectedPropertyId}
              />
            }
          />
          <Route
            path="/catalog/*"
            element={
              <RemoteErrorBoundary
                remoteName="mf_catalog"
                fallback={<PropertyCatalogView repository={catalogRepository} />}
              >
                <Suspense fallback={<p>Loading Catalog...</p>}>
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
