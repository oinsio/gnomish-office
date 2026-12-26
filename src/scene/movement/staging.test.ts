import fc from "fast-check";
import { describe, expect, test } from "vitest";
import {
  atStation,
  foreignWaiting,
  manyStages,
  ownWaiting,
  situationWith,
} from "../../../tests/fixtures/situations.ts";
import { buildFloorPlan } from "../plan/floor-plan.ts";
import { type Staging, stageWorkshop } from "./staging.ts";

/** Десять участков, на каждом один верстак и одно место на полу, и пять мест ожидания. */
const narrow = buildFloorPlan(manyStages(10), 3);

const placesOf = ({ cubes }: Staging) =>
  Object.fromEntries(
    cubes.map(({ taskNumber, place }) => [taskNumber, `${place.kind} ${place.index}`]),
  );
const stage = (changed: Parameters<typeof situationWith>[0], previous?: Staging) =>
  stageWorkshop(situationWith(changed), narrow, previous);
const inWork = (...numbers: string[]) => ({
  tasksAtStations: numbers.map((taskNumber) => atStation(taskNumber, 0)),
});
const waiting = (...numbers: string[]) => ({
  awaitingTasks: numbers.map((taskNumber) => foreignWaiting(taskNumber)),
});

describe("Куб задачи в работе", () => {
  // Scenario: scene/task-cubes / Верстаков на участке не хватает
  test("Первая задача на верстаке, вторая на полу, а третьей места нет", () => {
    const staging = stage(inWork("170", "171", "172"));
    expect(placesOf(staging)).toEqual({ "170": "bench 0", "171": "floor 0" });
    expect(staging.cubes[0]?.place).toEqual({ kind: "bench", stationIndex: 0, index: 0 });
    expect(staging.withoutPlace).toEqual(["172"]);
  });

  // Scenario: scene/task-cubes / Верстаков на участке не хватает
  test("Задача ушла с верстака: на полу остаётся прежняя, а верстак получает следующая", () => {
    const before = stage(inWork("170", "171"));
    const left = stage(inWork("171"), before);
    expect(placesOf(left)).toEqual({ "171": "floor 0" });
    expect(placesOf(stage(inWork("171", "175"), left))).toEqual({
      "171": "floor 0",
      "175": "bench 0",
    });
  });

  // Scenario: scene/task-cubes / Верстаков на участке не хватает
  test("Задача без места получила место, когда другая ушла", () => {
    const before = stage(inWork("170", "171", "172"));
    const staging = stage(inWork("171", "172"), before);
    expect(placesOf(staging)).toEqual({ "171": "floor 0", "172": "bench 0" });
    expect(staging.withoutPlace).toEqual([]);
  });

  // Scenario: scene/task-cubes / Куб на верстаке своего участка
  test("Задачи на разных участках: каждая на верстаке своего", () => {
    const staging = stage({ tasksAtStations: [atStation("170", 4), atStation("171", 7)] });
    expect(staging.cubes.map(({ place }) => place)).toEqual([
      { kind: "bench", stationIndex: 4, index: 0 },
      { kind: "bench", stationIndex: 7, index: 0 },
    ]);
  });

  // Scenario: scene/task-cubes / Куб на верстаке своего участка
  test("Пришла задача с меньшим номером: прежний куб остаётся на своём верстаке", () => {
    const before = stage(inWork("170"));
    expect(placesOf(stage(inWork("160", "170"), before))).toEqual({
      "160": "floor 0",
      "170": "bench 0",
    });
  });
});

