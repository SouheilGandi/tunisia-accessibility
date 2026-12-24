import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { makeModerator, signInAs, uniquePseudonym } from "./auth";

/*
 * Every page, in both languages: axe in light and dark, then no sideways
 * scrolling at 320 px (WCAG 1.4.10) or with doubled text (1.4.4). Other
 * specs run axe on states that need steps, such as error messages.
 */
const place = "{place}";
const signedOut = [
  "",
  "/map?lat=36.8&lng=10.18",
  "/search",
  "/search?q=cafe%20test",
  "/search?need=stepFreeEntrance&need=doorWidth",
  "/observe",
  "/offline",
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  "/profile",
  "/privacy",
  `/places/${place}`,
  "/no/such/page",
];
const signedIn = [
  "/profile",
  "/profile/observations",
  "/profile/delete",
  "/pseudonym",
  "/places/new?lat=36.7&lng=10.0",
  "/moderation",
  `/places/${place}/observe`,
  `/report?place=${place}`,
];

async function pharmacyId(page: Page): Promise<string> {
  const response = await page.request.get("/api/places?bbox=10.17,36.79,10.19,36.81");
  const { features } = (await response.json()) as { features: { properties: { id: string; name: string } }[] };
  return features.find((f) => f.properties.name === "Pharmacie Test Centre")!.properties.id;
}

async function expectNoA11yViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    // The map canvas is supplementary; the list and buttons are the accessible view.
    .exclude(".maplibregl-map")
    .analyze();
  expect(results.violations).toEqual([]);
}

/** Nothing makes the page wider than the screen, and every tab is on it. */
async function expectFits(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const width = window.screen.width;
        const tabs = [...document.querySelectorAll("nav a")].filter((a) => a.getBoundingClientRect().right > width);
        return { tooWide: document.documentElement.scrollWidth > width, tabsOffScreen: tabs.length };
      }),
    )
    .toEqual({ tooWide: false, tabsOffScreen: 0 });
}

for (const lang of ["fr", "en"]) {
  for (const [who, paths] of [["signed out", signedOut], ["signed in", signedIn]] as const) {
    for (const path of paths) {
      test(`${lang} ${who}: ${path || "/"}`, async ({ page, context }) => {
        if (who === "signed in") {
          const user = await signInAs(context, uniquePseudonym("Accès"));
          if (path === "/moderation") await makeModerator(user.id);
        }
        const url = `/${lang}${path.includes(place) ? path.replace(place, await pharmacyId(page)) : path}`;
        await page.goto(url);
        await expect(page.locator("html")).toHaveAttribute("lang", lang);
        await expect(page.getByRole("heading", { level: 1 })).toBeAttached();
        await expectNoA11yViolations(page);
        await page.emulateMedia({ colorScheme: "dark" });
        await expectNoA11yViolations(page);

        await page.setViewportSize({ width: 320, height: 640 });
        await expectFits(page);
        await page.setViewportSize({ width: 412, height: 839 });
        await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
        await expectFits(page);
      });
    }
  }
}

test("a mistyped address shows our own page, with a way back", async ({ page }) => {
  const response = await page.goto("/en/no/such/page");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to the feed" })).toHaveAttribute("href", "/en");
});
