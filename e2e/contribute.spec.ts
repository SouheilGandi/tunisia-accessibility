import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { signInAs, uniquePseudonym } from "./auth";

// Fixture places from e2e/fixtures/overpass.json. Each test uses its own
// place or an empty spot so they can run in parallel.

async function expectNoA11yViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    // The map canvas is supplementary; the list and buttons are the accessible view.
    .exclude(".maplibregl-map")
    .analyze();
  expect(results.violations).toEqual([]);
}

/** A small JPEG drawn in the browser, as a phone camera would produce. */
async function makeJpeg(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 480;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#c9b28f";
    context.fillRect(0, 0, 640, 480);
    context.fillStyle = "#555";
    context.fillRect(100, 300, 440, 60);
    return canvas.toDataURL("image/jpeg", 0.9).split(",")[1];
  });
  return Buffer.from(base64, "base64");
}

test("a photo is uploaded with an observation and served from our own database", async ({ page, context }) => {
  const pseudonym = uniquePseudonym("Hedi");
  await signInAs(context, pseudonym);
  await page.goto("/fr/search?q=hopital%20test");
  await page.getByRole("link", { name: /Hôpital Test Nord/ }).click();
  await page.getByRole("link", { name: "Ajouter une observation" }).click();

  await page.getByRole("group", { name: "Entrée sans marche" }).getByLabel("En partie").check();
  await page.getByLabel("Photo (facultatif)", { exact: true }).setInputFiles({
    name: "entree.jpg",
    mimeType: "image/jpeg",
    buffer: await makeJpeg(page),
  });
  await expect(page.getByText(/Photo prête \(\d+ Ko\)/)).toBeVisible();
  await page.getByLabel("Description de la photo (facultatif)").fill("Rampe en béton à gauche de l'entrée");
  await page.getByLabel(/J'étais sur place/).check();
  await page.getByRole("button", { name: "Publier l'observation" }).click();

  const card = page.locator("article[id^=observation-]").filter({ hasText: pseudonym });
  const image = card.getByRole("img", { name: "Rampe en béton à gauche de l'entrée" });
  await expect(image).toBeVisible();
  const response = await page.request.get((await image.getAttribute("src"))!);
  expect(response.headers()["content-type"]).toBe("image/jpeg");
  expect(response.headers()["cache-control"]).toContain("immutable");
  await expectNoA11yViolations(page);
});

test("a contributor adds a missing place, and a second one is warned about the duplicate", async ({
  page,
  context,
}) => {
  await signInAs(context, uniquePseudonym("Nour"));
  const name = uniquePseudonym("Bureau de poste");
  // A random spot in a wide area west of Tunis, away from the fixture places.
  // Wide, because places left by earlier local runs also count as duplicates.
  const lat = (36.66 + Math.random() * 0.12).toFixed(4);
  const lng = (9.86 + Math.random() * 0.2).toFixed(4);
  const spot = `lat=${lat}&lng=${lng}`;

  await page.goto(`/fr/places/new?${spot}&name=${encodeURIComponent(name)}`);
  await expect(page.getByLabel("Nom du lieu")).toHaveValue(name);
  await expect(page.getByText(`Emplacement choisi : ${lat}0, ${lng}0`)).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByLabel("Type de lieu").selectOption("government");
  await page.getByRole("button", { name: "Ajouter le lieu" }).click();

  // Straight on to describing its access.
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nouvelle observation");
  await expect(page.getByRole("group", { name: "Lieu" })).toContainText(name);
  await page.getByRole("link", { name: "Fermer" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  await expect(page.getByText("Lieu ajouté par un contributeur, pas encore vérifié")).toBeVisible();

  // Someone else tries to add the same place.
  await page.goto(`/fr/places/new?${spot}`);
  await page.getByLabel("Nom du lieu").fill("Poste La Marsa");
  await page.getByLabel("Type de lieu").selectOption("government");
  await page.getByRole("button", { name: "Ajouter le lieu" }).click();
  const warning = page.getByRole("alert").filter({ hasText: "Ce lieu existe peut-être déjà" });
  await expect(warning).toBeFocused();
  await expect(warning).toContainText(name);
  // What was typed is kept.
  await expect(page.getByLabel("Nom du lieu")).toHaveValue("Poste La Marsa");
  await expectNoA11yViolations(page);
});

test("choosing a place on the map offers to add an observation", async ({ page }) => {
  // Centre the map 0.0005° east of Café Test Médina at zoom 16, so the café
  // is a known number of pixels left of the centre.
  await page.goto("/fr/map?lat=36.8065&lng=10.182");
  const canvas = page.locator("canvas.maplibregl-canvas");
  await expect(canvas).toBeVisible({ timeout: 15_000 });
  const box = (await canvas.boundingBox())!;
  const centre = { x: box.width / 2, y: box.height / 2 };
  const pxPerDegree = (512 * 2 ** 16) / 360;

  const panel = page.getByRole("region", { name: /Café Test Médina/ });
  await expect(async () => {
    await canvas.click({ position: { x: centre.x - 0.0005 * pxPerDegree, y: centre.y } });
    await expect(panel).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 20_000 });
  await expect(panel.getByRole("link", { name: "Ajouter une observation" })).toHaveAttribute(
    "href",
    /\/fr\/places\/[^/]+\/observe$/,
  );
  await expectNoA11yViolations(page);

  // An empty spot offers to add a place there. The sheet covers the lower
  // part of the map, so close it and tap above the centre.
  await panel.getByRole("button", { name: "Fermer" }).click();
  await expect(panel).toHaveCount(0);
  await canvas.click({ position: { x: centre.x + 80, y: centre.y - 80 } });
  await expect(page.getByRole("heading", { name: "Un lieu manque ici ?" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ajouter un lieu ici" })).toHaveAttribute(
    "href",
    /\/fr\/places\/new\?lat=36\.\d+&lng=10\.\d+$/,
  );
});

test.describe("with data saver on", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "connection", { value: { saveData: true }, configurable: true });
    });
  });

  test("the map waits for a tap and the list still works", async ({ page }) => {
    let mapRequested = false;
    page.on("request", (request) => {
      if (request.url().includes("openfreemap")) mapRequested = true;
    });
    await page.goto("/fr/map?lat=36.8065&lng=10.1815");
    await expect(page.getByRole("link", { name: /^Café Test Médina/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "Afficher la carte" })).toBeVisible();
    await expectNoA11yViolations(page);
    expect(mapRequested).toBe(false);

    await page.getByRole("button", { name: "Afficher la carte" }).click();
    await expect(page.locator("canvas.maplibregl-canvas")).toBeVisible({ timeout: 15_000 });
  });
});
