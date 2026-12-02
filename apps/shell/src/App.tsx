import React, { Suspense, lazy } from "react";
import { Link, Navigate, Route, Routes } from "react-router-dom";
import { RemoteErrorBoundary } from "./components/RemoteErrorBoundary";

const CatalogRoutes = lazy(() => import("mf_catalog/CatalogRoutes"));

/**
 * Top-level Module Federation host shell routing to federated remote modules.
 */
export function App() {
  return (
    <div style={{ fontFamily: "system-ui, sans-serif", margin: "0 auto", maxWidth: "64rem", padding: "1.5rem" }}>
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: "1px solid #e2e8f0",
          paddingBottom: "1rem",
          marginBottom: "1.5rem",
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: "1.5rem" }}>ESPACIO Shell</h1>
          <small>React {React.version} • Vite Module Federation Host</small>
        </div>
        <nav style={{ display: "flex", gap: "1rem" }}>
          <Link to="/catalog">Catalog Remote</Link>
        </nav>
      </header>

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
