import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { signInAs, uniquePseudonym } from "./auth";
import { codeIn, emailCount, nextEmail } from "./emails";

async function expectNoA11yViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
}

const uniqueEmail = () => `e2e-${randomUUID()}@example.test`;

/** Creates an account through the sign-up form and confirms it by code. */
async function signUp(page: Page, account: { pseudonym: string; email: string; password: string }) {
  await page.goto("/fr/sign-up");
  await page.getByLabel("Pseudonyme").fill(account.pseudonym);
  await page.getByLabel("Adresse e-mail").fill(account.email);
  await page.getByLabel("Mot de passe", { exact: true }).fill(account.password);
  await page.getByRole("radio", { name: "Lune" }).check();
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page.getByText(`Nous avons envoyé un code à 6 chiffres à ${account.email}`)).toBeVisible();
  await page.getByLabel("Code").fill(codeIn(await nextEmail(account.email)));
  await page.getByRole("button", { name: "Confirmer" }).click();
}

/** The Profil tab shows the pseudonym of whoever is signed in. */
async function expectSignedInAs(page: Page, pseudonym: string) {
  await page.getByRole("navigation", { name: "Navigation principale" }).getByRole("link", { name: "Profil" }).click();
  await expect(page.getByRole("main").getByText(pseudonym, { exact: true })).toBeVisible();
}

async function signOut(page: Page) {
  await page.goto("/fr/profile");
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page).toHaveURL(/\/fr$/);
  await page.goto("/fr/profile");
  await expect(page.getByRole("main").getByRole("link", { name: "Se connecter" })).toBeVisible();
}

async function signIn(page: Page, identifier: string, password: string) {
  await page.goto("/fr/sign-in");
  await page.getByLabel("E-mail ou pseudonyme").fill(identifier);
  await page.getByLabel("Mot de passe", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();
}

test("sign up once with a code, then sign in with pseudonym or email and a password", async ({ page }) => {
  const account = { pseudonym: uniquePseudonym("Nour"), email: uniqueEmail(), password: "jasmin et olivier" };

  await page.goto("/fr/sign-up");
  await expectNoA11yViolations(page);
  await signUp(page, account);
  await expect(page).toHaveURL(/\/fr$/);
  await expectSignedInAs(page, account.pseudonym);
  // The chosen avatar is shown with the pseudonym.
  await expect(page.getByRole("main").locator('img[src="/avatars/moon.svg"]')).toBeVisible();
  await expectNoA11yViolations(page);

  await signOut(page);
  await signIn(page, account.pseudonym.toUpperCase(), account.password);
  await expectSignedInAs(page, account.pseudonym);
  // No new code was needed to sign in.
  expect(await emailCount(account.email)).toBe(1);

  await signOut(page);
  await signIn(page, account.email, "wrong password");
  await expect(page.locator("#signin-error")).toHaveText("E-mail, pseudonyme ou mot de passe incorrect.");
  await expectNoA11yViolations(page);
  await page.getByLabel("Mot de passe", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expectSignedInAs(page, account.pseudonym);
});

test("signed-in visitors skip the sign-in and sign-up pages", async ({ page, context }) => {
  await signInAs(context, uniquePseudonym("Rania"));
  await page.goto(`/fr/sign-in?next=${encodeURIComponent("/fr/map")}`);
  await expect(page).toHaveURL(/\/fr\/map$/);
  await page.goto("/fr/sign-up");
  await expect(page).toHaveURL(/\/fr$/);
});

test("sign-up errors are listed together and focus moves to them", async ({ page }) => {
  await page.goto("/fr/sign-up");
  await page.getByLabel("Pseudonyme").fill("a@b");
  await page.getByLabel("Mot de passe", { exact: true }).fill("short");
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  const summary = page.getByRole("alert").filter({ hasText: "Corrigez ces points" });
  await expect(summary).toBeFocused();
  await expect(summary.getByRole("listitem")).toHaveText([
    "N'utilisez pas une adresse e-mail comme pseudonyme.",
    "Saisissez une adresse e-mail valide.",
    "Le mot de passe doit faire au moins 8 caractères.",
    "Choisissez un avatar.",
  ]);
  await expectNoA11yViolations(page);
});

test("signing up with an address that has an account reveals nothing on screen", async ({ page, context }) => {
  const existing = await signInAs(context, uniquePseudonym("Hedi"));
  await context.clearCookies();
  await page.goto("/fr/sign-up");
  await page.getByLabel("Pseudonyme").fill(uniquePseudonym("Autre"));
  await page.getByLabel("Adresse e-mail").fill(existing.email);
  await page.getByLabel("Mot de passe", { exact: true }).fill("une phrase de passe");
  await page.getByRole("radio", { name: "Soleil" }).check();
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  // The same code screen as a new account...
  await expect(page.getByText(`Nous avons envoyé un code à 6 chiffres à ${existing.email}`)).toBeVisible();
  // ...while the owner gets a notice instead of a code.
  const notice = await nextEmail(existing.email);
  expect(notice.subject).toContain("Vous avez déjà un compte");
});

test("a forgotten password is replaced with a code by email", async ({ page }) => {
  const account = { pseudonym: uniquePseudonym("Ines"), email: uniqueEmail(), password: "premier mot de passe" };
  await signUp(page, account);
  await expectSignedInAs(page, account.pseudonym);
  await signOut(page);

  await page.goto("/fr/sign-in");
  await page.getByRole("link", { name: "Mot de passe oublié ?" }).click();
  await page.getByLabel("Adresse e-mail").fill(account.email);
  await page.getByRole("button", { name: "Envoyer un code" }).click();
  await expect(page.getByText(`Si un compte utilise ${account.email}`)).toBeVisible();
  await expectNoA11yViolations(page);
  const reset = await nextEmail(account.email, 1);
  expect(reset.subject).toContain("nouveau mot de passe");
  await page.getByLabel("Code").fill(codeIn(reset));
  await page.getByLabel("Nouveau mot de passe").fill("second mot de passe");
  await page.getByRole("button", { name: "Enregistrer le mot de passe" }).click();
  await expectSignedInAs(page, account.pseudonym);

  await signOut(page);
  await signIn(page, account.email, "second mot de passe");
  await expectSignedInAs(page, account.pseudonym);
});

test("five wrong passwords pause sign-in for that account", async ({ page }) => {
  const account = { pseudonym: uniquePseudonym("Sami"), email: uniqueEmail(), password: "le bon mot de passe" };
  await signUp(page, account);
  await expectSignedInAs(page, account.pseudonym);
  await signOut(page);

  for (let i = 0; i < 5; i++) {
    await signIn(page, account.pseudonym, `faux ${i} mot de passe`);
    await expect(page.locator("#signin-error")).toHaveText("E-mail, pseudonyme ou mot de passe incorrect.");
  }
  await signIn(page, account.pseudonym, account.password);
  await expect(page.locator("#signin-error")).toContainText("Trop d'essais");
});
