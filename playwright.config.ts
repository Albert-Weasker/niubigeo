import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

const useSystemChrome =
  !process.env.CI &&
  process.platform === "darwin" &&
  existsSync("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome");

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30_000,
  fullyParallel: true,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:8789",
    trace: "off",
    viewport: { width: 1440, height: 900 },
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        ...(useSystemChrome ? { channel: "chrome" } : {}),
      },
    },
  ],
  webServer: {
    command: "node ./bin/niubigeo.js ui --port 8789 --no-open",
    url: "http://127.0.0.1:8789",
    reuseExistingServer: !process.env.CI,
    timeout: 15_000,
  },
});
