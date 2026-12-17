import { describe, expect, it, vi } from "vitest";
import { HttpQrListingRepository } from "../src/adapters/httpQrListingRepository";
import { InMemoryQrListingRepository } from "../src/adapters/inMemoryQrListingRepository";
import {
  extractQrCodeFromLocation,
  resolvePublicQrRoute,
} from "../src/services/resolvePublicQrRoute";

describe("GET /p/:code route resolution (InMemory baseline)", () => {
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

describe("HttpQrListingRepository live public endpoint integration (GPWP-160)", () => {
  it("queries GET /api/v1/public/properties/{code} without Authorization and maps PublicQrListing DTO", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          code: "ESP-2026-01",
          title: "Live Quito Showroom",
          address: "Av. Naciones Unidas 410",
          city: "Quito, Ecuador",
          monthlyRentUsd: 950,
          usableAreaSqm: 82.4,
          clearHeightM: 3.5,
          accessWidthM: 1.9,
          verifiedAt: "2026-12-16",
          highlights: ["Corner street frontage", "Three-phase power"],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const repo = new HttpQrListingRepository("https://api.qa.espacio.app/", fetchMock);
    const result = await resolvePublicQrRoute("ESP-2026-01", repo);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.qa.espacio.app/api/v1/public/properties/ESP-2026-01");
    expect(init?.method).toBe("GET");
    expect(new Headers(init?.headers).get("Authorization")).toBeNull();

    expect(result.status).toBe(200);
    if (result.status === 200) {
      expect(result.listing.title).toBe("Live Quito Showroom");
      expect(result.listing.monthlyRentUsd).toBe(950);
      expect(result.listing.highlights).toEqual(["Corner street frontage", "Three-phase power"]);
    }
  });

  it("maps backend PropertyResponse DTO (monthlyRentCents, rooms, accessSpecification, audit) into PublicQrListing", async () => {
    const propertyUuid = "550e8400-e29b-41d4-a716-446655440000";
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          propertyId: propertyUuid,
          title: "La Carolina Office Suite",
          zone: "La Carolina, Quito",
          propertyKind: "COMMERCIAL_RETAIL",
          monthlyRentCents: 145000,
          status: "AVAILABLE",
          rooms: [
            { name: "Main Hall", length: 8, width: 5, height: 3.2 },
            { name: "Storage", length: 4, width: 3, height: 2.9 },
          ],
          accessSpecification: {
            mainDoorWidth: 1.45,
            mainDoorHeight: 2.2,
            floorLevel: 1,
            hasElevator: true,
          },
          audit: {
            updatedAt: "2026-12-15T18:30:00Z",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const repo = new HttpQrListingRepository("https://api.qa.espacio.app", fetchMock);
    const result = await resolvePublicQrRoute(propertyUuid, repo);

    expect(result.status).toBe(200);
    if (result.status === 200) {
      expect(result.listing.code).toBe(propertyUuid);
      expect(result.listing.address).toBe("La Carolina, Quito");
      expect(result.listing.monthlyRentUsd).toBe(1450);
      expect(result.listing.usableAreaSqm).toBe(52);
      expect(result.listing.clearHeightM).toBe(2.9);
      expect(result.listing.accessWidthM).toBe(1.45);
      expect(result.listing.verifiedAt).toBe("2026-12-15");
    }
  });

  it("returns HTTP 404 when backend responds 404, 410, or soft-deleted status", async () => {
    const fetch404 = vi.fn<typeof fetch>(async () =>
      new Response(JSON.stringify({ status: 404 }), { status: 404 })
    );
    const result404 = await resolvePublicQrRoute(
      "MISSING-CODE-404",
      new HttpQrListingRepository("https://api.qa.espacio.app", fetch404)
    );
    expect(result404.status).toBe(404);

    const fetch410 = vi.fn<typeof fetch>(async () =>
      new Response(JSON.stringify({ status: 410 }), { status: 410 })
    );
    const result410 = await resolvePublicQrRoute(
      "DELETED-CODE-410",
      new HttpQrListingRepository("https://api.qa.espacio.app", fetch410)
    );
    expect(result410.status).toBe(404);

    const fetchDeletedBody = vi.fn<typeof fetch>(async () =>
      new Response(JSON.stringify({ propertyId: "ESP-DEL-1", status: "DELETED" }), {
        status: 200,
      })
    );
    const resultDeleted = await resolvePublicQrRoute(
      "ESP-DEL-1",
      new HttpQrListingRepository("https://api.qa.espacio.app", fetchDeletedBody)
    );
    expect(resultDeleted.status).toBe(404);
  });

  it("rejects malformed or traversal codes with HTTP 404 without calling fetch", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    const repo = new HttpQrListingRepository("https://api.qa.espacio.app", fetchMock);

    const bad = await resolvePublicQrRoute("!!bad", repo);
    const traversal = await resolvePublicQrRoute("../etc/passwd", repo);

    expect(bad.status).toBe(404);
    expect(traversal.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns HTTP 503 when backend returns 500 or network request fails", async () => {
    const fetch500 = vi.fn<typeof fetch>(async () =>
      new Response("Internal error", { status: 500 })
    );
    const result500 = await resolvePublicQrRoute(
      "ESP-2026-01",
      new HttpQrListingRepository("https://api.qa.espacio.app", fetch500)
    );
    expect(result500.status).toBe(503);

    const fetchNetworkDown = vi.fn<typeof fetch>(async () => {
      throw new TypeError("Failed to fetch");
    });
    const resultNet = await resolvePublicQrRoute(
      "ESP-2026-01",
      new HttpQrListingRepository("https://api.qa.espacio.app", fetchNetworkDown)
    );
    expect(resultNet.status).toBe(503);
  });

  it("extracts QR code from pathnames and query strings cleanly", () => {
    expect(extractQrCodeFromLocation("/p/ESP-2026-01")).toBe("ESP-2026-01");
    expect(
      extractQrCodeFromLocation("/p/550e8400-e29b-41d4-a716-446655440000/")
    ).toBe("550e8400-e29b-41d4-a716-446655440000");
    expect(extractQrCodeFromLocation("/p/", "?code=ESP-UIO-102")).toBe("ESP-UIO-102");
  });
});
