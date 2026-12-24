import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { signInAs, uniquePseudonym } from "./auth";

async function expectNoA11yViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .exclude(".maplibregl-map")
    .analyze();
  expect(results.violations).toEqual([]);
}

/** Adds a place and, with an answer, an observation about its entrance. */
async function addPlace(page: Page, at: { lat: number; lng: number }, name: string, entrance?: "Oui" | "Non") {
  await page.goto(`/fr/places/new?lat=${at.lat.toFixed(4)}&lng=${at.lng.toFixed(4)}&name=${encodeURIComponent(name)}`);
  await page.getByLabel("Type de lieu").selectOption("culture");
  await page.getByRole("button", { name: "Ajouter le lieu" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nouvelle observation");
  if (!entrance) return;
  await page
    .getByRole("group", { name: "Entrée sans marche" })
    .getByRole("radio", { name: entrance, exact: true })
    .first()
    .check();
  await page.getByLabel(/J'étais sur place/).check();
  await page.getByRole("button", { name: "Publier l'observation" }).click();
  await expect(page).toHaveURL(/#observation-/);
}

test("search and map show only places where a need was reported", async ({ page, context }) => {
  test.slow(); // Adds three places first.
  await signInAs(context, uniquePseudonym("Leila"));
  const word = `Zq${randomUUID().slice(0, 6)}`;
  // Far enough apart not to be taken for duplicates, close enough for one view.
  const base = { lat: 36.7 + Math.random() * 0.03, lng: 10.2 + Math.random() * 0.03 };
  await addPlace(page, base, `${word} Oui`, "Oui");
  await addPlace(page, { ...base, lat: base.lat + 0.001 }, `${word} Non`, "Non");
  await addPlace(page, { ...base, lat: base.lat - 0.001 }, `${word} Inconnu`);

  // By name and need.
  await page.goto("/fr/search");
  await page.getByLabel("Nom du lieu").fill(word);
  await page.getByRole("checkbox", { name: "Entrée sans marche" }).check();
  await page.getByRole("button", { name: "Rechercher" }).click();
  await expect(page).toHaveURL(/need=stepFreeEntrance/);
  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: new RegExp(`${word} Oui`) })).toContainText(
    "Entrée sans marche : oui, vu sur place le",
  );
  await expect(main.getByText("1 lieu correspond.")).toBeVisible();
  await expect(main.getByText("1 autre lieu : la réponse est non ou en partie.")).toBeVisible();
  await expect(main.getByText(/1 lieu pas encore vérifié/)).toBeVisible();
  await expect(main.getByRole("link", { name: new RegExp(`${word} (Non|Inconnu)`) })).toHaveCount(0);
  // The form still shows what was asked.
  await expect(page.getByRole("checkbox", { name: "Entrée sans marche" })).toBeChecked();
  await expectNoA11yViolations(page);
  await main.getByRole("link", { name: "Voir tous les résultats, sans filtre" }).click();
  await expect(main.getByRole("link", { name: new RegExp(`${word} Inconnu`) })).toBeVisible();

  // By need alone, anywhere in Greater Tunis.
  await page.goto("/fr/search?need=stepFreeEntrance");
  await expect(main.getByRole("heading", { name: "Lieux qui correspondent" })).toBeVisible();
  await expect(main.getByRole("link", { name: new RegExp(`${word} Oui`) })).toBeVisible();

  // On the map, the list below follows the filter.
  await page.goto(`/fr/map?lat=${base.lat.toFixed(4)}&lng=${base.lng.toFixed(4)}`);
  await expect(main.getByRole("link", { name: new RegExp(`^${word} Inconnu`) })).toBeVisible({ timeout: 15_000 });
  const need = page.getByRole("button", { name: /Entrée sans marche/ });
  await need.click();
  await expect(need).toHaveAttribute("aria-pressed", "true");
  await expect(main.getByRole("link", { name: new RegExp(`^${word} Inconnu`) })).toHaveCount(0);
  await expect(main.getByRole("link", { name: new RegExp(`^${word} Non`) })).toHaveCount(0);
  await expect(main.getByRole("link", { name: new RegExp(`^${word} Oui`) })).toContainText("oui, vu sur place le");
  await expect(main.getByRole("status").filter({ hasText: /pas encore vérifié/ })).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole("button", { name: "Tous les lieux" }).click();
  await expect(main.getByRole("link", { name: new RegExp(`^${word} Inconnu`) })).toBeVisible();
});
