import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// These tests use the fixture places from e2e/fixtures/overpass.json, loaded
// into the test database by e2e/global-setup.ts (locally) or by CI.

async function expectNoA11yViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    // The map canvas is supplementary; the list below it is the accessible view.
    .exclude(".maplibregl-map")
    .analyze();
  expect(results.violations).toEqual([]);
}

test("search finds a place and opens its page", async ({ page }) => {
  await page.goto("/fr/search");
  await page.getByLabel("Nom du lieu").fill("pharmacie test");
  await page.getByRole("button", { name: "Rechercher" }).click();
  await expect(page).toHaveURL(/\/fr\/search\?q=pharmacie/);
  // The box still shows what was searched for.
  await expect(page.getByLabel("Nom du lieu")).toHaveValue("pharmacie test");
  await expectNoA11yViolations(page);

  await page.getByRole("link", { name: /Pharmacie Test Centre/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pharmacie Test Centre");
  await expect(page.getByText("صيدلية تجربة")).toHaveAttribute("dir", "rtl");
  // Shown once with no observations, or once per unchecked feature when the
  // observation tests (running in parallel) have already posted here.
  await expect(page.getByText(/Inconnu ne veut pas dire accessible/).first()).toBeVisible();
  await expectNoA11yViolations(page);
});

test("text typed while the search page is still loading is kept", async ({ page }) => {
  // On a slow phone people start typing before the page has finished
  // streaming; the search box must not be swapped out under them.
  for (let i = 0; i < 5; i++) {
    await page.goto("/fr/search", { waitUntil: "commit" });
    const input = page.getByLabel("Nom du lieu");
    await input.fill(`pharmacie ${i}`);
    await page.waitForLoadState("networkidle");
    await expect(input).toHaveValue(`pharmacie ${i}`);
  }
});

test("search tolerates missing accents", async ({ page }) => {
  await page.goto("/en/search?q=hopital%20test");
  await expect(page.getByRole("link", { name: /Hôpital Test Nord/ })).toBeVisible();
});

test("place pages carry link preview tags", async ({ page, request }) => {
  await page.goto("/en/search?q=cafe%20test");
  const href = await page.getByRole("link", { name: /Café Test Médina/ }).getAttribute("href");
  const html = await (await request.get(href!, { headers: { "User-Agent": "WhatsApp/2.23" } })).text();
  expect(html).toContain('<meta property="og:title" content="Café Test Médina"');
});

test("map lists the places in view", async ({ page }) => {
  const workerUrl = /\/maplibre\/maplibre-gl-worker-[\d.]+\.mjs$/;
  // Without its worker MapLibre draws nothing, while the list still works.
  const workerLoaded = page.waitForResponse((r) => workerUrl.test(r.url()) && r.ok());
  await page.goto("/en/map?lat=36.8&lng=10.18");
  await workerLoaded;
  await expect(page.getByRole("link", { name: /^Pharmacie Test Centre/ })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("heading", { name: "Places visible on the map" })).toBeVisible();
  await expectNoA11yViolations(page);
});

test("language switch keeps the current page", async ({ page }) => {
  await page.goto("/fr/search?q=pharmacie");
  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en\/search\?q=pharmacie$/);
});
