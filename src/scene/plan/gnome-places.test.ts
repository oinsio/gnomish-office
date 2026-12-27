import fc from "fast-check";
import { expect, test } from "vitest";
import { pipelineOf, planFor, planWith } from "../../../tests/fixtures/situations.ts";
import { type Area, buildFloorPlan, type FloorPlan, type Point } from "./floor-plan.ts";
import { pilePlace } from "./gnome-places.ts";

const distance = (first: Point, second: Point) =>
  Math.hypot(first.x - second.x, first.z - second.z);
const pairsOf = <Item>(items: Item[]) =>
  items.flatMap((first, index) => items.slice(index + 1).map((second) => [first, second] as const));

/** Первые десять стопок. Дальше они стоят так же, вдоль той же стены. */
const pilesOf = (plan: FloorPlan) =>
  Array.from({ length: 10 }, (_, index) => pilePlace(plan.piles, index));

const seatsOf = (plan: FloorPlan) => Object.values(plan.restSeats).flat();

/** Все места, на которых может остановиться персонаж. */
const gnomePlacesOf = (plan: FloorPlan) => [
  ...plan.stations.flatMap(({ benches, floorSeats }) => [
    ...[...benches, ...floorSeats].flatMap(({ gnome, kitten, guest }) => [gnome, kitten, guest]),
  ]),
  ...seatsOf(plan).map(({ approach }) => approach),
  ...plan.waitingSpots.map(({ gnome }) => gnome),
  ...pilesOf(plan).map(({ gnomes }) => gnomes[0]),
  plan.door.entry,
  plan.door.exit,
];
/** Все места, на которых может стоять куб, кроме верстаков. */
const cubePlacesOf = (plan: FloorPlan) => [
  ...plan.stations.flatMap(({ floorSeats }) => floorSeats.map(({ cube }) => cube)),
  ...plan.waitingSpots.map(({ cube }) => cube),
  ...pilesOf(plan).map(({ cube }) => cube),
];

const distanceTo = (area: Area, { x, z }: Point) =>
  Math.hypot(
    Math.max(Math.abs(x - area.x) - area.width / 2, 0),
    Math.max(Math.abs(z - area.z) - area.depth / 2, 0),
  );
const freeAround = ({ occupied }: FloorPlan, point: Point) =>
  Math.min(...occupied.map((area) => distanceTo(area, point)));

const step = 0.2;
/** Половина прохода шириной 0,8 метра. */
const halfPassage = 0.4;

/** Точка сетки одним числом. Зал не бывает шире тысячи шагов. */
const keyOf = (column: number, row: number) => column * 1000 + row;

const range = (from: number, to: number) =>
  Array.from(
    { length: Math.floor(to / step) - Math.ceil(from / step) + 1 },
    (_, index) => Math.ceil(from / step) + index,
  );

/** Точки пола через 0,2 метра, которые ближе 0,4 метра к предмету или стене. */
function closedPoints({ occupied }: FloorPlan): Set<number> {
  const points = occupied.flatMap((area) => {
    const reach = { x: area.width / 2 + halfPassage, z: area.depth / 2 + halfPassage };
    return range(area.x - reach.x, area.x + reach.x).flatMap((column) =>
      range(area.z - reach.z, area.z + reach.z)
        .filter((row) => distanceTo(area, { x: column * step, z: row * step }) < halfPassage)
        .map((row) => keyOf(column, row)),
    );
  });
  return new Set(points);
}

/** Точки пола, в которые от двери ведёт проход шириной не меньше 0,8 метра. */
function reachFromDoor(plan: FloorPlan): Set<number> {
  const { hall, door } = plan;
  const closed = closedPoints(plan);
  const isInside = (column: number, row: number) =>
    Math.abs(row * step) < hall.depth / 2 &&
    column * step < hall.width / 2 &&
    column * step > door.entry.x - 1;
  const waiting = [[Math.round(door.entry.x / step), Math.round(door.entry.z / step)]];
  const reached = new Set<number>();
  while (waiting.length > 0) {
    const [column = 0, row = 0] = waiting.pop() ?? [];
    const key = keyOf(column, row);
    if (reached.has(key) || closed.has(key) || !isInside(column, row)) continue;
    reached.add(key);
    waiting.push([column + 1, row], [column - 1, row], [column, row + 1], [column, row - 1]);
  }
  return reached;
}

