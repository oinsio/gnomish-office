import { describe, expect, test } from "vitest";
import {
  arbiterBusy,
  benchIn,
  checking,
  compress,
  finished,
  type Hall,
  isAtDeliver,
  judgeBusy,
  judgeDone,
  kittenBusy,
  kittenDone,
  lengthsOf,
  namesInOrder,
  namesOf,
  openAt,
  step,
  task,
  type Work,
  waiting,
} from "../../../../tests/fixtures/checks-at-cube.ts";
import { openCrew } from "../../../../tests/fixtures/crew-in-hall.ts";
import { atStation, restingOnly } from "../../../../tests/fixtures/situations.ts";

describe("Проверяющие идут к кубу", () => {
  // Scenario: scene/checkers / Котёнок и судья идут к кубу
  test("Свободных котят два: идёт ближний", () => {
    const resting = restingOnly({ kitten: 2 });
    const hall = openCrew(3, { ...task(), resting });
    const { benches: [bench] = [] } = hall.plan.stations[1] ?? {};
    const target = bench?.kitten ?? { x: 0, z: 0 };
    const [far] = hall.plan.restSeats.kitten.toSorted(
      (first, second) =>
        Math.hypot(second.approach.x - target.x, second.approach.z - target.z) -
        Math.hypot(first.approach.x - target.x, first.approach.z - target.z),
    );
    hall.learn({ ...task(kittenBusy()), resting: restingOnly({ kitten: 1 }) });
    hall.crew.advance(1 / 60);
    expect(hall.gnomeAt(far?.seat)?.action).toBe("sleep");
    expect(hall.ofRole("kitten").map(({ action }) => action)).toContain("walk");
  });
});

describe("Котёнок на верстаке", () => {
  // Scenario: scene/checkers / Котёнок запрыгивает на верстак
  test("Проверки отменены, пока котёнок летит: он приземляется и сразу спрыгивает", () => {
    const hall = openCrew(3, { ...task(), resting: restingOnly({ kitten: 1 }) });
    hall.learn(task({ progress: "verifying", checkers: waiting("kitten") }));
    hall.waitUntil(() => hall.ofRole("kitten")[0]?.action === "jump");
    hall.learn({ ...task(), resting: restingOnly({ kitten: 1 }) });
    const shown = hall.watch("kitten", 20);
    expect(namesOf(shown)).toEqual([]);
    expect(namesInOrder(shown).filter((action) => action !== "stand")).toEqual([
      "jump",
      "walk",
      "sleep",
    ]);
  });

  // Scenario: scene/checkers / Котёнок спрыгивает с верстака
  test("Котёнок снова нужен, пока он спрыгивает: он приземляется и запрыгивает снова", () => {
    const hall = openAt(kittenBusy());
    const [{ id } = { id: -1 }] = hall.ofRole("kitten");
    hall.crew.advance(11);
    hall.learn(task(kittenDone("passed")));
    hall.waitUntil(() => hall.ofRole("kitten")[0]?.action === "jump");
    const again = {
      ...kittenBusy(),
      attempt: 1,
      finishedChecks: finished("kitten", ["passed"]),
    };
    hall.learn(task(again));
    hall.waitUntil(() => hall.gnomeAt(benchIn(hall)?.kitten) !== undefined);
    hall.waitUntil(() => hall.ofRole("kitten")[0]?.action === "check", 3);
    expect(hall.gnomeAt(benchIn(hall)?.benchTop)?.id).toBe(id);
    expect(hall.ofRole("kitten")).toHaveLength(1);
  });

  // Scenario: scene/checkers / Котёнок и судья идут к кубу
  test("Проверки отменены, пока котёнок шёл: он сразу возвращается", () => {
    const hall = openCrew(3, { ...task(), resting: restingOnly({ kitten: 1 }) });
    hall.learn(task({ progress: "verifying", checkers: waiting("kitten") }));
    hall.crew.advance(0.5);
    hall.learn({ ...task(), resting: restingOnly({ kitten: 1 }) });
    expect(namesInOrder(hall.watch("kitten", 20))).toEqual(["walk", "sleep"]);
    expect(hall.ofRole("kitten")).toHaveLength(1);
  });
});

