import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { signInAs, uniquePseudonym } from "./auth";

// Every page offers a way on, and going back returns to where the reader was.

async function expectNoA11yViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .exclude(".maplibregl-map")
    .analyze();
  expect(results.violations).toEqual([]);
}

const tabBar = (page: Page) => page.getByRole("navigation", { name: "Navigation principale" });

test("the add a place page keeps the tab bar and a way back", async ({ page }) => {
  await page.goto("/fr/search?q=zzz%20introuvable");
  await page.getByRole("link", { name: "Ajoutez-le" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ajouter un lieu");

  await expect(tabBar(page).getByRole("link", { name: "Ajouter" })).toHaveAttribute("aria-current", "page");
  await page.getByRole("link", { name: "Retour" }).click();
  await expect(page).toHaveURL(/\/fr\/search\?q=zzz/);

  // The in-page Back went back in history, so forward returns to the form.
  await page.goForward();
  await expect(page).toHaveURL(/\/fr\/places\/new/);
  await tabBar(page).getByRole("link", { name: "Fil", exact: true }).click();
  await expect(page).toHaveURL(/\/fr$/);
});

test("after adding a place and posting, going back returns to the search, not to a form", async ({
  page,
  context,
}) => {
  await signInAs(context, uniquePseudonym("Amel"));
  const name = uniquePseudonym("Librairie");
  // A random spot in Carthage, away from the fixture places and other tests.
  const lat = (36.84 + Math.random() * 0.02).toFixed(4);
  const lng = (10.32 + Math.random() * 0.02).toFixed(4);

  await page.goto(`/fr/search?q=${encodeURIComponent(name)}`);
  await page.goto(`/fr/places/new?lat=${lat}&lng=${lng}&name=${encodeURIComponent(name)}`);
  await page.getByLabel("Type de lieu").selectOption("shopping");
  await page.getByRole("button", { name: "Ajouter le lieu" }).click();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nouvelle observation");
  await page.getByRole("group", { name: "Entrée sans marche" }).getByLabel("Oui").check();
  await page.getByLabel(/J'étais sur place/).check();
  await page.getByRole("button", { name: "Publier l'observation" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);

  await page.getByRole("link", { name: "Retour" }).click();
  await expect(page).toHaveURL(/\/fr\/search\?q=/);
});

test("back from a place page returns to the search results", async ({ page }) => {
  await page.goto("/fr/search?q=hopital%20test");
  await page.getByRole("link", { name: /Hôpital Test Nord/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hôpital Test Nord");
  await page.getByRole("link", { name: "Retour" }).click();
  await expect(page).toHaveURL(/\/fr\/search\?q=hopital/);
  await expect(page.getByRole("link", { name: /Hôpital Test Nord/ })).toBeVisible();
});

test("a place page opened from a link goes back to the feed", async ({ page }) => {
  await page.goto("/fr/search?q=hopital%20test");
  const href = await page.getByRole("link", { name: /Hôpital Test Nord/ }).getAttribute("href");
  // A fresh tab, as when following a shared link.
  const fresh = await page.context().newPage();
  await fresh.goto(href!);
  await fresh.getByRole("link", { name: "Retour" }).click();
  await expect(fresh).toHaveURL(/\/fr$/);
});

for (const [lang, title, toFeed] of [
  ["fr", "Page introuvable", "Retour au fil"],
  ["en", "Page not found", "Back to the feed"],
] as const) {
  test(`a missing place shows a page with a way on (${lang})`, async ({ page }) => {
    await page.goto(`/${lang}/places/${randomUUID()}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await expectNoA11yViolations(page);
    await page.getByRole("link", { name: toFeed }).click();
    await expect(page).toHaveURL(new RegExp(`/${lang}$`));
  });
}

test("the map offers a shortcut to the list below it", async ({ page }) => {
  await page.goto("/fr/map?lat=36.8065&lng=10.1815");
  await expect(page.locator("canvas.maplibregl-canvas")).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: /Voir la liste \(\d+\)/ }).click();
  await expect(page.getByRole("heading", { name: "Lieux visibles sur la carte" })).toBeFocused();
  await expect(page.getByRole("link", { name: /^Café Test Médina/ })).toBeInViewport();
});
