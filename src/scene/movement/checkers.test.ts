import { describe, expect, test } from "vitest";
import {
  arbiterBusy,
  arbiterDone,
  benchIn,
  checking,
  compress,
  type Hall,
  isAtDeliver,
  judgeBusy,
  judgeDone,
  kittenBusy,
  kittenDone,
  lengthsOf,
  movedOn,
  namesInOrder,
  namesOf,
  openAt,
  openLate,
  showsOf,
  step,
  task,
  waiting,
} from "../../../tests/fixtures/checks-at-cube.ts";
import { openCrew } from "../../../tests/fixtures/crew-in-hall.ts";
import { atStation, restingOnly } from "../../../tests/fixtures/situations.ts";

describe("Проверяющие идут к кубу", () => {
  // Scenario: scene/checkers / Котёнок и судья идут к кубу
  test("Котёнок и судья идут к кубу", () => {
    const hall = openCrew(3, { ...task(), resting: restingOnly({ kitten: 1, judge: 1 }) });
    hall.learn(
      task({ progress: "verifying", checkers: [...checking("kitten"), ...waiting("judge")] }),
    );
    hall.crew.advance(1 / 60);
    expect(hall.ofRole("kitten")).toMatchObject([{ action: "walk" }]);
    expect(hall.ofRole("judge")).toMatchObject([{ action: "walk" }]);
    expect(hall.ofRole("worker")).toMatchObject([{ action: "stand" }]);
    hall.waitUntil(() => hall.isNear("kitten", benchIn(hall)?.kitten));
    hall.waitUntil(() => hall.gnomeAt(benchIn(hall)?.guest)?.role === "judge");
    expect(hall.ofRole("judge")).toMatchObject([{ action: "stand" }]);
  });

  // Scenario: scene/checkers / Этапу нужен только котёнок
  test("Этапу нужен только котёнок", () => {
    const hall = openCrew(3, { ...task(), resting: restingOnly({ kitten: 1, judge: 1 }) });
    hall.learn({ ...task(kittenBusy()), resting: restingOnly({ judge: 1 }) });
    hall.waitUntil(() => hall.isNear("kitten", benchIn(hall)?.kitten));
    expect(hall.gnomeAt(hall.plan.restSeats.judge[0]?.seat)?.action).toBe("restSitting");
  });

  // Scenario: scene/checkers / Куб стоит на полу
  test("Куб стоит на полу", () => {
    const old = atStation("170", 0);
    const resting = restingOnly({ kitten: 1 });
    const hall = openCrew(2, { tasksAtStations: [old, atStation("171", 0)], resting }, 1);
    hall.learn({ tasksAtStations: [old, atStation("171", 0, kittenBusy())] });
    const played = namesInOrder(hall.watch("kitten", 20));
    expect(played).toEqual(["walk", "check"]);
    const place = hall.plan.stations[0]?.floorSeats[0]?.kitten;
    expect(hall.gnomeAt(place)).toMatchObject({ role: "kitten", support: undefined });
  });
});

describe("Котёнок на верстаке", () => {
  // Scenario: scene/checkers / Котёнок запрыгивает на верстак
  test("Котёнок запрыгивает на верстак", () => {
    const hall = openCrew(3, { ...task(), resting: restingOnly({ kitten: 1 }) });
    hall.learn(task(kittenBusy()));
    const shown = hall.watch("kitten", 20);
    expect(namesInOrder(shown)).toEqual(["walk", "jump", "check"]);
    expect(shown[1]?.seconds).toBeLessThanOrEqual(1);
    const { cube = { x: 0, z: 0 }, benchTop } = benchIn(hall) ?? {};
    const kitten = hall.gnomeAt(benchTop);
    expect(kitten).toMatchObject({ role: "kitten", support: { role: "workbench", share: 1 } });
    const { position = { x: 0, z: 0 }, turn = 0 } = kitten ?? {};
    expect(Math.sin(turn)).toBeCloseTo(Math.sign(cube.x - position.x));
  });

  // Scenario: scene/checkers / Котёнок спрыгивает с верстака
  test("Котёнок спрыгивает с верстака", () => {
    const hall = openAt(kittenBusy());
    hall.crew.advance(11);
    hall.learn({ ...task(kittenDone("passed")), resting: restingOnly({ kitten: 1 }) });
    const seen: unknown[] = [];
    hall.waitUntil(() => {
      const isBeside = hall.gnomeAt(benchIn(hall)?.kitten)?.role === "kitten";
      if (isBeside) seen.push(hall.ofRole("kitten")[0]?.support);
      return isBeside;
    });
    expect(seen).toEqual([undefined]);
    expect(namesInOrder(hall.watch("kitten", 20))).toEqual(["walk", "sleep"]);
  });
});

