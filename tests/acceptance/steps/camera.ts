import { expect } from "@playwright/test";
import { Given, Then, When } from "../scenario-test.ts";
import type { WorkshopPage } from "../workshop-page.ts";

Given("человек ещё не входил в цех фабрики {value}", ({ site, savedChoices }, project: string) => {
  expect(site.isOpen()).toBe(false);
  expect(JSON.stringify(savedChoices.lastSaved("camera-views") ?? "")).not.toContain(project);
});

Given("человек приблизил цех", ({ workshopPage }) => workshopPage.zoomIn());

Given(
  "человек приблизил цех фабрики {value} и вышел из него",
  async ({ site, workshopPage }, project: string) => {
    await site.chooseFactory(project);
    await workshopPage.enter();
    await workshopPage.zoomIn();
    await workshopPage.leave();
  },
);

Given("сохранённый вид на цех фабрики {value} испорчен", ({ savedChoices }, project: string) =>
  savedChoices.saveText("camera-views", `{"${project}": {"hall": {"wid`),
);

const gestures: [phrase: string, act: (workshop: WorkshopPage) => Promise<void>][] = [
  ["поворачивает цех мышью", ({ turn }) => turn()],
  ["приближает цех колесом мыши", ({ scroll }) => scroll(-400)],
  ["сдвигает цех мышью", ({ shift }) => shift(120)],
  ["поворачивает цех одним пальцем", ({ turnByFinger }) => turnByFinger()],
  ["приближает цех двумя пальцами", ({ spreadFingers }) => spreadFingers()],
  ["отдаляет цех колесом мыши до упора", ({ scroll }) => repeat(() => scroll(2000))],
  ["наклоняет камеру мышью вниз до упора", ({ tiltDown }) => repeat(tiltDown)],
  ["сдвигает цех мышью в сторону до упора", ({ shift }) => repeat(() => shift(600))],
];

/** Столько повторов хватает, чтобы дойти до предела камеры в любом цехе из сценариев. */
const untilStop = 5;

async function repeat(act: () => Promise<void>) {
  for (let count = 0; count < untilStop; count++) await act();
}

for (const [phrase, act] of gestures) {
  When(`человек ${phrase}`, async ({ workshopPage }) => {
    await expect(workshopPage.description.area).toBeVisible();
    await act(workshopPage);
  });
}

Then("вид на цех изменился", async ({ workshopPage }) => {
  await workshopPage.changedView();
});

Then("камера находится над полом", async ({ workshopPage }) => {
  expect((await workshopPage.changedView()).position.y).toBeGreaterThan(0);
});

/** Дальше обзора камера не отходит, поэтому из обзора её не отдалить. */
Then("камера не дальше обзора", async ({ workshopPage }) => {
  await expect(workshopPage.overviewButton).toHaveAttribute("aria-pressed", "true");
});

Then("камера показывает обзор", async ({ workshopPage }) => {
  await expect(workshopPage.description.area).toBeVisible();
  await expect(workshopPage.overviewButton).toHaveAttribute("aria-pressed", "true");
});

/** Весь ли зал в кадре, считает быстрый тест обзора. Здесь видно, что в кадре стоит каждый участок. */
Then("весь зал помещается в кадр", async ({ page, hallPoints, workshopPage }) => {
  const { stations, outlined } = workshopPage.description;
  const labels = await stations.allTextContents();
  expect(labels).not.toEqual([]);
  for (const label of labels) {
    // Сцена обводит подпись под указателем, поэтому подпись видна в этой точке кадра.
    const { x, y } = await hallPoints.findLabel(label.replace(/^\d+\. /, ""));
    await page.mouse.move(x, y);
    await expect(outlined).toContainText(label);
  }
});

Then("камера смотрит на точку внутри стен", async ({ workshopPage }) => {
  const { hall, target } = await workshopPage.changedView();
  expect(Math.abs(target.x)).toBeLessThanOrEqual(hall.width / 2);
  expect(Math.abs(target.z)).toBeLessThanOrEqual(hall.depth / 2);
});

for (const moment of ["выходом", "обновлением"]) {
  Then(`вид на цех такой же, как перед ${moment}`, async ({ workshopPage }) => {
    await expect(workshopPage.description.area).toBeVisible();
    expect(await workshopPage.changedView()).toEqual(workshopPage.remembered.view);
  });
}

/** На столько шаг с коммитом уже перевёл часы приложения. Ждать остаётся остальное. */
const passedAtCommitMs = 61_000;

Then(
  "через {seconds} вид на цех такой же, как перед коммитом",
  async ({ page, workshopPage }, delayMs: number) => {
    await page.waitForTimeout(delayMs - passedAtCommitMs);
    expect(await workshopPage.changedView()).toEqual(workshopPage.remembered.view);
  },
);
