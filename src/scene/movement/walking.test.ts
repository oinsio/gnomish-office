import fc from "fast-check";
import { describe, expect, test } from "vitest";
import { planWith } from "../../../tests/fixtures/situations.ts";
import type { Area, FloorPlan, Point } from "../plan/floor-plan.ts";
import { createFloor, distanceBetween, type Floor } from "./floor/floor-path.ts";
import { moveWalkers, startWalk, type Walker } from "./walking.ts";

const frame = 1 / 30;

type Given = { from: Point; to?: Point; hasCube?: boolean; startedAt?: number };

/** Гномы в порядке появления. Кому некуда идти, тот стоит. */
const placeWalkers = (floor: Floor, given: Given[]): Walker[] =>
  given.map(({ from, to, hasCube = false, startedAt = 0 }, id) => {
    const walker: Walker = {
      id,
      position: { ...from },
      turn: 0,
      cube: hasCube ? "170" : undefined,
      walk: undefined,
    };
    if (to) startWalk(walker, to, floor, startedAt);
    return walker;
  });

/** Пустой зал 20 на 10 метров со стенами. */
const openHall = (...furniture: Area[]) =>
  createFloor({
    hall: { width: 20, depth: 10 },
    door: { entry: { x: -9, z: 0, turn: 0 }, exit: { x: -9, z: 0, turn: 0 } },
    occupied: furniture,
  });

/** Проход вдоль оси x такой ширины. Он тянется через весь зал. */
const passage = (width: number) =>
  openHall(
    { x: 0, z: -(5 + width / 2) / 2, width: 24, depth: 5 - width / 2 },
    { x: 0, z: (5 + width / 2) / 2, width: 24, depth: 5 - width / 2 },
  );

type Watched = { walkers: Walker[]; time: number };

/** Ведёт гномов это время и записывает, что было после каждого кадра. */
function walkFor<Seen>(walkers: Walker[], seconds: number, look: (now: Watched) => Seen): Seen[] {
  return Array.from({ length: Math.round(seconds / frame) }, (_, index) => {
    moveWalkers(walkers, frame);
    return look({ walkers, time: (index + 1) * frame });
  });
}

const gapOf = ({ walkers: [first, second] }: Watched) =>
  first && second ? distanceBetween(first.position, second.position) : Number.NaN;
const isWalking = ({ walk }: Walker) => walk !== undefined;
const positionsOf = (walkers: Walker[]) => walkers.map(({ position: { x, z } }) => ({ x, z }));

const left = { x: -6, z: 0 };
const right = { x: 6, z: 0 };

describe("Ходьба во времени", () => {
  // Scenario: scene/walking / Путь по открытому месту прямой
  test("Через половину времени гном в середине пути, идёт и смотрит по ходу", () => {
    const walkers = placeWalkers(openHall(), [{ from: left, to: right }]);
    // Двенадцать метров со скоростью 3,3 метра в секунду.
    walkFor(walkers, 12 / 3.3 / 2, () => undefined);
    const [walker] = walkers;
    expect(walker?.position.x).toBeCloseTo(0, 0);
    expect(walker?.position.z).toBeCloseTo(0);
    expect(walker?.turn).toBeCloseTo(Math.PI / 2);
    expect(walker?.walk?.isMoving).toBe(true);
    walkFor(walkers, 12 / 3.3 / 2 + 0.1, () => undefined);
    expect(positionsOf(walkers)).toEqual([right]);
    expect(walkers.some(isWalking)).toBe(false);
  });
});

// Scenario: scene/walking / Путь по открытому месту прямой
test.each([
  ["к зрителю", 3, 0],
  ["от зрителя", -3, Math.PI],
])("Гном идёт %s и смотрит туда же", (_case, z, turn) => {
  const walkers = placeWalkers(openHall(), [{ from: { x: 2, z: 0 }, to: { x: 2, z } }]);
  walkers.forEach((walker) => {
    walker.turn = 1;
  });
  moveWalkers(walkers, frame);
  expect(walkers[0]?.turn).toBeCloseTo(turn);
});

