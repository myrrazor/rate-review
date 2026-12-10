import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { openReview } from "../scripts/browser.mjs";

test("periods, chart selection, segment drilldown, exports, import validation and mobile layout", async (t) => {
  const { page, url, close } = await openReview();
  t.after(close);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  assert.equal(
    await page
      .getByRole("heading", {
        name: "The overall rate fell while every channel's rate rose.",
      })
      .count(),
    1,
  );
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy summary" }).click();
  await page.getByRole("status").filter({ hasText: "Copied" }).waitFor();
  assert.match(
    await page.evaluate(() => navigator.clipboard.readText()),
    /16.10%/,
  );
  await page.getByRole("button", { name: "Group shares", exact: true }).click();
  await page
    .getByRole("button", {
      name: "Paid social · Nov 2026 · 50.00%",
      exact: true,
    })
    .click();
  assert.equal(
    await page.getByRole("heading", { name: "Paid social" }).count(),
    1,
  );
  await page.getByLabel("Starting period").selectOption("2026-09");
  await page.getByLabel("Ending period").selectOption("2026-10");
  assert.match(await page.locator(".kpi-line").innerText(), /14.60%/);
  const pendingDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download report" }).click();
  const file = await pendingDownload;
  assert.equal(file.suggestedFilename(), "rate-review-2026-09-to-2026-10.txt");
  assert.match(await readFile(await file.path(), "utf8"), /1,460 \/ 10,000/);

  await page.getByRole("button", { name: "Open file" }).click();
  const input = page.getByLabel("Choose file", { exact: true });
  const setFile = async (s) =>
    input.setInputFiles({
      name: "review.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(s),
    });
  await setFile("A,B,C,D\nshort,row");
  await page.getByRole("alert").waitFor();
  await setFile(
    "Month,Channel,Events,Total\n2026-10,Mobile,2,3\n2026-10,Mobile,2,5",
  );
  await page.getByRole("button", { name: "Review data" }).click();
  assert.match(await page.getByRole("alert").innerText(), /repeats/);
  await setFile(
    'Month,Channel,Events,Total\n2026-10,"<b>Mobile</b>",2,10\n2026-11,"<b>Mobile</b>",4,10',
  );
  await page.getByLabel("Metric title").fill("Signup rate");
  await page.getByRole("button", { name: "Review data" }).click();
  await page.getByRole("heading", { name: "Signup rate" }).waitFor();
  assert.match(await page.locator(".kpi-line").innerText(), /40.00%/);
  assert.equal(
    await page
      .getByRole("heading", { name: "<b>Mobile</b>", exact: true })
      .count(),
    1,
  );
  assert.equal(await page.locator(".detail h3 b").count(), 0);
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("heading", { name: "Checkout conversion" }).waitFor();
  await page.setViewportSize({ width: 375, height: 800 });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  );
  await page.getByRole("button", { name: "Open file" }).click();
  await page.keyboard.press("Escape");
  assert.equal(await page.getByRole("dialog").count(), 0);
  await page.waitForFunction(
    () => document.activeElement.textContent === "Open file",
  );
  const response = await page.request.get(url);
  assert.match(
    response.headers()["content-security-policy"],
    /default-src 'none'/,
  );
  assert.equal((await page.request.post(url)).status(), 405);
  assert.equal((await page.request.get(url + "/unknown")).status(), 404);
  assert.deepEqual(errors, []);
});

test("the standalone file renders and exports with the network offline", async (t) => {
  const { page, url, close } = await openReview();
  t.after(close);
  const documentUrl = url + "/standalone.html";
  const file = await readFile(
    new URL("../demo/index.html", import.meta.url),
    "utf8",
  );
  // Deliver only the original HTML bytes. Chromium must resolve every asset offline.
  await page.route(documentUrl, (route) =>
    route.fulfill({ contentType: "text/html", body: file }),
  );
  const external = [];
  page.on("request", (req) => {
    if (/^https?:/.test(req.url()) && req.url() !== documentUrl)
      external.push(req.url());
  });
  await page.context().setOffline(true);
  await page.goto(documentUrl);
  await page.getByRole("heading", { name: "Checkout conversion" }).waitFor();
  await page.getByRole("button", { name: "Group shares", exact: true }).click();
  await page
    .getByRole("button", {
      name: "Paid social · Nov 2026 · 50.00%",
      exact: true,
    })
    .click();
  assert.equal(
    await page.getByRole("heading", { name: "Paid social" }).count(),
    1,
  );
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await page.getByRole("button", { name: "Copy summary" }).click();
  assert.match(await page.getByLabel("Copy this text").inputValue(), /16.10%/);
  await page.getByRole("button", { name: "Open file" }).click();
  const pending = page.waitForEvent("download");
  await page.getByRole("link", { name: "Example CSV" }).click();
  assert.equal((await pending).suggestedFilename(), "checkout.csv");
  assert.deepEqual(external, []);
  assert.ok(
    await page.evaluate(() => document.fonts.check('500 12px "IBM Plex Mono"')),
  );
});

