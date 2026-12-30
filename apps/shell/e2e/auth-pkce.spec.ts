import { expect, test } from "@playwright/test";

function encodeBase64Url(value: object): string {
  return Buffer.from(JSON.stringify(value), "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function makeTestJwt(payload: Record<string, unknown>): string {
  const header = encodeBase64Url({ alg: "none", typ: "JWT" });
  const body = encodeBase64Url(payload);
  return `${header}.${body}.e2e-sig`;
}

test.describe("Keycloak OIDC PKCE Login & Session Persistence (GPWP-190)", () => {
  test("completes PKCE redirect, exchanges code for token, persists across reload, and signs out", async ({
    page,
  }) => {
    const accessToken = makeTestJwt({
      sub: "kc-e2e-visitor-01",
      preferred_username: "e2e-visitor",
      name: "E2E Visitor",
      realm_access: { roles: ["visitor"] },
      exp: Math.floor(Date.now() / 1000) + 3600,
    });

    const authorizedHeaders: string[] = [];

    await page.route("**/api/v1/public/properties**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([]),
      });
    });

    await page.route("**/api/v1/properties**", async (route) => {
      const authHeader = route.request().headers().authorization ?? "";
      authorizedHeaders.push(authHeader);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([
          {
            propertyId: "11111111-1111-4111-8111-111111111111",
            landlordId: "landlord-demo-01",
            title: "Authenticated Loft La Carolina",
            zone: "La Carolina, Quito",
            propertyKind: "COMMERCIAL_RETAIL",
            monthlyRentCents: 165000,
            status: "AVAILABLE",
          },
        ]),
      });
    });

    await page.route("**/realms/*/protocol/openid-connect/auth**", async (route) => {
      const url = new URL(route.request().url());
      expect(url.searchParams.get("response_type")).toBe("code");
      expect(url.searchParams.get("code_challenge_method")).toBe("S256");
      expect(url.searchParams.get("code_challenge")).toBeTruthy();
      const redirectUri = url.searchParams.get("redirect_uri")!;
      const state = url.searchParams.get("state")!;
      const callbackUrl = `${redirectUri}?code=pkce-e2e-code&state=${encodeURIComponent(state)}`;
      await route.fulfill({
        status: 302,
        headers: { Location: callbackUrl },
      });
    });

    await page.route("**/realms/*/protocol/openid-connect/token**", async (route) => {
      const postData = route.request().postData() ?? "";
      expect(postData).toContain("grant_type=authorization_code");
      expect(postData).toContain("code=pkce-e2e-code");
      expect(postData).toContain("code_verifier=");
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          access_token: accessToken,
          id_token: accessToken,
          token_type: "Bearer",
          expires_in: 3600,
        }),
      });
    });

    await page.route("**/realms/*/protocol/openid-connect/logout**", async (route) => {
      const url = new URL(route.request().url());
      const postLogout = url.searchParams.get("post_logout_redirect_uri") || "http://localhost:5000/catalog";
      await route.fulfill({
        status: 302,
        headers: { Location: postLogout },
      });
    });

    await page.goto("/catalog");
    await expect(page.getByTestId("auth-session-bar")).toContainText("Guest (Public Catalog)");

    await page.getByRole("button", { name: "Sign In with Keycloak" }).click();

    await expect(page.getByTestId("auth-session-bar")).toContainText("E2E Visitor (ROLE_VISITOR)");
    await expect(page.getByText("Authenticated Loft La Carolina")).toBeVisible();
    expect(authorizedHeaders.some((h) => h === `Bearer ${accessToken}`)).toBe(true);

    // Session survives full page reload via sessionStorage.
    await page.reload();
    await expect(page.getByTestId("auth-session-bar")).toContainText("E2E Visitor (ROLE_VISITOR)");

    await page.getByRole("button", { name: "Sign Out" }).click();
    await expect(page.getByTestId("auth-session-bar")).toContainText("Guest (Public Catalog)");
  });
});
