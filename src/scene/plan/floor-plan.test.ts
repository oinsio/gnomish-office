import fc from "fast-check";
import { describe, expect, test } from "vitest";
import { plainArbiter } from "../../../tests/fixtures/plain-stage.ts";
import { manyStages, pipelineOf, planFor, planWith } from "../../../tests/fixtures/situations.ts";
import { type Area, type FloorPlan, WallSide } from "./floor-plan.ts";

// Scenario: scene/floor-plan / Три этапа дают три участка
test.each([
  ["по порядку конвейера, а не алфавита", ["specify", "deliver", "archive"]],
  ["тридцать этапов", manyStages(30).stages.map(({ name }) => name)],
])("Участки идут в порядке этапов: %s", (_case, names) => {
  const { stations } = planFor(pipelineOf(names), 10);
  expect(stations.map(({ name }) => name)).toEqual(names);
});

// Scenario: scene/floor-plan / Верстаки по пределу и числу этапов
test.each([
  [3, 10, 5],
  [10, 10, 2],
  [10, 3, 1],
  [9, 100, 14],
  [1, 1, 2],
  [4, 8, 3],
  [5, 8, 2],
  [5, 9, 3],
  [30, 1, 1],
  [30, 100, 5],
])("Этапов %i, предел %i: на участке верстаков %i", (stageCount, workLimit, benches) => {
  const { places, furniture } = planWith(stageCount, workLimit);
  expect(places.workbenchesPerStation).toBe(benches);
  expect(furniture.filter(({ role }) => role === "workbench")).toHaveLength(benches * stageCount);
});

// Scenario: scene/floor-plan / Места по пределу
test.each([
  [1, 1, 1, 1, 1, 3],
  [7, 1, 1, 1, 1, 9],
  [8, 1, 2, 2, 1, 10],
  [9, 2, 2, 2, 1, 11],
  [10, 2, 2, 2, 1, 12],
  [11, 2, 2, 2, 1, 12],
  [15, 2, 3, 3, 1, 12],
  [16, 2, 3, 3, 2, 12],
  [17, 3, 3, 3, 2, 12],
  [24, 3, 4, 4, 2, 12],
  [25, 3, 4, 4, 2, 12],
  [28, 3, 4, 4, 2, 12],
  [29, 3, 5, 5, 2, 12],
  [30, 3, 5, 5, 2, 12],
  [31, 3, 5, 5, 3, 12],
  [35, 3, 5, 5, 3, 12],
  [100, 3, 5, 5, 3, 12],
])(
  "Предел %i: уголков %i, судей %i, лежанок %i, арбитров %i, ожидания %i",
  (workLimit, ...counts) => {
    const [restCorners, judgeSeats, catBeds, arbiterSeats, waitingSpots] = counts;
    const { places, furniture } = planWith(2, workLimit);
    const countOf = (wanted: string) => furniture.filter(({ role }) => role === wanted).length;
    expect(places).toMatchObject({
      restCorners,
      judgeSeats,
      catBeds,
      arbiterSeats,
      waitingSpots,
    });
    expect({
      sofas: countOf("sofa"),
      armchairs: countOf("armchair"),
      catBeds: countOf("catBed"),
      arbiterSeats: countOf("arbiterSeat"),
      rugs: countOf("waitingRug"),
    }).toEqual({
      sofas: restCorners,
      armchairs: restCorners * 2 + judgeSeats,
      catBeds,
      arbiterSeats,
      rugs: 1,
    });
  },
);

const zonesOf = ({ stations, restArea, checkersArea, waitingArea }: FloorPlan): Area[] => [
  ...stations.map(({ area }) => area),
  restArea,
  checkersArea,
  waitingArea,
];

const pairsOf = <Item>(items: Item[]) =>
  items.flatMap((first, index) => items.slice(index + 1).map((second) => [first, second] as const));

/** Сколько свободного пола между двумя местами. Отрицательное число значит, что они пересеклись. */
const gapBetween = (first: Area, second: Area) =>
  Math.max(
    Math.abs(first.x - second.x) - (first.width + second.width) / 2,
    Math.abs(first.z - second.z) - (first.depth + second.depth) / 2,
  );

/** Сколько места остаётся до ближайшей стены. */
const gapToWalls = ({ hall }: FloorPlan, { x, z, width, depth }: Area) =>
  Math.min(hall.width / 2 - Math.abs(x) - width / 2, hall.depth / 2 - Math.abs(z) - depth / 2);

const wallPieces = (plan: FloorPlan, wanted: string) =>
  Object.values(plan.walls)
    .flat()
    .filter(({ role }) => role === wanted);

