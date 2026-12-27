import { expect } from "@playwright/test";
import { Given, Then, When } from "../scenario-test.ts";
import type { WorkshopPage } from "../workshop-page.ts";

Given("открыт цех фабрики {value}", async ({ site, workshopPage }, project: string) => {
  await site.chooseFactory(project);
  await workshopPage.enter();
  await workshopPage.waitUntilShown();
  await workshopPage.rememberScene();
});

Given("человек открыл адрес цеха фабрики {value}", async ({ page, workshopPage }, project) => {
  await workshopPage.open(project);
  await expect(page.getByRole("button", { name: "Выйти из цеха" })).toBeVisible();
});

When("человек открывает адрес цеха фабрики {value}", ({ workshopPage }, project: string) =>
  workshopPage.open(project),
);

When("человек входит в цех", ({ workshopPage }) => workshopPage.enter());

When("человек выходит из цеха", ({ workshopPage }) => workshopPage.leave());

Then("открыт цех фабрики {value}", async ({ page, site, workshopPage }, project: string) => {
  await expect(page).toHaveURL(new RegExp(`/workshop\\?.*project=${project}(&|$)`));
  await expect(site.heading).toHaveText(project);
  await expect(workshopPage.description.area).toBeVisible();
});

Then("на странице нет сцены", async ({ page, workshopPage }) => {
  await expect(page.getByRole("button", { name: "Выйти из цеха" })).toBeVisible();
  await expect(workshopPage.canvas).toHaveCount(0);
});

Then(
  "не позже чем через {seconds} на странице нет сцены",
  async ({ workshopPage }, timeout: number) => {
    await expect(workshopPage.canvas).toHaveCount(0, { timeout });
  },
);

Then(
  "не позже чем через {seconds} в цехе стоит {int} участков",
  async ({ workshopPage }, timeout: number, count: number) => {
    await expect(workshopPage.description.stations).toHaveCount(count, { timeout });
  },
);

const numbered = (names: string[]) => names.map((name, index) => `${index + 1}. ${name}`);

Then("в цехе по порядку стоят участки {values}", async ({ workshopPage }, names: string[]) => {
  await expect(workshopPage.description.stations).toHaveText(numbered(names));
});

Then(
  "не позже чем через {seconds} в цехе по порядку стоят участки {values}",
  async ({ workshopPage }, timeout: number, names: string[]) => {
    await expect(workshopPage.description.stations).toHaveText(numbered(names), { timeout });
  },
);

Then(
  "программа чтения с экрана находит в цехе участки {texts}",
  async ({ workshopPage }, names: string[]) => {
    await expect(workshopPage.description.stations).toHaveText(names);
  },
);

Then("программа чтения с экрана находит в цехе текст {text}", async ({ workshopPage }, text) => {
  await expect(workshopPage.description.area.getByText(text, { exact: true })).toBeVisible();
});

Then(
  "не позже чем через {seconds} программа чтения с экрана находит в цехе текст {text}",
  async ({ workshopPage }, timeout: number, text: string) => {
    const { area } = workshopPage.description;
    await expect(area.getByText(text, { exact: true })).toBeVisible({ timeout });
  },
);

Then(
  "через {seconds} программа чтения с экрана находит в цехе текст {text}",
  async ({ page, workshopPage }, delay: number, text: string) => {
    // Сценарий обещает, что за это время ничего не изменится, поэтому его нужно выждать.
    await page.waitForTimeout(delay);
    await expect(workshopPage.description.area.getByText(text, { exact: true })).toBeVisible();
  },
);

Then("программа чтения с экрана не находит в цехе текст {text}", async ({ workshopPage }, text) => {
  await expect(workshopPage.description.stations.first()).toBeAttached();
  await expect(workshopPage.description.area).not.toContainText(text);
});

Then(
  "программа чтения с экрана находит в цехе по порядку тексты {texts}",
  async ({ workshopPage }, texts: string[]) => {
    // Строк в цехе бывает больше, чем назвал сценарий, но названные идут подряд.
    const readNamed = async () => {
      const lines = await workshopPage.description.tasks.allTextContents();
      const start = lines.indexOf(texts[0] ?? "");
      return lines.slice(Math.max(start, 0), Math.max(start, 0) + texts.length);
    };
    await expect.poll(readNamed).toEqual(texts);
  },
);

Then("на странице не виден текст {text}", async ({ page, workshopPage }, text: string) => {
  const line = workshopPage.description.area.getByText(text, { exact: true });
  await expect(line).toBeAttached();
  await expect(page.getByText(text, { exact: true })).toHaveCount(1);
  // Описание для программы чтения с экрана сжато в точку, и всё, что не поместилось, обрезано.
  const { width = 0, height = 0 } = (await workshopPage.description.area.boundingBox()) ?? {};
  expect(width * height).toBeLessThanOrEqual(1);
  await expect(workshopPage.description.area).toHaveCSS("overflow", "hidden");
});

Then("на странице нет текста {text}", async ({ page, workshopPage }, text: string) => {
  await expect(workshopPage.description.area).toBeVisible();
  await expect(page.getByText(text)).toHaveCount(0);
});

Then("участок {value} подписан {text}", async ({ workshopPage }, name: string, label: string) => {
  const shown = workshopPage.labels.filter({ hasText: name });
  await expect(shown).toHaveText(label);
  await expect(shown).toBeInViewport({ ratio: 1 });
});

/** Сколько верстаков стоит на каждом участке: «На каждом участке 5 верстаков». */
const benches = /^На каждом участке (\d+) верстак/;

