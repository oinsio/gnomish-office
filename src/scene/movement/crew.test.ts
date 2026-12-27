import fc from "fast-check";
import { describe, expect, test } from "vitest";
import { openCrew } from "../../../tests/fixtures/crew-in-hall.ts";
import {
  atStation,
  foreignWaiting,
  ownWaiting,
  restingWorkers,
} from "../../../tests/fixtures/situations.ts";
import { distanceBetween } from "./floor/floor-path.ts";
import { pointOfCube, spotBeside } from "./hall-spots.ts";

const busy = {
  tasksAtStations: [atStation("170", 1)],
  awaitingTasks: [ownWaiting("155")],
  resting: restingWorkers(1),
};

describe("Все на местах", () => {
  // Scenario: scene/workers / Цех открыли посреди работы
  test("Цех открыли посреди работы", () => {
    const { plan, gnomeAt, cubeOf, actions } = openCrew(3, busy);
    expect(gnomeAt(plan.stations[1]?.benches[0]?.gnome)?.action).toBe("workAtBench");
    expect(gnomeAt(plan.waitingSpots[0]?.gnome)?.action).toBe("waitAtCube");
    expect(gnomeAt(plan.restSeats.worker[0]?.seat)?.action).toBe("restSitting");
    expect(actions()).toHaveLength(3);
    expect(cubeOf("170")).toEqual({
      taskNumber: "170",
      place: { kind: "bench", stationIndex: 1, index: 0 },
      sign: undefined,
    });
    expect(cubeOf("155")?.sign).toBe("escalationSign");
  });

  // Scenario: scene/workers / Зал перестроился
  test("Зал перестроился", () => {
    const hall = openCrew(3, busy);
    hall.learn({ ...busy, tasksAtStations: [atStation("170", 2)] });
    hall.waitUntil(() => hall.gnomeWith("170")?.action === "carryCube");
    hall.rebuild(8, { ...busy, tasksAtStations: [atStation("170", 2)] });
    expect(hall.gnomeAt(hall.plan.stations[2]?.benches[0]?.gnome)?.action).toBe("workAtBench");
    expect(hall.actions().sort()).toEqual(["restSitting", "waitAtCube", "workAtBench"]);
  });

  // Scenario: scene/workers / Гном работает на полу
  test("Гном работает на полу", () => {
    const tasksAtStations = [atStation("1", 0), atStation("2", 0)];
    const { gnomeAt, plan } = openCrew(2, { tasksAtStations }, 1);
    expect(gnomeAt(plan.stations[0]?.floorSeats[0]?.gnome)?.action).toBe("workOnFloor");
  });
});

// Scenario: scene/workers / Цех открыли посреди работы
test("Список ждущих пришёл позже, чем открыли цех: кубы сразу стоят, и никто их не вносит", () => {
  const hall = openCrew(3, { isAwaitingKnown: false, resting: restingWorkers(1) });
  hall.learn({
    resting: restingWorkers(1),
    awaitingTasks: [foreignWaiting("141"), ownWaiting("155")],
  });
  hall.crew.advance(1);
  expect(hall.cubeOf("141")?.place).toEqual({ kind: "waiting", index: 1 });
  expect(hall.actions().sort()).toEqual(["restSitting", "waitAtCube"]);
});

describe("Работник ждёт проверки или арбитра", () => {
  // Scenario: scene/workers / Гном стоит, пока его работу проверяют
  test("Гном стоит, пока его работу проверяют", () => {
    const hall = openCrew(3, { tasksAtStations: [atStation("170", 1)] });
    const place = hall.plan.stations[1]?.benches[0]?.gnome;
    expect(hall.gnomeAt(place)?.action).toBe("workAtBench");
    hall.learn({ tasksAtStations: [atStation("170", 1, { progress: "verifying" })] });
    hall.crew.advance(1);
    expect(hall.gnomeAt(place)?.action).toBe("stand");
  });

  // Scenario: scene/workers / Гном на полу стоит, пока арбитр выбирает
  test("Гном на полу стоит, пока арбитр выбирает", () => {
    const old = atStation("170", 0);
    const hall = openCrew(2, { tasksAtStations: [old, atStation("171", 0)] }, 1);
    const place = hall.plan.stations[0]?.floorSeats[0]?.gnome;
    expect(hall.gnomeAt(place)?.action).toBe("workOnFloor");
    hall.learn({ tasksAtStations: [old, atStation("171", 0, { progress: "deciding" })] });
    hall.crew.advance(1);
    expect(hall.gnomeAt(place)?.action).toBe("stand");
  });
});

/** Чужие ждущие задачи, которые занимают все места ожидания, кроме стольких. */
const fillSpots = (left = 0) =>
  Array.from({ length: 5 - left }, (_, index) => foreignWaiting(String(100 + index)));