/** Стена толщиной метр стоит на границе зала, поэтому внутрь она выступает на полметра. */
const wallInside = 0.5;

function expectOrder(plan: FloorPlan) {
  const zones = zonesOf(plan);
  const gaps = pairsOf(zones).map(([first, second]) => gapBetween(first, second));
  // Между соседями проходит гном. Он шириной меньше метра.
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(1);
  const toWalls = zones.map((zone) => gapToWalls(plan, zone));
  expect(Math.min(...toWalls)).toBeGreaterThanOrEqual(wallInside);
  expect(wallPieces(plan, "doorway")).toHaveLength(1);
  expect(wallPieces(plan, "banner")).toHaveLength(1);
  expect(wallPieces(plan, "window").length).toBeGreaterThan(0);
  const [banner] = wallPieces(plan, "banner");
  expect(wallPieces(plan, "window")).not.toContainEqual({ ...banner, role: "window" });
  // Перед дверью свободно два метра пола на всю её ширину.
  const [door = { x: 0, z: 0 }] = wallPieces(plan, "doorway");
  const byDoor = { x: door.x + 1, z: door.z, width: 2, depth: 3 };
  expect(Math.min(...zones.map((zone) => gapBetween(zone, byDoor)))).toBeGreaterThanOrEqual(0);
}

/** Мебель стоит внутри своего места. Размеры взяты с запасом от моделей обоих наборов. */
function expectFurnitureInside(plan: FloorPlan) {
  const zones = zonesOf(plan);
  const outside = plan.furniture.filter(
    ({ x, z }) => !zones.some((zone) => gapBetween(zone, { x, z, width: 1.4, depth: 1.4 }) <= -1.4),
  );
  expect(outside).toEqual([]);
  const solid = plan.furniture.filter(({ role }) => role !== "waitingRug");
  const gaps = pairsOf(solid).map(([first, second]) =>
    gapBetween({ ...first, width: 1.4, depth: 1.4 }, { ...second, width: 1.4, depth: 1.4 }),
  );
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(0);
}

const mapSides = <Value>(read: (side: WallSide) => Value) =>
  Object.fromEntries(Object.values(WallSide).map((side) => [side, read(side)]));

describe("Зал без пересечений", () => {
  // Scenario: scene/floor-plan / Самый маленький и самый большой цех
  test.each([
    [1, 1],
    [10, 10],
    [30, 100],
    [1, 100],
    [30, 1],
  ])("Самый маленький и самый большой цех: этапов %i, предел %i", (stageCount, workLimit) => {
    const plan = planWith(stageCount, workLimit);
    expectOrder(plan);
    expectFurnitureInside(plan);
  });

  // Scenario: scene/floor-plan / Самый маленький и самый большой цех
  test("Любой цех от 1 до 30 этапов и предела от 1 до 100", () => {
    const sizes = [fc.integer({ min: 1, max: 30 }), fc.integer({ min: 1, max: 100 })] as const;
    fc.assert(
      fc.property(...sizes, (stageCount, workLimit) =>
        expectOrder(planWith(stageCount, workLimit)),
      ),
    );
  });

  test.each([
    [1, 1],
    [10, 10],
    [30, 100],
  ])("Стены закрывают зал целиком: этапов %i, предел %i", (stageCount, workLimit) => {
    const { hall, walls, floor } = planWith(stageCount, workLimit);
    const lengths = { far: hall.width, near: hall.width, left: hall.depth, right: hall.depth };
    const covered = mapSides(
      (side) => walls[side].filter(({ role }) => role !== "banner").length * 4,
    );
    expect(covered).toEqual(lengths);
    expect(floor).toHaveLength((hall.width * hall.depth) / 16);
    const corner = { x: 2 - hall.width / 2, z: 2 - hall.depth / 2 };
    expect(floor).toContainEqual({ role: "floor", ...corner, turn: 0 });
  });

  test("Стены стоят на границе зала и смотрят внутрь", () => {
    const { hall, walls } = planWith(10, 10);
    const toRight = Math.PI / 2;
    const placesOf = (side: WallSide, axis: "x" | "z") => [
      ...new Set(walls[side].map((piece) => `${piece[axis]}, ${piece.turn}`)),
    ];
    expect(placesOf("far", "z")).toEqual([`${-hall.depth / 2}, 0`]);
    expect(placesOf("near", "z")).toEqual([`${hall.depth / 2}, ${Math.PI}`]);
    expect(placesOf("left", "x")).toEqual([`${-hall.width / 2}, ${toRight}`]);
    expect(placesOf("right", "x")).toEqual([`${hall.width / 2}, ${-toRight}`]);
  });

  test("На дальней стене за вывеской и знаменем окон нет", () => {
    const { hall, walls, signPlace } = planWith(1, 1);
    expect(hall).toEqual({ width: 28, depth: 16 });
    expect(walls.far.map(({ role, x }) => [role, x])).toEqual([
      ["window", -12],
      ["wall", -8],
      ["wall", -4],
      ["wall", 0],
      ["wall", 4],
      ["wall", 8],
      ["window", 12],
      ["banner", -8],
    ]);
    // Вывеска висит в зале, перед стеной толщиной метр.
    expect(signPlace).toMatchObject({ x: 0, turn: 0 });
    expect(signPlace.z).toBeGreaterThan(-7.5);
    expect(signPlace.z).toBeLessThan(-7);
  });
});

