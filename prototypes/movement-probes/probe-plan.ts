// Одноразовая проба. План цеха из настоящего buildFloorPlan и места, которых в плане ещё нет.
// Места и размеры предметов придуманы для пробы, см. README.md.
import { buildFloorPlan, type FloorPlan, type Placement } from "../../src/scene/plan/floor-plan.ts";
import { spread, Turn } from "../../src/scene/plan/placement.ts";

export type Point = { x: number; z: number };
/** Прямоугольник по осям: minX, minZ, maxX, maxZ. */
export type Rect = [number, number, number, number];

/** Сколько пола занимает предмет, если он не повёрнут (ширина по x, глубина по z). Сняты с моделей набора gnomes. */
export const footprint: Record<string, [number, number] | null> = {
  workbench: [1.7, 1.58],
  sofa: [3.0, 1.6],
  armchair: [1.8, 1.6],
  catBed: [1.66, 1.66],
  arbiterSeat: [1.5, 1.34],
  waitingRug: null, // по ковру ходят
};
export const wallThickness = 1.0;
/** Проём в модели doorway шириной 2 м; для пробы берём 1,6 м с запасом на косяки. */
export const doorOpening = 1.6;
export const cubeSize = 0.5;

const rectOf = (p: Placement): Rect | null => {
  const f = footprint[p.role];
  if (!f) return null;
  const sideways = Math.abs(Math.sin(p.turn)) > 0.5;
  const [w, d] = sideways ? [f[1], f[0]] : f;
  return [p.x - w / 2, p.z - d / 2, p.x + w / 2, p.z + d / 2];
};

export type ProbePlan = {
  stages: number;
  limit: number;
  plan: FloorPlan;
  obstacles: Rect[];
  door: Point;
  doorOutside: Point;
  worker: Point[];
  floorSpots: Point[];
  restApproach: Point[];
  waitingGnome: Point[];
  waitingCube: Point[];
  stackSpots: Point[];
  bounds: Rect;
};

export function buildProbePlan(stageCount: number, limit: number): ProbePlan {
  const stages = Array.from({ length: stageCount }, (_, i) => ({ name: `stage${i + 1}` }));
  // biome-ignore lint: проба, этапам нужны только имена
  const plan = buildFloorPlan({ stages } as any, limit);
  const { width: W, depth: D } = plan.hall;
  const obstacles: Rect[] = plan.furniture.map(rectOf).filter((r): r is Rect => r !== null);

  // Места работника: перед верстаком со стороны ближней стены, гном почти касается верстака.
  const benches = plan.furniture.filter((p) => p.role === "workbench");
  const worker = benches.map((b) => ({ x: b.x, z: b.z + 0.79 + 0.36 }));
  // Места на полу: справа от верстака, в проходе между верстаками.
  const floorSpots = benches.map((b) => ({ x: b.x + 0.85 + 0.4, z: b.z }));

  // Места подхода: перед диваном (на двоих) и перед креслами уголка.
  const restApproach: Point[] = [];
  for (const p of plan.furniture) {
    if (p.role === "sofa" && p.turn === Turn.toLeft) {
      restApproach.push({ x: p.x - 0.8 - 0.45, z: p.z - 0.75 }, { x: p.x - 0.8 - 0.45, z: p.z + 0.75 });
    }
    if (p.role === "armchair" && plan.restArea && inArea(p, plan.restArea)) {
      const dir = p.turn === Turn.toNear ? 1 : -1;
      restApproach.push({ x: p.x, z: p.z + dir * (0.8 + 0.45) });
    }
  }

  // Места ожидания: три в ряд с шагом 2 м, ряды через 1,5 м. Гном стоит справа от куба.
  const wa = plan.waitingArea;
  const n = plan.places.waitingSpots;
  const rows = Math.ceil(n / 3);
  const waitingCube: Point[] = [];
  spread(rows, 1.5, wa.z).forEach((z) => {
    for (const x of spread(3, 2.0, wa.x - 0.3)) if (waitingCube.length < n) waitingCube.push({ x, z });
  });
  const waitingGnome = waitingCube.map((c) => ({ x: c.x + 0.65, z: c.z }));
  for (const c of waitingCube) obstacles.push([c.x - cubeSize / 2, c.z - cubeSize / 2, c.x + cubeSize / 2, c.z + cubeSize / 2]);
  // Стопки кубов: ряд у левого края зоны ожидания.
  const stackSpots = spread(4, 0.9, wa.z).map((z) => ({ x: wa.x - wa.width / 2 - 0.5, z }));
  for (const c of stackSpots) obstacles.push([c.x - cubeSize / 2, c.z - cubeSize / 2, c.x + cubeSize / 2, c.z + cubeSize / 2]);

  // Стены с проёмом двери в левой стене.
  const doorPiece = plan.walls.left.find((p) => p.role === "doorway");
  if (!doorPiece) throw new Error("нет двери");
  const doorZ = doorPiece.z;
  const t = wallThickness / 2;
  obstacles.push(
    [-W / 2 - t, -D / 2 - t, W / 2 + t, -D / 2 + t], // дальняя
    [-W / 2 - t, D / 2 - t, W / 2 + t, D / 2 + t], // ближняя
    [W / 2 - t, -D / 2 - t, W / 2 + t, D / 2 + t], // правая
    [-W / 2 - t, -D / 2 - t, -W / 2 + t, doorZ - doorOpening / 2], // левая до двери
    [-W / 2 - t, doorZ + doorOpening / 2, -W / 2 + t, D / 2 + t], // левая после двери
  );
  return {
    stages: stageCount,
    limit,
    plan,
    obstacles,
    door: { x: -W / 2 + t + 0.6, z: doorZ },
    doorOutside: { x: -W / 2 - t - 1.5, z: doorZ },
    worker,
    floorSpots,
    restApproach,
    waitingGnome,
    waitingCube,
    stackSpots,
    // Снаружи слева 6 м пола, чтобы гномы могли стоять за дверью.
    bounds: [-W / 2 - t - 6, -D / 2 - t, W / 2 + t, D / 2 + t],
  };
}

function inArea(p: Point, a: { x: number; z: number; width: number; depth: number }) {
  return Math.abs(p.x - a.x) <= a.width / 2 + 0.01 && Math.abs(p.z - a.z) <= a.depth / 2 + 0.01;
}
