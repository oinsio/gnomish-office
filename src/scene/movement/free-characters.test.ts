import { describe, expect, test } from "vitest";
import { waiting } from "../../../tests/fixtures/checks-at-cube.ts";
import { openCrew } from "../../../tests/fixtures/crew-in-hall.ts";
import { isOutside, watchEntrances } from "../../../tests/fixtures/hall-entrances.ts";
import { atStation, restingOnly, restingWorkers } from "../../../tests/fixtures/situations.ts";

const benchOf = (stationIndex: number, index = 0) => ({ kind: "bench", stationIndex, index });

describe("Число гномов в зале", () => {
  // Scenario: scene/task-moves / Котёнок разворачивается по дороге к лежанке
  test("Гнома позвали, пока он в дверях: он не загораживает вход тому, кого ждёт", () => {
    const hall = openCrew(3, {}, 3);
    hall.learn({ resting: restingWorkers(1) });
    hall.crew.advance(1 / 60);
    hall.learn({ tasksAtStations: [atStation("170", 1)] });
    hall.learn({ tasksAtStations: [atStation("170", 0)] });
    hall.settle();
    expect(hall.actions()).toEqual(["workAtBench"]);
    expect(hall.cubeOf("170")?.place).toEqual(benchOf(0));
  });

  // Scenario: scene/task-moves / Мест для задач стало больше
  test("Мест для задач стало больше", () => {
    const hall = openCrew(3, { resting: restingWorkers(1) });
    hall.learn({ resting: restingWorkers(2) });
    expect(watchEntrances(hall)).toEqual([undefined]);
    expect(hall.actions()).toEqual(["restSitting", "restSitting"]);
    expect(hall.gnomeAt(hall.plan.restSeats.worker[1]?.seat)).toBeDefined();
  });

  // Scenario: scene/task-moves / Мест для задач стало меньше
  test.each([
    ["Мест для задач стало меньше", 2, 1],
    ["Положено 0, отдыхают 3: уходят все", 3, 0],
  ])("%s", (_case, before, after) => {
    const hall = openCrew(3, { resting: restingWorkers(before) });
    hall.learn({ resting: restingWorkers(after) });
    hall.crew.advance(1 / 60);
    expect(hall.actions().filter((action) => action === "restSitting")).toHaveLength(after);
    expect(watchEntrances(hall)).toEqual([]);
    expect(hall.actions()).toHaveLength(after);
  });
});

const kittenChecks = {
  progress: "verifying",
  checkers: [{ keeper: "kitten", activity: "checking" }],
} as const;
const judgeChecks = {
  progress: "verifying",
  checkers: [{ keeper: "judge", activity: "checking" }],
} as const;

/** Предел 10, поэтому в цехе две лежанки, два кресла судей и одно место арбитра. */
describe("Число проверяющих в зале", () => {
  // Scenario: scene/task-moves / Третий котёнок входит в дверь
  test("Третий котёнок входит в дверь", () => {
    const busy = [atStation("170", 0, kittenChecks), atStation("171", 1, kittenChecks)];
    const resting = restingOnly({ judge: 1 });
    const hall = openCrew(3, { tasksAtStations: [...busy, atStation("172", 2)], resting });
    expect(hall.plan.restSeats.kitten).toHaveLength(2);
    const known = hall.ofRole("kitten").map(({ id }) => id);
    hall.learn({ tasksAtStations: [...busy, atStation("172", 2, kittenChecks)], resting });
    hall.crew.advance(1 / 60);
    const newcomer = hall.ofRole("kitten").find(({ id }) => !known.includes(id));
    expect(isOutside(hall, newcomer?.position.x ?? 0)).toBe(true);
    hall.waitUntil(() => hall.isNear("kitten", hall.plan.stations[2]?.benches[0]?.kitten));
    expect(hall.ofRole("kitten").at(-1)?.id).toBe(newcomer?.id);
    expect(hall.ofRole("kitten")).toHaveLength(3);
    expect(hall.ofRole("judge")).toMatchObject([{ action: "restSitting" }]);
  });

  // Scenario: scene/task-moves / Котёнок разворачивается по дороге к лежанке
  test("Котёнок разворачивается по дороге к лежанке", () => {
    const hall = openCrew(3, {
      tasksAtStations: [atStation("170", 2, kittenChecks), atStation("171", 0)],
    });
    const [{ id } = { id: -1 }] = hall.ofRole("kitten");
    const resting = restingOnly({ kitten: 1 });
    hall.learn({ tasksAtStations: [atStation("170", 2), atStation("171", 0)], resting });
    hall.waitUntil(() => hall.ofRole("kitten")[0]?.action === "walk");
    hall.learn({ tasksAtStations: [atStation("170", 2), atStation("171", 0, kittenChecks)] });
    const actions = new Set<string>();
    hall.waitUntil(() => {
      hall.ofRole("kitten").forEach(({ action }) => void actions.add(action));
      return hall.isNear("kitten", hall.plan.stations[0]?.benches[0]?.kitten);
    });
    expect(actions).not.toContain("sleep");
    expect(hall.ofRole("kitten")).toMatchObject([{ id }]);
  });

  // Scenario: scene/task-moves / Лишний котёнок уходит за дверь
  test("Лишний котёнок уходит за дверь", () => {
    const resting = restingOnly({ kitten: 2 });
    const hall = openCrew(3, { tasksAtStations: [atStation("170", 1, kittenChecks)], resting });
    const third = hall.ofRole("kitten").find(({ action }) => action !== "sleep");
    hall.learn({ tasksAtStations: [atStation("170", 1)], resting });
    let lastX = 0;
    hall.waitUntil(() => {
      const found = hall.ofRole("kitten").find(({ id }) => id === third?.id);
      lastX = found?.position.x ?? lastX;
      return !found;
    }, 60);
    expect(isOutside(hall, lastX)).toBe(true);
    expect(hall.ofRole("kitten").map(({ action }) => action)).toEqual(["sleep", "sleep"]);
  });

  // Scenario: scene/task-moves / Лишний котёнок уходит за дверь
  test("Положено по числу лежанок: котёнок ложится на последнюю свободную", () => {
    const resting = restingOnly({ kitten: 1 });
    const hall = openCrew(3, { tasksAtStations: [atStation("170", 1, kittenChecks)], resting });
    hall.learn({ tasksAtStations: [atStation("170", 1)], resting: restingOnly({ kitten: 2 }) });
    hall.waitUntil(() => hall.ofRole("kitten").every(({ action }) => action === "sleep"), 60);
    const { kitten } = hall.plan.restSeats;
    expect(kitten.map(({ seat }) => hall.gnomeAt(seat)?.role)).toEqual(["kitten", "kitten"]);
    expect(hall.ofRole("kitten")).toHaveLength(2);
  });

  // Scenario: scene/task-moves / Судья и арбитр занимают свои места
  test("Судья и арбитр занимают свои места", () => {
    const hall = openCrew(3, {
      tasksAtStations: [
        atStation("170", 0, judgeChecks),
        atStation("171", 1, { progress: "deciding" }),
      ],
    });
    hall.learn({
      tasksAtStations: [atStation("170", 0), atStation("171", 1)],
      resting: restingOnly({ judge: 1, arbiter: 1 }),
    });
    const { judge, arbiter } = hall.plan.restSeats;
    hall.waitUntil(() => hall.gnomeAt(arbiter[0]?.seat) !== undefined, 60);
    hall.waitUntil(() => hall.gnomeAt(judge[0]?.seat) !== undefined, 60);
    expect(hall.gnomeAt(judge[0]?.seat)).toMatchObject({ role: "judge", action: "restSitting" });
    expect(hall.gnomeAt(arbiter[0]?.seat)).toMatchObject({
      role: "arbiter",
      action: "restSitting",
    });
  });
});

