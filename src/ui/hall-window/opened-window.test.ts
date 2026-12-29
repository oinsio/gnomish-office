import { expect, test } from "vitest";
import { closeWindow, nothingOpened, openStageFromCard, openThing } from "./opened-window.ts";

const card = { kind: "cube", name: "170" } as const;
const stageWindow = { kind: "stationLabel", name: "implement" } as const;
const task = { taskId: "github:anna/bakery#170", taskNumber: "170" };

// Scenario: ui/stage-window / Закрытие возвращает карточку
test("Окно этапа открыто из карточки: закрытие открывает карточку той же задачи", () => {
  const fromCard = openStageFromCard("implement", task);
  expect(fromCard).toEqual({ opened: stageWindow, fromCard: task, isBackInCard: false });
  expect(closeWindow(fromCard)).toEqual({ opened: card, fromCard: undefined, isBackInCard: true });
});

// Scenario: ui/stage-window / Закрытие возвращает карточку
test("Карточку, в которую человек вернулся, закрывают: окон больше нет", () => {
  const backInCard = closeWindow(openStageFromCard("implement", task));
  expect(closeWindow(backInCard)).toEqual(nothingOpened);
});

// Scenario: ui/stage-window / Окно с участка карточку не открывает
test("Окно этапа открыто с участка: закрытие карточку не открывает", () => {
  expect(closeWindow(openThing(stageWindow))).toEqual(nothingOpened);
});

// Scenario: ui/stage-window / Окно с участка карточку не открывает
test("После возврата в карточку человек открыл окно с участка: о карточке окно не помнит", () => {
  const backInCard = closeWindow(openStageFromCard("implement", task));
  expect(backInCard.isBackInCard).toBe(true);
  expect(openThing(stageWindow)).toEqual({
    opened: stageWindow,
    fromCard: undefined,
    isBackInCard: false,
  });
});