describe("Свои кубы в стопках", () => {
  const own = ["1", "2", "3", "4"].map((number) => ownWaiting(number));

  // Scenario: scene/workers / Гном ждёт у своего куба
  test("Кубы первой стопки стоят друг на друге, четвёртый рядом, и у каждого свой гном", () => {
    const hall = openCrew(3, { awaitingTasks: fillSpots() }, 3);
    hall.learn({ awaitingTasks: [...fillSpots(), ...own] });
    hall.settle(120);
    const { plan } = hall;
    const points = own.map((_, index) => pointOfCube({ kind: "pile", index }, plan));
    expect(points.map(({ level }) => level)).toEqual([0, 1, 2, 0]);
    expect((points[0]?.x ?? 0) - (points[3]?.x ?? 0)).toBeCloseTo(0.7);
    expect(points[1]?.x).toBe(points[0]?.x);
    const places = hall.crew.characters().map(({ position: { x, z } }) => `${x} ${z}`);
    expect(new Set(places).size).toBe(4);
    expect(hall.actions()).toEqual(Array(4).fill("waitAtCube"));
    expect(spotBeside({ kind: "pile", index: 3 }, plan).x).toBe(points[3]?.x);
  });

  // Scenario: scene/workers / Гном ждёт у своего куба
  test("Место ожидания освободилось: гном переносит туда свой куб из стопки", () => {
    const hall = openCrew(3, { awaitingTasks: fillSpots() }, 3);
    hall.learn({ awaitingTasks: [...fillSpots(), ownWaiting("1")] });
    hall.settle();
    hall.learn({ awaitingTasks: [...fillSpots(1), ownWaiting("1")] });
    hall.waitUntil(() => hall.gnomeWith("1")?.action === "carryCube");
    hall.settle();
    expect(hall.cubeOf("1")?.place).toEqual({ kind: "waiting", index: 4 });
    expect(hall.gnomeAt(hall.plan.waitingSpots[4]?.gnome)?.action).toBe("waitAtCube");
  });

  // Scenario: scene/workers / Гном ждёт у своего куба
  test("Нижний куб стопки взяли: остальные опускаются сами, а гном подходит к своему", () => {
    const hall = openCrew(3, { awaitingTasks: fillSpots() }, 3);
    const lower = foreignWaiting("200");
    hall.learn({ awaitingTasks: [...fillSpots(), lower] });
    hall.settle();
    hall.learn({ awaitingTasks: [...fillSpots(), lower, ownWaiting("1")] });
    hall.settle();
    const carried: boolean[] = [];
    hall.learn({ awaitingTasks: [...fillSpots(), ownWaiting("1")] });
    hall.crew.advance(1 / 60);
    hall.waitUntil(() => {
      carried.push(hall.gnomeWith("1") !== undefined);
      return (
        hall.gnomeAt(spotBeside({ kind: "pile", index: 0 }, hall.plan))?.action === "waitAtCube"
      );
    });
    expect(carried).not.toContain(true);
    expect(hall.cubeOf("1")?.place).toEqual({ kind: "pile", index: 0 });
  });
});

// Scenario: scene/walking / Путь по открытому месту прямой
test("За один длинный кадр гном проходит столько же, сколько за много коротких", () => {
  const [inOne, inMany] = [1, 30].map((frames) => {
    const { crew, learn } = openCrew(3, { resting: restingWorkers(1) });
    learn({ tasksAtStations: [atStation("171", 0)] });
    for (let index = 0; index < frames; index += 1) crew.advance(1 / frames);
    return crew.characters()[0]?.position;
  });
  expect(inOne?.x).toBeCloseTo(inMany?.x ?? Number.NaN);
  expect(inOne?.z).toBeCloseTo(inMany?.z ?? Number.NaN);
});

describe("Есть ли в цехе гномы", () => {
  // Scenario: scene/workers / Цех открыли посреди работы
  test("Цех закрыли: в нём нет ни гномов, ни кубов", () => {
    const { crew, plan } = openCrew(3, busy);
    expect(crew.isPeopled()).toBe(true);
    crew.show(null, plan);
    expect(crew.isPeopled()).toBe(false);
    expect([crew.characters(), crew.cubes()]).toEqual([[], []]);
  });

  // Scenario: scene/task-moves / К новой задаче некому встать
  test("Гном ещё не вошёл в дверь: его не видно, но цех уже не пуст", () => {
    const { crew, learn } = openCrew(3, {});
    expect(crew.isPeopled()).toBe(false);
    learn({ tasksAtStations: [atStation("171", 0)] });
    expect(crew.characters()).toEqual([]);
    expect(crew.isPeopled()).toBe(true);
  });
});

// Scenario: scene/walking / Гном сидит на диване и идёт к верстаку
test("Гном сидит на диване и идёт к верстаку", () => {
  const hall = openCrew(3, { resting: restingWorkers(1) });
  hall.learn({ tasksAtStations: [atStation("171", 0)] });
  hall.crew.advance(1 / 60);
  const [gnome] = hall.crew.characters();
  const approach = hall.plan.restSeats.worker[0]?.approach ?? { x: 0, z: 0 };
  expect(gnome?.action).toBe("walk");
  expect(distanceBetween(gnome?.position ?? { x: 0, z: 0 }, approach)).toBeLessThan(0.1);
});

