import { expect, test } from "./office-page.ts";

// Scenario: ui/interface-language / Человек выбирает английский
test("Человек выбирает английский: меняется и заголовок вкладки", async ({ page, office }) => {
  await page.goto(`${office.address}/settings`);
  await page.getByRole("button", { name: /^Язык: / }).click();
  await page.getByRole("option", { name: "English" }).click();
  await expect(page).toHaveTitle("Gnomish Office: live workshop");
});
