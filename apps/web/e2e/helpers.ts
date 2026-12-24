import { expect, type Page } from "@playwright/test";

export const OFFICER_EMAIL = "officer@example.com";
export const ADMIN_EMAIL = "administrator@example.com";

export function seedPassword(): string {
  const password = process.env.PASSWORD_SEED;
  if (!password) throw new Error("Set PASSWORD_SEED to the seeded accounts' password to run these specs.");
  return password;
}

export async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/password/i).fill(seedPassword());
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page).not.toHaveURL(/\/login/);
}
