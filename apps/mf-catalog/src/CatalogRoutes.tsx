import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useInRouterContext } from "react-router-dom";
import { SpaceFitDrawer } from "./components/SpaceFitDrawer";
import { MOCK_PROPERTIES } from "./data/mockProperties";
import "./styles/catalog.css";
import type { PropertyCatalogItem, PropertyKind } from "./types/catalog";

const AUTH_SESSION_STORAGE_KEY = "ESPACIO_KEYCLOAK_AUTH_SESSION";

export interface CatalogRemotePropertyItem {
  propertyId: string;
  title: string;
  zone?: string;
  propertyKind?: string;
  monthlyRentCents?: number;
  monthlyRent?: number;
  status: string;
}

export interface CatalogRoutesProps {
  apiBaseUrl?: string;
  accessToken?: string | null;
  initialItems?: CatalogRemotePropertyItem[];
  selectedPropertyId?: string | null;
  onSelectProperty?: (propertyId: string) => void;
  fetchImpl?: typeof fetch;
}

interface RawBackendPropertyDto {
  propertyId: string;
  title?: string;
  zone?: string;
  propertyKind?: string;
  monthlyRentCents?: number;
  monthlyRent?: number;
  status?: string;
}

function readStoredAccessToken(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.sessionStorage?.getItem(AUTH_SESSION_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as {
      session?: { isAuthenticated?: boolean; accessToken?: string | null };
    };
    if (parsed?.session?.isAuthenticated && parsed.session.accessToken) {
      return parsed.session.accessToken;
    }
    return null;
  } catch {
    return null;
  }
}

function normalizeBaseUrl(rawUrl?: string): string {
  const candidate = (rawUrl ?? import.meta.env.VITE_API_GATEWAY_URL ?? "").trim();
  return candidate.replace(/\/+$/, "");
}

function normalizePropertyDto(raw: RawBackendPropertyDto): CatalogRemotePropertyItem {
  const monthlyRent =
    typeof raw.monthlyRent === "number"
      ? raw.monthlyRent
      : typeof raw.monthlyRentCents === "number"
        ? Math.round(raw.monthlyRentCents) / 100
        : undefined;

  return {
    propertyId: raw.propertyId,
    title: raw.title?.trim() || raw.propertyId,
    zone: raw.zone,
    propertyKind: raw.propertyKind,
    monthlyRentCents: raw.monthlyRentCents,
    monthlyRent,
    status: raw.status ?? "AVAILABLE",
  };
}

function extractItems(payload: unknown): RawBackendPropertyDto[] {
  if (Array.isArray(payload)) {
    return payload as RawBackendPropertyDto[];
  }
  if (payload && typeof payload === "object") {
    const record = payload as { items?: unknown; content?: unknown };
    if (Array.isArray(record.items)) {
      return record.items as RawBackendPropertyDto[];
    }
    if (Array.isArray(record.content)) {
      return record.content as RawBackendPropertyDto[];
    }
  }
  return [];
}

/**
 * Federated Catalog remote entrypoint mounted by apps/shell.
 * Uses the shared React singleton provided by the Module Federation host.
 */
