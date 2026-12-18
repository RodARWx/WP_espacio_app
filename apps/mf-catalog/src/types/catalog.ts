export type PropertyKind = "COMMERCIAL_RETAIL" | "RESIDENTIAL" | "WAREHOUSE_STUDIO";

export type PropertyStatus = "DRAFT" | "AVAILABLE" | "RENTED" | "ARCHIVED";

export interface RoomDimension {
  name: string;
  length: number;
  width: number;
  height: number;
  usableArea: number;
}

export interface AccessSpecification {
  mainDoorWidth: number;
  mainDoorHeight: number;
  windowWidth?: number;
  windowHeight?: number;
  floorLevel: number;
  hasElevator: boolean;
}

export interface PropertyCatalogItem {
  spaceId: string;
  qrCode?: string;
  title: string;
  description: string;
  zone: string;
  propertyKind: PropertyKind;
  monthlyRent: number;
  currency: "USD";
  status: PropertyStatus;
  verifiedAt: string;
  rooms: RoomDimension[];
  accessSpecs: AccessSpecification;
  highlights: string[];
}

export interface SpaceFitItemInput {
  id: string;
  name: string;
  length: number;
  width: number;
  height: number;
}

export type FitVerdict = "FITS" | "TIGHT_FIT" | "ACCESS_BOTTLENECK";

export interface ItemFitEvaluation {
  item: SpaceFitItemInput;
  verdict: FitVerdict;
  doorClearanceM: number;
  heightClearanceM: number;
  matchedRoom: string | null;
  reason: string;
}

export interface SpaceFitSummary {
  overallVerdict: FitVerdict;
  minDoorClearanceM: number;
  evaluations: ItemFitEvaluation[];
}
