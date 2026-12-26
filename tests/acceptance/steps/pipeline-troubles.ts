import { expect } from "@playwright/test";
import { Then } from "../scenario-test.ts";
import type { Site } from "../site.ts";
import { textIn } from "../texts.ts";

const says = textIn("main");

/** Этапы этой фабрики неизвестны, и причина названа рядом с ней ровно один раз. */
async function expectReason(site: Site, name: string, reason: string) {
  const settings = site.settingsOf(name);
  await expect(settings.getByText("Этапы неизвестны", { exact: true })).toBeVisible();
  await expect(settings.getByText(reason, { exact: true })).toHaveCount(1);
}

Then(
  "страница говорит, что этапы фабрики {value} неизвестны, потому что не выбран клон",
  ({ site }, name: string) => expectReason(site, name, `Для фабрики ${name} не выбран клон.`),
);

Then(
  "страница говорит, что этапы фабрики {value} неизвестны, потому что у проекта нет клонов",
  async ({ site, workshopPage }, name: string) => {
    const reason = `У проекта ${name} нет клонов.`;
    if (site.address() === "/settings") return expectReason(site, name, reason);
    await expect(workshopPage.obstacle.getByText(reason, { exact: true })).toBeVisible();
  },
);

/** Причины, по которым этапы неизвестны. Слова страницы стоят рядом с этой фабрикой. */
const troubles: [phrase: string, text: (name: string, value: string) => string][] = [
  [
    "страница говорит, что ветки {value} нет в клоне фабрики {value}",
    (branch, name) => `Ветки ${branch} нет в клоне фабрики ${name}.`,
  ],
  [
    "страница говорит, что файл {value} фабрики {value} записан с ошибкой",
    (file, name) => `Файл ${file} фабрики ${name} записан с ошибкой.`,
  ],
  [
    "страница говорит, что конвейер фабрики {value} записан в незнакомом формате {value}",
    (name, version) => `Конвейер фабрики ${name} записан в незнакомом формате ${version}.`,
  ],
];
for (const [phrase, text] of troubles) {
  Then(phrase, ({ page }, first: string, second: string) => says(page, text(first, second)));
}

const troublesOfFactory: [phrase: string, text: (name: string) => string][] = [
  [
    "страница говорит, что клон фабрики {value} не знает основную ветку проекта",
    (name) => `Клон фабрики ${name} не знает основную ветку проекта.`,
  ],
  [
    "страница говорит, что в ветке для новых задач фабрики {value} нет конвейера",
    (name) => `В ветке для новых задач фабрики ${name} нет конвейера.`,
  ],
  [
    "страница говорит, что конвейер фабрики {value} не называет номер формата",
    (name) => `Конвейер фабрики ${name} не называет номер формата.`,
  ],
  [
    "страница говорит, что Git в клоне фабрики {value} завершился с ошибкой",
    (name) => `Git в клоне фабрики ${name} завершился с ошибкой.`,
  ],
];
for (const [phrase, text] of troublesOfFactory) {
  Then(phrase, ({ page }, name: string) => says(page, text(name)));
}

Then(
  "страница говорит, что по пути {value} нет хранилища Git",
  ({ computer, page }, path: string) =>
    says(page, `По пути ${computer.real(path)} нет хранилища Git.`),
);

Then("страница показывает сообщение Git {value}", ({ page }, message: string) =>
  says(page, message),
);

Then("страница говорит, что программа `git` не найдена", ({ page }) =>
  says(page, "Программа git не найдена."),
);