describe("Показ проверок пачкой", () => {
  // Scenario: scene/checkers / Проверки кончились, пока котёнок шёл
  test.each([
    [9, "check 10.0"],
    [11, "check 11.0"],
  ])("Пачка шла %i секунд при котёнке у куба", (seconds, expected) => {
    const hall = openAt(kittenBusy());
    const before = hall.watch("kitten", seconds);
    hall.learn(task(kittenDone("passed")));
    const [last, ...after] = hall.watch("kitten", 5);
    const checked = (before[0]?.seconds ?? 0) + (last?.action === "check" ? last.seconds : 0);
    expect(`check ${checked.toFixed(1)}`).toBe(expected);
    expect(namesOf([last ?? { action: "" }, ...after])).toContain("approve");
  });

  // Scenario: scene/checkers / Проверки кончились, пока котёнок шёл
  test("О проверках узнали только по их концу: котёнок всё равно приходит и показывает их", () => {
    const hall = openCrew(3, { ...task(), resting: restingOnly({ kitten: 1 }) });
    hall.learn({ ...task(kittenDone("passed", "passed")), resting: restingOnly({ kitten: 1 }) });
    expect(lengthsOf(hall.watch("kitten", 30))).toEqual(["check 10.0", "approve 1.6"]);
    expect(hall.ofRole("kitten")).toMatchObject([{ action: "sleep" }]);
  });

  // Scenario: scene/checkers / Пачка проверок показана один раз
  test("Сначала не прошла советующая проверка, потом прошла другая: котёнок один раз одобряет", () => {
    const hall = openAt(kittenBusy());
    const shown = [
      ...step(hall, kittenBusy("failed"), 12),
      ...step(hall, kittenDone("failed", "passed"), 5),
    ];
    expect(compress(namesOf(shown))).toEqual(["check", "approve"]);
  });

  // Scenario: scene/checkers / Пачка проверок показана один раз
  test("Две задачи проверяет один котёнок: он показывает пачку у одного куба, потом у другого", () => {
    const tasks = (first: Work, second: Work) => ({
      tasksAtStations: [atStation("170", 1, first), atStation("171", 2, second)],
    });
    const hall = openCrew(3, tasks(kittenBusy(), {}));
    const [{ id } = { id: -1 }] = hall.ofRole("kitten");
    hall.learn({
      ...tasks(kittenDone("passed"), {}),
      resting: restingOnly({ kitten: 1 }),
    });
    expect(namesOf(hall.watch("kitten", 13))).toEqual(["check", "approve"]);
    hall.learn({
      ...tasks(kittenDone("passed"), kittenDone("failed")),
      resting: restingOnly({ kitten: 1 }),
    });
    expect(namesOf(hall.watch("kitten", 30))).toEqual(["check", "refuse"]);
    expect(hall.ofRole("kitten")).toMatchObject([{ id }]);
  });

  // Scenario: scene/checkers / Долгая проверка показана всё время, пока идёт
  test("Между своими проверками котёнок продолжает проверять и от куба не уходит", () => {
    const hall = openAt(kittenBusy());
    hall.learn(
      task({
        progress: "verifying",
        checkers: waiting("kitten"),
        finishedChecks: finished("kitten", ["failed"]),
      }),
    );
    expect(namesInOrder(hall.watch("kitten", 20))).toEqual(["check"]);
  });
});

describe("Одобрение посреди пачки", () => {
  // Scenario: scene/checkers / Судья одобряет после каждой долгой оценки
  test("Последняя проверка уже одобрена посреди пачки: второго одобрения нет", () => {
    const hall = openAt(judgeBusy());
    hall.crew.advance(12);
    expect(namesOf(step(hall, judgeBusy("passed"), 5, "judge"))).toEqual(["approve", "check"]);
    expect(namesOf(step(hall, judgeDone("passed"), 5, "judge"))).toEqual([]);
  });

  // Scenario: scene/checkers / Судья одобряет после каждой долгой оценки
  test("Следующая проверка не прошла во время одобрения: судья доигрывает и отказывает", () => {
    const hall = openAt(judgeBusy());
    hall.crew.advance(12);
    const shown = [
      ...step(hall, judgeBusy("passed"), 0.5, "judge"),
      ...step(hall, judgeDone("passed", "failed"), 5, "judge"),
    ];
    expect(compress(namesOf(shown))).toEqual(["approve", "refuse"]);
  });

  // Scenario: scene/checkers / Быстрые проверки склеены в одно одобрение
  test("Первая проверка прошла через 2 секунды: на 9,9 секунде одобрения нет, на десятой есть", () => {
    const hall = openAt(kittenBusy());
    hall.crew.advance(2);
    hall.learn(task(kittenBusy("passed")));
    hall.crew.advance(7.9);
    expect(hall.ofRole("kitten")).toMatchObject([{ action: "check" }]);
    hall.crew.advance(0.15);
    expect(hall.ofRole("kitten")).toMatchObject([{ action: "approve" }]);
  });

  // Scenario: scene/checkers / Быстрые проверки склеены в одно одобрение
  test("Десять проверок по 2 секунды подряд: одобрений два", () => {
    const hall = openAt(kittenBusy());
    const passed = (count: number) => Array.from({ length: count }, () => "passed" as const);
    const shown = [
      ...hall.watch("kitten", 2),
      ...Array.from({ length: 9 }, (_, index) =>
        step(hall, kittenBusy(...passed(index + 1)), 2),
      ).flat(),
      ...step(hall, kittenDone(...passed(10)), 5),
    ];
    expect(compress(namesOf(shown))).toEqual(["check", "approve", "check", "approve"]);
  });

  // Scenario: scene/checkers / Короткая проверка после долгой получает своё одобрение
  test("Последняя проверка закончилась, пока шло предыдущее одобрение: одобрения идут подряд", () => {
    const hall = openAt(kittenBusy());
    hall.crew.advance(12);
    const second = step(hall, kittenBusy("passed"), 1);
    const third = step(hall, kittenDone("passed", "passed"), 5);
    expect(namesOf([...second, ...third])).toEqual(["approve", "approve"]);
    expect((third[0]?.seconds ?? 0) + 1).toBeCloseTo(3.2, 1);
  });

  // Scenario: scene/checkers / Короткая проверка после долгой получает своё одобрение
  test("Последняя проверка не прошла через 2 секунды после одобрения: котёнок отказывает сразу", () => {
    const hall = openAt(kittenBusy());
    hall.crew.advance(12);
    hall.learn(task(kittenBusy("passed")));
    hall.crew.advance(3.6);
    expect(lengthsOf(step(hall, kittenDone("passed", "failed"), 5))).toEqual(["refuse 1.6"]);
  });
});