test("a second browser tab opens a saved comparison offline and keeps it intact after a damaged import", async (t) => {
  const { page, url, close } = await openReview();
  t.after(close);
  await page.getByRole("button", { name: "Group shares", exact: true }).click();
  await page
    .getByRole("button", { name: "Paid social · Nov 2026 · 50.00%" })
    .click();
  await page.getByRole("button", { name: "Save review", exact: true }).click();
  await page
    .getByLabel("Note for the reviewer")
    .fill("Check the November campaign with Priya. <draft>");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download review file" }).click();
  const file = await download,
    bytes = await readFile(await file.path());
  assert.equal(
    file.suggestedFilename(),
    "rate-review-2026-10-to-2026-11.review.json",
  );
  assert.ok(!bytes.toString().includes("2026-09"));
  const receiver = await page.context().browser().newPage();
  const documentUrl = url + "/offline-review.html";
  await receiver.route(documentUrl, (route) =>
    route.fulfill({
      contentType: "text/html",
      path: new URL("../demo/index.html", import.meta.url).pathname,
    }),
  );
  const requests = [];
  receiver.on("request", (req) => {
    if (req.url() !== documentUrl && /^https?:/.test(req.url()))
      requests.push(req.url());
  });
  await receiver.context().setOffline(true);
  await receiver.goto(documentUrl);
  await receiver
    .getByRole("button", { name: "Open file", exact: true })
    .click();
  const upload = async (payload) =>
    receiver
      .getByLabel("Choose file", { exact: true })
      .setInputFiles({
        name: file.suggestedFilename(),
        mimeType: "application/json",
        buffer: payload,
      });
  await upload(bytes);
  await receiver.getByRole("button", { name: "Open saved review" }).click();
  assert.equal(
    await receiver
      .getByRole("button", { name: "Group shares", exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );
  assert.equal(
    await receiver.getByRole("heading", { name: "Paid social" }).count(),
    1,
  );
  assert.match(
    await receiver
      .getByRole("region", { name: "Review file details" })
      .innerText(),
    /Check the November campaign with Priya. <draft>/,
  );
  assert.match(await receiver.getByRole("main").innerText(), /16.10%/);
  assert.equal(
    await receiver.getByLabel("Starting period").locator("option").count(),
    1,
  );
  await receiver
    .getByText("Opened " + file.suggestedFilename(), { exact: true })
    .click();
  const source = receiver.getByLabel("Check the counts against a source CSV");
  const csv = await readFile(
    new URL("../examples/checkout.csv", import.meta.url),
    "utf8",
  );
  const check = async (text) =>
    source.setInputFiles({
      name: "source.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(text),
    });
  await check(csv.replace("Direct,1000,5000", "Direct,999,5000"));
  await receiver
    .getByRole("status")
    .filter({ hasText: "review 1000/5000, CSV 999/5000" })
    .waitFor();
  await check(csv);
  await receiver
    .getByRole("status")
    .filter({ hasText: "All 8 grouped rows match" })
    .waitFor();
  const corrupted = JSON.parse(bytes);
  corrupted.review.rows[0][2]--;
  await receiver
    .getByRole("button", { name: "Open file", exact: true })
    .click();
  await upload(Buffer.from(JSON.stringify(corrupted)));
  await receiver
    .getByRole("alert")
    .filter({ hasText: "checksum does not match" })
    .waitFor();
  assert.equal(
    await receiver.getByRole("button", { name: "Review data" }).isEnabled(),
    false,
  );
  await receiver.getByRole("button", { name: "Cancel" }).click();
  assert.equal(
    await receiver.getByRole("heading", { name: "Paid social" }).count(),
    1,
  );
  await receiver
    .getByRole("button", { name: "Save review", exact: true })
    .click();
  assert.equal(
    await receiver.getByLabel("Note for the reviewer").inputValue(),
    "Check the November campaign with Priya. <draft>",
  );
  const nextDownload = receiver.waitForEvent("download");
  await receiver.getByRole("button", { name: "Download review file" }).click();
  assert.deepEqual(await readFile(await (await nextDownload).path()), bytes);
  assert.deepEqual(requests, []);
});
