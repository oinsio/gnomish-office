import fc from "fast-check";
import { describe, expect, test } from "vitest";
import { planWith } from "../../../../tests/fixtures/situations.ts";
import type { Area, FloorPlan, Point } from "../../plan/floor-plan.ts";
import { createFloor } from "./floor-path.ts";

/** Зал с одним участком и двумя верстаками, 28 на 16 метров. */
const plan = planWith(1, 1);
const [station] = plan.stations;
if (!station) throw new Error("В плане нет участка");
const [bench] = station.benches;
const [spot] = plan.waitingSpots;
if (!bench || !spot) throw new Error("В плане нет верстака или места ожидания");

const isInside = ({ x, z, width, depth }: Area, point: Point) =>
  Math.abs(point.x - x) < width / 2 && Math.abs(point.z - z) < depth / 2;

/** Точки пути через каждые пять сантиметров. */
function pointsOf(from: Point, path: readonly Point[]): Point[] {
  const corners = [from, ...path];
  return path.flatMap((to, index) => {
    const start = corners[index] ?? from;
    const count = Math.max(1, Math.ceil(Math.hypot(to.x - start.x, to.z - start.z) / 0.05));
    return Array.from({ length: count + 1 }, (_, step) => ({
      x: start.x + ((to.x - start.x) * step) / count,
      z: start.z + ((to.z - start.z) * step) / count,
    }));
  });
}

function expectFreePath(shown: FloorPlan, from: Point, to: Point) {
  const path = createFloor(shown).findPath(from, to);
  expect(path?.at(-1)).toEqual({ x: to.x, z: to.z });
  const inside = pointsOf(from, path ?? []).filter((point) =>
    shown.occupied.some((area) => isInside(area, point)),
  );
  expect(inside).toEqual([]);
  return path ?? [];
}