describe("Показ проверок пачкой", () => {
  // Scenario: scene/checkers / Проверки кончились, пока котёнок шёл
  test("Проверки кончились, пока котёнок шёл", () => {
    const hall = openCrew(3, { ...task(), resting: restingOnly({ kitten: 1 }) });
    hall.learn(task(kittenBusy()));
    hall.crew.advance(0.5);
    hall.learn({ ...task(kittenDone("failed", "passed")), resting: restingOnly({ kitten: 1 }) });
    const shown = hall.watch("kitten", 30);
    expect(namesInOrder(shown)).toEqual([
      "walk",
      "jump",
      "check",
      "approve",
      "jump",
      "walk",
      "sleep",
    ]);
    expect(lengthsOf(shown)).toEqual(["check 10.0", "approve 1.6"]);
  });

  // Scenario: scene/checkers / Пачка проверок показана один раз
  test("Пачка проверок показана один раз", () => {
    const hall = openAt(kittenBusy());
    const shown = [
      ...hall.watch("kitten", 2),
      ...step(hall, kittenBusy("passed"), 2),
      ...step(hall, kittenBusy("passed", "passed"), 2),
      ...step(hall, kittenDone("passed", "passed", "passed"), 15),
    ];
    expect(compress(namesOf(shown))).toEqual(["check", "approve"]);
  });

  // Scenario: scene/checkers / Долгая проверка показана всё время, пока идёт
  test("Долгая проверка показана всё время, пока идёт", () => {
    const hall = openAt(judgeBusy());
    expect(namesInOrder(hall.watch("judge", 40))).toEqual(["check"]);
  });
});

describe("Показ исхода", () => {
  // Scenario: scene/checkers / Котёнок проверяет и одобряет
  test("Котёнок проверяет и одобряет", () => {
    const hall = openAt(kittenBusy());
    hall.crew.advance(12);
    expect(lengthsOf(step(hall, kittenDone("passed"), 5))).toEqual(["approve 1.6"]);
  });

  // Scenario: scene/checkers / Судья отказывает
  test.each(["failed", "cannotVerify"] as const)("Судья отказывает: исход %s", (outcome) => {
    const hall = openAt(judgeBusy());
    hall.crew.advance(12);
    expect(lengthsOf(step(hall, judgeDone(outcome), 5, "judge"))).toEqual(["refuse 1.6"]);
  });

  // Scenario: scene/checkers / Исход неизвестен
  test("Исход неизвестен", () => {
    const hall = openAt(kittenBusy());
    expect(lengthsOf(step(hall, kittenDone("unknown", "unknown"), 15))).toEqual(["check 10.0"]);
  });

  // Scenario: scene/checkers / Котёнок отказал, и судья уходит молча
  test("Котёнок отказал, и судья уходит молча", () => {
    const hall = openAt({
      progress: "verifying",
      checkers: [...checking("kitten"), ...waiting("judge")],
    });
    hall.crew.advance(12);
    hall.learn(task(kittenDone("failed")));
    const actions = { kitten: new Set<string>(), judge: new Set<string>() };
    hall.waitUntil(() => {
      hall.ofRole("kitten").forEach(({ action }) => void actions.kitten.add(action));
      hall.ofRole("judge").forEach(({ action }) => void actions.judge.add(action));
      return hall.ofRole("kitten").length + hall.ofRole("judge").length === 0;
    });
    expect(actions.kitten).toContain("refuse");
    expect(actions.judge).not.toContain("approve");
    expect(actions.judge).not.toContain("refuse");
  });
});

