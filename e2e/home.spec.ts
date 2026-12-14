import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("browser language not supported", () => {
  test.use({ locale: "ar-TN" });

  test("redirects to French by default", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/fr$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  });
});

test.describe("English browser", () => {
  test.use({ locale: "en-US" });

  test("redirects to English", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/en$/);
  });
});

test("switches to English from the profile tab", async ({ page }) => {
  await page.goto("/fr");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fil");
  const tabs = page.getByRole("navigation", { name: "Navigation principale" });
  await expect(tabs.getByRole("link", { name: "Fil", exact: true })).toHaveAttribute("aria-current", "page");
  await tabs.getByRole("link", { name: "Profil" }).click();
  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en\/profile$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Profile");
  await expect(page.getByText("Wheelchair accessibility in Greater Tunis")).toBeVisible();
});

test("search engines are kept out until the pilot, link previews are not", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toMatch(/User-Agent: \*\s+Disallow: \//);
  expect(robots).toMatch(/User-Agent: WhatsApp\s+(User-Agent: .*\s+)*Allow: \//);
});

for (const lang of ["fr", "en"]) {
  test(`home page has no WCAG 2.2 AA violations (${lang})`, async ({ page }) => {
    await page.goto(`/${lang}`);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations).toEqual([]);
  });
}
