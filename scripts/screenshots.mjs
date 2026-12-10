import { fileURLToPath } from "node:url";
import { openReview } from "./browser.mjs";
const { page, close } = await openReview();
try {
  await page.screenshot({
    path: "docs/screenshots/rate-review.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Group shares", exact: true }).click();
  await page
    .getByRole("button", { name: "Paid social", exact: true })
    .first()
    .click();
  await page.screenshot({
    path: "docs/screenshots/audience-share.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Open file", exact: true }).click();
  await page
    .getByLabel("Choose file", { exact: true })
    .setInputFiles(
      fileURLToPath(
        new URL("../examples/checkout-oct-nov.review.json", import.meta.url),
      ),
    );
  await page.getByRole("button", { name: "Open saved review" }).click();
  await page
    .getByText("Opened checkout-oct-nov.review.json", { exact: true })
    .click();
  await page
    .getByLabel("Check the counts against a source CSV")
    .setInputFiles(
      fileURLToPath(new URL("../examples/checkout.csv", import.meta.url)),
    );
  await page
    .getByRole("status")
    .filter({ hasText: "All 8 grouped rows match" })
    .waitFor();
  await page.screenshot({
    path: "docs/screenshots/reopened-review.png",
    fullPage: true,
  });
} finally {
  await close();
}
