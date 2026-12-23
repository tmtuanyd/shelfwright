import { defineConfig, devices } from "@playwright/test";

const PORT = 4101;
const phone = devices["Pixel 7"];

/*
 * CI has no graphics card, so the processor draws the 3D view. There, tests run one at a time,
 * the phone draws one pixel where a real one draws several, and only a retry records a trace.
 */
const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: "e2e",
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  workers: isCI ? 1 : undefined,
  reporter: isCI ? "github" : "list",
  use: { baseURL: `http://localhost:${PORT}`, trace: isCI ? "on-first-retry" : "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "phone", use: { ...phone, viewport: { width: 390, height: 844 }, deviceScaleFactor: isCI ? 1 : phone.deviceScaleFactor } },
  ],
  webServer: { command: "npm start", url: `http://localhost:${PORT}/api/health`, reuseExistingServer: !isCI },
});
