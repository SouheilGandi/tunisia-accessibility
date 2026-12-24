import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function expectNoA11yViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
}

const button = "Trouver les lieux autour de moi";

/** Where the fixture pharmacy is, as the app itself reports it. */
async function pharmacyPosition(page: Page) {
  const response = await page.request.get("/api/places?bbox=10.17,36.79,10.19,36.81");
  const { features } = (await response.json()) as {
    features: { geometry: { coordinates: [number, number] }; properties: { name: string } }[];
  };
  const [longitude, latitude] = features.find((f) => f.properties.name === "Pharmacie Test Centre")!.geometry
    .coordinates;
  return { longitude, latitude };
}

test("someone at the door picks the place around them", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  const { latitude, longitude } = await pharmacyPosition(page);
  // About 55 m north of it.
  await context.setGeolocation({ latitude: latitude + 0.0005, longitude });
  await page.goto("/fr/observe");
  await expectNoA11yViolations(page);

  const urls: string[] = [];
  page.on("request", (request) => urls.push(request.url()));
  await page.getByRole("button", { name: button }).click();
  await expect(page.getByRole("status")).toContainText("à moins de 300 m");
  const pharmacy = page
    .getByRole("list", { name: "Lieux autour de vous" })
    .getByRole("link", { name: /Pharmacie Test Centre/ });
  await expect(pharmacy).toContainText(/environ (50|60) m/);
  await expectNoA11yViolations(page);
  // The position never goes into an address, where logs would keep it.
  expect(urls.length).toBeGreaterThan(0);
  expect(urls.filter((url) => url.includes(latitude.toFixed(2)))).toEqual([]);

  await pharmacy.click();
  await expect(page).toHaveURL(/\/fr\/places\/[^/]+\/observe$/);
});

test("nowhere near a known place, adding one is offered", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 36.62, longitude: 9.9 });
  await page.goto("/fr/observe");
  await page.getByRole("button", { name: button }).click();
  await expect(page.getByRole("status")).toHaveText("Aucun lieu du guide à moins de 300 m.");
  await expect(page.getByRole("link", { name: /Votre lieu n'est pas là/ })).toHaveAttribute("href", "/fr/places/new");
});

test("a refused position leaves the search by name", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = (_success, error) =>
      error?.({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError);
  });
  await page.goto("/fr/observe");
  await page.getByRole("button", { name: button }).click();
  await expect(page.getByRole("status")).toContainText("a été refusé");
  await expect(page.getByLabel("Nom du lieu visité")).toBeVisible();
});
