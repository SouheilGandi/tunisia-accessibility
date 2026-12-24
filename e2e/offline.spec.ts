import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { signInAs, uniquePseudonym } from "./auth";

async function expectNoA11yViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
}

const savedCopy = (page: Page, path: string) =>
  page.evaluate(async (p) => (await (await caches.match(p))?.text()) ?? "", path);

test("the site can be installed", async ({ page }) => {
  await page.goto("/fr");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  const manifest = await (await page.request.get(href!)).json();
  expect(manifest).toMatchObject({ name: "Accessibilité Tunisie", start_url: "/", display: "standalone" });
  for (const { src } of manifest.icons) {
    const icon = await page.request.get(src);
    expect(icon.headers()["content-type"]).toBe("image/png");
  }
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
});

test("a place opened before stays readable offline, without account details", async ({ page, context }) => {
  const pseudonym = uniquePseudonym("Hors");
  await signInAs(context, pseudonym);
  await page.goto("/fr/search?q=pharmacie%20test");
  await page.getByRole("link", { name: /Pharmacie Test Centre/ }).click();
  await expect(page).toHaveURL(/\/fr\/places\/[^/]+$/);
  const path = new URL(page.url()).pathname;
  await expect.poll(() => savedCopy(page, path)).toContain("Pharmacie Test Centre");
  const copy = await savedCopy(page, path);
  expect(copy).not.toContain(pseudonym);
  expect(copy).not.toMatch(/<script[^>]*\ssrc=/);
  expect(copy).not.toContain("__next_f");

  await context.setOffline(true);
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1, name: "Pharmacie Test Centre" })).toBeVisible();
  await expect(page.getByRole("note")).toContainText("Cette copie date du");
  // The part that streams in later is there too, with its styles.
  await expect(page.locator("#summary-heading")).toBeVisible();
  await expect(page.locator("#summary-heading").locator("..")).toHaveCSS("padding-inline-start", "20px");
  await expect(page.getByRole("button")).toHaveCount(0);
  await expectNoA11yViolations(page);

  // Any other page explains itself and lists what is saved.
  await page.goto("/fr/map");
  await expect(page.getByRole("heading", { level: 1, name: "Vous êtes hors connexion" })).toBeVisible();
  await expect(page.getByText("Aucun lieu enregistré")).toBeHidden();
  await expectNoA11yViolations(page);
  await page.getByRole("link", { name: "Pharmacie Test Centre" }).click();
  await expect(page.getByRole("note")).toContainText("Vous êtes hors connexion.");

  // Back online, the live page is used again.
  await context.setOffline(false);
  await page.goto(path);
  await expect(page.getByRole("note")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Partager" })).toBeVisible();
});

test("offline with nothing saved, the page says so", async ({ page, context }) => {
  await page.goto("/en");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.goto("/en/search");
  await expect(page.getByRole("heading", { level: 1, name: "You are offline" })).toBeVisible();
  await expect(page.getByText(/No places saved on this device/)).toBeVisible();
});
