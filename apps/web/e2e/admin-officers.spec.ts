import { expect, test } from "@playwright/test";
import { ADMIN_EMAIL, signIn } from "./helpers";

test("administrator creates an officer and sees the temporary password once", async ({ page }) => {
  const stamp = Date.now();
  const name = `E2E Officer ${stamp}`;
  const email = `officer+${stamp}@example.com`;

  await signIn(page, ADMIN_EMAIL);
  await page.goto("/officers");
  await page.getByRole("button", { name: "Add officer" }).click();

  const form = page.getByRole("dialog", { name: "Add officer" });
  await form.getByLabel("Name").fill(name);
  await form.getByLabel("Email").fill(email);
  await form.getByRole("button", { name: "Add officer" }).click();

  const shown = page.getByRole("dialog", { name: "Temporary password" });
  await expect(shown).toBeVisible();
  await expect(shown.getByText(/shown only once/i)).toBeVisible();
  const temporaryPassword = (await shown.getByTestId("temporary-password").innerText()).trim();
  expect(temporaryPassword).not.toEqual("");

  await shown.getByRole("button", { name: "Done" }).click();
  await expect(shown).toHaveCount(0);
  await expect(page.getByText(temporaryPassword)).toHaveCount(0);
  await expect(page.getByText(email).first()).toBeVisible();
});
