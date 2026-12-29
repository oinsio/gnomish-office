import fc from "fast-check";
import { describe, expect, test } from "vitest";
import { pipelineOf, workWith } from "../../tests/fixtures/situations.ts";
import { Temporal } from "../shared/clock.ts";
import type { AwaitingTask } from "./awaiting-task.ts";
import type { HandedTask } from "./handed-task.ts";
import type { FollowedTask } from "./task-in-progress.ts";
import { describeSituation, type WorkshopFacts } from "./workshop-situation.ts";

const noon = Temporal.Instant.from("2026-01-15T12:00:00Z");
const afterNoon = (seconds: number) => noon.add({ seconds });

const inWork = (
  taskNumber: string,
  stage = "implement",
  work: FollowedTask["work"] = null,
): FollowedTask => ({
  taskId: `github:anna/bakery#${taskNumber}`,
  taskNumber,
  stage,
  attempt: 0,
  work,
});
const waiting = (
  taskNumber: string,
  stopReason: AwaitingTask["stopReason"] = "infra",
): AwaitingTask => ({
  taskId: `github:anna/bakery#${taskNumber}`,
  taskNumber,
  title: `Задача ${taskNumber}`,
  stopReason,
});
const handed = (taskNumber: string, changed: Partial<HandedTask> = {}): HandedTask => ({
  taskId: `github:anna/bakery#${taskNumber}`,
  taskNumber,
  stage: "implement",
  stopReason: "escalation",
  handedAt: afterNoon(-60),
  ...changed,
});

/** Работающая фабрика с тремя этапами. Список задач в ожидании получен в полдень. */
const factsWith = (changed: Partial<WorkshopFacts> = {}): WorkshopFacts => ({
  factoryStatus: "running",
  pipeline: pipelineOf(["specify", "implement", "deliver"]),
  workLimit: 10,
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
    const pipeline = pipelineOf(["specify", "implement", "implement"]);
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
      {
        ownership: "foreign",
        taskId: "github:anna/bakery#141",
        taskNumber: "141",
        stopReason: "infra",
      },
      {
        ownership: "own",
        taskId: "github:anna/bakery#155",
        taskNumber: "155",
        stopReason: "checkpoint",
        stage: "deliver",
      },
    ]);
  });

  // Scenario: workshop/task-positions / Своя и чужая задача ждут рядом
  test.each(["specify", null])("В списке её ещё нет: причина и этап %s из журнала", (stage) => {
    const handedTasks = [handed("155", { stage, handedAt: afterNoon(5) })];
    expect(situationOf({ handedTasks }).awaitingTasks).toEqual([
      {
        ownership: "own",
        taskId: "github:anna/bakery#155",
        taskNumber: "155",
        stopReason: "escalation",
        stage,
      },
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
      awaitingTasks: [
        {
          ownership: "foreign",
          taskId: "github:anna/bakery#155",
          taskNumber: "155",
          stopReason: "infra",
        },
      ],
      resting: null,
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
        const { resting } = situationOf({ slotCount, tasksInProgress });
        const free = Math.max(slotCount, busy);
        expect((resting?.worker ?? -1) + busy).toBe(free);
      }),
    );
  });

  // Scenario: workshop/worker-activities / Отдыхающих по свободным местам
  test("Задача вне конвейера тоже занимает место", () => {
    const tasksInProgress = [inWork("163", "fix-artifacts")];
    expect(situationOf({ slotCount: 3, tasksInProgress }).resting?.worker).toBe(2);
  });

  // Scenario: workshop/worker-activities / Число мест неизвестно
  // Scenario: workshop/staff / Штат работников по местам для задач
  test("Число мест неизвестно: отдыхающих работников тоже, а проверяющие известны", () => {
    expect(situationOf({ slotCount: null, workLimit: 16 }).resting).toEqual({
      worker: null,
      kitten: 3,
      judge: 3,
      arbiter: 2,
    });
  });
});

describe("Число отдыхающих роли", () => {
  const kitten = { keeper: "kitten", activity: "checking" } as const;
  const judge = { keeper: "judge", activity: "waiting" } as const;
  const checked = workWith({ progress: "verifying", checkers: [kitten, judge] });

  // Scenario: workshop/staff / Занятых котят больше штата
  test("Заняты все, кто в штате: никто не отдыхает", () => {
    const tasksInProgress = [
      inWork("170", "implement", checked),
      inWork("171", "implement", workWith({ progress: "verifying", checkers: [kitten] })),
      inWork("172", "implement", workWith({ progress: "deciding" })),
    ];
    expect(situationOf({ workLimit: 8, slotCount: 4, tasksInProgress }).resting).toEqual({
      worker: 1,
      kitten: 0,
      judge: 1,
      arbiter: 0,
    });
  });

  // Scenario: workshop/staff / Один котёнок занят
  test("Этапа задачи в конвейере нет: проверяющих у неё тоже", () => {
    const tasksInProgress = [inWork("163", "fix-artifacts", checked)];
    expect(situationOf({ tasksInProgress }).resting).toMatchObject({ kitten: 2, judge: 2 });
  });
});

// Scenario: workshop/staff / Один котёнок занят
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
    fc
      .tuple(numbers, fc.constantFrom("specify", "implement", "lost"))
      .map(([taskNumber, stage]) => inWork(taskNumber, stage)),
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