// Scenario: scene/walking / Уступающий гном отходит в сторону
test.each([
  ["ближе к зрителю", 0.1],
  ["дальше от зрителя", -0.1],
])("Гном стоит %s от чужого пути и отходит в эту же сторону", (_case, z) => {
  const walkers = placeWalkers(openHall(), [
    { from: left, to: right, hasCube: true },
    { from: { x: 0, z }, to: { x: -6, z } },
  ]);
  const sides = walkFor(walkers, 2.5, () => walkers[1]?.position.z ?? 0);
  expect(Math.max(...sides.map((side) => side * Math.sign(z)))).toBeGreaterThan(0.4);
  expect(Math.min(...sides.map((side) => side * Math.sign(z)))).toBeGreaterThan(-0.05);
});

describe("Кто идёт первым", () => {
  /** Что видно, пока гномы ближе метра друг к другу и оба ещё идут. */
  const closeFrames = (seen: { gap: number; moving: (boolean | undefined)[] }[]) =>
    seen.filter(({ gap, moving }) => gap < 1 && !moving.includes(undefined));
  const look = (now: Watched) => ({
    gap: gapOf(now),
    moving: now.walkers.map(({ walk }) => walk?.isMoving),
    side: now.walkers.map(({ position }) => Math.abs(position.z)),
  });

  // Scenario: scene/walking / Гном с кубом идёт первым
  // Scenario: scene/walking / Оба без куба
  test.each<[string, Omit<Given, "from">, Omit<Given, "from">]>([
    ["Гном с кубом идёт первым", { hasCube: true, startedAt: 5 }, { startedAt: 1 }],
    [
      "Оба с кубом, второй начал позже",
      { hasCube: true, startedAt: 1 },
      { hasCube: true, startedAt: 5 },
    ],
    ["Оба без куба", { startedAt: 1 }, { startedAt: 5 }],
    ["Оба начали в один момент: первым идёт появившийся раньше", {}, {}],
  ])("%s", (_case, first, second) => {
    const walkers = placeWalkers(passage(3), [
      { from: left, to: right, ...first },
      { from: right, to: left, ...second },
    ]);
    const seen = walkFor(walkers, 12, look);
    const close = closeFrames(seen);
    expect(close.length).toBeGreaterThan(0);
    expect(close.map(({ moving }) => moving[0])).not.toContain(false);
    // Шаг решается по расстоянию до него, поэтому остановка видна со второго кадра.
    expect(close[1]?.moving[1]).toBe(false);
    expect(positionsOf(walkers)).toEqual([right, left]);
    expect(Math.min(...seen.map(({ gap }) => gap))).toBeGreaterThanOrEqual(0.6);
  });

  // Scenario: scene/walking / Уступающий гном отходит в сторону
  test("Уступающий гном отходит в сторону", () => {
    const walkers = placeWalkers(passage(2.4), [
      { from: left, to: right, hasCube: true },
      { from: right, to: left },
    ]);
    const seen = walkFor(walkers, 12, look);
    expect(Math.max(...seen.map(({ side }) => side[1] ?? 0))).toBeGreaterThan(0.2);
    expect(seen.map(({ moving }) => moving[0])).not.toContain(false);
    expect(positionsOf(walkers)).toEqual([right, left]);
  });

  // Scenario: scene/walking / Уступающий гном отходит в сторону
  test("Сбоку стоит третий гном: уступающий к нему не прижимается", () => {
    const walkers = placeWalkers(openHall(), [
      { from: left, to: right, hasCube: true },
      { from: right, to: left },
      { from: { x: 0.45, z: 0.65 } },
    ]);
    const gaps = walkFor(walkers, 12, ({ walkers: [, second, third] }) =>
      gapOf({ walkers: [second, third].flatMap((walker) => walker ?? []), time: 0 }),
    );
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(0.6);
    expect(positionsOf(walkers).slice(0, 2)).toEqual([right, left]);
  });

  // Scenario: scene/walking / Уступающий гном отходит в сторону
  test("Свободного пола сбоку нет: гном стоит на месте и ждёт", () => {
    const walkers = placeWalkers(passage(0.8), [
      { from: left, to: right, hasCube: true },
      { from: right, to: left },
    ]);
    const waited = walkFor(walkers, 2.5, ({ walkers: [, second] }) => ({
      isMoving: second?.walk?.isMoving,
      place: `${second?.position.x} ${second?.position.z}`,
    })).filter(({ isMoving }) => isMoving === false);
    expect(waited.length).toBeGreaterThan(10);
    expect(new Set(waited.map(({ place }) => place)).size).toBe(1);
  });
});

