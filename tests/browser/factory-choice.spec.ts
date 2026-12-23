import {
  chooseFactory,
  expect,
  factoryRow,
  heading,
  options,
  pathField,
  serve,
  test,
} from "./office-page.ts";

test.describe("Две фабрики", () => {
  test.use({ paths: [serve("bakery"), serve("weather")] });

  // Scenario: ui/factory-choice / Человек переходит к другой фабрике
  test("Человек переходит к другой фабрике", async ({ page, office }) => {
    await page.goto(office.address);
    await chooseFactory(page, "bakery");
    await expect(heading(page)).toHaveText("bakery");
    await chooseFactory(page, "weather");
    await expect(heading(page)).toHaveText("weather");
    await expect(factoryRow(page)).toContainText("weather");
    await factoryRow(page).click();
    await expect(page.getByRole("option", { selected: true })).toHaveText(["weather"]);
  });

  // Scenario: ui/factory-choice / Прошлый выбор
  test("Прошлый выбор", async ({ page, office }) => {
    await page.goto(office.address);
    await chooseFactory(page, "weather");
    await page.reload();
    await expect(heading(page)).toHaveText("weather");
  });

  // Scenario: ui/factory-choice / Выбор фабрики с клавиатуры
  test("Выбор фабрики с клавиатуры", async ({ page, office }) => {
    await page.goto(office.address);
    await chooseFactory(page, "bakery");
    await page.reload();
    await expect(heading(page)).toHaveText("bakery");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(factoryRow(page)).toBeFocused();
    await page.keyboard.press("Enter");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(heading(page)).toHaveText("weather");
  });
});

const shops = (count: number) =>
  Array.from({ length: count }, (_, index) => serve(`shop-${100 + index}`));

test.describe("Двенадцать фабрик", () => {
  test.use({ paths: [...shops(11), serve("weather")] });

  // Scenario: ui/choice-list / Поиск и выбор с клавиатуры
  test("Поиск и выбор с клавиатуры", async ({ page, office }) => {
    await page.goto(office.address);
    await factoryRow(page).press("Enter");
    await page.keyboard.type("wea");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(heading(page)).toHaveText("weather");
    await expect(options(page)).toHaveCount(0);
    await expect(factoryRow(page)).toBeFocused();
  });
});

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
  test("Вариантов больше, чем помещается", async ({ page, office }) => {
    await page.goto(office.address);
    await factoryRow(page).click();
    await expect(options(page).nth(9)).toBeInViewport({ ratio: 1 });
    await expect(options(page).nth(10)).not.toBeInViewport();
    await page.getByRole("listbox").hover();
    await page.mouse.wheel(0, 5000);
    await expect(options(page).last()).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("textbox", { name: "Поиск" })).toBeInViewport({ ratio: 1 });
    await page.mouse.wheel(0, 5000);
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });
});

test.describe("Фабрик нет", () => {
  test.use({ paths: [".gnomish/"] });

  // Scenario: ui/factory-choice / Фабрик нет
  test("Фабрик нет", async ({ page, office }) => {
    await page.goto(office.address);
    await expect(heading(page)).toHaveText("Фабрик не найдено");
    await expect(page.getByText(office.computer.at(".gnomish"))).toBeVisible();
    await expect(pathField(page)).toBeVisible();
    await expect(page.getByRole("button", { name: "Выбрать папку" })).toBeEnabled();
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
