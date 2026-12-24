import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { signInAs, uniquePseudonym } from "./auth";

/** Posts an observation and returns its place page and its unique note. */
async function post(page: Page, pseudonym: string) {
  const note = `Visite de ${pseudonym}`;
  await page.goto("/fr/search?q=hopital%20test");
  await page.getByRole("link", { name: /Hôpital Test Nord/ }).click();
  await page.getByRole("link", { name: "Ajouter une observation" }).click();
  await page.getByRole("group", { name: "Entrée sans marche" }).getByLabel("Oui").check();
  await page.getByLabel("Note (facultatif)").fill(note);
  await page.getByLabel(/J'étais sur place/).check();
  await page.getByRole("button", { name: "Publier l'observation" }).click();
  await expect(page).toHaveURL(/\/fr\/places\/[^/]+#observation-/);
  return { url: page.url().split("#")[0], note };
}

async function deleteAccount(page: Page, { withObservations }: { withObservations: boolean }) {
  await page.goto("/fr/profile");
  await page.getByRole("link", { name: "Supprimer mon compte" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Supprimer mon compte" })).toBeVisible();
  if (withObservations) await page.getByLabel(/Supprimer aussi mes observations/).check();
  await page.getByLabel(/ne pourra pas être récupéré/).check();
  await page.getByRole("button", { name: "Supprimer mon compte" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Votre compte a été supprimé." })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Se connecter" })).toBeVisible();
}

/** What someone else sees on the place page. */
async function visitorCard(browser: Browser, url: string, note: string) {
  const context: BrowserContext = await browser.newContext();
  const page = await context.newPage();
  await page.goto(url);
  await expect(page.locator("#observations-heading, #summary-heading").first()).toBeVisible();
  return page.locator("article[id^=observation-]").filter({ hasText: note });
}

test("deleting an account keeps its observations, without the pseudonym", async ({ page, context, browser }) => {
  const pseudonym = uniquePseudonym("Selma");
  await signInAs(context, pseudonym);
  const { url, note } = await post(page, pseudonym);
  // The box is required: nothing happens without it.
  await page.goto("/fr/profile/delete");
  await page.getByRole("button", { name: "Supprimer mon compte" }).click();
  await expect(page).toHaveURL(/\/fr\/profile\/delete$/);

  await deleteAccount(page, { withObservations: false });
  const card = await visitorCard(browser, url, note);
  await expect(card).toHaveCount(1);
  await expect(card).toContainText("un ancien contributeur");
});

test("deleting an account can delete its observations too", async ({ page, context, browser }) => {
  const pseudonym = uniquePseudonym("Skander");
  await signInAs(context, pseudonym);
  const { url, note } = await post(page, pseudonym);
  await expect(await visitorCard(browser, url, note)).toHaveCount(1);
  await deleteAccount(page, { withObservations: true });
  await expect(await visitorCard(browser, url, note)).toHaveCount(0);
});
