import { describe, expect, test } from "vitest";
import {
  benchIn,
  checking,
  finished,
  judgeBusy,
  kittenBusy,
  kittenDone,
  namesOf,
  openAt,
  task,
  waiting,
} from "../../../../tests/fixtures/checks-at-cube.ts";
import { openCrew } from "../../../../tests/fixtures/crew-in-hall.ts";
import { atStation, ownWaiting, restingOnly } from "../../../../tests/fixtures/situations.ts";

const oneKitten = { resting: restingOnly({ kitten: 1 }) };

describe("Проверяющие идут к кубу", () => {
  // Scenario: scene/checkers / Пачка проверок показана один раз
  test.each([
    ["началась ещё одна проверка", kittenBusy("passed"), ["check"]],
    ["стало известно ещё об одной проверке", kittenDone("passed", "failed"), ["check", "refuse"]],
  ])("Котёнок уже ушёл, а в той же попытке %s: он приходит снова", (_case, work, expected) => {
    const hall = openCrew(3, { ...task(kittenDone("passed")), ...oneKitten });
    hall.crew.advance(1);
    expect(hall.actions()).toContain("sleep");
    hall.learn({ ...task(work), ...oneKitten });
    expect(namesOf(hall.watch("kitten", 30))).toEqual(expected);
  });

  // Scenario: scene/checkers / Котёнок и судья идут к кубу
  test("Человек вернул задачу фабрике: прошлую проверку котёнок не показывает", () => {
    const hall = openCrew(3, { awaitingTasks: [ownWaiting("170")], ...oneKitten });
    hall.learn(task(kittenBusy("failed")));
    expect(namesOf(hall.watch("kitten", 40))).toEqual(["check"]);
  });

  // Scenario: scene/checkers / Котёнок и судья идут к кубу
  test("Судья пришёл раньше куба: он ждёт и не проверяет пустое место", () => {
    const hall = openCrew(3, { resting: restingOnly({ judge: 1 }) });
    hall.learn({ tasksAtStations: [atStation("170", 1, judgeBusy())] });
    hall.waitUntil(() => hall.gnomeAt(benchIn(hall)?.guest) !== undefined);
    hall.crew.advance(0.1);
    const before = hall.ofRole("judge")[0]?.action;
    const isCubeThere = hall.cubeOf("170")?.place !== undefined;
    expect([before, isCubeThere]).toEqual(["stand", false]);
    hall.waitUntil(() => hall.cubeOf("170")?.place !== undefined);
    hall.crew.advance(0.1);
    expect(hall.ofRole("judge")).toMatchObject([{ action: "check" }]);
  });
});

describe("Проверку отменили, пока котёнок шёл", () => {
  const called = () => {
    const hall = openCrew(3, { ...task(), ...oneKitten });
    hall.learn(task({ progress: "verifying", checkers: waiting("kitten") }));
    return hall;
  };

  // Scenario: scene/checkers / Котёнок возвращается на лежанку
  test("Котёнок ещё не встал: он остаётся в цехе и снова ложится", () => {
    const hall = called();
    const [{ id } = { id: -1 }] = hall.ofRole("kitten");
    hall.learn({ ...task(), ...oneKitten });
    hall.settle();
    expect(hall.ofRole("kitten")).toMatchObject([{ id, action: "sleep" }]);
    expect(hall.gnomeAt(hall.plan.restSeats.kitten[0]?.seat)?.id).toBe(id);
  });

  // Scenario: scene/checkers / Котёнок возвращается на лежанку
  test("Котёнок ещё не вошёл в дверь: он и не войдёт", () => {
    const hall = openCrew(3, task());
    hall.learn(task({ progress: "verifying", checkers: waiting("kitten") }));
    hall.learn(task());
    expect(hall.watch("kitten", 10).map(({ action }) => action)).toEqual(["gone"]);
  });

  // Scenario: scene/task-moves / Котёнок разворачивается по дороге к лежанке
  test("Тут же начались проверки у другого куба: туда идёт тот же котёнок", () => {
    const at = (first: object, second: object) => ({
      tasksAtStations: [atStation("170", 1, first), atStation("171", 2, second)],
    });
    const hall = openCrew(3, { ...at({}, {}), ...oneKitten });
    hall.learn(at({ progress: "verifying", checkers: waiting("kitten") }, {}));
    hall.crew.advance(1);
    const [{ id } = { id: -1 }] = hall.ofRole("kitten");
    hall.learn(at({}, kittenBusy()));
    hall.waitUntil(() => hall.isNear("kitten", hall.plan.stations[2]?.benches[0]?.kitten));
    expect(hall.ofRole("kitten")).toMatchObject([{ id }]);
    hall.learn({ ...at({}, kittenDone("passed")), ...oneKitten });
    hall.crew.advance(40);
    expect(hall.ofRole("kitten")).toMatchObject([{ id, action: "sleep" }]);
  });
});