describe("Форма цеха", () => {
  test.each([
    [10, 10],
    [30, 10],
    [9, 100],
    [1, 100],
  ])("Зал вытянут вширь, но не сильно: этапов %i, предел %i", (stageCount, workLimit) => {
    const { hall } = planWith(stageCount, workLimit);
    expect(hall.width / hall.depth).toBeGreaterThan(1);
    expect(hall.width / hall.depth).toBeLessThan(2.6);
  });

  test("Участок следующего этапа всегда рядом с прежним", () => {
    const { stations } = planWith(10, 10);
    const gaps = stations
      .slice(1)
      .map(({ area }, index) => gapBetween(area, stations[index]?.area ?? area));
    expect(gaps.map((gap) => gap.toFixed(1))).toEqual(Array(9).fill("1.2"));
  });

  test("Места ожидания помещаются в свою зону", () => {
    const { waitingArea, places } = planWith(3, 100);
    // Гному с кубом хватает двух метров в ширину и полутора в глубину.
    expect(waitingArea.width * waitingArea.depth).toBeGreaterThanOrEqual(places.waitingSpots * 3);
  });
});

describe("Один конвейер даёт один план", () => {
  // Scenario: scene/floor-plan / План после нового входа
  test("План, построенный дважды, один и тот же", () => {
    const names = fc.uniqueArray(fc.string({ minLength: 1 }), { minLength: 1, maxLength: 30 });
    fc.assert(
      fc.property(names, fc.integer({ min: 1, max: 100 }), (written, workLimit) => {
        const pipeline = pipelineOf(written);
        const again = structuredClone(pipeline);
        expect(planFor(again, workLimit)).toEqual(planFor(pipeline, workLimit));
      }),
    );
  });

  // Scenario: scene/floor-plan / План после нового входа
  test("Арбитр и контрольная точка этапа план не меняют", () => {
    const plain = manyStages(2);
    const other = {
      stages: plain.stages.map((stage) => ({
        ...stage,
        arbiter: plainArbiter(),
        hasCheckpoint: true,
      })),
    };
    expect(planFor(other, 10)).toEqual(planFor(plain, 10));
  });
});

// Scenario: scene/workshop-hall / Подписи с номерами
test.each([
  ["один верстак", 3, 3],
  ["верстаки в два ряда", 3, 10],
  ["много верстаков", 1, 100],
])("Подпись лежит на своём участке перед местами работников: %s", (_case, stages, workLimit) => {
  const { stations } = planWith(stages, workLimit);
  const rounding = 0.001;
  const isInFront = stations.map(({ area, benches, label }) => {
    const nearestWorker = Math.max(...benches.map(({ gnome }) => gnome.z));
    return (
      label.x === area.x &&
      label.z - label.depth / 2 > nearestWorker &&
      label.z + label.depth / 2 <= area.z + area.depth / 2 + rounding &&
      label.width <= area.width
    );
  });
  expect(isInFront).toEqual(stations.map(() => true));
});

// Scenario: scene/workshop-hall / Подписи с номерами
test("Подписи десяти участков не пересекаются", () => {
  const { stations } = planWith(10, 10);
  const labels = stations.map(({ label }) => label);
  const pairs = labels.flatMap((first, index) =>
    labels.slice(index + 1).map((second) => ({ first, second })),
  );
  const crossed = pairs.filter(
    ({ first, second }) =>
      Math.abs(first.x - second.x) < (first.width + second.width) / 2 &&
      Math.abs(first.z - second.z) < (first.depth + second.depth) / 2,
  );
  expect(pairs).toHaveLength(45);
  expect(crossed).toEqual([]);
});
