export type PropertyStatus = "DRAFT" | "AVAILABLE" | "RENTED" | "ARCHIVED";

export interface PropertyListingItem {
  propertyId: string;
  ownerId: string;
  title?: string;
  zone?: string;
  monthlyRent?: number;
  status: PropertyStatus;
  listingQrCode?: string;
  updatedAt: string;
}

export interface PropertyPageResponse {
  items: PropertyListingItem[];
  page: number;
  size: number;
  totalElements: number;
}

export interface PropertyQueryFilters {
  zone?: string;
  minDoorWidth?: number;
  maxRent?: number;
}
