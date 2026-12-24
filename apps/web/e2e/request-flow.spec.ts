import { expect, test } from "@playwright/test";
import { OFFICER_EMAIL, signIn } from "./helpers";

test("requester submits, officer answers, requester sees the response", async ({ page, browser }) => {
  const stamp = Date.now();
  const email = `requester+${stamp}@example.com`;
  const subject = `E2E request ${stamp}`;
  const response = `E2E response ${stamp}`;

  await page.goto("/");
  await page.getByLabel("Your name").fill("E2E Requester");
  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel("Subject").fill(subject);
  await page.getByLabel("Description").fill("Created by the Playwright e2e suite.");
  await page.getByRole("button", { name: "Submit request" }).click();

  await expect(page).toHaveURL(/\/submitted/);
  await expect(page.getByText(/keep this number/i)).toBeVisible();
  const reference = (await page.getByTestId("reference").innerText()).trim();
  expect(reference).not.toEqual("");

  await page.goto("/status");
  await page.getByLabel("Reference number").fill(reference);
  await page.getByLabel(/email/i).fill(email);
  await page.getByRole("button", { name: "Check status" }).click();
  await expect(page.getByText(subject)).toBeVisible();

  const officerContext = await browser.newContext();
  const officerPage = await officerContext.newPage();
  await signIn(officerPage, OFFICER_EMAIL);
  await officerPage.goto(`/requests/${reference}`);
  await officerPage.getByRole("button", { name: "Start work" }).click();
  const save = officerPage.getByRole("button", { name: "Save response and mark answered" });
  await expect(save).toBeVisible();
  await officerPage.getByLabel("Response").fill(response);
  await save.click();
  await expect(officerPage.getByRole("button", { name: "Reopen" })).toBeVisible();
  await officerContext.close();

  await page.goto("/status");
  await page.getByLabel("Reference number").fill(reference);
  await page.getByLabel(/email/i).fill(email);
  await page.getByRole("button", { name: "Check status" }).click();
  await expect(page.getByText(response)).toBeVisible();
});

test("status lookup with unknown details shows the not-found message", async ({ page }) => {
  await page.goto("/status");
  await page.getByLabel("Reference number").fill("NOPE-0000");
  await page.getByLabel(/email/i).fill("nobody@example.com");
  await page.getByRole("button", { name: "Check status" }).click();
  await expect(page.getByText("We found no request with these details.")).toBeVisible();
});
