import fc from "fast-check";
import { describe, expect, test } from "vitest";
import { Temporal } from "../shared/clock.ts";
import type { AwaitingTask } from "./awaiting-task.ts";
import type { HandedTask } from "./handed-task.ts";
import type { Pipeline } from "./pipeline.ts";
import { describeSituation, type WorkshopFacts } from "./workshop-situation.ts";

const pipelineOf = (...names: string[]): Pipeline => ({
  stages: names.map((name) => ({
    name,
    executor: { kind: "agent" },
    checks: [],
    hasArbiter: false,
    hasCheckpoint: false,
  })),
});

const noon = Temporal.Instant.from("2026-01-15T12:00:00Z");
const afterNoon = (seconds: number) => noon.add({ seconds });

const inWork = (taskNumber: string, stage = "implement") => ({ taskNumber, stage });
const waiting = (
  taskNumber: string,
  stopReason: AwaitingTask["stopReason"] = "infra",
): AwaitingTask => ({ taskNumber, title: `Задача ${taskNumber}`, stopReason });
const handed = (taskNumber: string, changed: Partial<HandedTask> = {}): HandedTask => ({
  taskNumber,
  stage: "implement",
  stopReason: "escalation",
  handedAt: afterNoon(-60),
  ...changed,
});

/** Работающая фабрика с тремя этапами. Список задач в ожидании получен в полдень. */
const factsWith = (changed: Partial<WorkshopFacts> = {}): WorkshopFacts => ({
  factoryStatus: "running",
  pipeline: pipelineOf("specify", "implement", "deliver"),
  tasksInProgress: [],
  slotCount: 1,
  handedTasks: [],
  awaitingTasks: [],
  awaitingKnownAt: noon,
  ...changed,
});

const situationOf = (changed: Partial<WorkshopFacts> = {}) => {
  const situation = describeSituation(factsWith(changed));
  if (!situation) throw new Error("Цех пуст");
  return situation;
};

describe("Участок задачи в работе", () => {
  // Scenario: workshop/task-positions / Задача стоит на участке своего этапа
  test("Задачи стоят на участках своих этапов, по возрастанию номера", () => {
    const tasksInProgress = [inWork("170", "deliver"), inWork("9", "specify")];
    expect(situationOf({ tasksInProgress })).toMatchObject({
      isWorkKnown: true,
      tasksAtStations: [
        { taskNumber: "9", stage: "specify", stationIndex: 0 },
        { taskNumber: "170", stage: "deliver", stationIndex: 2 },
      ],
      offPipelineTasks: [],
    });
  });

  // Scenario: workshop/task-positions / Задача стоит на участке своего этапа
  test("Этап отличается только регистром: задача вне конвейера", () => {
    const tasksInProgress = [inWork("163", "Implement")];
    expect(situationOf({ tasksInProgress })).toMatchObject({
      tasksAtStations: [],
      offPipelineTasks: [{ taskNumber: "163", stage: "Implement" }],
    });
  });

  // Scenario: workshop/task-positions / Задача стоит на участке своего этапа
  test("Два этапа с одним названием: задача относится к первому", () => {
    const pipeline = pipelineOf("specify", "implement", "implement");
    const { tasksAtStations } = situationOf({ pipeline, tasksInProgress: [inWork("170")] });
    expect(tasksAtStations).toMatchObject([{ stationIndex: 1 }]);
  });
});

describe("Задача ждёт человека", () => {
  const later = afterNoon(1);
  // Scenario: workshop/task-positions / Задача есть в списке задач в ожидании
  // Scenario: workshop/task-positions / Задача и в работе, и в списке задач в ожидании
  test.each([
    ["в работе, больше нигде", { tasksInProgress: [inWork("7")] }, "в работе"],
    [
      "в работе и в списке",
      { tasksInProgress: [inWork("7")], awaitingTasks: [waiting("7")] },
      "в работе",
    ],
    [
      "в работе, а передана позже списка",
      { tasksInProgress: [inWork("7")], handedTasks: [handed("7", { handedAt: later })] },
      "в работе",
    ],
    ["только в списке", { awaitingTasks: [waiting("7")] }, "ждёт"],
    [
      "в списке, а передана позже списка",
      { awaitingTasks: [waiting("7")], handedTasks: [handed("7", { handedAt: later })] },
      "ждёт",
    ],
    ["передана позже списка", { handedTasks: [handed("7", { handedAt: later })] }, "ждёт"],
    ["передана в тот же момент", { handedTasks: [handed("7", { handedAt: noon })] }, "ждёт"],
    ["передана раньше списка", { handedTasks: [handed("7")] }, "нет"],
    [
      "список неизвестен, передана при работающем приложении",
      { awaitingTasks: null, handedTasks: [handed("7", { handedAt: later })] },
      "ждёт",
    ],
    [
      "список неизвестен, передана до запуска приложения",
      { awaitingTasks: null, handedTasks: [handed("7")] },
      "нет",
    ],
    ["нигде", {}, "нет"],
  ])("Задача %s", (_case, facts: Partial<WorkshopFacts>, position) => {
    const { tasksAtStations, awaitingTasks } = situationOf(facts);
    const shown = { "в работе": [1, 0], ждёт: [0, 1], нет: [0, 0] }[position];
    expect([tasksAtStations.length, awaitingTasks.length]).toEqual(shown);
  });

  // Scenario: workshop/task-positions / Исполняемого файла нет
  test("Список неизвестен: обстановка об этом говорит", () => {
    expect(situationOf({ awaitingTasks: null }).isAwaitingKnown).toBe(false);
    expect(situationOf().isAwaitingKnown).toBe(true);
  });
});

