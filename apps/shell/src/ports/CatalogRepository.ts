import type { PropertyPageResponse, PropertyQueryFilters } from "../models/property";

export interface CatalogRepository {
  listProperties(filters?: PropertyQueryFilters): Promise<PropertyPageResponse>;
}
