import { describe, expect, test } from "vitest";
import { openCrew } from "../../../tests/fixtures/crew-in-hall.ts";
import { atStation, ownWaiting, restingWorkers } from "../../../tests/fixtures/situations.ts";
import type { CrewLooks } from "./crew-hall.ts";
import { spotBeside } from "./hall-spots.ts";

const busy = {
  tasksAtStations: [atStation("170", 1)],
  awaitingTasks: [ownWaiting("155")],
  resting: restingWorkers(1),
};

describe("Облик держится, пока гном в зале", () => {
  /** Набор с такими моделями гномов и причёсками. Случай всегда выбирает первое из равных. */
  const looksOf = (models: string[], hairdos = ["crop"]): CrewLooks => ({
    coats: ["ginger"],
    coatOrder: [],
    chance: () => 0,
    appearances: {
      models: models.map((name) => ({ name, suits: {} })),
      traits: [{ trait: "hairdo", values: hairdos, unseenWith: {} }],
      outfits: { worker: {}, judge: {}, arbiter: {} },
    },
  });
  type Hall = ReturnType<typeof openCrew>;
  const lookOf = ({ role, appearance }: ReturnType<Hall["crew"]["characters"]>[number]) =>
    `${role} ${appearance?.model} ${appearance?.values.hairdo}`;
  const looksIn = (hall: Hall) => hall.crew.characters().map(lookOf).sort();
  const everyone = {
    ...busy,
    resting: { worker: 1, judge: 1, arbiter: 1, kitten: 1 },
  };
  const many = looksOf(["boy", "girl", "elder", "sage", "jolly"], ["crop", "wave"]);

  // Scenario: scene/crew-variety / Зал перестроился, облики прежние
  test("Зал перестроился, облики прежние", () => {
    const hall = openCrew(3, everyone, 10, many);
    const before = looksIn(hall);
    const carrier = hall.gnomeAt(hall.plan.stations[1]?.benches[0]?.gnome)?.appearance;
    hall.rebuild(8, everyone);
    expect(looksIn(hall)).toEqual(before);
    expect(new Set(before).size).toBe(6);
    expect(hall.gnomeAt(hall.plan.stations[1]?.benches[0]?.gnome)?.appearance).toBe(carrier);
  });

  // Scenario: scene/crew-variety / Зал перестроился, облики прежние
  test("Зал перестроился, а места гномов другие: облик остался у того, кто занят той же задачей", () => {
    const numbers = [0.9, 0.1, 0.6, 0.3, 0.75, 0.2, 0.45];
    let next = 0;
    const chance = () => numbers[next++ % numbers.length] ?? 0;
    const [first, second] = [atStation("170", 0), atStation("171", 0)];
    const waiting = [ownWaiting("155"), ownWaiting("156")];
    const resting = { worker: 2, judge: 2, arbiter: 0, kitten: 0 };
    const looks = { ...many, chance };
    const hall = openCrew(
      3,
      { tasksAtStations: [first, second], awaitingTasks: waiting, resting },
      10,
      looks,
    );
    const everyLook = looksIn(hall);
    const workers = () =>
      hall.crew
        .cubes()
        .map(({ taskNumber, place }) => {
          const spot = place && spotBeside(place, hall.plan);
          return [taskNumber, hall.gnomeAt(spot)?.appearance] as const;
        })
        .toSorted(([one], [other]) => one.localeCompare(other));
    const before = workers();
    hall.rebuild(8, {
      tasksAtStations: [second, first],
      awaitingTasks: waiting.toReversed(),
      resting,
    });
    expect(before.map(([taskNumber]) => taskNumber)).toEqual(["155", "156", "170", "171"]);
    expect(before.every(([, appearance]) => appearance)).toBe(true);
    expect(workers()).toEqual(before);
    expect(looksIn(hall)).toEqual(everyLook);
  });

  // Scenario: scene/crew-variety / Зал перестроился, облики прежние
  test("Судья проверяет работу у того же куба: он не меняется обликом с работником", () => {
    const checkers = [{ keeper: "judge", activity: "checking" } as const];
    const checked = {
      tasksAtStations: [atStation("170", 1, { progress: "verifying", checkers })],
    };
    const hall = openCrew(3, checked, 10, many);
    const before = hall.crew.characters().map(lookOf);
    hall.rebuild(8, checked);
    expect(before).toHaveLength(2);
    expect(hall.crew.characters().map(lookOf)).toEqual(before);
  });

  // Scenario: scene/crew-variety / Зал перестроился, облики прежние
  test("Штат вырос: у прежних гномов прежний облик, а у нового свой", () => {
    const hall = openCrew(3, { resting: restingWorkers(2) }, 10, many);
    const before = looksIn(hall);
    hall.rebuild(3, { resting: restingWorkers(3) });
    expect(looksIn(hall)).toEqual(expect.arrayContaining(before));
    expect(new Set(looksIn(hall)).size).toBe(3);
  });

  // Scenario: scene/crew-variety / Зал перестроился, облики прежние
  test("Сцена сразу поставила гнома на место, пока он нёс куб: облик прежний", () => {
    const hall = openCrew(3, busy, 10, many);
    hall.learn({ ...busy, tasksAtStations: [atStation("170", 2)] });
    hall.waitUntil(() => hall.gnomeWith("170")?.action === "carryCube");
    const carrier = hall.gnomeWith("170")?.appearance;
    hall.crew.placeAtOnce();
    expect(hall.gnomeAt(hall.plan.stations[2]?.benches[0]?.gnome)?.appearance).toBe(carrier);
  });

  // Scenario: scene/crew-variety / Зал перестроился, облики прежние
  test("Человек выбрал другой набор и вернул прежний: облики выбраны заново", () => {
    const models = ["boy", "girl"];
    const first = openCrew(3, { resting: restingWorkers(1) }, 10, looksOf(models));
    const again = { ...looksOf(models), chance: () => 0.99 };
    const second = openCrew(3, { resting: restingWorkers(1) }, 10, again);
    expect(looksIn(first)).toEqual(["worker boy crop"]);
    expect(looksIn(second)).toEqual(["worker girl crop"]);
  });

  // Scenario: scene/crew-variety / Облик ушедшего гнома свободен
  test("Облик ушедшего гнома свободен, а пока он идёт к двери, занят", () => {
    const looks = looksOf(["boy", "girl"]);
    const hall = openCrew(3, { resting: restingWorkers(2) }, 10, looks);
    expect(looksIn(hall)).toEqual(["worker boy crop", "worker girl crop"]);
    hall.learn({ resting: restingWorkers(1) });
    hall.crew.advance(1);
    expect(looksIn(hall)).toEqual(["worker boy crop", "worker girl crop"]);
    hall.waitUntil(() => hall.crew.characters().length === 1);
    const [left] = looksIn(hall);
    hall.learn({ resting: restingWorkers(2) });
    hall.settle();
    const newcomers = looksIn(hall).filter((look) => look !== left);
    expect(newcomers).toEqual([
      left === "worker boy crop" ? "worker girl crop" : "worker boy crop",
    ]);
  });

  // Scenario: scene/crew-variety / Гном отнёс куб и вернулся на диван
  test("Гном отнёс куб и вернулся на диван: облик тот же", () => {
    const hall = openCrew(3, { tasksAtStations: [atStation("170", 0)] }, 10, many);
    const before = looksIn(hall);
    hall.learn({ tasksAtStations: [atStation("170", 1)] });
    hall.settle();
    expect(looksIn(hall)).toEqual(before);
    hall.learn({ resting: restingWorkers(1) });
    hall.settle();
    expect(hall.actions()).toEqual(["restSitting"]);
    expect(looksIn(hall)).toEqual(before);
  });

  // Requirement: scene/workers / Гном у задачи в работе
  test("Отдыхающий сидит на своей мебели, а вставший стоит на полу", () => {
    const resting = { worker: 3, judge: 1, arbiter: 1, kitten: 1 };
    const hall = openCrew(3, { resting });
    const seats = hall.crew.characters().map(({ role, support }) => `${role} ${support?.role}`);
    expect(seats.sort()).toEqual([
      "arbiter arbiterSeat",
      "judge armchair",
      "kitten catBed",
      "worker armchair",
      "worker sofa",
      "worker sofa",
    ]);
    hall.learn({ resting: restingWorkers(0), tasksAtStations: [atStation("170", 1)] });
    hall.crew.advance(1);
    const walking = hall.crew.characters().filter(({ action }) => action === "walk");
    expect(walking.length).toBeGreaterThan(0);
    expect(walking.filter(({ support }) => support)).toEqual([]);
  });
});