describe("Своя и чужая ждущая задача", () => {
  // Scenario: workshop/task-positions / Своя и чужая задача ждут рядом
  test("Причина взята из списка, а этап из журнала", () => {
    const situation = situationOf({
      awaitingTasks: [waiting("155", "checkpoint"), waiting("141")],
      handedTasks: [handed("155", { stage: "deliver" })],
    });
    expect(situation.awaitingTasks).toEqual([
      { ownership: "foreign", taskNumber: "141", stopReason: "infra" },
      { ownership: "own", taskNumber: "155", stopReason: "checkpoint", stage: "deliver" },
    ]);
  });

  // Scenario: workshop/task-positions / Своя и чужая задача ждут рядом
  test.each(["specify", null])("В списке её ещё нет: причина и этап %s из журнала", (stage) => {
    const handedTasks = [handed("155", { stage, handedAt: afterNoon(5) })];
    expect(situationOf({ handedTasks }).awaitingTasks).toEqual([
      { ownership: "own", taskNumber: "155", stopReason: "escalation", stage },
    ]);
  });

  // Scenario: scene/task-cubes / Задачи в работе неизвестны
  test("Задачи в работе неизвестны: ждущие показаны, и все без работника", () => {
    const situation = situationOf({
      tasksInProgress: null,
      awaitingTasks: [waiting("155")],
      handedTasks: [handed("155")],
    });
    expect(situation).toEqual({
      isWorkKnown: false,
      tasksAtStations: [],
      offPipelineTasks: [],
      isAwaitingKnown: true,
      awaitingTasks: [{ ownership: "foreign", taskNumber: "155", stopReason: "infra" }],
      restingWorkers: null,
    });
  });
});

describe("Число отдыхающих работников", () => {
  // Scenario: workshop/worker-activities / Отдыхающих по свободным местам
  test("Любые места и задачи в работе", () => {
    const count = fc.integer({ min: 0, max: 100 });
    fc.assert(
      fc.property(count, count, (slotCount, busy) => {
        const tasksInProgress = Array.from({ length: busy }, (_, index) => inWork(`${index}`));
        const { restingWorkers } = situationOf({ slotCount, tasksInProgress });
        const free = Math.max(slotCount, busy);
        expect((restingWorkers ?? -1) + busy).toBe(free);
      }),
    );
  });

  // Scenario: workshop/worker-activities / Отдыхающих по свободным местам
  test("Задача вне конвейера тоже занимает место", () => {
    const tasksInProgress = [inWork("163", "fix-artifacts")];
    expect(situationOf({ slotCount: 3, tasksInProgress }).restingWorkers).toBe(2);
  });

  // Scenario: workshop/worker-activities / Число мест неизвестно
  test("Число мест неизвестно: отдыхающих тоже", () => {
    expect(situationOf({ slotCount: null }).restingWorkers).toBeNull();
  });
});

// Scenario: workshop/task-positions / Фабрика заканчивает задачи или завершается
test.each([
  ["running", true],
  ["draining", true],
  ["stopping", true],
  ["stopped", false],
  ["unresponsive", false],
  [null, false],
] as const)(
  "Состояние фабрики %s: в цехе есть задачи и работники: %s",
  (factoryStatus, isShown) => {
    const facts = {
      factoryStatus,
      tasksInProgress: [inWork("170")],
      awaitingTasks: [waiting("7")],
    };
    expect(describeSituation(factsWith(facts)) !== null).toBe(isShown);
  },
);

// Scenario: workshop/worker-activities / Один работает, один ждёт, один отдыхает
test("Любая обстановка: каждая задача в одном положении, а порядок сведений на неё не влияет", () => {
  const numbers = fc.constantFrom("1", "2", "3", "10", "PROJ-7");
  const tasksInProgress = fc.uniqueArray(
    fc.record({ taskNumber: numbers, stage: fc.constantFrom("specify", "implement", "lost") }),
    { selector: ({ taskNumber }) => taskNumber },
  );
  const awaitingTasks = fc.array(numbers.map((number) => waiting(number)));
  const handedTasks = fc.uniqueArray(
    fc
      .tuple(numbers, fc.integer({ min: -5, max: 5 }))
      .map(([number, seconds]) => handed(number, { handedAt: afterNoon(seconds) })),
    { selector: ({ taskNumber }) => taskNumber },
  );
  fc.assert(
    fc.property(tasksInProgress, awaitingTasks, handedTasks, (busy, listed, passed) => {
      const situation = situationOf({
        tasksInProgress: busy,
        awaitingTasks: listed,
        handedTasks: passed,
      });
      const { tasksAtStations, offPipelineTasks, awaitingTasks: shown } = situation;
      const named = [...tasksAtStations, ...offPipelineTasks, ...shown].map(
        ({ taskNumber }) => taskNumber,
      );
      expect(new Set(named).size).toBe(named.length);
      expect(tasksAtStations.length + offPipelineTasks.length).toBe(busy.length);
      const reversed = situationOf({
        tasksInProgress: busy.toReversed(),
        awaitingTasks: listed.toReversed(),
        handedTasks: passed.toReversed(),
      });
      expect(reversed).toEqual(situation);
    }),
  );
});
