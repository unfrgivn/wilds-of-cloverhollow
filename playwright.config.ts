import { defineConfig } from "@playwright/test";

const e2ePort = process.env.CLOVERHOLLOW_E2E_PORT ?? "4173";
export default defineConfig({
  testDir: "tests/e2e",
  testMatch: ["**/*.spec.ts"],
  fullyParallel: true,
  forbidOnly: process.env.CI === "true",
  timeout: 60_000,
  workers: process.env.CI === "true" ? "100%" : "50%",
  expect: { timeout: 10_000 },
  reporter: process.env.CI === "true" ? [["github"], ["line"]] : "line",
  webServer: {
    command:
      "bun run build:harness && bunx vite preview --outDir dist-harness " +
        `--host 127.0.0.1 --port ${e2ePort} --strictPort --base /cloverhollow/`,
    url: `http://127.0.0.1:${e2ePort}/cloverhollow/`,
    reuseExistingServer: false,
  },
  use: {
    baseURL: `http://127.0.0.1:${e2ePort}/cloverhollow/`,
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  },
  projects: [
    {
      name: "chromium",
      use: {
        browserName: "chromium",
        // On a Mac, WebGL draws on the GPU through Metal; headless Chromium
        // otherwise renders in software.
        launchOptions: process.platform === "darwin" ? { args: ["--use-angle=metal"] } : {},
      },
    },
    // The iOS engine runs only the journeys tagged @smoke.
    { name: "webkit", use: { browserName: "webkit" }, grep: /@smoke/ },
  ],
});