describe("Одобрение посреди пачки", () => {
  // Scenario: scene/checkers / Судья одобряет после каждой долгой оценки
  test("Судья одобряет после каждой долгой оценки", () => {
    const hall = openAt(judgeBusy());
    const shown = [
      ...hall.watch("judge", 18),
      ...step(hall, judgeBusy("passed"), 18, "judge"),
      ...step(hall, judgeDone("passed", "passed"), 5, "judge"),
    ];
    expect(compress(namesOf(shown))).toEqual(["check", "approve", "check", "approve"]);
  });

  // Scenario: scene/checkers / Быстрые проверки склеены в одно одобрение
  test("Быстрые проверки склеены в одно одобрение", () => {
    const hall = openAt(kittenBusy());
    hall.crew.advance(2);
    hall.learn(task(kittenBusy("passed")));
    hall.crew.advance(2);
    const shown = step(hall, kittenBusy("passed", "passed"), 20);
    expect(lengthsOf(shown)).toEqual(["check 6.0", "approve 1.6", "check 12.4"]);
    expect(namesOf(step(hall, kittenDone("passed", "passed", "passed"), 5))).toEqual(["approve"]);
  });

  // Scenario: scene/checkers / Короткая проверка после долгой получает своё одобрение
  test("Короткая проверка после долгой получает своё одобрение", () => {
    const hall = openAt(kittenBusy());
    const first = [...hall.watch("kitten", 2), ...step(hall, kittenBusy("passed"), 28)];
    const second = step(hall, kittenBusy("passed", "passed"), 2);
    const third = step(hall, kittenDone("passed", "passed", "passed"), 5);
    expect(compress(namesOf(first))).toEqual(["check", "approve", "check"]);
    expect(showsOf(first).at(-1)?.seconds).toBeGreaterThan(10);
    expect(lengthsOf(second)).toEqual(["approve 1.6", "check 0.4"]);
    expect(lengthsOf(third)).toEqual(["approve 1.6"]);
  });
});

describe("Проверяющие уходят от куба", () => {
  // Scenario: scene/checkers / Котёнок возвращается на лежанку
  test("Котёнок возвращается на лежанку", () => {
    const hall = openAt(kittenBusy());
    const [{ id } = { id: -1 }] = hall.ofRole("kitten");
    hall.learn({ ...task(kittenDone("passed")), resting: restingOnly({ kitten: 1 }) });
    hall.waitUntil(() => hall.ofRole("kitten")[0]?.action === "sleep", 60);
    expect(hall.ofRole("kitten")).toMatchObject([{ id, support: { role: "catBed", share: 1 } }]);
    expect(hall.gnomeAt(hall.plan.restSeats.kitten[0]?.seat)?.id).toBe(id);
  });

  // Scenario: scene/checkers / Гном вернулся к работе
  test("Гном вернулся к работе", () => {
    const hall = openAt({ progress: "verifying", checkers: checking("kitten", "judge") });
    hall.learn(task());
    hall.crew.advance(1 / 60);
    expect(hall.ofRole("worker")).toMatchObject([{ action: "workAtBench" }]);
    hall.waitUntil(() => hall.ofRole("kitten").length + hall.ofRole("judge").length === 0, 60);
    expect(hall.crew.characters()).toHaveLength(1);
  });
});

describe("Арбитр у куба", () => {
  // Scenario: scene/checkers / Арбитр выбирает и решает
  test("Арбитр выбирает и решает", () => {
    const hall = openCrew(3, { ...task(), resting: restingOnly({ arbiter: 1 }) });
    hall.learn(task(arbiterBusy));
    expect(namesInOrder(hall.watch("arbiter", 20))).toEqual(["walk", "choose"]);
    expect(hall.gnomeAt(benchIn(hall)?.guest)?.role).toBe("arbiter");
    expect(hall.ofRole("worker")).toMatchObject([{ action: "stand" }]);
  });

  // Scenario: scene/checkers / Итог арбитра
  test.each([
    ["decided", "approve 3.0"],
    ["cannotDecide", "refuse 3.0"],
    ["cannotConsult", "refuse 3.0"],
  ] as const)("Итог арбитра: %s", (verdict, expected) => {
    const hall = openAt(arbiterBusy);
    hall.crew.advance(12);
    hall.learn(task(arbiterDone(verdict)));
    const shown = hall.watch("arbiter", 20);
    expect(lengthsOf(shown)).toEqual([expected]);
    expect(namesInOrder(shown).slice(1)).toEqual(["walk", "gone"]);
  });

  // Scenario: scene/checkers / Об арбитре узнали только по итогу
  test.each([
    ["decided", "approve 3.0"],
    ["cannotConsult", "refuse 3.0"],
  ] as const)("Об арбитре узнали только по итогу: %s", (verdict, expected) => {
    const hall = openCrew(3, { ...task(), resting: restingOnly({ arbiter: 1 }) });
    hall.learn({ ...task(arbiterDone(verdict)), resting: restingOnly({ arbiter: 1 }) });
    hall.waitUntil(() => hall.gnomeAt(benchIn(hall)?.guest) !== undefined);
    expect(lengthsOf(hall.watch("arbiter", 30))).toEqual(["choose 10.0", expected]);
  });
});

