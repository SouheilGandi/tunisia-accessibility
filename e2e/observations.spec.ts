import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { signInAs, uniquePseudonym } from "./auth";

// Uses the fixture places from e2e/fixtures/overpass.json. Each test works on
// its own place so they can run in parallel.

async function expectNoA11yViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
}

async function openPlace(page: Page, query: string, name: RegExp) {
  await page.goto(`/fr/search?q=${encodeURIComponent(query)}`);
  await page.getByRole("link", { name }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

test("signed-out visitors are asked to sign in before adding an observation", async ({ page }) => {
  await openPlace(page, "hopital test", /Hôpital Test Nord/);
  await page.getByRole("link", { name: "Ajouter une observation" }).click();
  await expect(page.getByText(/Connectez-vous pour ajouter une observation/)).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole("main").getByRole("link", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/fr\/sign-in\?next=%2Ffr%2Fplaces%2F.+%2Fobserve/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Se connecter");
  await expect(page.getByLabel("E-mail ou pseudonyme")).toBeVisible();
  await expectNoA11yViolations(page);
});

test("a new contributor picks a pseudonym, then posts an observation", async ({ page, context }) => {
  await signInAs(context, null);
  const pseudonym = uniquePseudonym("Amira");

  await openPlace(page, "pharmacie test", /Pharmacie Test Centre/);
  await page.getByRole("link", { name: "Ajouter une observation" }).click();

  await expect(page.getByRole("heading", { level: 2, name: "Choisir un pseudonyme" })).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByLabel("Pseudonyme").fill(pseudonym);
  await page.getByRole("button", { name: "Enregistrer" }).click();

  await expect(page.getByText(`« ${pseudonym} »`)).toBeVisible();
  await expectNoA11yViolations(page);

  // Submitting without the first-hand box shows an error summary.
  await page.getByRole("group", { name: "Entrée sans marche" }).getByLabel("Oui").check();
  await page.getByRole("button", { name: "Publier l'observation" }).click();
  const summary = page.getByRole("alert").filter({ hasText: "Corrigez ces points" });
  await expect(summary).toContainText("Cochez la case");
  await expect(summary).toBeFocused();
  // The answer survives the failed submission.
  await expect(page.getByRole("group", { name: "Entrée sans marche" }).getByLabel("Oui")).toBeChecked();

  await page.getByRole("group", { name: "Toilettes adaptées" }).getByLabel("Non", { exact: true }).check();
  await page.getByLabel("Note (facultatif)").fill("Rampe un peu raide à l'entrée.");
  await page.getByLabel(/J'étais sur place/).check();
  await page.getByRole("button", { name: "Publier l'observation" }).click();

  await expect(page).toHaveURL(/\/fr\/places\/[^/]+#observation-/);
  const card = page.locator("article[id^=observation-]").filter({ hasText: pseudonym });
  await expect(card).toContainText("Rampe un peu raide");
  // Every checklist item is listed, unchecked ones included.
  const answers = card.getByRole("list", { name: "Réponses de cette observation" });
  await expect(answers.getByRole("listitem")).toHaveCount(5);
  await expect(answers).toContainText("Entrée sans marche : Oui");
  await expect(answers).toContainText("Toilettes adaptées : Non");
  await expect(answers).toContainText("Place de parking réservée : Pas vérifié");
  await expect(card).toContainText("Votre observation.");
  await expectNoA11yViolations(page);
});

test("another contributor confirms an observation with their own date", async ({ browser }) => {
  const authorContext = await browser.newContext();
  const author = await authorContext.newPage();
  const pseudonym = uniquePseudonym("Karim");
  await signInAs(authorContext, pseudonym);
  await openPlace(author, "cafe test", /Café Test Médina/);
  await author.getByRole("link", { name: "Ajouter une observation" }).click();
  await author.getByRole("group", { name: "Entrée sans marche" }).getByLabel("En partie").check();
  await author.getByLabel(/J'étais sur place/).check();
  await author.getByRole("button", { name: "Publier l'observation" }).click();
  await expect(author).toHaveURL(/#observation-/);
  const placeUrl = author.url().split("#")[0];
  await authorContext.close();

  const visitorContext = await browser.newContext();
  const visitor = await visitorContext.newPage();
  await signInAs(visitorContext, uniquePseudonym("Salma"));
  await visitor.goto(placeUrl);
  const card = visitor.locator("article[id^=observation-]").filter({ hasText: pseudonym });
  await expect(card).toContainText("Pas encore confirmé");
  await card.getByText("J'y étais aussi").click();
  await expectNoA11yViolations(visitor);
  await card.getByRole("button", { name: "Confirmer" }).click();
  // The page refreshes with the confirmation recorded.
  await expect(card.getByRole("status")).toHaveText("Vous avez confirmé cette observation.");

  await visitor.reload();
  const refreshed = visitor.locator("article[id^=observation-]").filter({ hasText: pseudonym });
  await expect(refreshed).toContainText(/Confirmé par 1 personne/);
  await expect(refreshed).toContainText("Vous avez confirmé cette observation.");
  await visitorContext.close();
});

test("the Add tab leads to choosing a place, then its checklist", async ({ page }) => {
  await page.goto("/fr");
  await page.getByRole("navigation", { name: "Navigation principale" }).getByRole("link", { name: "Ajouter" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ajouter une observation");
  await page.getByLabel("Nom du lieu visité").fill("pharmacie test");
  await page.getByRole("button", { name: "Rechercher" }).click();
  await expect(page.getByRole("link", { name: /Pharmacie Test Centre/ })).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole("link", { name: /Pharmacie Test Centre/ }).click();
  await expect(page).toHaveURL(/\/fr\/places\/[^/]+\/observe$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nouvelle observation");
});
