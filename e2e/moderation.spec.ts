import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { makeModerator, signInAs, uniquePseudonym } from "./auth";

// Uses the fixture places from e2e/fixtures/overpass.json. The queue is
// shared by tests running in parallel, so each test finds its own entries by
// a unique note or place name.

async function expectNoA11yViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
}

/**
 * Next.js's "not found" page. The status stays 200 when the page had already
 * started streaming, so the test looks at what the reader sees.
 */
async function expectNotFound(page: Page) {
  await expect(page.getByRole("heading", { level: 1, name: "Page introuvable" })).toBeVisible();
}

/** A fresh browser signed in as a moderator, on the queue page. */
async function openQueue(browser: Browser) {
  const context = await browser.newContext();
  const moderator = await signInAs(context, uniquePseudonym("Modo"));
  await makeModerator(moderator.id);
  const page = await context.newPage();
  await page.goto("/fr/profile");
  await page.getByRole("link", { name: /File de modération/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("File de modération");
  return { page, close: () => context.close() };
}

/** A contributor adds a place at a random spot in La Marsa; returns its page. */
async function addPlace(browser: Browser, name: string) {
  const context = await browser.newContext();
  await signInAs(context, uniquePseudonym("Nour"));
  const page = await context.newPage();
  const lat = (36.86 + Math.random() * 0.03).toFixed(4);
  const lng = (10.3 + Math.random() * 0.03).toFixed(4);
  await page.goto(`/fr/places/new?lat=${lat}&lng=${lng}&name=${encodeURIComponent(name)}`);
  await page.getByLabel("Type de lieu").selectOption("government");
  await page.getByRole("button", { name: "Ajouter le lieu" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nouvelle observation");
  const placeUrl = (await page.getByRole("link", { name: "Fermer" }).getAttribute("href"))!;
  await context.close();
  return placeUrl;
}

test("anyone can report an observation, and a moderator hides it everywhere", async ({ browser }) => {
  // A contributor posts an observation.
  const author = await browser.newContext();
  await signInAs(author, uniquePseudonym("Sonia"));
  const authorPage = await author.newPage();
  const note = `Note à masquer ${uniquePseudonym("n")}`;
  await authorPage.goto("/fr/search?q=hopital%20test");
  await authorPage.getByRole("link", { name: /Hôpital Test Nord/ }).click();
  await authorPage.getByRole("link", { name: "Ajouter une observation" }).click();
  await authorPage.getByRole("group", { name: "Entrée sans marche" }).getByLabel("Oui").check();
  await authorPage.getByLabel("Note (facultatif)").fill(note);
  await authorPage.getByLabel(/J'étais sur place/).check();
  await authorPage.getByRole("button", { name: "Publier l'observation" }).click();
  await expect(authorPage).toHaveURL(/#observation-/);
  const placeUrl = authorPage.url().split("#")[0];
  await author.close();

  // A signed-out visitor reports it with the flag.
  const visitor = await browser.newContext();
  const page = await visitor.newPage();
  await page.goto(placeUrl);
  const card = page.locator("article[id^=observation-]").filter({ hasText: note });
  await card.getByRole("link", { name: "Signaler cette observation" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Signaler une observation");
  await expectNoA11yViolations(page);
  await page.getByRole("button", { name: "Envoyer le signalement" }).click();
  const summary = page.getByRole("alert").filter({ hasText: "Corrigez ces points" });
  await expect(summary).toContainText("Choisissez ce qui ne va pas.");
  await expect(summary).toBeFocused();
  await page.getByLabel("Un visage, une plaque ou des informations personnelles").check();
  await page.getByLabel("Précisions (facultatif)").fill("Un visage est visible");
  await page.getByRole("button", { name: "Envoyer le signalement" }).click();
  await expect(page.getByRole("heading", { name: "Merci, c'est envoyé" })).toBeFocused();
  // Nothing is hidden before a moderator decides.
  await page.goto(placeUrl);
  await expect(page.getByText(note)).toBeVisible();
  // The queue is not there for everyone.
  await page.goto("/fr/moderation");
  await expectNotFound(page);
  await expect(page.getByText("File de modération")).toHaveCount(0);
  await visitor.close();

  const queue = await openQueue(browser);
  const entry = queue.page.locator("article").filter({ hasText: note });
  await expect(entry).toContainText("Un visage, une plaque ou des informations personnelles");
  await expect(entry).toContainText("Un visage est visible");
  await expectNoA11yViolations(queue.page);
  await entry.getByRole("button", { name: "Masquer l'observation" }).click();
  await expect(entry).toHaveCount(0);

  // Gone from the place page and the feed.
  await queue.page.goto(placeUrl);
  await expect(queue.page.getByRole("heading", { level: 1 })).toHaveText("Hôpital Test Nord");
  await expect(queue.page.getByText(note)).toHaveCount(0);
  await queue.page.goto("/fr");
  await expect(queue.page.getByText(note)).toHaveCount(0);
  await queue.close();
});

test("a moderator keeps a contributor's place, which is then marked reviewed", async ({ browser }) => {
  const name = uniquePseudonym("Poste Marsa");
  const placeUrl = await addPlace(browser, name);

  const queue = await openQueue(browser);
  const entry = queue.page.locator("article").filter({ hasText: name });
  await expect(entry).toContainText("pas encore vérifié");
  await entry.getByRole("button", { name: "Garder, le lieu est juste" }).click();
  await expect(entry).toHaveCount(0);

  await queue.page.goto(placeUrl);
  await expect(queue.page.getByRole("heading", { level: 1 })).toHaveText(name);
  await expect(queue.page.getByText("Lieu ajouté par un contributeur, pas encore vérifié")).toHaveCount(0);
  await queue.close();
});

test("a place reported as a duplicate is hidden, and its page is gone", async ({ browser }) => {
  const name = uniquePseudonym("Doublon");
  const placeUrl = await addPlace(browser, name);

  const reporter = await browser.newContext();
  await signInAs(reporter, uniquePseudonym("Salma"));
  const page = await reporter.newPage();
  await page.goto(placeUrl);
  await page.getByRole("link", { name: "Signaler un problème avec ce lieu" }).click();
  await page.getByLabel("Ce lieu existe déjà en double").check();
  await page.getByRole("button", { name: "Envoyer le signalement" }).click();
  await expect(page.getByRole("heading", { name: "Merci, c'est envoyé" })).toBeVisible();
  await reporter.close();

  const queue = await openQueue(browser);
  const entry = queue.page.locator("article").filter({ hasText: name });
  await expect(entry).toContainText("Ce lieu existe déjà en double");
  await entry.getByRole("button", { name: "Masquer le lieu" }).click();
  await expect(entry).toHaveCount(0);

  await queue.page.goto(placeUrl);
  await expectNotFound(queue.page);
  await queue.page.goto(`/fr/search?q=${encodeURIComponent(name)}`);
  await expect(queue.page.getByRole("link", { name })).toHaveCount(0);
  await queue.close();
});