describe("Куб ждущей задачи", () => {
  // Scenario: scene/task-cubes / Мест ожидания не хватает
  test("Ждущих ровно столько, сколько мест: в стопке никого", () => {
    const staging = stage(waiting("1", "2", "3", "4", "5"));
    expect(staging.cubes.map(({ place }) => place.kind)).toEqual(Array(5).fill("waiting"));
  });

  // Scenario: scene/task-cubes / Мест ожидания не хватает
  test("Место получает сначала своя задача, хотя у чужой номер меньше", () => {
    const numbers = ["1", "2", "3", "4", "5"];
    const awaitingTasks = [...numbers.map((number) => foreignWaiting(number)), ownWaiting("9")];
    expect(placesOf(stage({ awaitingTasks }))).toMatchObject({ "9": "waiting 0", "5": "pile 0" });
  });

  // Scenario: scene/task-cubes / Мест ожидания не хватает
  test("Задача с места ожидания ушла: его занимает куб из стопки с наименьшим номером", () => {
    const before = stage(waiting("1", "2", "3", "4", "5", "8", "10"));
    const after = stage(waiting("1", "2", "4", "5", "8", "10"), before);
    expect(placesOf(after)).toEqual({
      "1": "waiting 0",
      "2": "waiting 1",
      "8": "waiting 2",
      "4": "waiting 3",
      "5": "waiting 4",
      "10": "pile 0",
    });
  });

  // Scenario: scene/task-cubes / Мест ожидания не хватает
  test("Своя задача пришла, когда места заняты: её куб в стопке, а гном рядом", () => {
    const before = stage(waiting("11", "12", "13", "14", "15"));
    const awaitingTasks = [...before.cubes].map(({ taskNumber }) => foreignWaiting(taskNumber));
    const after = stage({ awaitingTasks: [ownWaiting("9"), ...awaitingTasks] }, before);
    expect(after.cubes.find(({ taskNumber }) => taskNumber === "9")).toEqual({
      taskNumber: "9",
      place: { kind: "pile", index: 0 },
      sign: "escalationSign",
      hasGnome: true,
    });
  });
});

// Scenario: scene/task-cubes / Мест ожидания не хватает
test("Новый куб ложится на верх стопки, хотя номер у него меньше", () => {
  const before = stage(waiting("11", "12", "13", "14", "15", "16", "17"));
  const after = stage(waiting("1", "11", "12", "13", "14", "15", "16", "17"), before);
  expect(placesOf(after)).toMatchObject({ "16": "pile 0", "17": "pile 1", "1": "pile 2" });
});

describe("Знак причины", () => {
  // Scenario: scene/task-cubes / Знак по причине остановки
  // Scenario: scene/task-cubes / У неизвестной причины знака нет
  test.each([
    ["escalation", "escalationSign"],
    ["infra", "infraSign"],
    ["checkpoint", "checkpointSign"],
    [null, undefined],
  ] as const)("Причина %s: знак %s", (reason, sign) => {
    const { cubes } = stage({ awaitingTasks: [foreignWaiting("155", reason)] });
    expect(cubes.map((cube) => cube.sign)).toEqual([sign]);
  });

  // Scenario: scene/task-cubes / У задачи в работе знака нет
  test("У задачи в работе знака нет", () => {
    expect(stage(inWork("170")).cubes.map(({ sign }) => sign)).toEqual([undefined]);
  });
});

// Scenario: scene/workers / Свободных гномов больше, чем мест отдыха
test.each([
  [0, 0],
  [4, 4],
  [6, 4],
  [null, 0],
])("Свободных работников %s: отдыхает гномов %i", (restingWorkers, resting) => {
  expect(stage({ restingWorkers }).resting).toBe(resting);
});

// Scenario: scene/task-cubes / Задачи в работе неизвестны
test("Задачи в работе неизвестны: гномов в цехе нет", () => {
  expect(stage({ isWorkKnown: false }).isPeopled).toBe(false);
  expect(stage({}).isPeopled).toBe(true);
});

const numbers = fc.uniqueArray(fc.integer({ min: 1, max: 200 }).map(String), { maxLength: 100 });
const someSituation = fc
  .record({ numbers, work: fc.nat(40), own: fc.nat(100), station: fc.nat(9) })
  .map((given) => {
    const working = given.numbers.slice(0, given.work);
    const awaiting = given.numbers.slice(given.work);
    return situationWith({
      tasksAtStations: working.map((number, index) =>
        atStation(number, (index * given.station) % 10),
      ),
      awaitingTasks: awaiting.map((number, index) =>
        index < given.own ? ownWaiting(number) : foreignWaiting(number),
      ),
    });
  });

// Scenario: scene/task-cubes / Куб на верстаке своего участка
test("Любая обстановка после любой другой: два куба не стоят на одном месте, и никто не потерян", () => {
  fc.assert(
    fc.property(someSituation, someSituation, (first, second) => {
      const before = stageWorkshop(first, narrow);
      const after = stageWorkshop(second, narrow, before);
      const places = after.cubes.map(({ place }) => JSON.stringify(place));
      expect(new Set(places).size).toBe(places.length);
      const count = second.tasksAtStations.length + second.awaitingTasks.length;
      expect(after.cubes.length + after.withoutPlace.length).toBe(count);
      // Те же сведения ничего не меняют.
      expect(stageWorkshop(second, narrow, after)).toEqual(after);
    }),
  );
});
