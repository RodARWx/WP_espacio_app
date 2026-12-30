import { expect, test } from "@playwright/test";

const PUBLIC_PROPERTIES = [
  {
    code: "ESP-11111111",
    propertyId: "11111111-1111-4111-8111-111111111111",
    title: "Local Comercial La Carolina 120m2",
    zone: "La Carolina, Quito",
    propertyKind: "COMMERCIAL_RETAIL",
    monthlyRentCents: 145000,
    status: "AVAILABLE",
  },
  {
    code: "ESP-22222222",
    propertyId: "22222222-2222-4222-8222-222222222222",
    title: "Estudio Creativo Cumbaya 85m2",
    zone: "Cumbaya, Quito",
    propertyKind: "WAREHOUSE_STUDIO",
    monthlyRentCents: 185000,
    status: "AVAILABLE",
  },
];

test.describe("Clean Entry & Live Property Catalog (GPWP-188 / GPWP-190)", () => {
  test("loads /catalog without prototype tabs, technical subtitles, or 401/error banners", async ({
    page,
  }) => {
    const publicCalls: string[] = [];
    const privateCalls: string[] = [];

    await page.route("**/api/v1/public/properties**", async (route) => {
      publicCalls.push(route.request().url());
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(PUBLIC_PROPERTIES),
      });
    });

    await page.route("**/api/v1/properties**", async (route) => {
      privateCalls.push(route.request().url());
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ title: "Unauthorized", status: 401 }),
      });
    });

    await page.goto("/");
    await expect(page).toHaveURL(/\/catalog/);

    await expect(page.getByRole("heading", { name: "ESPACIO", level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: "Catalog" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Schedule Visit" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Space-Fit" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Workspace" })).toHaveCount(0);
    await expect(page.getByText(/Vite Module Federation Host/i)).toHaveCount(0);

    await expect(page.getByTestId("mf-catalog-remote")).toBeVisible();
    await expect(page.getByText("Local Comercial La Carolina 120m2")).toBeVisible();
    await expect(page.getByText("Estudio Creativo Cumbaya 85m2")).toBeVisible();

    await expect(page.getByTestId("auth-session-error")).toHaveCount(0);
    await expect(page.getByTestId("mf-catalog-auth-alert")).toHaveCount(0);
    await expect(page.getByTestId("mf-catalog-error-alert")).toHaveCount(0);
    expect(publicCalls.length).toBeGreaterThan(0);
    expect(privateCalls).toHaveLength(0);

    // Filter works cleanly and Schedule visit navigates with preselected propertyId.
    await page.getByLabel("Filter remote catalog").fill("Cumbaya");
    await expect(page.getByText("Estudio Creativo Cumbaya 85m2")).toBeVisible();
    await expect(page.getByText("Local Comercial La Carolina 120m2")).toHaveCount(0);

    await page
      .getByTestId("mf-catalog-item-22222222-2222-4222-8222-222222222222")
      .getByRole("link", { name: "Schedule visit" })
      .click();
    await expect(page).toHaveURL(/\/visits\?propertyId=22222222-2222-4222-8222-222222222222/);
    await expect(page.getByLabel("Property")).toHaveValue(
      "22222222-2222-4222-8222-222222222222"
    );
  });
});