function isReached(reached: Set<number>, { x, z }: Point): boolean {
  const near = [Math.floor, Math.ceil];
  return near.some((byX) => near.some((byZ) => reached.has(keyOf(byX(x / step), byZ(z / step)))));
}

function expectPassages(plan: FloorPlan) {
  const places = gnomePlacesOf(plan);
  const reached = reachFromDoor(plan);
  expect(places.filter((place) => !isReached(reached, place))).toEqual([]);
  expect(cubePlacesOf(plan).filter((place) => freeAround(plan, place) < 0.25)).toEqual([]);
  // Гномы на соседних местах не касаются друг друга.
  const gaps = pairsOf(places).map(([first, second]) => distance(first, second));
  // Пар в большом цехе так много, что функция не принимает их отдельными аргументами.
  expect(gaps.reduce((least, gap) => Math.min(least, gap))).toBeGreaterThanOrEqual(0.6);
  const all = [...places, ...cubePlacesOf(plan), ...seatsOf(plan).map(({ seat }) => seat)];
  expect(new Set(all.map(({ x, z }) => `${x.toFixed(2)}, ${z.toFixed(2)}`)).size).toBe(all.length);
}

// Scenario: scene/floor-plan / Проход к каждому месту в любом зале
test.each([
  [1, 1],
  [10, 10],
  [30, 100],
  [1, 100],
  [30, 1],
])("Проход к каждому месту: этапов %i, предел %i", (stageCount, workLimit) => {
  expectPassages(planWith(stageCount, workLimit));
});

// Scenario: scene/floor-plan / Проход к каждому месту в любом зале
test("Проход к каждому месту в любом зале", () => {
  const sizes = [fc.integer({ min: 1, max: 30 }), fc.integer({ min: 1, max: 100 })] as const;
  fc.assert(
    fc.property(...sizes, (stageCount, workLimit) =>
      expectPassages(planWith(stageCount, workLimit)),
    ),
    { numRuns: 10 },
  );
});

// Scenario: scene/floor-plan / Проход к каждому месту в любом зале
test.each([
  [1, 3],
  [100, 12],
])("Предел %i: у каждого из %i мест ожидания есть место гнома", (workLimit, count) => {
  const { waitingSpots, waitingArea } = planWith(3, workLimit);
  expect(waitingSpots).toHaveLength(count);
  const outside = waitingSpots
    .flatMap(({ cube, gnome }) => [cube, gnome])
    .filter((place) => distanceTo(waitingArea, place) > 0);
  expect(outside).toEqual([]);
  expect(Math.max(...waitingSpots.map(({ cube, gnome }) => distance(cube, gnome)))).toBeLessThan(1);
});

// Scenario: scene/floor-plan / Места у одного верстака
test.each([
  [2, 2, 2],
  [30, 100, 5],
  [1, 1, 2],
])("Места у одного верстака: этапов %i, предел %i", (stageCount, workLimit, count) => {
  const { stations, furniture } = planWith(stageCount, workLimit);
  expect(stations.map(({ benches }) => benches.length)).toEqual(Array(stageCount).fill(count));
  expect(stations.map(({ floorSeats }) => floorSeats.length)).toEqual(
    Array(stageCount).fill(count),
  );
  const benches = stations.flatMap((station) => station.benches);
  const placed = furniture.filter(({ role }) => role === "workbench");
  expect(benches.map(({ cube: { x, z } }) => ({ x, z }))).toEqual(
    placed.map(({ x, z }) => ({ x, z })),
  );
  expect(Math.max(...benches.map(({ cube, gnome }) => distance(cube, gnome)))).toBeLessThan(1.5);
});

// Scenario: scene/floor-plan / Проход к каждому месту в любом зале
test("У каждого места отдыха есть место подхода, а сидят гномы на мебели зоны отдыха", () => {
  const plan = planWith(3, 20);
  const { worker } = plan.restSeats;
  expect(worker).toHaveLength(plan.places.restSpots);
  expect(worker.filter(({ seat }) => freeAround(plan, seat) > 0)).toEqual([]);
  expect(worker.filter(({ seat }) => distanceTo(plan.restArea, seat) > 0)).toEqual([]);
});

