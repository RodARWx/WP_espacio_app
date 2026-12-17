/// <reference types="vite/client" />

declare module "mf_catalog/CatalogRoutes" {
  import type { ComponentType } from "react";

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

  const CatalogRoutes: ComponentType<CatalogRoutesProps>;
  export default CatalogRoutes;
}
