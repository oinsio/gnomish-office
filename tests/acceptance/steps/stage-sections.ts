import { readFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { Given, Then, When } from "../scenario-test.ts";

Then("в окне этапа по порядку стоят разделы {texts}", ({ stageWindow }, names: string[]) =>
  expect(stageWindow.names).toHaveText(names),
);

When("человек разворачивает раздел {text}", ({ stageWindow }, name: string) =>
  stageWindow.unfold(stageWindow.section(name)),
);

When("человек сворачивает раздел {text}", ({ stageWindow }, name: string) =>
  stageWindow.foldUp(stageWindow.section(name)),
);

Given("развёрнут раздел {text}", ({ stageWindow }, name: string) =>
  stageWindow.unfold(stageWindow.section(name)),
);

Then("раздел {text} в окне этапа свёрнут", ({ stageWindow }, name: string) =>
  stageWindow.expectFolded(stageWindow.section(name)),
);

Then("раздел {text} в окне этапа развёрнут", ({ stageWindow }, name: string) =>
  stageWindow.expectUnfolded(stageWindow.section(name)),
);

Then("заголовок раздела {text} показывает {text}", ({ stageWindow }, name: string, line: string) =>
  expect(stageWindow.lineOf(stageWindow.section(name))).toHaveText(line),
);

Then(
  "не позже чем через {seconds} заголовок раздела {text} показывает {text}",
  ({ stageWindow }, timeout: number, name: string, line: string) =>
    expect(stageWindow.lineOf(stageWindow.section(name))).toHaveText(line, { timeout }),
);

When(
  "человек разворачивает блок {text} раздела {text}",
  ({ stageWindow }, name: string, section: string) => stageWindow.unfoldBlock(section, name),
);

Given(
  "развёрнут блок {text} раздела {text}",
  async ({ stageWindow }, name: string, section: string) => {
    await stageWindow.unfoldBlock(section, name);
    // Следующий шаг может остановить Git, а человек уже видит прочитанный текст.
    await expect(stageWindow.block(name)).not.toContainText("Закон читается");
  },
);

Then("блок {text} раздела {text} свёрнут", ({ stageWindow }, name: string, section: string) =>
  stageWindow.expectFolded(stageWindow.blockIn(stageWindow.section(section), name)),
);

Then("блок {text} раздела {text} развёрнут", ({ stageWindow }, name: string, section: string) =>
  stageWindow.expectUnfolded(stageWindow.blockIn(stageWindow.section(section), name)),
);

Then("в разделе {text} нет блока {text}", ({ stageWindow }, section: string, name: string) =>
  stageWindow.expectNoBlock(stageWindow.section(section), name),
);

Then("в блоке {text} есть текст {text}", ({ stageWindow }, name: string, text: string) =>
  stageWindow.expectText(stageWindow.block(name), text),
);

Then(
  "не позже чем через {seconds} в блоке {text} есть текст {text}",
  ({ stageWindow }, timeout: number, name: string, text: string) =>
    stageWindow.expectText(stageWindow.block(name), text, timeout),
);

Then("в окне этапа нет текста {text}", async ({ stageWindow }, text: string) => {
  await expect(stageWindow.names.first()).toBeVisible();
  await expect(stageWindow.window).not.toContainText(text);
});

Given("человек нажал кнопку {text}", ({ page }, name: string) =>
  page.getByRole("button", { name, exact: true }).click(),
);

Then("в окне этапа есть кнопка {text}", ({ stageWindow }, name: string) =>
  expect(stageWindow.window.getByRole("button", { name, exact: true })).toBeVisible(),
);

Then("в окне этапа нет кнопки {text}", async ({ stageWindow }, name: string) => {
  await expect(stageWindow.title).toBeVisible();
  await expect(stageWindow.window.getByRole("button", { name, exact: true })).toHaveCount(0);
});

Given("выбор с клавиатуры стоит на заголовке раздела {text}", ({ site, stageWindow }, name) =>
  site.tabTo(stageWindow.titleOf(stageWindow.section(name))),
);

Then("программа чтения с экрана находит развёрнутую кнопку {text}", ({ page }, name: string) =>
  expect(page.getByRole("button", { name, exact: true, expanded: true })).toHaveCount(1),
);

Then(
  "в разделе «Контроль качества» по порядку стоят проверки {texts}",
  ({ stageWindow }, titles: string[]) => expect(stageWindow.checks).toHaveText(titles),
);

Then("в разделе «Контроль качества» стоит {value} проверок", ({ stageWindow }, count: string) =>
  expect(stageWindow.checks).toHaveCount(Number(count)),
);

When("человек разворачивает проверку {text}", ({ stageWindow }, name: string) =>
  stageWindow.unfold(stageWindow.check(name)),
);

When(
  "человек разворачивает блок {text} проверки {text}",
  ({ stageWindow }, name: string, check: string) =>
    stageWindow.unfold(stageWindow.blockIn(stageWindow.check(check), name)),
);

Then("проверка {text} в окне этапа свёрнута", ({ stageWindow }, name: string) =>
  stageWindow.expectFolded(stageWindow.check(name)),
);

Then("проверка {text} в окне этапа показывает {text}", ({ stageWindow }, name, text) =>
  stageWindow.expectText(stageWindow.check(name), text),
);

Then(
  "проверка {text} в окне этапа не показывает {text}",
  async ({ stageWindow }, name: string, text: string) => {
    await expect(stageWindow.check(name)).toBeVisible();
    await expect(stageWindow.check(name)).not.toContainText(text);
  },
);

Then("в проверке {text} есть текст {text}", ({ stageWindow }, name: string, text: string) =>
  stageWindow.expectText(stageWindow.check(name), text),
);

Then(
  "в проверке {text} стоит комментарий в две строки {texts}",
  async ({ stageWindow }, name: string, lines: string[]) => {
    const comment = stageWindow.check(name).locator(".law-words").first();
    expect(await comment.innerText()).toBe(lines.join("\n"));
  },
);

Then("в проверке {text} нет блока {text}", ({ stageWindow }, check: string, name: string) =>
  stageWindow.expectNoBlock(stageWindow.check(check), name),
);

Then(
  "команда проверки {text} в окне этапа совпадает с файлом {value}",
  async ({ stageWindow }, name: string, file: string) => {
    const command = stageWindow.blockIn(stageWindow.check(name), "Команда");
    expect(await command.textContent()).toBe(readFileSync(file, "utf8"));
  },
);

Then(
  /^в (?:блоке|разделе) «([^»]+)» есть настройка «([^»]+)» со значением «([^»]*)»$/,
  ({ stageWindow }, place: string, name: string, value: string) =>
    expect(
      stageWindow.setting(stageWindow.placeOf(place), name).locator(".setting-value"),
    ).toHaveText(value),
);

Then(
  "в блоке {text} есть настройка {text} со списком {texts}",
  ({ stageWindow }, place: string, name: string, values: string[]) =>
    expect(stageWindow.setting(stageWindow.block(place), name).getByRole("listitem")).toHaveText(
      values,
    ),
);

Then(
  "рядом с настройкой {text} стоит комментарий в две строки {texts}",
  async ({ stageWindow }, name: string, lines: string[]) => {
    const setting = stageWindow.setting(stageWindow.window, name);
    expect(await setting.locator(".setting-comment").innerText()).toBe(lines.join("\n"));
  },
);
