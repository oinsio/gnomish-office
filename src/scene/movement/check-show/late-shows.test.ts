import { expect, test } from "vitest";
import {
  benchIn,
  checking,
  isAtDeliver,
  kittenBusy,
  kittenDone,
  namesOf,
  nineRefusals,
  openAt,
  openLate,
  task,
} from "../../../../tests/fixtures/checks-at-cube.ts";
import { openCrew } from "../../../../tests/fixtures/crew-in-hall.ts";
import { atStation, restingOnly } from "../../../../tests/fixtures/situations.ts";

/** Девять попыток не прошли, и котёнок проверяет десятую. */
const tenthAttempt = {
  attempt: 9,
  progress: "verifying",
  checkers: checking("kitten"),
  finishedChecks: nineRefusals,
} as const;

// Scenario: scene/checkers / Показ отстал больше чем на 90 секунд
test("Показ отстал, а котёнок ещё нужен: он бросает прошлое и показывает нынешнюю проверку", () => {
  const hall = openAt({});
  hall.learn(task(tenthAttempt));
  hall.crew.advance(91);
  expect(hall.gnomeAt(benchIn(hall)?.benchTop)?.role).toBe("kitten");
  expect(namesOf(hall.watch("kitten", 30))).toEqual(["check"]);
});

// Scenario: scene/checkers / Показ отстал больше чем на 90 секунд
test("Показ отстал у одного куба: у другого куба все идут своим чередом", () => {
  const at = (first: object, second: object) => ({
    tasksAtStations: [atStation("170", 1, first), atStation("171", 2, second)],
    resting: restingOnly({ kitten: 1 }),
  });
  const hall = openCrew(3, at({}, {}));
  hall.learn(at(tenthAttempt, {}));
  hall.crew.advance(89);
  hall.learn(at(tenthAttempt, kittenBusy()));
  hall.crew.advance(1.2);
  const actions = hall.ofRole("kitten").map(({ action }) => action);
  expect(actions).toContain("walk");
});

// Scenario: scene/checkers / Показ отстал больше чем на 90 секунд
test("Показ отстал, а у нового места куба уже ждёт котёнок: он сразу на верстаке и проверяет", () => {
  const hall = openLate();
  hall.crew.advance(80);
  hall.learn({ tasksAtStations: [atStation("170", 2, kittenBusy())] });
  hall.crew.advance(9);
  expect(isAtDeliver(hall)).toBe(false);
  hall.crew.advance(1.2);
  expect(isAtDeliver(hall)).toBe(true);
  const benchTop = hall.plan.stations[2]?.benches[0]?.benchTop;
  expect(hall.gnomeAt(benchTop)).toMatchObject({ role: "kitten", action: "check" });
});

// Scenario: scene/checkers / Долгая проверка показана всё время, пока идёт
test("Проверка шла сто секунд: это не отставание, и одобрение видно", () => {
  const hall = openAt(kittenBusy());
  hall.crew.advance(100);
  hall.learn(task(kittenDone("passed")));
  expect(namesOf(hall.watch("kitten", 10))).toEqual(["approve"]);
});
