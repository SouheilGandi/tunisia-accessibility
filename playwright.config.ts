import { defineConfig, devices } from "@playwright/test";
import { config } from "dotenv";

config({ path: [".env.local", ".env"], quiet: true });

const port = 3100;
// Also in e2e/emails.ts.
const emailCatcherPort = 3101;

export default defineConfig({
  testDir: "e2e",
  // Creates and migrates the local test database; see e2e/global-setup.ts.
  globalSetup: "./e2e/global-setup.ts",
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
      // These win over .env.local, so tests never send real email and,
      // locally, never touch the development database.
      env: {
        ...(process.env.E2E_DATABASE_URL ? { DATABASE_URL: process.env.E2E_DATABASE_URL } : {}),
        BREVO_API_URL: `http://localhost:${emailCatcherPort}`,
        BREVO_API_KEY: "e2e-only",
        EMAIL_FROM: "e2e@example.test",
      },
    },
  ],
});