describe("Арбитр у куба", () => {
  // Scenario: scene/checkers / Итог арбитра
  test("Арбитр решил, и начались проверки: судья встаёт на место гостя после арбитра", () => {
    const hall = openAt(arbiterBusy);
    hall.learn({
      ...task({ ...judgeBusy(), verdicts: ["decided"] }),
      resting: restingOnly({ arbiter: 1 }),
    });
    const guests: string[] = [];
    hall.waitUntil(() => {
      const guest = hall.gnomeAt(benchIn(hall)?.guest);
      if (guest) guests.push(guest.role);
      return guest?.role === "judge" && guest.action === "check";
    }, 60);
    expect(compress(guests)).toEqual(["arbiter", "judge"]);
  });
});

describe("Сцена доигрывает показ", () => {
  // Scenario: scene/checkers / Задача перешла дальше во время показа
  test("Задача пропала из цеха во время показа: котёнок доигрывает, потом гном выносит куб", () => {
    const hall = openAt(kittenBusy());
    hall.learn({ resting: restingOnly({ kitten: 1 }) });
    hall.crew.advance(9.8);
    expect(hall.cubeOf("170")?.place).toMatchObject({ stationIndex: 1 });
    hall.waitUntil(() => hall.crew.cubes().length === 0);
    expect(hall.ofRole("worker").every(({ position }) => position.x < 0)).toBe(true);
  });

  // Scenario: scene/checkers / Задача перешла дальше во время показа
  test("На новом участке сразу начались проверки: котёнок ждёт, пока принесут куб", () => {
    const hall = openAt(kittenBusy());
    hall.learn({ tasksAtStations: [atStation("170", 2, kittenBusy())] });
    const next = hall.plan.stations[2]?.benches[0];
    hall.waitUntil(() => hall.gnomeAt(next?.benchTop)?.action === "check", 60);
    expect(isAtDeliver(hall)).toBe(true);
  });
});

describe("Проверяющие на местах при входе", () => {
  const inTheMiddle = {
    ...task({ progress: "verifying", checkers: [...checking("kitten"), ...waiting("judge")] }),
    resting: restingOnly({ kitten: 1, judge: 1 }),
  };

  function expectAllInPlace(hall: Hall) {
    const bench = benchIn(hall);
    expect(hall.gnomeAt(bench?.benchTop)).toMatchObject({ role: "kitten", action: "check" });
    expect(hall.gnomeAt(bench?.guest)).toMatchObject({ role: "judge", action: "stand" });
    const { kitten, judge } = hall.plan.restSeats;
    expect(hall.gnomeAt(kitten[0]?.seat)).toMatchObject({ role: "kitten", action: "sleep" });
    expect(hall.gnomeAt(judge[0]?.seat)).toMatchObject({ role: "judge", action: "restSitting" });
    expect(hall.crew.characters()).toHaveLength(5);
  }

  // Scenario: scene/checkers / Цех открыли посреди проверки
  test("Зал перестроился посреди проверки: все сразу на местах", () => {
    const hall = openCrew(5, inTheMiddle);
    hall.rebuild(3, inTheMiddle);
    expectAllInPlace(hall);
  });

  // Scenario: scene/checkers / Никто не занят
  test.each([
    [1, 1, 1],
    [8, 2, 1],
    [100, 5, 3],
  ])("Предел %i: мест отдыха столько же, сколько штат", (workLimit, checkers, arbiters) => {
    const { restSeats } = openCrew(3, {}, workLimit).plan;
    expect([restSeats.kitten.length, restSeats.judge.length]).toEqual([checkers, checkers]);
    expect(restSeats.arbiter).toHaveLength(arbiters);
  });
});
