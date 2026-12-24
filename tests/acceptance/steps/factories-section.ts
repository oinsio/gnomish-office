import { expect } from "@playwright/test";
import { Then, valuesIn } from "../scenario-test.ts";
import { textIn } from "../texts.ts";

Then("в разделе фабрик по порядку стоят {values}", async ({ site }, names: string[]) => {
  await expect(site.factoryGroups.getByRole("heading")).toHaveText(names);
});

Then("у фабрики {value} в разделе есть выбор клона", async ({ site }, name: string) => {
  await expect(site.cloneRow(name)).toBeEnabled();
});

Then(
  "у фабрики {value} в разделе есть поле пути к исполняемому файлу",
  async ({ site }, name: string) => {
    await expect(site.executableField(name)).toBeEditable();
  },
);

const sectionNumbers = { первая: 0, вторая: 1 };

Then(
  /^(первая|вторая) фабрика раздела называет (.+)$/,
  async ({ site }, which: keyof typeof sectionNumbers, values: string) => {
    const name = site.factoryGroups.nth(sectionNumbers[which]).getByRole("heading");
    for (const part of valuesIn(values)) await expect(name).toContainText(part);
  },
);

Then("раздел фабрик говорит, что фабрик не найдено", ({ page }) =>
  textIn(".factories-section")(page, "Фабрик не найдено"),
);
