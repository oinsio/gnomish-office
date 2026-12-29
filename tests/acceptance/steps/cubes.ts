import { dragMouse } from "../mouse-drag.ts";
import { When } from "../scenario-test.ts";

When("человек щёлкает по кубу {value}", async ({ page, hallPoints }, taskNumber: string) => {
  const { x, y } = await hallPoints.find(taskNumber);
  await page.mouse.click(x, y);
});

When("человек щёлкает по полу зала", async ({ page, hallPoints }) => {
  const { x, y } = await hallPoints.findFloor();
  await page.mouse.click(x, y);
});

When(
  "человек нажимает кнопку мыши над кубом {value}, сдвигает указатель на {int} точек и отпускает",
  async ({ page, hallPoints }, taskNumber: string, distance: number) => {
    await dragMouse(page, await hallPoints.find(taskNumber), { x: distance, y: 0 });
  },
);
