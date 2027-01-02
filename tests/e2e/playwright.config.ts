import { defineConfig } from "@playwright/test";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";
loadEnvFile(fileURLToPath(new URL("../../.env", import.meta.url)));
export default defineConfig({
  workers: 1,
  fullyParallel: false,
  timeout: 150000,
  use: {
    baseURL: "http://127.0.0.1:" + (process.env.WEB_PORT || "8080"),
    channel: process.env.PW_CHANNEL || undefined,
    locale: "vi-VN",
  },
});
