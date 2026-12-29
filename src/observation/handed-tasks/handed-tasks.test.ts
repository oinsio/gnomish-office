import { expect, test } from "vitest";
import { Temporal } from "../../shared/clock.ts";
import { createHandedTasks } from "./handed-tasks.ts";
import { translateLedgerLine } from "./ledger-format.ts";

/** Время окончания: столько минут после полудня. */
const minute = (minutes: number) => `2026-01-15T12:${String(minutes).padStart(2, "0")}:00.5Z`;

const line = (changed: Record<string, unknown> = {}) =>
  JSON.stringify({
    version: 1,
    type: "taskOutcome",
    taskId: "github:anna/bakery#155",
    outcome: "awaitingHuman",
    parkReason: "escalation",
    stage: "implement",
    startedAt: minute(0),
    finishedAt: minute(1),
    ...changed,
  });

function handedAfter(...lines: string[]) {
  const handed = createHandedTasks();
  for (const outcome of lines.flatMap((text) => translateLedgerLine(text) ?? [])) {
    handed.accept(outcome);
  }
  return handed.list();
}

const task155 = {
  taskId: "github:anna/bakery#155",
  taskNumber: "155",
  stage: "implement",
  stopReason: "escalation",
  handedAt: Temporal.Instant.from(minute(1)),
};

// Scenario: observation/handed-tasks / Фабрика передала задачу человеку
test("Фабрика передала задачу человеку", () => {
  expect(handedAfter(line())).toEqual([task155]);
});

// Scenario: observation/handed-tasks / Фабрика передала задачу человеку
test.each(["aborted", "revoked", "delivered"])("Последний исход %s: не передана", (outcome) => {
  expect(handedAfter(line(), line({ outcome, finishedAt: minute(2) }))).toEqual([]);
});

// Scenario: observation/handed-tasks / Фабрика передала задачу человеку
test("Задачу передали дважды на разных этапах: важна последняя запись", () => {
  const again = line({ stage: "review", parkReason: "infra", finishedAt: minute(9) });
  expect(handedAfter(line(), again)).toEqual([
    {
      taskId: "github:anna/bakery#155",
      taskNumber: "155",
      stage: "review",
      stopReason: "infra",
      handedAt: Temporal.Instant.from(minute(9)),
    },
  ]);
});

// Scenario: observation/handed-tasks / Фабрика передала задачу человеку
test.each([
  ["Причина названа словом weather", { parkReason: "weather" }, { stopReason: null }],
  ["Причина не названа", { parkReason: null }, { stopReason: null }],
  ["Этап не назван", { stage: null }, { stage: null }],
  ["Поля этапа нет", { stage: undefined }, { stage: null }],
  ["Номер без знака #", { taskId: "PROJ-7" }, { taskId: "PROJ-7", taskNumber: "PROJ-7" }],
])("%s: задача всё равно передана", (_case, written, known) => {
  expect(handedAfter(line(written))).toEqual([{ ...task155, ...known }]);
});

// Scenario: observation/handed-tasks / Задачу передали, взяли снова и доставили
test("Строки записаны не по порядку: важно самое позднее время окончания", () => {
  const delivered = line({ outcome: "delivered", finishedAt: minute(5) });
  expect(handedAfter(delivered, line())).toEqual([]);
  expect(handedAfter(line({ finishedAt: minute(7) }), delivered)).toHaveLength(1);
});

// Scenario: observation/handed-tasks / Фабрика передала задачу при открытой странице
test("Та же строка прочитана второй раз: переданная задача одна", () => {
  expect(handedAfter(line(), line())).toEqual([task155]);
});

// Scenario: observation/handed-tasks / Строка журнала испорчена
// Scenario: observation/handed-tasks / Строка записана в формате 2
test.each([
  ["другого вида", line({ type: "loopOutcome" })],
  ["записана наполовину", line().slice(0, 60)],
  ["пуста", ""],
  ["не запись", "5"],
  ["без идентификатора задачи", line({ taskId: undefined })],
  ["с пустым идентификатором", line({ taskId: "" })],
  ["без времени окончания", line({ finishedAt: undefined })],
  ["со временем, которое не похоже на время", line({ finishedAt: "вчера" })],
  ["в формате 2", line({ version: 2 })],
  ["без номера формата", line({ version: undefined })],
])("Строка %s: пропущена, а остальные прочитаны", (_case, broken) => {
  const other = line({ taskId: "x#7", finishedAt: minute(3) });
  expect(handedAfter(broken)).toEqual([]);
  expect(handedAfter(broken, other).map(({ taskNumber }) => taskNumber)).toEqual(["7"]);
});