describe("Котёнок на верстаке", () => {
  // Scenario: scene/checkers / Цех открыли посреди проверки
  test("При входе котёнок стоит на верстаке, а судья на полу", () => {
    const hall = openAt({ progress: "verifying", checkers: checking("kitten", "judge") });
    expect(hall.ofRole("kitten")[0]?.support).toEqual({ role: "workbench", share: 1 });
    expect(hall.ofRole("judge")[0]?.support).toBeUndefined();
  });

  /** Какую долю высоты верстака котёнок набрал в каждом кадре прыжка. */
  function watchJump(hall: ReturnType<typeof openCrew>) {
    const shares: number[] = [];
    hall.waitUntil(() => hall.ofRole("kitten")[0]?.action === "jump");
    hall.waitUntil(() => {
      const [kitten] = hall.ofRole("kitten");
      if (kitten?.action === "jump") shares.push(kitten.support?.share ?? -1);
      return kitten?.action !== "jump";
    });
    return shares;
  }

  // Scenario: scene/checkers / Котёнок запрыгивает на верстак
  // Scenario: scene/checkers / Котёнок спрыгивает с верстака
  test("В прыжке вверх высота растёт, а в прыжке вниз убывает", () => {
    const hall = openCrew(3, { ...task(), ...oneKitten });
    hall.learn(task(kittenBusy()));
    const up = watchJump(hall);
    expect(up).toEqual(up.toSorted((first, second) => first - second));
    expect(up[0]).toBeLessThan(0.1);
    expect(up.at(-1)).toBeGreaterThan(0.9);
    hall.learn({ ...task(kittenDone("passed")), ...oneKitten });
    const down = watchJump(hall);
    expect(down).toEqual(down.toSorted((first, second) => second - first));
    expect(down[0]).toBeGreaterThan(0.9);
    expect(down.at(-1)).toBeLessThan(0.1);
  });

  // Scenario: scene/checkers / Котёнок запрыгивает на верстак
  test("В прыжке котёнок летит от пола к верстаку равномерно", () => {
    const hall = openCrew(3, { ...task(), ...oneKitten });
    hall.learn(task(kittenBusy()));
    const { kitten: floor = { x: 0, z: 0 }, benchTop = { x: 0, z: 0 } } = benchIn(hall) ?? {};
    hall.waitUntil(() => (hall.ofRole("kitten")[0]?.support?.share ?? 0) >= 0.5);
    const { position, support } = hall.ofRole("kitten")[0] ?? {};
    const share = support?.share ?? 0;
    expect(share).toBeLessThan(0.6);
    expect(position?.x).toBeCloseTo(floor.x + (benchTop.x - floor.x) * share);
    expect(position?.z).toBeCloseTo(floor.z + (benchTop.z - floor.z) * share);
  });
});

describe("Показ исхода", () => {
  // Scenario: scene/checkers / Судья отказывает
  test("Началась новая попытка: котёнок показывает отказ прошлой и проверяет дальше", () => {
    const hall = openAt(kittenBusy());
    hall.crew.advance(12);
    hall.learn(
      task({
        attempt: 1,
        progress: "verifying",
        checkers: checking("kitten"),
        finishedChecks: finished("kitten", ["failed"], 0),
      }),
    );
    expect(namesOf(hall.watch("kitten", 15))).toEqual(["refuse", "check"]);
  });

  // Scenario: scene/checkers / Проверки кончились, пока котёнок шёл
  test("Котёнок долго ждал своей проверки, а она сразу кончилась: проверка показана целиком", () => {
    const hall = openAt({ progress: "verifying", checkers: waiting("kitten") });
    hall.crew.advance(12);
    hall.learn(task(kittenDone("passed")));
    const [first] = hall.watch("kitten", 20);
    expect(first?.action).toBe("check");
    expect(first?.seconds).toBeCloseTo(10, 0);
  });
});
