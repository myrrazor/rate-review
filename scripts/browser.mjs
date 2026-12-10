import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { once } from "node:events";
import { chromium } from "playwright-core";

export async function openReview() {
  const server = spawn(
    process.execPath,
    [fileURLToPath(new URL("./serve.mjs", import.meta.url))],
    {
      env: { ...process.env, PORT: "0" },
      stdio: ["ignore", "pipe", "inherit"],
    },
  );
  const [line] = await Promise.race([
    once(server.stdout, "data"),
    once(server, "exit").then(() => {
      throw new Error("Review server exited before startup.");
    }),
  ]);
  const url = String(line).match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
  let browser;
  try {
    const executablePath =
      process.env.CHROMIUM_PATH ??
      [
        "/usr/bin/chromium",
        "/usr/bin/chromium-browser",
        "/usr/bin/google-chrome",
      ].find(existsSync);
    browser = await chromium.launch({ executablePath, headless: true });
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
      deviceScaleFactor: 1,
    });
    await page.goto(url);
    await page.getByRole("heading", { name: "Checkout conversion" }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    return {
      page,
      url,
      close: async () => {
        try {
          await browser.close();
        } finally {
          server.kill();
        }
      },
    };
  } catch (error) {
    await browser?.close();
    server.kill();
    throw error;
  }
}
