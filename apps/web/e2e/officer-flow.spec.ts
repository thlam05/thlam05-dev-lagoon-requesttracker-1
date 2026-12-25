import { expect, test } from "@playwright/test";
import { OFFICER_EMAIL, signIn } from "./helpers";

test("officer signs in, finds a request by search and changes its status", async ({ page, browser }) => {
  const stamp = Date.now();
  const subject = `E2E search ${stamp}`;

  const publicContext = await browser.newContext();
  const publicPage = await publicContext.newPage();
  await publicPage.goto("/");
  await publicPage.getByLabel("Your name").fill("E2E Searcher");
  await publicPage.getByLabel(/email/i).fill(`searcher+${stamp}@example.com`);
  await publicPage.getByLabel("Subject").fill(subject);
  await publicPage.getByLabel("Description").fill("Created by the Playwright e2e suite.");
  await publicPage.getByRole("button", { name: "Submit request" }).click();
  await expect(publicPage.getByText(/keep this number/i)).toBeVisible();
  const reference = (await publicPage.getByTestId("reference").innerText()).trim();
  await publicContext.close();

  await signIn(page, OFFICER_EMAIL);
  await page.goto("/requests");
  await page.getByLabel("Search requests").fill(reference);
  const row = page.getByTestId(`request-row-${reference}`);
  await expect(row).toBeVisible();
  await expect(row).toContainText(subject);
  await expect(row).toContainText("New");

  await row.getByRole("link", { name: reference }).click();
  await expect(page).toHaveURL(new RegExp(`/requests/${reference}`));
  await page.getByRole("button", { name: "Start work" }).click();
  await expect(page.getByRole("button", { name: "Save response and mark answered" })).toBeVisible();

  await page.goto("/requests");
  await page.getByLabel("Search requests").fill(reference);
  await expect(page.getByTestId(`request-row-${reference}`)).toContainText("In progress");
});
