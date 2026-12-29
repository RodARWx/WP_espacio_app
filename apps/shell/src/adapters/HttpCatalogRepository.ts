import type {
  PropertyListingItem,
  PropertyPageResponse,
  PropertyQueryFilters,
  PropertyStatus,
} from "../models/property";
import type { CatalogRepository } from "../ports/CatalogRepository";
import { useShellStore } from "../stores/useShellStore";
import { GatewayClient } from "./GatewayClient";

export interface BackendPropertyAuditDto {
  userId?: string;
  createdAt?: string;
  updatedAt?: string;
  updatedBy?: string;
  recordStatus?: string;
  deletedAt?: string | null;
}

export interface BackendPropertyDto {
  code?: string;
  propertyId: string;
  landlordId?: string;
  title: string;
  zone?: string;
  propertyKind?: string;
  monthlyRentCents: number;
  status: PropertyStatus;
  audit?: BackendPropertyAuditDto;
}

/**
 * Maps a backend PropertyResponse or PublicPropertyResponse record
 * into the frontend {@link PropertyListingItem} view model shape.
 */
export function mapBackendProperty(raw: BackendPropertyDto): PropertyListingItem {
  return {
    propertyId: raw.propertyId,
    ownerId: raw.landlordId ?? "verified-landlord",
    title: raw.title,
    zone: raw.zone,
    propertyKind: raw.propertyKind,
    monthlyRent: Math.round(raw.monthlyRentCents) / 100,
    monthlyRentCents: raw.monthlyRentCents,
    status: raw.status,
    updatedAt: raw.audit?.updatedAt ?? raw.audit?.createdAt ?? "",
  };
}

/**
 * Live Spring Cloud Gateway adapter for catalog properties.
 * Uses the public endpoint when browsing as guest and the authenticated endpoint once signed in.
 */
export class HttpCatalogRepository implements CatalogRepository {
  private readonly gatewayClient: GatewayClient;

  constructor(gatewayClient: GatewayClient = new GatewayClient()) {
    this.gatewayClient = gatewayClient;
  }

  async listProperties(filters: PropertyQueryFilters = {}): Promise<PropertyPageResponse> {
    const params = new URLSearchParams();
    if (filters.zone && filters.zone.trim()) {
      params.set("zone", filters.zone.trim());
    }
    if (typeof filters.minDoorWidth === "number") {
      params.set("minDoorWidth", String(filters.minDoorWidth));
    }
    if (typeof filters.maxRent === "number") {
      params.set("maxRent", String(filters.maxRent));
    }

    const isAuthenticated = Boolean(useShellStore.getState().authSession.accessToken?.trim());
    const basePath = isAuthenticated ? "/api/v1/properties" : "/api/v1/public/properties";
    const queryString = params.toString();
    const path = queryString ? `${basePath}?${queryString}` : basePath;
    const rawItems = await this.gatewayClient.request<BackendPropertyDto[]>(path);
    const zoneQuery = filters.zone?.trim().toLowerCase();

    const items = rawItems
      .map(mapBackendProperty)
      .filter((item) => item.status !== "DELETED")
      .filter((item) => {
        if (zoneQuery) {
          const zoneMatch = item.zone?.toLowerCase().includes(zoneQuery) ?? false;
          const titleMatch = item.title?.toLowerCase().includes(zoneQuery) ?? false;
          if (!zoneMatch && !titleMatch) {
            return false;
          }
        }
        if (typeof filters.maxRent === "number") {
          if (typeof item.monthlyRent !== "number" || item.monthlyRent > filters.maxRent) {
            return false;
          }
        }
        return true;
      });

    return {
      items,
      page: 0,
      size: items.length,
      totalElements: items.length,
    };
  }
}
