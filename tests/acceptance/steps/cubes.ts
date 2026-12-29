import { When } from "../scenario-test.ts";

When("человек щёлкает по кубу {value}", async ({ page, cubePoints }, taskNumber: string) => {
  const { x, y } = await cubePoints.find(taskNumber);
  await page.mouse.click(x, y);
});

When("человек щёлкает по полу зала", async ({ page, cubePoints }) => {
  const { x, y } = await cubePoints.findFloor();
  await page.mouse.click(x, y);
});

When(
  "человек нажимает кнопку мыши над кубом {value}, сдвигает указатель на {int} точек и отпускает",
  async ({ page, cubePoints }, taskNumber: string, distance: number) => {
    const { x, y } = await cubePoints.find(taskNumber);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + distance, y, { steps: 8 });
    await page.mouse.up();
  },
);
