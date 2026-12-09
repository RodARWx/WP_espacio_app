import { ESPACIO_THEME_TOKENS } from "@espacio/ui";
import { usePropertyCatalog } from "../hooks/usePropertyCatalog";
import type { CatalogRepository } from "../ports/CatalogRepository";

interface PropertyCatalogViewProps {
  repository: CatalogRepository;
}

/**
 * Live Property Catalog section consuming Spring Cloud Gateway (/api/v1/properties)
 * via TanStack Query and storing filter/selection UI state in Zustand.
 */
export function PropertyCatalogView({ repository }: PropertyCatalogViewProps) {
  const {
    items,
    totalElements,
    isLoading,
    isError,
    errorMessage,
    searchQuery,
    selectedPropertyId,
    setSearchQuery,
    setSelectedPropertyId,
    refresh,
  } = usePropertyCatalog(repository);

  return (
    <section
      data-testid="property-catalog-view"
      style={{
        padding: "1rem 1.25rem",
        borderRadius: "0.75rem",
        border: `1px solid ${ESPACIO_THEME_TOKENS.border}`,
        backgroundColor: ESPACIO_THEME_TOKENS.surface,
        marginBottom: "1.25rem",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "0.75rem",
          marginBottom: "0.85rem",
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: "1.1rem", color: ESPACIO_THEME_TOKENS.primary }}>
            Live Property Catalog
          </h2>
          <small style={{ color: ESPACIO_THEME_TOKENS.muted }}>
            Gateway <code>/api/v1/properties</code> &bull; Total: {totalElements}
          </small>
        </div>

        <div style={{ display: "flex", gap: "0.5rem" }}>
          <input
            type="search"
            aria-label="Filter by zone"
            placeholder="Filter by zone (e.g. Quito Norte)"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              padding: "0.35rem 0.6rem",
              borderRadius: "0.4rem",
              border: `1px solid ${ESPACIO_THEME_TOKENS.border}`,
            }}
          />
          <button
            type="button"
            onClick={() => void refresh()}
            style={{
              backgroundColor: ESPACIO_THEME_TOKENS.primary,
              color: ESPACIO_THEME_TOKENS.surface,
              border: "none",
              borderRadius: "0.4rem",
              padding: "0.35rem 0.75rem",
              cursor: "pointer",
              fontSize: "0.8rem",
            }}
          >
            Refresh
          </button>
        </div>
      </div>

      {isLoading && (
        <p style={{ color: ESPACIO_THEME_TOKENS.muted, margin: 0 }}>
          Fetching live properties from API Gateway...
        </p>
      )}

      {isError && (
        <div
          role="alert"
          style={{
            padding: "0.75rem",
            borderRadius: "0.5rem",
            border: `1px solid ${ESPACIO_THEME_TOKENS.danger}`,
            backgroundColor: ESPACIO_THEME_TOKENS.dangerSurface,
            color: ESPACIO_THEME_TOKENS.danger,
            fontSize: "0.85rem",
          }}
        >
          <strong>Live catalog unavailable:</strong> {errorMessage}
        </div>
      )}

      {!isLoading && !isError && items.length === 0 && (
        <p style={{ color: ESPACIO_THEME_TOKENS.muted, margin: 0 }}>
          No properties returned by the Gateway for the current filter.
        </p>
      )}

      {!isLoading && !isError && items.length > 0 && (
        <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: "0.6rem" }}>
          {items.map((item) => {
            const isSelected = selectedPropertyId === item.propertyId;
            return (
              <li
                key={item.propertyId}
                onClick={() => setSelectedPropertyId(item.propertyId)}
                style={{
                  padding: "0.75rem",
                  borderRadius: "0.5rem",
                  border: `1px solid ${
                    isSelected ? ESPACIO_THEME_TOKENS.accent : ESPACIO_THEME_TOKENS.border
                  }`,
                  cursor: "pointer",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <div>
                  <strong style={{ color: ESPACIO_THEME_TOKENS.primary }}>
                    {item.title ?? item.propertyId}
                  </strong>
                  <div style={{ fontSize: "0.8rem", color: ESPACIO_THEME_TOKENS.muted }}>
                    Zone: {item.zone ?? "N/A"} &bull; Status: {item.status}
                  </div>
                </div>
                {typeof item.monthlyRent === "number" && (
                  <span style={{ fontWeight: 700, color: ESPACIO_THEME_TOKENS.accent }}>
                    ${item.monthlyRent}/mo
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
