import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { signInAs, uniquePseudonym } from "./auth";

// Uses the fixture places from e2e/fixtures/overpass.json. Café Test Médina
// is about 0.7 km from Pharmacie Test Centre and 4 km from Hôpital Test Nord.
const nearCafe = { latitude: 36.8065, longitude: 10.1815 };

async function expectNoA11yViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
}

/** Posts an observation as the signed-in contributor: one lift answer and a note. */
async function postObservation(page: Page, query: string, name: RegExp, note: string) {
  await page.goto(`/fr/search?q=${encodeURIComponent(query)}`);
  await page.getByRole("link", { name }).click();
  await page.getByRole("link", { name: "Ajouter une observation" }).click();
  await page.getByRole("group", { name: "Ascenseur" }).getByLabel("Non", { exact: true }).check();
  await page.getByLabel("Note (facultatif)").fill(note);
  await page.getByLabel(/J'étais sur place/).check();
  await page.getByRole("button", { name: "Publier l'observation" }).click();
  await expect(page).toHaveURL(/#observation-/);
}

const feedItems = (page: Page, text: string) =>
  page.locator("article[id^=feed-]").filter({ hasText: text });

test("new observations appear in the feed, newest first", async ({ page, context }) => {
  const pseudonym = uniquePseudonym("Leila");
  await signInAs(context, pseudonym);
  await postObservation(page, "pharmacie test", /Pharmacie Test Centre/, `Première visite ${pseudonym}`);
  await postObservation(page, "cafe test", /Café Test Médina/, `Seconde visite ${pseudonym}`);

  await page.goto("/fr");
  const ours = feedItems(page, pseudonym);
  await expect(ours).toHaveCount(2);
  await expect(ours.first()).toContainText("Café Test Médina");
  await expect(ours.last()).toContainText("Pharmacie Test Centre");
  // Only checked features are listed; unknowns are not shown as answers.
  await expect(ours.first().getByRole("term")).toHaveText(["Ascenseur"]);
  await expect(ours.first().getByRole("definition")).toHaveText("Non");
  await expectNoA11yViolations(page);

  await ours.first().getByRole("link", { name: "Café Test Médina" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Café Test Médina");
});

test.describe("near me", () => {
  test.use({ geolocation: nearCafe, permissions: ["geolocation"] });

  test("shows only places within the chosen distance", async ({ page, context }) => {
    const pseudonym = uniquePseudonym("Youssef");
    await signInAs(context, pseudonym);
    await postObservation(page, "hopital test", /Hôpital Test Nord/, `Visite ${pseudonym}`);

    await page.goto("/fr");
    await expect(feedItems(page, pseudonym)).toHaveCount(1);

    await page.getByLabel("Distance").selectOption("1");
    await page.getByRole("button", { name: "Afficher les observations près de moi" }).click();
    await expect(page.getByRole("status")).toContainText("à moins de 1 km");
    await expect(feedItems(page, pseudonym)).toHaveCount(0);
    await expectNoA11yViolations(page);

    await page.getByLabel("Distance").selectOption("5");
    await page.getByRole("button", { name: "Afficher les observations près de moi" }).click();
    await expect(page.getByRole("status")).toContainText("à moins de 5 km");
    await expect(feedItems(page, pseudonym)).toHaveCount(1);

    await page.getByRole("button", { name: "Afficher toutes les observations" }).click();
    await expect(page.getByRole("status")).toHaveText("");
    await expect(feedItems(page, pseudonym)).toHaveCount(1);
  });
});

test("a refused position keeps the full feed and offers the map", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = (_success, error) =>
      error?.({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError);
  });
  await page.goto("/en");
  await page.getByRole("button", { name: "Show observations near me" }).click();
  await expect(page.getByRole("status")).toHaveText(
    "Access to your position was refused. Showing all observations.",
  );
  await expect(page.getByRole("link", { name: "Browse the map" })).toBeVisible();
  // The full feed stays: its items, or its empty message on a fresh database.
  await expect(
    page.locator("article[id^=feed-]").first().or(page.getByText(/^No observations yet/)),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Show all observations" })).toHaveCount(0);
  await expectNoA11yViolations(page);
});
