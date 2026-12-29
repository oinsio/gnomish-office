import type { Page } from "@playwright/test";

/** Точка экрана или сдвиг по нему. */
export type ScreenPoint = { x: number; y: number };

/** Нажимает кнопку мыши в этой точке, сдвигает указатель и отпускает. */
export async function dragMouse(
  { mouse }: Page,
  start: ScreenPoint,
  shift: ScreenPoint,
  button: "left" | "right" = "left",
) {
  await mouse.move(start.x, start.y);
  await mouse.down({ button });
  await mouse.move(start.x + shift.x, start.y + shift.y, { steps: 8 });
  await mouse.up({ button });
}
