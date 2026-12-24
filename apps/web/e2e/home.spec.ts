import { expect, test } from "@playwright/test";

test("home page loads with the app name", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Lagoon Request Tracker" }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Submit an information request" })).toBeVisible();
});
