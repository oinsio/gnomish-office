import type { Patch, Patchwork } from "./patchwork.ts";
import { dot } from "./vectors.ts";

/** Во сколько раз мягче условие для края лоскута, когда тот уже вырос. */
const edgeTolerance = 0.55;

/** Треугольник в очереди и то, насколько он не похож на лоскут. */
type Waiting = { difference: number; face: number };

/** Достаёт из очереди треугольник, который больше всех похож на лоскут. */
function takeClosest(queue: Waiting[]): number {
  const least = queue.reduce((a, b) => (b.difference < a.difference ? b : a));
  queue.splice(queue.indexOf(least), 1);
  return least.face;
}

/** Забирает вокруг треугольника всё, что смотрит в ту же сторону. */
function growPatch(patchwork: Patchwork, start: number, limit: number): Patch {
  const { faces, isFree, likeness, take, weigh } = patchwork;
  const patch = patchwork.start();
  const queue: Waiting[] = [{ difference: 0, face: start }];
  while (queue.length > 0) {
    const face = takeClosest(queue);
    const isFirst = patch.faces.length === 0;
    if (!isFree(face) || (!isFirst && likeness(patch, face) < limit)) continue;
    take(patch, face);
    weigh(patch, face, 1);
    const size = Math.hypot(...patch.direction);
    for (const next of faces.neighboursOf(face).filter(isFree)) {
      const difference = 1 - dot(faces.facingOf(next), patch.direction) / size;
      queue.push({ difference, face: next });
    }
  }
  return patch;
}

/**
 * Пока лоскут рос, его середина сместилась. Что завернулось за край, отрезает, иначе рисунок ляжет сам
 * на себя. Отвечает, отрезано ли что-нибудь.
 */
function trimEdge({ faces, release, weigh }: Patchwork, patch: Patch, limit: number): boolean {
  const border = limit * edgeTolerance * Math.hypot(...patch.direction);
  const cutOff = patch.faces.filter(
    (face) => !(dot(faces.facingOf(face), patch.direction) > border),
  );
  if (cutOff.length === 0 || cutOff.length === patch.faces.length) return false;
  for (const face of cutOff) weigh(patch, face, -1);
  release(patch, new Set(cutOff));
  return true;
}

/**
 * Раздаёт лоскутам все свободные треугольники и начинает с самых больших. `limit` говорит, насколько
 * треугольник может отвернуться от середины лоскута: 1 значит совсем не может.
 */
export function growPatches(patchwork: Patchwork, limit: number) {
  const { count, areaOf } = patchwork.faces;
  const largestFirst = Array.from({ length: count }, (_, face) => face).sort(
    (a, b) => areaOf(b) - areaOf(a),
  );
  let hasFree = true;
  while (hasFree) {
    hasFree = false;
    for (const face of largestFirst.filter(patchwork.isFree)) {
      if (!patchwork.isFree(face)) continue;
      if (trimEdge(patchwork, growPatch(patchwork, face, limit), limit)) hasFree = true;
    }
  }
}
