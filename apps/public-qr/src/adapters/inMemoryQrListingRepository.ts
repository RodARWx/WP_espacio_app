import type { PublicQrListing, QrListingRepository } from "../domain/listing";

const SEED_LISTINGS: Readonly<Record<string, PublicQrListing>> = {
  "ESP-2026-01": {
    code: "ESP-2026-01",
    title: "North Logistics Studio & Showroom",
    address: "Av. Amazonas N34-120 & Rumipamba",
    city: "Quito, Ecuador",
    monthlyRentUsd: 850,
    usableAreaSqm: 78.5,
    clearHeightM: 3.4,
    accessWidthM: 1.85,
    verifiedAt: "2026-11-28",
    highlights: [
      "Ground-floor street access with 1.85 m double doors",
      "Three-phase electrical panel & fiber-ready",
      "Verified spatial measurements (INV-01)",
    ],
  },
  "ESP-UIO-102": {
    code: "ESP-UIO-102",
    title: "La Carolina Compact Tech Office",
    address: "Av. República E7-210 & Almagro",
    city: "Quito, Ecuador",
    monthlyRentUsd: 620,
    usableAreaSqm: 54.0,
    clearHeightM: 2.9,
    accessWidthM: 1.2,
    verifiedAt: "2026-11-29",
    highlights: [
      "24/7 biometric building access",
      "Acoustic glass meeting room included",
      "Verified spatial measurements (INV-01)",
    ],
  },
};

/**
 * In-memory adapter used for SSR development and deterministic route tests.
 */
export class InMemoryQrListingRepository implements QrListingRepository {
  private readonly listings: Readonly<Record<string, PublicQrListing>>;

  constructor(listings: Readonly<Record<string, PublicQrListing>> = SEED_LISTINGS) {
    this.listings = listings;
  }

  async findByCode(code: string): Promise<PublicQrListing | null> {
    const normalized = code.trim().toUpperCase();
    return this.listings[normalized] ?? null;
  }
}
