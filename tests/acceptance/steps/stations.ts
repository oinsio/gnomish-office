import { expect } from "@playwright/test";
import { Given, Then, When } from "../scenario-test.ts";
import type { WorkshopPage } from "../workshop-page.ts";

When("человек щёлкает по подписи участка {value}", async ({ page, hallPoints }, stage: string) => {
  const { x, y } = await hallPoints.findLabel(stage);
  await page.mouse.click(x, y);
});

When(
  "человек нажимает кнопку мыши над подписью участка {value}, сдвигает указатель на {int} точек и отпускает",
  async ({ page, hallPoints }, stage: string, distance: number) => {
    const { x, y } = await hallPoints.findLabel(stage);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + distance, y, { steps: 8 });
    await page.mouse.up();
  },
);

/** Обведённую подпись называет словесное описание цеха, а ему о ней говорит сама сцена. */
const expectOutlined = ({ description }: WorkshopPage, stage: string) =>
  expect(description.outlined).toHaveText(
    new RegExp(`^Обведена подпись участка \\d+\\. ${stage}$`),
  );

Then("подпись участка {value} обведена", ({ workshopPage }, stage: string) =>
  expectOutlined(workshopPage, stage),
);

Then(
  "подпись участка {value} лежит на полу перед его верстаками",
  async ({ page, hallPoints, workshopPage }, stage: string) => {
    // Точка посчитана по плану. Если сцена обвела подпись под ней, подпись там и лежит.
    const { x, y } = await hallPoints.findLabel(stage);
    await page.mouse.move(x, y);
    await expectOutlined(workshopPage, stage);
  },
);

Then("над участком {value} подписи нет", async ({ page, workshopPage }, stage: string) => {
  const { area, stations } = workshopPage.description;
  const label = await stations.filter({ hasText: stage }).textContent();
  await expect(area.getByText(label ?? "", { exact: true })).toBeAttached();
  // Всё, что стоит над участком, было бы текстом страницы поверх сцены, а он есть только в описании.
  await expect(page.getByText(label ?? "", { exact: true })).toHaveCount(1);
});

When(
  "человек переводит выбор с клавиатуры на кнопку участка {value}",
  ({ site, stageWindow }, stage: string) => site.tabTo(stageWindow.stationButton(stage)),
);

Given(
  "выбор с клавиатуры стоит на кнопке участка {value}",
  ({ site, stageWindow }, stage: string) => site.tabTo(stageWindow.stationButton(stage)),
);

Then("выбор с клавиатуры стоит на кнопке участка {value}", ({ stageWindow }, stage: string) =>
  expect(stageWindow.stationButton(stage)).toBeFocused(),
);

Then("на странице не видна кнопка {text}", async ({ page, workshopPage }, name: string) => {
  await expect(page.getByRole("button", { name, exact: true })).toHaveCount(1);
  await expect(workshopPage.description.area.getByRole("button", { name })).toBeAttached();
  await workshopPage.description.expectHidden();
});
