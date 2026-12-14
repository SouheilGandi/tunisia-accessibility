import { defineConfig, devices } from "@playwright/test";

const port = 3100;
// Also in e2e/emails.ts.
const emailCatcherPort = 3101;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://localhost:${port}`,
    trace: "off",
  },
  // Phones are the main target for the pilot.
  projects: [{ name: "mobile", use: { ...devices["Pixel 7"] } }],
  webServer: [
    {
      // Catches account emails instead of Brevo; see e2e/email-catcher.mjs.
      command: "node e2e/email-catcher.mjs",
      url: `http://localhost:${emailCatcherPort}/health`,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `pnpm start --port ${port}`,
      url: `http://localhost:${port}/api/health`,
      reuseExistingServer: !process.env.CI,
      // These win over .env.local, so tests never send real email.
      env: {
        BREVO_API_URL: `http://localhost:${emailCatcherPort}`,
        BREVO_API_KEY: "e2e-only",
        EMAIL_FROM: "e2e@example.test",
      },
    },
  ],
});
