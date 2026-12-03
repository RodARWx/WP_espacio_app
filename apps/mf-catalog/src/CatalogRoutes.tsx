import React from "react";

/**
 * Federated Catalog remote entrypoint mounted by apps/shell.
 * Uses the shared React singleton provided by the Module Federation host.
 */
export function CatalogRoutes() {
  return (
    <section
      data-testid="mf-catalog-remote"
      style={{
        padding: "1.5rem",
        borderRadius: "0.75rem",
        border: "1px solid #cbd5e1",
        backgroundColor: "#ffffff",
      }}
    >
      <h2>Catalog &amp; Space-Fit Remote (mf_catalog)</h2>
      <p>
        Mounted via Vite Module Federation on React {React.version} singleton.
      </p>
    </section>
  );
}

export default CatalogRoutes;
