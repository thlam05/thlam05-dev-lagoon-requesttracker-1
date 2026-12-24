import { expect, test } from "@playwright/test";
import { ADMIN_EMAIL, OFFICER_EMAIL, signIn } from "./helpers";

for (const path of ["/requests", "/dashboard", "/officers"]) {
  test(`signed-out visitor is sent from ${path} to /login`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login/);
  });
}

test("officer cannot open administrator pages", async ({ page }) => {
  await signIn(page, OFFICER_EMAIL);
  await page.goto("/officers");
  await expect(page.getByText("You do not have access")).toBeVisible();
});

test("administrator reaches the dashboard", async ({ page }) => {
  await signIn(page, ADMIN_EMAIL);
  await page.goto("/dashboard");
  await expect(page.getByText("You do not have access")).toHaveCount(0);
});