// Scenario: scene/floor-plan / Проход к каждому месту в любом зале
test("Стопок столько, что стоят сто кубов, и все они внутри стен рядом с зоной ожидания", () => {
  const plan = planWith(1, 1);
  const places = Array.from({ length: 33 }, (_, index) => pilePlace(plan.piles, index).cube);
  expect(places.filter((place) => freeAround(plan, place) < 0.25)).toEqual([]);
  expect(new Set(places.map(({ x, z }) => `${x.toFixed(2)}, ${z.toFixed(2)}`)).size).toBe(33);
  expect(distanceTo(plan.waitingArea, places[0] ?? { x: 0, z: 0 })).toBeLessThan(1);
});

// Scenario: scene/floor-plan / Один конвейер даёт одни и те же места
test("Один конвейер даёт одни и те же места", () => {
  const build = () => planFor(pipelineOf(["specify", "deliver"]), 10);
  const placesOf = ({ stations, restSeats, waitingSpots, piles, door, occupied }: FloorPlan) => ({
    stations,
    restSeats,
    waitingSpots,
    piles,
    door,
    occupied,
  });
  expect(placesOf(build())).toEqual(placesOf(build()));
});

// Scenario: scene/floor-plan / Проход к каждому месту в любом зале
test("Занят пол под мебелью и под стенами, а проём двери свободен", () => {
  const { occupied, furniture } = planWith(1, 1);
  const under = (wanted: string) => {
    const { x, z } = furniture.find(({ role }) => role === wanted) ?? { x: 0, z: 0 };
    const found = occupied.find((area) => area.x === x && area.z === z);
    return found && [found.width, found.depth];
  };
  expect(
    ["workbench", "sofa", "armchair", "catBed", "arbiterSeat", "waitingRug"].map(under),
  ).toEqual([[1.7, 1.58], [1.6, 3], [1.6, 1.8], [1.66, 1.66], [1.34, 1.5], undefined]);
  // Зал 28 на 16 метров, а середина двери шириной два метра стоит в двух метрах от его середины.
  expect(occupied.slice(-5)).toEqual([
    { x: 0, z: -8, width: 29, depth: 1 },
    { x: 0, z: 8, width: 29, depth: 1 },
    { x: 14, z: 0, width: 1, depth: 16 },
    { x: -14, z: -3.5, width: 1, depth: 9 },
    { x: -14, z: 5.5, width: 1, depth: 5 },
  ]);
});

// Scenario: scene/floor-plan / Места у одного верстака
test("Работник стоит лицом к верстаку, а на полу гном сидит сбоку от него лицом к кубу", () => {
  const [station] = planWith(1, 1).stations;
  const [bench] = station?.benches ?? [];
  const [seat] = station?.floorSeats ?? [];
  const { x = 0, z = 0 } = bench?.cube ?? {};
  expect(bench?.gnome.z).toBeCloseTo(z + 1.19);
  expect(bench?.gnome).toMatchObject({ x, turn: Math.PI });
  expect(seat?.gnome.x).toBeCloseTo(x + 1.27);
  expect(seat?.gnome.turn).toBe(0);
  expect(seat?.cube.z).toBeGreaterThan(seat?.gnome.z ?? 0);
});

// Scenario: scene/floor-plan / Места у одного верстака
test("Перед стопкой есть место для гнома каждого из трёх кубов, а второй ряд стопок стоит дальше от стены", () => {
  const { piles } = planWith(1, 1);
  const { cube, gnomes } = pilePlace(piles, 0);
  expect(gnomes.map(({ x, z }) => [x - cube.x, Number((cube.z - z).toFixed(2))])).toEqual([
    [0, 0.65],
    [0, 1.3],
    [0, 1.95],
  ]);
  const nextRow = pilePlace(piles, piles.inRow).cube;
  expect([nextRow.x, nextRow.z]).toEqual([cube.x, cube.z - 0.7]);
});