export function CatalogRoutes({
  apiBaseUrl,
  accessToken,
  initialItems,
  selectedPropertyId = null,
  onSelectProperty,
  fetchImpl,
}: CatalogRoutesProps = {}) {
  const inRouter = useInRouterContext();
  const [items, setItems] = useState<CatalogRemotePropertyItem[]>(initialItems ?? []);
  const [filterText, setFilterText] = useState("");
  const [isLoading, setIsLoading] = useState(initialItems === undefined);
  const [authRequired, setAuthRequired] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [evaluatingItem, setEvaluatingItem] = useState<PropertyCatalogItem | null>(null);

  const resolvedBaseUrl = useMemo(() => normalizeBaseUrl(apiBaseUrl), [apiBaseUrl]);
  const resolvedToken = accessToken !== undefined ? accessToken : readStoredAccessToken();

  const loadProperties = useCallback(async () => {
    if (initialItems !== undefined) {
      setItems(initialItems);
      setIsLoading(false);
      setAuthRequired(false);
      setErrorMessage(null);
      return;
    }

    const fetcher = fetchImpl ?? globalThis.fetch;
    if (typeof fetcher !== "function") {
      setIsLoading(false);
      setErrorMessage("Fetch API is unavailable in the current runtime.");
      return;
    }

    setIsLoading(true);
    setAuthRequired(false);
    setErrorMessage(null);

    try {
      const endpoint = resolvedBaseUrl
        ? `${resolvedBaseUrl}/api/v1/properties`
        : "/api/v1/properties";
      const headers: Record<string, string> = {
        Accept: "application/json",
      };
      if (resolvedToken && resolvedToken.trim()) {
        headers.Authorization = `Bearer ${resolvedToken.trim()}`;
      }

      const response = await fetcher(endpoint, {
        method: "GET",
        headers,
        mode: "cors",
      });

      if (response.status === 401 || response.status === 403) {
        setItems([]);
        setAuthRequired(true);
        setErrorMessage(
          "Authentication required — sign in with Keycloak above to load live catalog properties."
        );
        return;
      }

      if (!response.ok) {
        setItems([]);
        setErrorMessage(`Failed to load live catalog (HTTP ${response.status}).`);
        return;
      }

      const payload: unknown = await response.json();
      const normalized = extractItems(payload)
        .map(normalizePropertyDto)
        .filter((item) => item.status !== "DELETED");
      setItems(normalized);
    } catch (error) {
      setItems([]);
      setErrorMessage(
        error instanceof Error && error.message
          ? error.message
          : "Unable to connect to the live catalog endpoint."
      );
    } finally {
      setIsLoading(false);
    }
  }, [fetchImpl, initialItems, resolvedBaseUrl, resolvedToken]);

  useEffect(() => {
    void loadProperties();
  }, [loadProperties]);

  const filteredItems = useMemo(() => {
    const query = filterText.trim().toLowerCase();
    if (!query) {
      return items;
    }
    return items.filter((item) => {
      const titleMatch = item.title.toLowerCase().includes(query);
      const zoneMatch = item.zone?.toLowerCase().includes(query) ?? false;
      return titleMatch || zoneMatch;
    });
  }, [filterText, items]);

  return (
    <section
      data-testid="mf-catalog-remote"
      style={{
        padding: "1.5rem",
        borderRadius: "0.75rem",
        border: "1px solid var(--espacio-border, #cbd5e1)",
        backgroundColor: "var(--espacio-surface, #ffffff)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "0.75rem",
          marginBottom: "1rem",
        }}
      >
        <div>
          <h2 style={{ margin: 0, color: "var(--espacio-primary, #17324d)" }}>
            Catalog &amp; Space-Fit Remote (mf_catalog)
          </h2>
          <small style={{ color: "var(--espacio-muted, #475569)" }}>
            Mounted via Vite Module Federation on React {React.version} singleton &bull;{" "}
            {filteredItems.length} properties
          </small>
        </div>

        <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
          <input
            type="search"
            aria-label="Filter remote catalog"
            placeholder="Filter by title or zone"
            value={filterText}
            onChange={(event) => setFilterText(event.target.value)}
            style={{
              padding: "0.4rem 0.65rem",
              borderRadius: "0.4rem",
              border: "1px solid var(--espacio-border, #cbd5e1)",
            }}
          />
          <button
            type="button"
            onClick={() => void loadProperties()}
            style={{
              backgroundColor: "var(--espacio-primary, #17324d)",
              color: "#ffffff",
              border: "none",
              borderRadius: "0.4rem",
              padding: "0.45rem 0.8rem",
              cursor: "pointer",
              fontSize: "0.85rem",
              fontWeight: 600,
            }}
          >
            Refresh
          </button>
        </div>
      </div>

      {isLoading && (
        <p style={{ color: "var(--espacio-muted, #475569)", margin: 0 }}>
          Loading live properties from API Gateway...
        </p>
      )}

      {!isLoading && errorMessage && (
        <div
          role="alert"
          data-testid={authRequired ? "mf-catalog-auth-alert" : "mf-catalog-error-alert"}
          style={{
            padding: "0.85rem",
            borderRadius: "0.5rem",
            border: "1px solid var(--espacio-danger, #b91c1c)",
            backgroundColor: "#fef2f2",
            color: "var(--espacio-danger, #b91c1c)",
            fontSize: "0.9rem",
          }}
        >
          {errorMessage}
        </div>
      )}

      {!isLoading && !errorMessage && filteredItems.length === 0 && (
        <p style={{ color: "var(--espacio-muted, #475569)", margin: 0 }}>
          No active properties found for the current filter.
        </p>
      )}

      {!isLoading && !errorMessage && filteredItems.length > 0 && (
        <ul
          style={{
            listStyle: "none",
            padding: 0,
            margin: 0,
            display: "grid",
            gap: "0.75rem",
          }}
        >
          {filteredItems.map((item) => {
            const isSelected = selectedPropertyId === item.propertyId;
            return (
              <li
                key={item.propertyId}
                data-testid={`mf-catalog-item-${item.propertyId}`}
                style={{
                  padding: "0.9rem 1rem",
                  borderRadius: "0.5rem",
                  border: `1px solid ${
                    isSelected
                      ? "var(--espacio-accent, #0f766e)"
                      : "var(--espacio-border, #cbd5e1)"
                  }`,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "0.75rem",
                }}
              >
                <div
                  onClick={() => onSelectProperty?.(item.propertyId)}
                  style={{ cursor: onSelectProperty ? "pointer" : "default", flex: "1 1 16rem" }}
                >
                  <strong style={{ color: "var(--espacio-primary, #17324d)" }}>
                    {item.title}
                  </strong>
                  <div style={{ fontSize: "0.85rem", color: "var(--espacio-muted, #475569)" }}>
                    {item.zone || "Zone N/A"}
                    {item.propertyKind ? ` • ${item.propertyKind}` : ""} &bull; Status: {item.status}
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                  {typeof item.monthlyRent === "number" && (
                    <span
                      style={{
                        fontWeight: 700,
                        color: "var(--espacio-accent, #0f766e)",
                      }}
                    >
                      ${item.monthlyRent.toLocaleString("en-US", { maximumFractionDigits: 2 })}/mo
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      const fallback = MOCK_PROPERTIES[0];
                      setEvaluatingItem({
                        spaceId: item.propertyId,
                        title: item.title,
                        description: fallback.description,
                        zone: item.zone ?? "Quito",
                        propertyKind: (item.propertyKind as PropertyKind) || "COMMERCIAL_RETAIL",
                        monthlyRent: item.monthlyRent ?? fallback.monthlyRent,
                        currency: "USD",
                        status: (item.status as PropertyCatalogItem["status"]) || "AVAILABLE",
                        verifiedAt: fallback.verifiedAt,
                        rooms: fallback.rooms,
                        accessSpecs: fallback.accessSpecs,
                        highlights: fallback.highlights,
                      });
                    }}
                    className="catalog-btn catalog-btn--secondary"
                    style={{ height: "auto", padding: "0.4rem 0.75rem", fontSize: "0.85rem" }}
                  >
                    Space-Fit (INV-02)
                  </button>

                  {inRouter ? (
                    <Link
                      to={`/visits?propertyId=${encodeURIComponent(item.propertyId)}`}
                      onClick={() => onSelectProperty?.(item.propertyId)}
                      style={{
                        backgroundColor: "var(--espacio-accent, #0f766e)",
                        color: "#ffffff",
                        padding: "0.4rem 0.75rem",
                        borderRadius: "0.4rem",
                        textDecoration: "none",
                        fontSize: "0.85rem",
                        fontWeight: 600,
                      }}
                    >
                      Schedule visit
                    </Link>
                  ) : (
                    <a
                      href={`/visits?propertyId=${encodeURIComponent(item.propertyId)}`}
                      onClick={() => onSelectProperty?.(item.propertyId)}
                      style={{
                        backgroundColor: "var(--espacio-accent, #0f766e)",
                        color: "#ffffff",
                        padding: "0.4rem 0.75rem",
                        borderRadius: "0.4rem",
                        textDecoration: "none",
                        fontSize: "0.85rem",
                        fontWeight: 600,
                      }}
                    >
                      Schedule visit
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <SpaceFitDrawer
        property={evaluatingItem}
        onClose={() => setEvaluatingItem(null)}
      />
    </section>
  );
}

export default CatalogRoutes;
