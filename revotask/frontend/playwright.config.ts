import { defineConfig, devices } from "@playwright/test";

// Setting BASE_URL (e.g. the live Vercel URL) targets that deployment and skips
// starting any local server. API_BASE_URL is the backend root (no /api suffix).
const BASE_URL = process.env.BASE_URL;
const FRONTEND_URL = BASE_URL || "http://localhost:3000";
const API_ROOT = (process.env.API_BASE_URL || "http://localhost:5001").replace(/\/+$/, "");
const API_URL = `${API_ROOT}/api`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [["list"], ["html", { open: "never" }]],
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: FRONTEND_URL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // Both servers are reused when already running. The backend needs a reachable
  // database (DATABASE_URL in backend/.env) with migrations applied.
  webServer: BASE_URL
    ? undefined
    : [
    {
      command: "../backend/venv/bin/python run.py",
      cwd: "../backend",
      url: `${API_URL}/health`,
      reuseExistingServer: true,
      timeout: 60_000,
    },
    {
      command: "npm run dev",
      url: FRONTEND_URL,
      env: {
        NEXT_PUBLIC_API_BASE_URL: API_URL,
        API_BASE_URL: API_URL,
      },
      reuseExistingServer: true,
      timeout: 120_000,
    },
  ],
});
