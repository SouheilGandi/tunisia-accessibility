import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { signInAs, uniquePseudonym } from "./auth";

async function expectNoA11yViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
}

/** Posts an observation with a unique note; returns the place page's address. */
async function post(page: Page, note: string) {
  await page.goto("/fr/search?q=hopital%20test");
  await page.getByRole("link", { name: /Hôpital Test Nord/ }).click();
  await page.getByRole("link", { name: "Ajouter une observation" }).click();
  await page.getByRole("group", { name: "Entrée sans marche" }).getByLabel("Oui").check();
  await page.getByLabel("Note (facultatif)").fill(note);
  await page.getByLabel(/J'étais sur place/).check();
  await page.getByRole("button", { name: "Publier l'observation" }).click();
  await expect(page).toHaveURL(/#observation-/);
  return page.url();
}

/** A small real JPEG, drawn by the browser. */
async function jpeg(page: Page) {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 40;
    canvas.getContext("2d")!.fillRect(0, 0, 40, 40);
    return canvas.toDataURL("image/jpeg").split(",")[1];
  });
  return { name: "photo.jpg", mimeType: "image/jpeg", buffer: Buffer.from(base64, "base64") };
}

test("a contributor corrects, then deletes their own observation", async ({ page, context }) => {
  await signInAs(context, uniquePseudonym("Ines"));
  const note = `Avant ${uniquePseudonym("n")}`;
  const corrected = `Après ${uniquePseudonym("n")}`;
  const placeUrl = (await post(page, note)).split("#")[0];

  // From the place page to the list.
  const card = page.locator("article[id^=observation-]").filter({ hasText: note });
  await card.getByRole("link", { name: "La corriger ou la supprimer" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mes observations");
  await expectNoA11yViolations(page);

  // The form starts from what was published.
  await page.getByRole("link", { name: /Corriger l'observation sur Hôpital Test Nord/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Corriger l'observation");
  await expect(page.getByLabel("Note (facultatif)")).toHaveValue(note);
  const entrance = page.getByRole("group", { name: "Entrée sans marche" });
  await expect(entrance.getByLabel("Oui")).toBeChecked();
  await expectNoA11yViolations(page);
  // The steps and ramp are only asked when the entrance is not step-free.
  const steps = page.getByRole("group", { name: /Combien de marches/ });
  await expect(steps).toHaveCount(0);
  await entrance.getByRole("radio", { name: "Non", exact: true }).first().check();
  await steps.getByRole("radio", { name: "2", exact: true }).check();
  await page.getByRole("group", { name: /Y a-t-il une rampe/ }).getByRole("radio", { name: "Oui, amovible" }).check();
  await expectNoA11yViolations(page);
  await page.getByLabel("Note (facultatif)").fill(corrected);
  // By role: the client router keeps the previous form in the page, hidden.
  await page.getByRole("button", { name: "Photo (facultatif)" }).setInputFiles(await jpeg(page));
  await expect(page.getByRole("status").filter({ hasText: "Photo prête" })).toBeVisible();
  await page.getByRole("button", { name: "Enregistrer la correction" }).click();

  await expect(page).toHaveURL(/\/fr\/places\/[^/]+#observation-/);
  const after = page.locator("article[id^=observation-]").filter({ hasText: corrected });
  await expect(after).toContainText("Entrée sans marche : Non");
  await expect(after).toContainText("À l'entrée : 2 marches et rampe amovible.");
  await expect(after.locator("img[src^='/api/photos/']")).toBeVisible();
  // Pages the client router keeps hidden may still hold the old text; what
  // the reader sees must not, here or after going back to the list.
  await expect(page.getByText(note).filter({ visible: true })).toHaveCount(0);
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mes observations");
  await expect(page.getByText(corrected).filter({ visible: true })).toBeVisible();
  await expect(page.getByText(note).filter({ visible: true })).toHaveCount(0);
  await page.goForward();
  await expect(after).toBeVisible();

  // The photo can be taken off again.
  const photoSrc = (await after.locator("img[src^='/api/photos/']").getAttribute("src"))!;
  await page.goto("/fr/profile/observations");
  await page.getByRole("link", { name: /Corriger l'observation sur/ }).click();
  await expect(page.getByRole("radio", { name: "Oui, amovible" })).toBeChecked();
  // Back to step-free: the details no longer apply and disappear.
  await page.getByRole("group", { name: "Entrée sans marche" }).getByRole("radio", { name: "Oui", exact: true }).check();
  await page.getByLabel("Retirer la photo").check();
  await page.getByRole("button", { name: "Enregistrer la correction" }).click();
  await expect(page).toHaveURL(/#observation-/);
  await expect(after).toBeVisible();
  await expect(after.locator("img[src^='/api/photos/']")).toHaveCount(0);
  await expect(after).not.toContainText("À l'entrée");
  expect((await context.request.get(photoSrc)).status()).toBe(404);

  // Deleting takes two steps, then says so.
  await page.goto("/fr/profile");
  await page.getByRole("link", { name: "Mes observations" }).click();
  await page.getByLabel(/Supprimer l'observation sur Hôpital Test Nord/).click();
  await expectNoA11yViolations(page);
  await page.getByRole("button", { name: "Supprimer définitivement" }).click();
  const status = page.getByRole("status").filter({ hasText: "L'observation a été supprimée." });
  await expect(status).toBeFocused();
  await expect(page.getByText("Vous n'avez pas encore publié d'observation.")).toBeVisible();
  await page.goto(placeUrl);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText(corrected)).toHaveCount(0);
});

test("a confirmed observation is locked, and nobody else can open it", async ({ browser }) => {
  const authorContext = await browser.newContext();
  const author = await authorContext.newPage();
  await signInAs(authorContext, uniquePseudonym("Hedi"));
  const note = `Confirmée ${uniquePseudonym("n")}`;
  const url = await post(author, note);
  const correctUrl = `/fr/profile/observations/${url.split("#observation-")[1]}`;
  // Opened before the confirmation, saved after it.
  await author.goto(correctUrl);
  await expect(author.getByLabel("Note (facultatif)")).toHaveValue(note);

  const visitorContext = await browser.newContext();
  const visitor = await visitorContext.newPage();
  await signInAs(visitorContext, uniquePseudonym("Rim"));
  await visitor.goto(correctUrl);
  await expect(visitor.getByRole("heading", { level: 1, name: "Page introuvable" })).toBeVisible();
  await visitor.goto(url);
  const card = visitor.locator("article[id^=observation-]").filter({ hasText: note });
  await expect(card.getByRole("link", { name: "La corriger ou la supprimer" })).toHaveCount(0);
  await card.getByText("J'y étais aussi").click();
  await card.getByRole("button", { name: "Confirmer" }).click();
  await expect(card.getByRole("status")).toHaveText("Vous avez confirmé cette observation.");
  await visitorContext.close();

  await author.getByLabel("Note (facultatif)").fill("Tout autre chose");
  await author.getByRole("button", { name: "Enregistrer la correction" }).click();
  await expect(author.getByRole("alert").filter({ hasText: "Corrigez ces points" })).toContainText(
    "elle ne peut plus être corrigée",
  );
  await author.goto("/fr/profile/observations");
  await expect(author.getByText(note)).toBeVisible();
  await expect(author.getByText(/Quelqu'un l'a confirmée/)).toBeVisible();
  await expect(author.getByRole("link", { name: /Corriger l'observation sur/ })).toHaveCount(0);
  await authorContext.close();
});

test("signed-out visitors are asked to sign in to see their observations", async ({ page }) => {
  await page.goto("/fr/profile/observations");
  await expect(page.getByText("Connectez-vous pour voir vos observations.")).toBeVisible();
  await expectNoA11yViolations(page);
});