async function benchesPerStation({ description }: WorkshopPage): Promise<number> {
  const text = await description.facts.filter({ hasText: benches }).textContent();
  return Number(benches.exec(text ?? "")?.[1]);
}

Then(/^в цехе стоит (\d+) верстаков$/, async ({ workshopPage }, count: string) => {
  const each = await benchesPerStation(workshopPage);
  expect(each * (await workshopPage.description.stations.count())).toBe(Number(count));
});

Then(
  "не позже чем через {seconds} на каждом участке цеха верстаков: {value}",
  async ({ workshopPage }, timeout: number, count: string) => {
    await expect.poll(() => benchesPerStation(workshopPage), { timeout }).toBe(Number(count));
  },
);

const furniture: [phrase: string, caption: string][] = [
  ["дивана", "Диванов"],
  ["кресел", "Кресел"],
  ["лежанки", "Лежанок котят"],
  ["место арбитра", "Мест арбитров"],
];
for (const [phrase, caption] of furniture) {
  Then(`в цехе стоит {int} ${phrase}`, ({ workshopPage }, count: number) =>
    workshopPage.description.expectFact(caption, String(count)),
  );
}

/** Предметы, которых в зале по одному: «Ещё в зале: ковёр зоны ожидания, знамя». */
const singleThings = "Ещё в зале";

Then("в цехе лежит ковёр зоны ожидания", async ({ workshopPage }) => {
  await expect(workshopPage.description.fact(singleThings)).toContainText("ковёр зоны ожидания");
});

Then("на стене цеха висит знамя", async ({ workshopPage }) => {
  await expect(workshopPage.description.fact(singleThings)).toContainText("знамя");
});

/** Строки описания, которые называют что-то из этого. */
async function expectNothing({ description }: WorkshopPage, words: RegExp, timeout = 5000) {
  const { fact, facts } = description;
  // Описание перечисляет всё, что стоит в зале. Название набора к этому перечню не относится.
  await expect(fact(singleThings)).toBeVisible();
  const readNamed = async () =>
    (await facts.allTextContents()).filter(
      (text) => !text.startsWith("Набор: ") && words.test(text),
    );
  await expect.poll(readNamed, { timeout }).toEqual([]);
}

/** О кубе описание говорит словами о задаче. */
for (const [phrase, words] of [
  ["персонажей", /гном|котёнок|персонаж/i],
  ["кубов", /куб|^Задача /i],
] as const) {
  Then(`в цехе нет ${phrase}`, ({ workshopPage }) => expectNothing(workshopPage, words));
  Then(`не позже чем через {seconds} в цехе нет ${phrase}`, ({ workshopPage }, timeout: number) =>
    expectNothing(workshopPage, words, timeout),
  );
}

const setNames: Record<string, string> = {
  gnomes: "Гномы и котята",
  blocks: "Простые фигуры",
};

Then("предметы цеха взяты из набора {value}", ({ workshopPage }, set: string) =>
  workshopPage.description.expectFact("Набор", setNames[set] ?? set),
);

Then("план цеха фабрики {value} прежний", async ({ site, workshopPage }, project: string) => {
  await expect(site.heading).toHaveText(project);
  const { plan = [] } = workshopPage.remembered;
  expect(plan).not.toEqual([]);
  await expect(workshopPage.description.facts).toHaveText(plan);
});

const daytime = "(утро|день|вечер|ночь)";

Then(new RegExp(`^в цехе ${daytime}$`), ({ workshopPage }, name: string) =>
  workshopPage.description.expectFact("Время суток", name),
);

Then(/^не позже чем через 60 секунд в цехе вечер$/, async ({ device, workshopPage }) => {
  await device.passMinute();
  await workshopPage.description.expectFact("Время суток", "вечер");
});

const skies: Record<string, string> = {
  утро: "утреннее небо",
  день: "дневное небо",
  вечер: "вечернее небо",
  ночь: "ночное небо",
};
const landscape = "За окнами";

Then("за окнами цеха видны холмы и лес", async ({ workshopPage }) => {
  await expect(workshopPage.description.fact(landscape)).toContainText("холмы, лес");
});

Then("за окнами цеха небо времени суток {value}", async ({ workshopPage }, name: string) => {
  await expect(workshopPage.description.fact(landscape)).toContainText(skies[name] ?? name);
});

Then(/^за окнами цеха светит (солнце|луна)$/, async ({ workshopPage }, light: string) => {
  const other = light === "луна" ? "солнце" : "луна";
  await expect(workshopPage.description.fact(landscape)).toContainText(light);
  await expect(workshopPage.description.fact(landscape)).not.toContainText(other);
});

const painted = "В цвет акцента окрашены";
const paintedThings: [phrase: string, thing: string][] = [
  ["знамя в цехе окрашено", "знамя"],
  ["ковёр зоны ожидания в цехе окрашен", "ковёр зоны ожидания"],
];
for (const [phrase, thing] of paintedThings) {
  Then(`${phrase} в {word} цвет`, async ({ workshopPage }, color: string) => {
    await workshopPage.description.expectFact("Цвет акцента", color);
    await expect(workshopPage.description.fact(painted)).toContainText(thing);
  });
}

Then("верстаки в цехе не окрашены в цвет акцента", async ({ workshopPage }) => {
  await expect(workshopPage.description.fact(painted)).toBeVisible();
  await expect(workshopPage.description.fact(painted)).not.toContainText("верстак");
});
