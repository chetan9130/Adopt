import { defineConfig } from "@playwright/test";
import os from "node:os";
import path from "node:path";
// Set TEST_PORT to run spec files side by side, each with its own server and database.
const port = process.env.TEST_PORT || "3207";
export default defineConfig({
  testDir: "tests",
  expect: { timeout: 15000 },
  workers: 1,
  timeout: 90000,
  use: { baseURL: `http://127.0.0.1:${port}` },
  webServer: {
    command: "npm run start -- -H 127.0.0.1 -p " + port,
    url: `http://127.0.0.1:${port}`,
    env: {
      DATABASE_URL: "",
      NEXT_PUBLIC_SUPABASE_URL: "",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
      ALLOW_LOCAL_DEMO: "true",
      ADMIN_EMAIL: "admin@adoptdontshop.com",
      ADMIN_PASSWORD: "Admin@Adopt2026!",
      ADMIN_SESSION_SECRET: "playwright-test-admin-session-secret-32chars-min",
      DEMO_DIR: path.join(os.tmpdir(), "adopt-test-" + crypto.randomUUID()),
    },
    timeout: 120000,
    reuseExistingServer: false,
  },
});