// Scenario: scene/floor-plan / Проход к каждому месту в любом зале
test("Входят и выходят через дверь по разным её сторонам, и оба места стоят снаружи", () => {
  const { door } = planWith(1, 1);
  expect(door.entry).toEqual({ x: -15.5, z: 2.4, turn: Math.PI / 2 });
  expect(door.exit).toEqual({ x: -15.5, z: 1.6, turn: Math.PI * 1.5 });
});

// Scenario: scene/floor-plan / Проход к каждому месту в любом зале
test("Ждущий гном стоит так далеко от куба, что сверху не закрывает волосами номер", () => {
  const gaps = planWith(3, 5).waitingSpots.map(({ cube, gnome }) => distance(cube, gnome));
  // Полуширина волос 0,6 метра и полуширина куба 0,25 метра.
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(0.85);
});

// Scenario: scene/floor-plan / План ставит места по названному штату
test("План ставит места по названному штату", () => {
  const staff = { judge: 2, kitten: 4, arbiter: 1 };
  const { places } = buildFloorPlan(pipelineOf(["specify", "deliver"]), 10, staff);
  expect(places).toMatchObject({ judgeSeats: 2, catBeds: 4, arbiterSeats: 1 });
});

// Scenario: scene/floor-plan / Места котёнка и гостя
test("Места котёнка и гостя", () => {
  const [station] = planFor(pipelineOf(["specify", "deliver"]), 2).stations;
  const places = [...(station?.benches ?? []), ...(station?.floorSeats ?? [])];
  expect(places).toHaveLength(4);
  const away = places.flatMap(({ cube, kitten, guest }) => [
    distance(cube, kitten),
    distance(cube, guest),
  ]);
  expect(Math.max(...away)).toBeLessThanOrEqual(1.5);
  const all = places.flatMap(({ gnome, kitten, guest }) => [gnome, kitten, guest]);
  expect(Math.min(...pairsOf(all).map(([one, other]) => distance(one, other)))).toBeGreaterThan(
    0.6,
  );
});

/** Насколько повёрнутый так персонаж смотрит мимо куба, в радианах. */
const missOf = ({ x, z, turn }: Point & { turn: number }, cube: Point) =>
  Math.abs(Math.sin(turn - Math.atan2(cube.x - x, cube.z - z)));

// Scenario: scene/floor-plan / Место на верстаке рядом с кубом
test("Место на верстаке рядом с кубом", () => {
  const [station] = planFor(pipelineOf(["specify", "deliver"]), 2).stations;
  const benches = station?.benches ?? [];
  expect(benches).toHaveLength(2);
  const gaps = benches.map(({ cube, benchTop }) => distance(cube, benchTop));
  // Полуширина стола 0,85 метра, а полуширина куба 0,25 метра.
  expect(Math.max(...gaps)).toBeLessThan(0.85);
  expect(Math.min(...gaps)).toBeGreaterThan(0.5);
  expect(benches.map(({ cube, benchTop }) => benchTop.z - cube.z)).toEqual([0, 0]);
  expect(station?.floorSeats.filter((place) => "benchTop" in place)).toEqual([]);
});

// Scenario: scene/floor-plan / Места котёнка и гостя
test("Котёнок и гость смотрят на куб", () => {
  const [station] = planWith(1, 1).stations;
  const misses = [...(station?.benches ?? []), ...(station?.floorSeats ?? [])].flatMap(
    ({ cube, kitten, guest }) => [missOf(kitten, cube), missOf(guest, cube)],
  );
  const onBench = station?.benches.map(({ cube, benchTop }) => missOf(benchTop, cube)) ?? [];
  expect(Math.max(...misses, ...onBench)).toBeCloseTo(0);
});

// Scenario: scene/floor-plan / Места подхода в зоне проверяющих
test("Места подхода в зоне проверяющих", () => {
  const plan = planFor(pipelineOf(["specify", "deliver"]), 8);
  const { judge, kitten, arbiter } = plan.restSeats;
  expect([judge.length, kitten.length, arbiter.length]).toEqual([2, 2, 1]);
  const seats = [...judge, ...kitten, ...arbiter];
  expect(seats.filter(({ seat }) => distanceTo(plan.checkersArea, seat) > 0)).toEqual([]);
  expect(seats.filter(({ seat }) => freeAround(plan, seat) > 0)).toEqual([]);
});
