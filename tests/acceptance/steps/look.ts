import { expect, type Page } from "@playwright/test";
import { Given, Then, When } from "../scenario-test.ts";

const savedThemes: Record<string, string> = {
  светлая: "light",
  тёмная: "dark",
  "как на устройстве": "device",
};
const savedColors: Record<string, string> = {
  оранжевый: "orange",
  золотой: "gold",
  бирюзовый: "teal",
  фиолетовый: "violet",
};
const savedDaytimes: Record<string, string> = {
  утро: "morning",
  день: "day",
  вечер: "evening",
  ночь: "night",
};

/** Имя, под которым выбор хранится в браузере. Незнакомое слово сценария останавливает проверку. */
function savedName(names: Record<string, string>, word: string): string {
  const name = names[word];
  if (!name) throw new Error(`Сценарий назвал незнакомый выбор «${word}»`);
  return name;
}

Given("человек выбрал тему {value}", ({ savedChoices }, theme: string) =>
  savedChoices.save("theme", savedName(savedThemes, theme)),
);

Given("человек выбрал цвет акцента {value}", ({ savedChoices }, color: string) =>
  savedChoices.save("accent-color", savedName(savedColors, color)),
);

Given("человек выбрал время суток {value}", ({ savedChoices }, daytime: string) =>
  savedChoices.save("daytime", savedName(savedDaytimes, daytime)),
);

Given("человек выбрал набор {value}", ({ savedChoices }, set: string) =>
  savedChoices.save("model-set", set),
);

Given("выбран набор {value}", ({ savedChoices }, set: string) =>
  savedChoices.save("model-set", set),
);

Given("человек ещё не менял оформление", ({ site }) => {
  expect(site.isOpen()).toBe(false);
});

Given("в хранилище браузера набор назван {value}", ({ savedChoices }, set: string) =>
  savedChoices.save("model-set", set),
);

Given("в хранилище браузера цвет акцента назван {value}", ({ savedChoices }, color: string) =>
  savedChoices.save("accent-color", color),
);

Given("в хранилище браузера время суток записано числом {value}", ({ savedChoices }, number) =>
  savedChoices.save("daytime", Number(number)),
);

/** Подписи выборов на русской и английской странице. */
const captions: Record<string, RegExp> = {
  набора: /^(Набор моделей|Model set): /,
  темы: /^Тема: /,
  "цвета акцента": /^Цвет акцента: /,
  "времени суток": /^Время суток: /,
};

const choiceRow = (page: Page, what: string) => {
  const name = captions[what];
  if (!name) throw new Error(`На странице настроек нет выбора ${what}`);
  return page.getByRole("button", { name });
};

const choice = "(набора|темы|цвета акцента|времени суток)";

When(new RegExp(`^человек открывает выбор ${choice}$`), async ({ page, site }, what: string) => {
  await choiceRow(page, what).click();
  await expect(site.list).toBeVisible();
});

When("человек открывает список наборов", async ({ page, site }) => {
  await site.enterSettings();
  await choiceRow(page, "набора").click();
});

const chosenThings: [phrase: string, what: string][] = [
  ["набор", "набора"],
  ["тему", "темы"],
  ["цвет акцента", "цвета акцента"],
  ["время суток", "времени суток"],
];
for (const [phrase, what] of chosenThings) {
  When(`человек выбирает ${phrase} {text}`, async ({ page, site }, name: string) => {
    await choiceRow(page, what).click();
    await site.option(name).click();
  });
}

When(
  "человек переходит клавишей {value} к выбору темы и клавишами выбирает {text}",
  async ({ page, site }, tab: string, name: string) => {
    expect(tab).toBe("Tab");
    await site.tabTo(choiceRow(page, "темы"));
    await page.keyboard.press("Enter");
    await expect(site.list).toBeVisible();
    const place = (await site.optionNames.allTextContents()).indexOf(name);
    for (let step = 0; step < place; step++) await page.keyboard.press("ArrowDown");
    await expect(site.option(name)).toBeFocused();
    await page.keyboard.press("Enter");
  },
);

const locationSwitch = (page: Page) => page.getByRole("switch", { name: "Учитывать моё место" });

When("человек включает «Учитывать моё место»", async ({ page }) => {
  await expect(locationSwitch(page)).not.toBeChecked();
  await locationSwitch(page).click();
});

When("человек выключает «Учитывать моё место»", async ({ page }) => {
  await expect(locationSwitch(page)).toBeChecked();
  await locationSwitch(page).click();
});

Then("переключатель «Учитывать моё место» включён", async ({ page }) => {
  await expect(locationSwitch(page)).toBeChecked();
});

Then("переключатель «Учитывать моё место» выключен", async ({ page }) => {
  await expect(locationSwitch(page)).not.toBeChecked();
});

Then(
  new RegExp(`^в выборе ${choice} отмечено «(.+)»$`),
  async ({ page }, what: string, name: string) => {
    await expect(choiceRow(page, what).locator(".choice-list-current")).toHaveText(name);
  },
);

Then("в списке по порядку стоят {texts}", async ({ site }, names: string[]) => {
  await expect(site.optionNames).toHaveText(names);
});

Then("в списке есть {text}", async ({ site }, name: string) => {
  await expect(site.option(name)).toBeVisible();
});

/** Яркость фона страницы от 0 до 255. */
const backgroundBrightness = (page: Page) =>
  page.evaluate(() => {
    const channels = getComputedStyle(document.body).backgroundColor.match(/\d+/g) ?? [];
    return channels.slice(0, 3).reduce((sum, channel) => sum + Number(channel), 0) / 3;
  });

const darkestLight = 180;
const lightestDark = 70;

async function expectBrightness(page: Page, look: string) {
  await expect(page.getByRole("main")).toBeVisible();
  const brightness = expect.poll(() => backgroundBrightness(page));
  if (look.startsWith("тёмн")) await brightness.toBeLessThan(lightestDark);
  else await brightness.toBeGreaterThan(darkestLight);
}

Then(/^страница оформлена как (тёмная|светлая)$/, ({ page }, look: string) =>
  expectBrightness(page, look),
);

Then(/^цех оформлен как (тёмный|светлый)$/, async ({ page, workshopPage }, look: string) => {
  await workshopPage.description.expectFact("Тема", look === "тёмный" ? "тёмная" : "светлая");
  await expectBrightness(page, look);
});

const shownColors: Record<string, string> = {
  оранжевый: "rgb(255, 122, 47)",
  золотой: "rgb(242, 176, 30)",
  бирюзовый: "rgb(47, 184, 166)",
  фиолетовый: "rgb(160, 123, 240)",
};

/** Главная кнопка есть на каждой странице приложения. */
Then("цвет акцента страницы {word}", async ({ page }, color: string) => {
  await expect(page.locator("button.main").first()).toHaveCSS(
    "background-color",
    savedName(shownColors, color),
  );
});
