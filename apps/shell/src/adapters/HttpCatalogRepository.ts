import type { PropertyPageResponse, PropertyQueryFilters } from "../models/property";
import type { CatalogRepository } from "../ports/CatalogRepository";
import { GatewayClient } from "./GatewayClient";

/**
 * Live Spring Cloud Gateway adapter for /api/v1/properties.
 * Never falls back to mock data.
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

    const queryString = params.toString();
    const path = queryString ? `/api/v1/properties?${queryString}` : "/api/v1/properties";
    return this.gatewayClient.request<PropertyPageResponse>(path);
  }
}
