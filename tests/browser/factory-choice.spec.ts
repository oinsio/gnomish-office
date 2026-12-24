import { expect, factoryRow, options, pathField, serve, test } from "./office-page.ts";

const shops = (count: number) =>
  Array.from({ length: count }, (_, index) => serve(`shop-${100 + index}`));

test.describe("Десять фабрик", () => {
  test.use({ paths: shops(10) });

  // Scenario: ui/choice-list / Вариантов больше, чем помещается
  test("Вариантов больше, чем помещается: 10 вариантов видны без прокрутки", async ({
    page,
    office,
  }) => {
    await page.goto(office.address);
    await factoryRow(page).click();
    await expect(options(page).first()).toBeInViewport({ ratio: 1 });
    await expect(options(page).last()).toBeInViewport({ ratio: 1 });
  });
});

test.describe("Тридцать фабрик", () => {
  test.use({ paths: shops(30) });

  // Scenario: ui/choice-list / Вариантов больше, чем помещается
  test("Вариантов больше, чем помещается: одиннадцатый виден только после прокрутки", async ({
    page,
    office,
  }) => {
    await page.goto(office.address);
    await factoryRow(page).click();
    await expect(options(page).nth(9)).toBeInViewport({ ratio: 1 });
    await expect(options(page).nth(10)).not.toBeInViewport();
  });
});

test.describe("Одинаковые фабрики в папках с длинными путями", () => {
  const longPath = "a-very-long-folder-name/".repeat(4);
  test.use({ paths: [serve("bakery"), serve("bakery", `${longPath}work`)] });

  // Scenario: ui/factory-choice / Одинаковые фабрики в разных папках
  test("Одинаковые фабрики в разных папках: конец пути не обрезан", async ({ page, office }) => {
    await page.goto(office.address);
    await pathField(page).fill(office.computer.at(`${longPath}work`));
    await pathField(page).press("Enter");
    await factoryRow(page).click();
    await expect(options(page)).toHaveCount(2);
    const hiddenWidths = await options(page).evaluateAll((all) =>
      all.map((option) => option.scrollWidth - option.clientWidth),
    );
    expect(hiddenWidths).toEqual([0, 0]);
  });
});