describe("Путь по свободному полу", () => {
  // Scenario: scene/walking / Гном обходит верстак
  test("Гном обходит верстак", () => {
    const behind = { x: bench.cube.x, z: bench.cube.z - 1.6 };
    const path = expectFreePath(plan, behind, bench.gnome);
    expect(path.length).toBeGreaterThan(1);
  });

  // Scenario: scene/walking / Гном обходит верстак
  test("Гном уже стоит на нужном месте: путь пуст", () => {
    expect(createFloor(plan).findPath(bench.gnome, bench.gnome)).toEqual([]);
  });

  // Scenario: scene/walking / Путь по открытому месту прямой
  test("Путь по открытому месту прямой", () => {
    const { x, z } = spot.gnome;
    expect(createFloor(plan).findPath({ x: x - 6, z: z - 0.3 }, spot.gnome)).toEqual([{ x, z }]);
  });

  // Scenario: scene/walking / Путь по открытому месту прямой
  test("Путь огибает один угол: в нём два отрезка", () => {
    const [first] = plan.stations[0]?.benches ?? [];
    const { x = 0, z = 0 } = first?.cube ?? {};
    // Из точки слева от верстака до точки позади него, наискосок через его дальний левый угол.
    const from = { x: x - 1.3, z: z + 0.6 };
    const to = { x: x + 0.6, z: z - 1.3 };
    expect(createFloor(plan).findPath(from, to)).toHaveLength(2);
  });

  // Scenario: scene/walking / Гном входит через дверь
  test("Гном входит через дверь", () => {
    const { entry } = plan.door;
    const [seat] = plan.restSeats.worker;
    const path = expectFreePath(plan, entry, seat?.approach ?? entry);
    const inWall = pointsOf(entry, path).filter(({ x }) => Math.abs(x + 14) < 0.5);
    expect(inWall.length).toBeGreaterThan(0);
    // Середина двери шириной два метра стоит в двух метрах от середины зала.
    expect(inWall.filter(({ z }) => Math.abs(z - 2) > 1)).toEqual([]);
  });

  // Scenario: scene/walking / Ждущий гном находит другой путь
  test("Путь обходит круг, в котором стоит другой гном, а в занятое им место пути нет", () => {
    const floor = createFloor(plan);
    const { x, z } = spot.gnome;
    const from = { x: x - 6, z };
    const other = { x: x - 3, z, radius: 0.6 };
    const path = floor.findPath(from, spot.gnome, [other]) ?? [];
    const gaps = pointsOf(from, path).map((point) => Math.hypot(point.x - other.x, point.z - z));
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(0.6);
    expect(floor.findPath(from, spot.gnome, [{ x, z, radius: 0.6 }])).toBeUndefined();
  });

  // Scenario: scene/checkers / Котёнок уступает гному с кубом
  test("Котёнок подошёл к гному у куба на полу вплотную и всё равно его обходит", () => {
    const [seat] = plan.stations[0]?.floorSeats ?? [];
    if (!seat) throw new Error("На участке нет мест на полу");
    const from = { x: seat.gnome.x + 0.03, z: seat.gnome.z - 0.61 };
    const path = createFloor(plan).findPath(from, seat.kitten, [{ ...seat.gnome, radius: 0.62 }]);
    expect(path?.at(-1)).toEqual({ x: seat.kitten.x, z: seat.kitten.z });
  });

  // Scenario: scene/walking / Гном обходит верстак
  test("Стена стоит поперёк всего зала: пути нет, даже если оба места у края пола", () => {
    const floor = createFloor({
      hall: { width: 20, depth: 10 },
      door: { entry: { x: -9, z: 0, turn: 0 }, exit: { x: -9, z: 0, turn: 0 } },
      occupied: [{ x: 0, z: 0, width: 1, depth: 10 }],
    });
    const [left, right] = [
      { x: -9.9, z: 0 },
      { x: 9.9, z: 0 },
    ];
    expect(floor.findPath(left, right)).toBeUndefined();
    expect(floor.findPath(right, left)).toBeUndefined();
  });

  // Scenario: scene/walking / Гном обходит верстак
  test("Любые два места любого плана: путь найден и не заходит на занятый пол", () => {
    const sizes = [fc.integer({ min: 1, max: 30 }), fc.integer({ min: 1, max: 100 })] as const;
    fc.assert(
      fc.property(...sizes, fc.nat(), fc.nat(), (stageCount, workLimit, first, second) => {
        const anyPlan = planWith(stageCount, workLimit);
        const places = [
          ...anyPlan.stations.flatMap(({ benches, floorSeats }) => [...benches, ...floorSeats]),
          ...anyPlan.waitingSpots,
        ].map(({ gnome }) => gnome);
        const all = [
          ...places,
          ...Object.values(anyPlan.restSeats)
            .flat()
            .map(({ approach }) => approach),
        ];
        const { entry } = anyPlan.door;
        const [from = entry] = all.splice(first % all.length, 1);
        expectFreePath(anyPlan, from, all[second % all.length] ?? entry);
        expectFreePath(anyPlan, entry, from);
        expectFreePath(anyPlan, from, anyPlan.door.exit);
      }),
      { numRuns: 25 },
    );
    // Мутационное тестирование замедляет код в несколько раз, а обычно тест идёт меньше секунды.
  }, 30_000);
});

// Scenario: scene/walking / Гном обходит верстак
test("Гном стоит вплотную к верстаку: путь начинается с ближайшего свободного места", () => {
  const { width, depth } = plan.occupied.find((area) => isInside(area, bench.cube)) ?? {
    width: 0,
    depth: 0,
  };
  const from = { x: bench.cube.x + width / 2 + 0.05, z: bench.cube.z };
  const path = createFloor(plan).findPath(from, spot.gnome);
  expect(path?.at(-1)).toEqual({ x: spot.gnome.x, z: spot.gnome.z });
  const [first = from] = path ?? [];
  expect(Math.hypot(first.x - from.x, first.z - from.z)).toBeLessThan(depth);
  expect(isInside({ ...bench.cube, width, depth }, first)).toBe(false);
});