describe("Гномы не сталкиваются", () => {
  // Scenario: scene/walking / Встречные гномы не сближаются
  // Scenario: scene/walking / Гном обходит стоящего
  test.each<[string, Given, Given]>([
    ["Встречные гномы не сближаются", { from: left, to: right }, { from: right, to: left }],
    [
      "Пути пересекаются под прямым углом",
      { from: { x: -4, z: 0 }, to: { x: 4, z: 0 } },
      { from: { x: 0, z: -4 }, to: { x: 0, z: 4 } },
    ],
    ["Гном обходит стоящего", { from: left, to: right }, { from: { x: 0, z: 0.1 } }],
  ])("%s", (_case, first, second) => {
    const walkers = placeWalkers(openHall(), [first, second]);
    const gaps = walkFor(walkers, 10, gapOf);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(0.6);
    expect(walkers.some(isWalking)).toBe(false);
  });

  // Scenario: scene/walking / Встречные гномы не сближаются
  test("Гномы идут друг за другом в одну сторону: никто не останавливается", () => {
    const walkers = placeWalkers(openHall(), [
      { from: { x: -5, z: 0 }, to: right },
      { from: left, to: { x: 5, z: 0 } },
    ]);
    const moving = walkFor(walkers, 3, () => walkers.map(({ walk }) => walk?.isMoving));
    expect(moving.flat()).not.toContain(false);
  });

  // Scenario: scene/walking / Ждущий гном находит другой путь
  test("Ждущий гном находит другой путь", () => {
    // Посередине зала стоит перегородка с двумя проходами: на оси и ближе к зрителю.
    const wall = { x: 0, width: 3 };
    const floor = openHall(
      { ...wall, z: -2.7, depth: 4.6 },
      { ...wall, z: 1.6, depth: 2.4 },
      { ...wall, z: 4.7, depth: 0.6 },
    );
    const goal = { x: 6, z: 0 };
    // Второй гном ждёт в проходе, потому что его место занято третьим.
    const walkers = placeWalkers(floor, [
      { from: { x: 0, z: 0 }, to: { x: 1, z: 0 } },
      { from: left, to: goal, startedAt: 1 },
      { from: { x: 1, z: 0 } },
    ]);
    const [other, walker] = walkers;
    const seen = walkFor(walkers, 12, () => ({
      z: walker?.position.z ?? 0,
      isThrough: other?.walk?.isThrough || walker?.walk?.isThrough,
      gap: other && walker ? distanceBetween(other.position, walker.position) : 0,
    }));
    expect(Math.max(...seen.map(({ z }) => z))).toBeGreaterThan(3);
    expect(Math.min(...seen.map(({ gap }) => gap))).toBeGreaterThanOrEqual(0.6);
    expect(walker?.position).toEqual(goal);
  });

  // Scenario: scene/walking / Гном застрял
  test("Гном застрял: через три секунды он проходит сквозь стоящего", () => {
    const walkers = placeWalkers(passage(0.8), [
      { from: left, to: right },
      { from: { x: 0, z: 0 } },
    ]);
    const seen = walkFor(walkers, 12, (now) => ({ gap: gapOf(now), time: now.time }));
    const through = seen.find(({ gap }) => gap < 0.55);
    // До помехи 5,4 метра, и дальше гном стоит три секунды.
    expect(through?.time).toBeGreaterThan(5.4 / 3.3 + 3);
    expect(through?.time).toBeLessThan(5.4 / 3.3 + 3.5);
    expect(positionsOf(walkers)[0]).toEqual(right);
  });

  // Scenario: scene/walking / Гном застрял
  test("Помеха ушла на третьей секунде: гном идёт обычным путём", () => {
    const walkers = placeWalkers(passage(0.8), [
      { from: left, to: right },
      { from: { x: 0, z: 0 } },
    ]);
    const [walker] = walkers;
    walkFor(walkers, 4.3, () => undefined);
    expect(walker?.walk?.isMoving).toBe(false);
    walkers.pop();
    const through = walkFor(walkers, 4, () => walker?.walk?.isThrough);
    expect(through).not.toContain(true);
    expect(walker?.position).toEqual(right);
  });
});