// Scenario: scene/walking / Гном входит через дверь
test("Гном уходит за дверь: он исчезает только за проёмом", () => {
  const hall = openCrew(3, { resting: restingWorkers(1) });
  hall.learn({ resting: restingWorkers(0) });
  const xs: number[] = [];
  hall.waitUntil(() => {
    const [gnome] = hall.crew.characters();
    xs.push(...(gnome ? [gnome.position.x] : []));
    return !gnome;
  });
  expect(xs.at(-1)).toBeLessThan(-hall.plan.hall.width / 2);
});

describe("Вход в дверь", () => {
  // Scenario: scene/walking / Встречные гномы не сближаются
  test("Дверь занята: следующий гном входит, когда прежний отошёл", () => {
    const hall = openCrew(3, {});
    hall.learn({ resting: restingWorkers(2) });
    const gaps: number[] = [];
    hall.waitUntil(() => {
      const [first, second] = hall.crew.characters();
      if (first && second) gaps.push(distanceBetween(first.position, second.position));
      return hall.actions().join() === "restSitting,restSitting";
    });
    expect(gaps.length).toBeGreaterThan(0);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(0.6);
  });

  // Scenario: scene/task-moves / Куб вносят через дверь на третий участок
  test("Куб ещё несут: гном, который будет над ним работать, не стоит в дверях", () => {
    const hall = openCrew(3, {});
    hall.learn({ tasksAtStations: [atStation("163", 2)] });
    const actions = new Set<string>();
    hall.waitUntil(() => {
      const hasCome = hall.cubeOf("163")?.place !== undefined;
      if (!hasCome) hall.actions().forEach((action) => void actions.add(action));
      return hasCome;
    });
    expect(actions).toEqual(new Set(["carryCube"]));
  });
});

type Position = "station" | "own" | "foreign" | "gone";
const anyTask = fc.record({
  position: fc.constantFrom<Position>("station", "own", "foreign", "gone"),
  stationIndex: fc.nat(2),
});
/** Обстановка с шестью задачами в случайных положениях и время до следующих сведений. */
const anyNews = fc.record({
  tasks: fc.array(anyTask, { minLength: 6, maxLength: 6 }),
  restingCount: fc.nat(4),
  secondsBefore: fc.integer({ min: 0, max: 6 }),
});
type News = typeof anyNews extends fc.Arbitrary<infer Value> ? Value : never;
const readNews = ({ tasks, restingCount }: News) => {
  const numbered = tasks.map((task, index) => ({ ...task, taskNumber: String(index + 1) }));
  const inPosition = (wanted: Position) => numbered.filter(({ position }) => position === wanted);
  return {
    resting: restingWorkers(restingCount),
    tasksAtStations: inPosition("station").map(({ taskNumber, stationIndex }) =>
      atStation(taskNumber, stationIndex),
    ),
    awaitingTasks: [
      ...inPosition("own").map(({ taskNumber }) => ownWaiting(taskNumber)),
      ...inPosition("foreign").map(({ taskNumber }) => foreignWaiting(taskNumber)),
    ],
  };
};

// Scenario: scene/walking / Задача перешла дальше, пока гном нёс куб
test("После любых перемен всё оказывается там, где положено по последним сведениям", () => {
  fc.assert(
    fc.property(fc.array(anyNews, { minLength: 2, maxLength: 6 }), (news) => {
      const hall = openCrew(3, {}, 3);
      for (const next of news) {
        hall.crew.advance(next.secondsBefore);
        hall.learn(readNews(next));
      }
      hall.settle(300);
      const { cubes, resting } = hall.staging;
      const byNumber = (first: { taskNumber: string }, second: { taskNumber: string }) =>
        Number(first.taskNumber) - Number(second.taskNumber);
      expect(hall.crew.cubes().sort(byNumber)).toEqual(
        cubes.map(({ hasGnome: _, ...cube }) => cube).sort(byNumber),
      );
      const spots = [
        ...cubes.flatMap(({ hasGnome, place }) => (hasGnome ? [spotBeside(place, hall.plan)] : [])),
        ...Array.from({ length: resting.worker }, () => "seat"),
      ];
      expect(hall.crew.characters()).toHaveLength(spots.length);
      expect(spots.filter((spot) => typeof spot !== "string" && !hall.gnomeAt(spot))).toEqual([]);
      expect(hall.actions().filter((action) => action === "restSitting")).toHaveLength(
        resting.worker,
      );
    }),
    { numRuns: 8 },
  );
  // Мутационное тестирование замедляет код в несколько раз, а обычно тест идёт около секунды.
}, 30_000);

// Scenario: scene/walking / Все доходят в любом зале
test("Двадцать гномов входят в дверь разом: через 120 секунд все на местах", () => {
  const hall = openCrew(5, {}, 20);
  hall.learn({ awaitingTasks: Array.from({ length: 20 }, (_, index) => ownWaiting(`${index}`)) });
  hall.crew.advance(120);
  expect(hall.actions()).toEqual(Array.from({ length: 20 }, () => "waitAtCube"));
});
