import { expect, test } from "@playwright/test";

const PUBLIC_QR_URL = "http://localhost:4321";

test.describe("Astro Public Street-QR Portal (GPWP-190)", () => {
  test("renders live property sheet for ESP-11111111 and handles 404 for unknown code", async ({
    page,
  }) => {
    await page.route("**/api/v1/public/properties", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([
          {
            code: "ESP-11111111",
            propertyId: "11111111-1111-4111-8111-111111111111",
            title: "Local Comercial La Carolina 120m2",
            zone: "La Carolina, Quito",
            propertyKind: "COMMERCIAL_RETAIL",
            monthlyRentCents: 145000,
            status: "AVAILABLE",
          },
        ]),
      });
    });

    await page.route("**/api/v1/public/properties/ESP-11111111", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          code: "ESP-11111111",
          propertyId: "11111111-1111-4111-8111-111111111111",
          title: "Local Comercial La Carolina 120m2",
          zone: "La Carolina, Quito",
          propertyKind: "COMMERCIAL_RETAIL",
          monthlyRentCents: 145000,
          status: "AVAILABLE",
          rooms: [{ name: "Main Hall", length: 12, width: 10, height: 3.2 }],
          accessSpecification: {
            mainDoorWidth: 1.4,
            mainDoorHeight: 2.3,
            floorLevel: 0,
            hasElevator: true,
          },
        }),
      });
    });

    await page.route("**/api/v1/public/properties/ESP-UNKNOWN", async (route) => {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({ errorCode: "PROPERTY_NOT_FOUND" }),
      });
    });

    await page.goto(PUBLIC_QR_URL);
    await expect(page.getByRole("heading", { name: /ESPACIO Public Street-QR Portal/i })).toBeVisible();

    await page.getByLabel("Property QR code").fill("ESP-11111111");
    await page.getByRole("button", { name: "Inspect QR" }).click();

    await expect(page.getByTestId("qr-listing-sheet")).toBeVisible();
    await expect(page.getByTestId("qr-listing-sheet")).toContainText("Local Comercial La Carolina 120m2");
    await expect(page.getByTestId("qr-listing-sheet")).toContainText("$1450 USD/mo");
    await expect(page.getByTestId("qr-listing-sheet")).toContainText("120 m²");

    const scheduleLink = page.getByRole("link", { name: "Schedule Verified Visit" });
    await expect(scheduleLink).toHaveAttribute("href", /\/visits\?propertyCode=ESP-11111111/);

    await page.goto(`${PUBLIC_QR_URL}/p/ESP-UNKNOWN`);
    await expect(page.getByTestId("qr-not-found")).toBeVisible();
  });
});
