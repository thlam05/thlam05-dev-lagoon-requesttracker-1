import { expect, test } from "@playwright/test";
import { OFFICER_EMAIL, signIn } from "./helpers";

test("requester submits, officer answers, requester sees the response", async ({ page, browser }) => {
  const stamp = Date.now();
  const email = `requester+${stamp}@example.com`;
  const subject = `E2E request ${stamp}`;
  const response = `E2E response ${stamp}`;

  await page.goto("/");
  await page.getByLabel(/name/i).first().fill("E2E Requester");
  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/subject|title/i).fill(subject);
  await page.getByLabel(/description|details|message/i).fill("Created by the Playwright e2e suite.");
  await page.getByRole("button", { name: /submit/i }).click();

  await expect(page).toHaveURL(/\/submitted/);
  await expect(page.getByText(/keep this number/i)).toBeVisible();
  const reference = (await page.getByTestId("reference").innerText()).trim();
  expect(reference).not.toEqual("");

  await page.goto("/status");
  await page.getByLabel(/reference/i).fill(reference);
  await page.getByLabel(/email/i).fill(email);
  await page.getByRole("button", { name: /check|find|status/i }).click();
  await expect(page.getByText(subject)).toBeVisible();

  const officerContext = await browser.newContext();
  const officerPage = await officerContext.newPage();
  await signIn(officerPage, OFFICER_EMAIL);
  await officerPage.goto(`/requests/${reference}`);
  await officerPage.getByLabel(/response|reply/i).fill(response);
  await officerPage.getByRole("button", { name: /respond|send|save/i }).click();
  await officerContext.close();

  await page.goto("/status");
  await page.getByLabel(/reference/i).fill(reference);
  await page.getByLabel(/email/i).fill(email);
  await page.getByRole("button", { name: /check|find|status/i }).click();
  await expect(page.getByText(response)).toBeVisible();
});

test("status lookup with unknown details shows the not-found message", async ({ page }) => {
  await page.goto("/status");
  await page.getByLabel(/reference/i).fill("NOPE-0000");
  await page.getByLabel(/email/i).fill("nobody@example.com");
  await page.getByRole("button", { name: /check|find|status/i }).click();
  await expect(page.getByText("We found no request with these details.")).toBeVisible();
});
