import { expect, test } from "@playwright/test";

const SEED_PROPERTIES = [
  {
    code: "ESP-11111111",
    propertyId: "11111111-1111-4111-8111-111111111111",
    title: "Local Comercial La Carolina 120m2",
    zone: "La Carolina, Quito",
    propertyKind: "COMMERCIAL_RETAIL",
    monthlyRentCents: 145000,
    status: "AVAILABLE",
  },
];

function futureIsoDate(daysAhead = 3): string {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  return date.toISOString().slice(0, 10);
}

test.describe("Visit Scheduling, Zod Validation, 409 Conflict & Offline Sync (GPWP-190)", () => {
  test.beforeEach(async ({ page }) => {
    await page.route("**/api/v1/public/properties**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(SEED_PROPERTIES),
      });
    });
  });

  test("enforces Zod validation and handles 409 Redis slot lock before succeeding on retry", async ({
    page,
  }) => {
    let postAttempt = 0;

    await page.route("**/api/v1/visits**", async (route) => {
      postAttempt += 1;
      if (postAttempt === 1) {
        await route.fulfill({
          status: 409,
          contentType: "application/json",
          body: JSON.stringify({
            title: "Slot Conflict",
            status: 409,
            detail: "Slot already locked by Redis lock",
          }),
        });
        return;
      }
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          visitId: "visit-e2e-201",
          propertyId: "11111111-1111-4111-8111-111111111111",
          status: "PENDING_CONFIRMATION",
          createdAt: "2026-12-29T20:00:00Z",
        }),
      });
    });

    await page.goto("/visits?propertyCode=ESP-11111111");
    await expect(page.getByLabel("Property")).toHaveValue(
      "11111111-1111-4111-8111-111111111111"
    );

    // Invalid submission is blocked by Zod + RHF without calling API.
    await page.getByLabel("Full name").fill("ab");
    await page.getByLabel("Email").fill("invalid-email");
    await page.getByLabel("Phone").fill("123");
    await page.getByRole("button", { name: "Schedule visit" }).click();

    await expect(page.getByText("Full name must be at least 3 characters")).toBeVisible();
    await expect(page.getByText("Enter a valid email address")).toBeVisible();
    await expect(page.getByText("Enter a valid phone number")).toBeVisible();
    expect(postAttempt).toBe(0);

    // Valid submission triggers 409 Redis lock conflict, preserves inputs, then succeeds on new slot.
    await page.getByLabel("Visit date").fill(futureIsoDate(3));
    await page.getByLabel("Time slot").selectOption("10:00-11:00");
    await page.getByLabel("Full name").fill("Jhostin Molina");
    await page.getByLabel("Email").fill("jhostin@espacio.ec");
    await page.getByLabel("Phone").fill("+593991234567");
    await page.getByRole("button", { name: "Schedule visit" }).click();

    await expect(page.getByTestId("visit-scheduling-conflict")).toContainText("10-minute Redis lock");
    await expect(page.getByLabel("Full name")).toHaveValue("Jhostin Molina");

    await page.getByLabel("Time slot").selectOption("14:00-15:00");
    await page.getByRole("button", { name: "Schedule visit" }).click();

    await expect(page.getByTestId("visit-scheduling-success")).toContainText("visit-e2e-201");
    expect(postAttempt).toBe(2);
  });

  test("queues visit mutation offline in TanStack Query and auto-syncs when back online", async ({
    page,
    context,
  }) => {
    let isSimulatedOffline = false;
    let visitRequests = 0;

    await page.route("**/api/v1/visits**", async (route) => {
      if (isSimulatedOffline) {
        await route.abort("internetdisconnected");
        return;
      }
      visitRequests += 1;
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          visitId: "visit-offline-synced-99",
          propertyId: "11111111-1111-4111-8111-111111111111",
          status: "PENDING_CONFIRMATION",
          createdAt: "2026-12-29T20:05:00Z",
        }),
      });
    });

    await page.goto("/visits?propertyId=11111111-1111-4111-8111-111111111111");
    await expect(page.getByLabel("Property")).toHaveValue(
      "11111111-1111-4111-8111-111111111111"
    );

    isSimulatedOffline = true;
    await context.setOffline(true);
    await page.evaluate(() => window.dispatchEvent(new Event("offline")));
    await expect(page.getByTestId("network-status-badge")).toContainText("Offline");

    await page.getByLabel("Visit date").fill(futureIsoDate(4));
    await page.getByLabel("Time slot").selectOption("11:00-12:00");
    await page.getByLabel("Full name").fill("Offline Visitor");
    await page.getByLabel("Email").fill("offline@espacio.ec");
    await page.getByLabel("Phone").fill("+593997654321");
    await page.getByRole("button", { name: "Schedule visit" }).click();

    await expect(page.getByTestId("visit-scheduling-queued")).toContainText("Queued offline");
    await expect(page.getByTestId("network-sync-banner")).toContainText("Pending Sync: 1");
    expect(visitRequests).toBe(0);

    isSimulatedOffline = false;
    await context.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event("online")));

    await expect(page.getByTestId("network-status-badge")).toContainText("Online");
    await expect(page.getByTestId("visit-scheduling-success")).toContainText(
      "visit-offline-synced-99"
    );
    await expect(page.getByTestId("network-sync-banner")).toContainText("Pending Sync: 0");
    expect(visitRequests).toBe(1);
  });
});
