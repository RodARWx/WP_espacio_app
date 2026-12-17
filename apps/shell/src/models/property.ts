export type PropertyStatus = "DRAFT" | "AVAILABLE" | "RENTED" | "ARCHIVED" | "DELETED";

export interface PropertyListingItem {
  propertyId: string;
  ownerId: string;
  title?: string;
  zone?: string;
  propertyKind?: string;
  monthlyRent?: number;
  monthlyRentCents?: number;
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
