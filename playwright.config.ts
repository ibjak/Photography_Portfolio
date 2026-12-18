import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3177";

export default defineConfig({
  testDir: "./tests",
  forbidOnly: true,
  workers: 2,
  reporter: "list",
  use: {
    baseURL,
    browserName: "chromium",
    reducedMotion: "reduce",
    viewport: { width: 1440, height: 900 },
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3177",
    url: baseURL,
    reuseExistingServer: false,
  },
});