describe("Сцена доигрывает показ", () => {
  // Scenario: scene/checkers / Задача перешла дальше во время показа
  test("Задача перешла дальше во время показа", () => {
    const hall = openAt(kittenBusy());
    hall.crew.advance(2);
    hall.learn({ ...movedOn, resting: restingOnly({ kitten: 1 }) });
    hall.crew.advance(7.8);
    expect(hall.ofRole("kitten")).toMatchObject([{ action: "check" }]);
    expect(hall.cubeOf("170")?.place).toMatchObject({ stationIndex: 1 });
    hall.waitUntil(() => hall.gnomeWith("170")?.role === "worker", 3);
    hall.settle();
    expect(isAtDeliver(hall)).toBe(true);
  });

  // Scenario: scene/checkers / Показ отстал больше чем на 90 секунд
  test("Показ отстал больше чем на 90 секунд", () => {
    const hall = openLate();
    hall.crew.advance(89);
    expect(hall.cubeOf("170")?.place).toMatchObject({ stationIndex: 1 });
    expect(hall.gnomeAt(benchIn(hall)?.benchTop)?.role).toBe("kitten");
    hall.crew.advance(1.5);
    expect(isAtDeliver(hall)).toBe(true);
    expect(hall.ofRole("worker")).toMatchObject([{ action: "workAtBench" }]);
    expect(hall.gnomeAt(hall.plan.restSeats.kitten[0]?.seat)?.action).toBe("sleep");
  });

  // Scenario: scene/checkers / Страницу снова открыли посреди проверки
  test("Страницу снова открыли посреди проверки", () => {
    const hall = openAt(kittenBusy());
    hall.learn({ ...movedOn, resting: restingOnly({ kitten: 1 }) });
    hall.crew.placeAtOnce();
    expect(isAtDeliver(hall)).toBe(true);
    expect(hall.gnomeAt(hall.plan.restSeats.kitten[0]?.seat)?.action).toBe("sleep");
    expect(hall.ofRole("kitten")).toHaveLength(1);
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
  test("Цех открыли посреди проверки", () => {
    expectAllInPlace(openCrew(3, inTheMiddle));
  });

  // Scenario: scene/checkers / Проверка закончилась до входа
  test("Проверка закончилась до входа", () => {
    const hall = openCrew(3, {
      ...task(kittenDone("passed")),
      resting: restingOnly({ kitten: 1 }),
    });
    expect(namesInOrder(hall.watch("kitten", 20))).toEqual(["sleep"]);
    const inBatch = openAt(kittenBusy("passed"));
    expect(namesInOrder(inBatch.watch("kitten", 20))).toEqual(["check"]);
  });

  // Scenario: scene/checkers / Никто не занят
  test("Никто не занят", () => {
    const hall = openCrew(3, { resting: restingOnly({ kitten: 2, judge: 2, arbiter: 1 }) });
    const { kitten, judge, arbiter } = hall.plan.restSeats;
    const shownAt = (seats: typeof kitten) =>
      seats.map(({ seat }) => `${hall.gnomeAt(seat)?.role} ${hall.gnomeAt(seat)?.action}`);
    expect(shownAt(kitten)).toEqual(["kitten sleep", "kitten sleep"]);
    expect(shownAt(judge)).toEqual(["judge restSitting", "judge restSitting"]);
    expect(shownAt(arbiter)).toEqual(["arbiter restSitting"]);
    expect(hall.crew.characters()).toHaveLength(5);
  });
});
