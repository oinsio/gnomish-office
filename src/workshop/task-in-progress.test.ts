import { expect, test } from "vitest";
import { pipelineOf } from "../../tests/fixtures/situations.ts";
import { stageWith } from "../../tests/fixtures/stage-checks.ts";
import { Temporal } from "../shared/clock.ts";
import { followTask } from "./task-in-progress.ts";
import type { TaskObservation } from "./task-observation.ts";

const task = {
  taskId: "github:anna/bakery#170",
  taskNumber: "170",
  stage: "implement",
  attempt: 1,
};
const round: TaskObservation = {
  ...task,
  kind: "workRoundFinished",
  at: Temporal.Instant.from("2026-01-15T12:00:00Z"),
};

// Scenario: workshop/stage-progress / Конец круга на этапе без арбитра
test("Этап задачи найден в конвейере по названию", () => {
  const { stages } = pipelineOf(["specify", "deliver"]);
  const pipeline = { stages: [...stages, stageWith(["command"])] };
  expect(followTask(task, pipeline, [round])).toMatchObject({
    ...task,
    work: { attempt: 1, progress: "verifying" },
  });
});

// Scenario: workshop/stage-progress / О проверках ничего не известно
test.each([
  ["Конвейер неизвестен", undefined],
  ["Этапа задачи в конвейере нет", pipelineOf(["specify"])],
])("%s: о работе над задачей сказать нечего", (_case, pipeline) => {
  expect(followTask(task, pipeline, [round])).toEqual({ ...task, work: null });
});
