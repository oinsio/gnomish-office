import { expect, test } from "vitest";
import { openCrew } from "../../../tests/fixtures/crew-in-hall.ts";
import { atStation, ownWaiting, restingWorkers } from "../../../tests/fixtures/situations.ts";

/** Задача 170 в работе на участке с этим порядковым номером, считая с нуля. */
const working = (stationIndex: number) => ({ tasksAtStations: [atStation("170", stationIndex)] });

// Scenario: scene/walking / Задача перешла дальше, пока гном нёс куб
test("Задача перешла дальше, пока гном нёс куб", () => {
  const hall = openCrew(3, working(0));
  hall.learn(working(1));
  hall.waitUntil(() => hall.gnomeWith("170")?.action === "carryCube");
  hall.learn(working(2));
  const visited: string[] = [];
  hall.waitUntil(() => {
    if (hall.gnomeAt(hall.plan.stations[1]?.benches[0]?.gnome)) visited.push("implement");
    return hall.gnomeAt(hall.plan.stations[2]?.benches[0]?.gnome) !== undefined;
  });
  expect(visited).not.toEqual([]);
  hall.settle();
  expect(hall.cubeOf("170")?.place).toEqual({ kind: "bench", stationIndex: 2, index: 0 });
});

// Scenario: scene/walking / Гном отстал на три перехода
test("Гном отстал на три перехода", () => {
  const hall = openCrew(4, working(0));
  hall.learn(working(1));
  hall.waitUntil(() => hall.gnomeWith("170")?.action === "carryCube");
  hall.learn(working(2));
  hall.learn(working(3));
  hall.learn({ awaitingTasks: [ownWaiting("170", "infra")] });
  hall.crew.advance(1 / 60);
  expect(hall.gnomeAt(hall.plan.waitingSpots[0]?.gnome)?.action).toBe("waitAtCube");
  expect(hall.cubeOf("170")).toEqual({
    taskNumber: "170",
    place: { kind: "waiting", index: 0 },
    sign: "infraSign",
  });
});

// Scenario: scene/walking / Гном отстал на три перехода
test("Гному осталось ровно два перехода: он идёт пешком", () => {
  const hall = openCrew(4, working(0));
  hall.learn(working(1));
  hall.learn(working(2));
  hall.crew.advance(1 / 60);
  expect(hall.actions()).toEqual(["carryCube"]);
});

// Scenario: scene/walking / Страницу снова открыли
test("Страницу снова открыли", () => {
  const hall = openCrew(3, working(0));
  hall.learn(working(2));
  hall.crew.placeAtOnce();
  expect(hall.gnomeAt(hall.plan.stations[2]?.benches[0]?.gnome)?.action).toBe("workAtBench");
  expect(hall.actions()).toEqual(["workAtBench"]);
});

// Scenario: scene/walking / Страницу снова открыли
test("Страница была скрыта, но сведения не менялись: никто никуда не идёт", () => {
  const hall = openCrew(3, { ...working(0), resting: restingWorkers(2) });
  const before = hall.crew.characters().map(({ position }) => position);
  hall.crew.placeAtOnce();
  hall.crew.advance(1);
  expect(hall.crew.characters().map(({ position }) => position)).toEqual(before);
});

// Scenario: scene/walking / Пришли те же сведения
test("Пришли те же сведения", () => {
  const hall = openCrew(3, working(1));
  hall.learn(working(1));
  hall.crew.advance(1);
  expect(hall.actions()).toEqual(["workAtBench"]);
});

// Scenario: scene/walking / Задача перешла дальше, пока гном нёс куб
test("Задача ушла, пока гном шёл к ней без куба: куб не появляется, гном становится свободным", () => {
  const hall = openCrew(3, { resting: restingWorkers(1) });
  hall.learn(working(0));
  hall.waitUntil(() => hall.actions().includes("walk"));
  hall.learn({ resting: restingWorkers(1) });
  const bench = hall.plan.stations[0]?.benches[0]?.gnome;
  const seen = { hasReached: false, cubes: 0 };
  hall.waitUntil(() => {
    seen.hasReached ||= hall.gnomeAt(bench) !== undefined;
    seen.cubes += hall.crew.cubes().length;
    return hall.actions().includes("restSitting");
  });
  expect(seen).toEqual({ hasReached: true, cubes: 0 });
});
