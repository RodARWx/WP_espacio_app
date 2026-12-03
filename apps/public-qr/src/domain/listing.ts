export interface PublicQrListing {
  code: string;
  title: string;
  address: string;
  city: string;
  monthlyRentUsd: number;
  usableAreaSqm: number;
  clearHeightM: number;
  accessWidthM: number;
  verifiedAt: string;
  highlights: string[];
}

/**
 * Repository port for resolving a public street-QR code to a verified property sheet.
 */
export interface QrListingRepository {
  findByCode(code: string): Promise<PublicQrListing | null>;
}