// Scenario: scene/checkers / Котёнок обходит верстак
test("Котёнок обходит верстак", () => {
  const plan = planWith(3, 8);
  const { benches = [] } = plan.stations[2] ?? {};
  const [bed] = plan.restSeats.kitten;
  const [place] = benches;
  const from = bed?.approach ?? { x: 0, z: 0 };
  const walkers = placeWalkers(createFloor(plan), [{ from, to: place?.kitten ?? from }]);
  const tables = plan.furniture.filter(({ role }) => role === "workbench");
  // Стол верстака занимает 1,7 на 1,58 метра.
  const onTable = walkFor(walkers, 20, () =>
    tables.some(
      ({ x, z }) =>
        Math.abs(x - (walkers[0]?.position.x ?? 0)) < 0.85 &&
        Math.abs(z - (walkers[0]?.position.z ?? 0)) < 0.79,
    ),
  );
  expect(onTable).not.toContain(true);
  expect(walkers[0]?.position).toMatchObject({ x: place?.kitten.x, z: place?.kitten.z });
});

// Scenario: scene/checkers / Котёнок уступает гному с кубом
test("Котёнок уступает гному с кубом", () => {
  const walkers = placeWalkers(passage(2.4), [
    { from: right, to: left, startedAt: 1 },
    { from: left, to: right, hasCube: true, startedAt: 5 },
  ]);
  const [kitten, worker] = walkers;
  const seen = walkFor(walkers, 2.5, () => [kitten?.walk?.isMoving, worker?.walk?.isMoving]);
  expect(seen.map(([, isWorkerMoving]) => isWorkerMoving)).not.toContain(false);
  expect(seen.map(([isKittenMoving]) => isKittenMoving)).toContain(false);
});

/** Все места, к которым гномы ходят. */
const placesOf = ({ stations, waitingSpots, restSeats }: FloorPlan) => [
  ...stations.flatMap(({ benches, floorSeats }) =>
    [...benches, ...floorSeats].map(({ gnome }) => gnome),
  ),
  ...waitingSpots.map(({ gnome }) => gnome),
  ...restSeats.worker.map(({ approach }) => approach),
];

// Scenario: scene/walking / Все доходят в любом зале
test("Все доходят в любом зале", () => {
  const sizes = [fc.integer({ min: 1, max: 30 }), fc.integer({ min: 1, max: 100 })] as const;
  const order = fc.infiniteStream(fc.nat());
  fc.assert(
    fc.property(
      ...sizes,
      fc.integer({ min: 1, max: 20 }),
      order,
      (stageCount, limit, count, random) => {
        const plan = planWith(stageCount, limit);
        const places = placesOf(plan);
        const shuffled = places
          .map((place) => ({ place, order: random.next().value }))
          .sort((first, second) => first.order - second.order)
          .map(({ place }) => place);
        // Половина мест служит началом пути, другая половина концом.
        const half = Math.min(count, Math.floor(places.length / 2));
        const given = shuffled.slice(0, half).map((from, index) => {
          const to = shuffled[half + index] ?? from;
          return { from, to, hasCube: index % 2 === 0, startedAt: index % 3 };
        });
        const walkers = placeWalkers(createFloor(plan), given);
        walkFor(walkers, 120, () => undefined);
        expect(walkers.filter(isWalking)).toEqual([]);
      },
    ),
    { numRuns: 8 },
  );
  // Мутационное тестирование замедляет код в несколько раз, а обычно тест идёт меньше секунды.
}, 30_000);

// Scenario: scene/checkers / Все проверяющие доходят в любом зале
test.each([
  [1, 1],
  [30, 1],
  [1, 100],
  [30, 100],
])("Все проверяющие доходят в любом зале: этапов %i, предел %i", (stageCount, workLimit) => {
  const { stations, restSeats, ...plan } = planWith(stageCount, workLimit);
  const { findPath } = createFloor(plan);
  const places = [
    ...stations.flatMap(({ benches, floorSeats }) =>
      [...benches, ...floorSeats].flatMap(({ kitten, guest }) => [kitten, guest]),
    ),
    ...[restSeats.kitten, restSeats.judge, restSeats.arbiter].flat().map((seat) => seat.approach),
  ];
  expect(places.length).toBeGreaterThan(0);
  // Путь от двери к первому месту и от каждого места к следующему значит, что от двери дойти можно
  // до любого. Искать каждый путь от самой двери в большом цехе слишком долго.
  const starts = [plan.door.entry, ...places];
  const unreached = places.filter((place, index) => !findPath(starts[index] ?? place, place));
  expect(unreached).toEqual([]);
});