/** Два куба: у первого проверяют эти, у второго эти. */
const twoCubes = (first: object, second: object) => ({
  tasksAtStations: [atStation("170", 1, first), atStation("171", 2, second)],
});

describe("Кого зовут и кто уходит", () => {
  // Scenario: scene/task-moves / Котёнок разворачивается по дороге к лежанке
  test("Котёнок у самой лежанки нужен снова: он разворачивается и не ложится", () => {
    const hall = openCrew(3, twoCubes(kittenChecks, {}));
    hall.learn({ ...twoCubes({}, {}), resting: restingOnly({ kitten: 1 }) });
    const bed = hall.plan.restSeats.kitten[0]?.approach ?? { x: 0, z: 0 };
    const wayToBed = () => {
      const { x, z } = hall.ofRole("kitten")[0]?.position ?? bed;
      return Math.hypot(x - bed.x, z - bed.z);
    };
    hall.waitUntil(() => wayToBed() < 2);
    const called = wayToBed();
    hall.learn(twoCubes({}, kittenChecks));
    hall.crew.advance(1);
    expect(wayToBed()).toBeGreaterThan(called);
  });

  // Scenario: scene/checkers / Котёнок и судья идут к кубу
  test("Судью отпустили с дороги, а к другому кубу нужен котёнок: идёт котёнок", () => {
    const resting = restingOnly({ kitten: 1, judge: 1 });
    const hall = openCrew(3, { ...twoCubes({}, {}), resting });
    const judgeIsNear = { progress: "verifying", checkers: waiting("judge") } as const;
    hall.learn({ ...twoCubes({}, judgeIsNear), resting: restingOnly({ kitten: 1 }) });
    const { guest = { x: 0, z: 0 } } = hall.plan.stations[2]?.benches[0] ?? {};
    hall.waitUntil(() => {
      const { x, z } = hall.ofRole("judge")[0]?.position ?? { x: 0, z: 0 };
      return Math.hypot(x - guest.x, z - guest.z) < 1.5;
    });
    hall.learn({ ...twoCubes({}, kittenChecks), resting: restingOnly({ judge: 1 }) });
    hall.waitUntil(() => hall.isNear("kitten", hall.plan.stations[2]?.benches[0]?.kitten));
    hall.waitUntil(() => hall.ofRole("judge")[0]?.action === "restSitting");
    expect(hall.crew.characters().map(({ role }) => role)).toEqual(
      expect.arrayContaining(["kitten", "judge"]),
    );
    expect(hall.ofRole("kitten")).toHaveLength(1);
    expect(hall.ofRole("judge")).toHaveLength(1);
  });

  // Scenario: scene/task-moves / Лишний котёнок уходит за дверь
  test("Лишний котёнок пошёл к двери, а мест снова два: лежанка не пустует", () => {
    const hall = openCrew(3, { resting: restingOnly({ kitten: 2 }) });
    hall.learn({ resting: restingOnly({ kitten: 1 }) });
    hall.crew.advance(1);
    hall.learn({ resting: restingOnly({ kitten: 2 }) });
    hall.waitUntil(() => {
      const kittens = hall.ofRole("kitten");
      return kittens.length === 2 && kittens.every(({ action }) => action === "sleep");
    }, 60);
    const { kitten } = hall.plan.restSeats;
    expect(kitten.map(({ seat }) => hall.gnomeAt(seat)?.role)).toEqual(["kitten", "kitten"]);
  });
});
