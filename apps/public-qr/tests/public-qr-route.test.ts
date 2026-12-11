import { describe, expect, it } from "vitest";
import { InMemoryQrListingRepository } from "../src/adapters/inMemoryQrListingRepository";
import { resolvePublicQrRoute } from "../src/services/resolvePublicQrRoute";

describe("GET /p/:code route resolution", () => {
  const repository = new InMemoryQrListingRepository();

  it("returns HTTP 200 and verified English property data for a valid QR code", async () => {
    const result = await resolvePublicQrRoute("ESP-2026-01", repository);

    expect(result.status).toBe(200);
    if (result.status === 200) {
      expect(result.listing.code).toBe("ESP-2026-01");
      expect(result.listing.title).toBe("North Logistics Studio & Showroom");
      expect(result.listing.usableAreaSqm).toBeGreaterThan(0);
    }
  });

  it("returns HTTP 404 and the English error payload for an unknown QR code", async () => {
    const result = await resolvePublicQrRoute("NON-EXISTENT-999", repository);

    expect(result.status).toBe(404);
    if (result.status === 404) {
      expect(result.errorTitle).toBe("Property QR Code Not Found");
      expect(result.errorMessage).toContain("No verified property");
    }
  });

  it("returns HTTP 404 for a malformed QR code", async () => {
    const result = await resolvePublicQrRoute("!!bad", repository);

    expect(result.status).toBe(404);
    if (result.status === 404) {
      expect(result.errorTitle).toBe("Property QR Code Not Found");
    }
  });
});
