import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 360, height: 740 } });

for (const path of ["/", "/status", "/login"]) {
  test(`${path} has no horizontal scroll at 360px`, async ({ page }) => {
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
