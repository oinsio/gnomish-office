import type { Surface, Vector } from "../model-description.ts";
import { createCheapestFirst } from "./cheapest-first.ts";
import { createShapeError } from "./shape-error.ts";
import { compact } from "./surface.ts";
import { cross, subtract, vectorAt } from "./vectors.ts";

/** Ребро, которое можно стянуть в точку. Версии говорят, не изменились ли с тех пор его концы. */
type Edge = { cost: number; a: number; b: number; versions: [number, number]; point: Vector };

/** У треугольника без площади нет и направления. */
const noArea = 1e-14;
const almostNoArea = 1e-12;
/** Треугольник считаем перевёрнутым, если он повернулся сильнее этого. */
const smallestTurn = 0.25;
const goneVersion = -1;

/** Сетка, в которой можно стягивать рёбра. */
function createShrinkingMesh(surface: Surface) {
  const P = surface.points.slice();
  const F = surface.triangles.slice();
  const isAlive = new Uint8Array(F.length / 3).fill(1);
  const facesOf: number[][] = Array.from({ length: P.length / 3 }, () => []);
  for (let at = 0; at < F.length; at++) facesAt(F[at] as number).push(Math.floor(at / 3));
  let count = F.length / 3;

  function facesAt(vertex: number): number[] {
    return facesOf[vertex] as number[];
  }
  const cornersOf = (face: number): Vector => vectorAt(F, face);
  const pointOf = (vertex: number): Vector => vectorAt(P, vertex);
  const livingFacesAt = (vertex: number) => facesAt(vertex).filter((face) => isAlive[face]);

  /** Вершины всех треугольников вокруг вершины, вместе с ней самой. */
  const around = (vertex: number) => new Set(livingFacesAt(vertex).flatMap(cornersOf));

  /** Переносит `kept` в точку и отдаёт ей треугольники вершины `removed`. */
  function join(kept: number, removed: number, point: Vector) {
    P.set(point, kept * 3);
    for (const face of livingFacesAt(removed)) {
      if (cornersOf(face).includes(kept)) {
        isAlive[face] = 0;
        count--;
        continue;
      }
      F.set(
        cornersOf(face).map((vertex) => (vertex === removed ? kept : vertex)),
        face * 3,
      );
      facesAt(kept).push(face);
    }
    facesOf[kept] = livingFacesAt(kept);
    facesOf[removed] = [];
  }

  return {
    cornersOf,
    pointOf,
    livingFacesAt,
    around,
    join,
    countFaces: () => count,
    finish: () =>
      compact({ points: P, triangles: F.filter((_, at) => isAlive[Math.floor(at / 3)]) }),
  };
}

type ShrinkingMesh = ReturnType<typeof createShrinkingMesh>;

/** Направление треугольника и его удвоенная площадь. */
function planeOf([a, b, c]: [Vector, Vector, Vector]): { facing: Vector; area: number } {
  const [x, y, z] = cross(subtract(b, a), subtract(c, a));
  const area = Math.sqrt(x * x + y * y + z * z);
  return area < noArea
    ? { facing: [0, 0, 0], area: 0 }
    : { facing: [x / area, y / area, z / area], area };
}

/** Перевернётся ли хоть один треугольник, если перенести вершину `moved` в точку. */
function turnsOver(mesh: ShrinkingMesh, moved: number, other: number, point: Vector): boolean {
  return mesh.livingFacesAt(moved).some((face) => {
    const corners = mesh.cornersOf(face);
    if (corners.includes(other)) return false;
    const before = planeOf(corners.map(mesh.pointOf) as [Vector, Vector, Vector]).facing;
    const [a, b, c] = corners.map((vertex) =>
      vertex === moved ? point : mesh.pointOf(vertex),
    ) as [Vector, Vector, Vector];
    const [x, y, z] = cross(subtract(b, a), subtract(c, a));
    const area = Math.sqrt(x * x + y * y + z * z);
    const turn = x * before[0] + y * before[1] + z * before[2];
    return area < almostNoArea || turn < smallestTurn * area;
  });
}

const squareBetween = (a: Vector, b: Vector) =>
  (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

/** Складывает у каждой вершины плоскости её треугольников. */
function measureShape(mesh: ShrinkingMesh, vertexCount: number) {
  const error = createShapeError(vertexCount);
  for (let face = 0; face < mesh.countFaces(); face++) {
    const corners = mesh.cornersOf(face);
    const points = corners.map(mesh.pointOf) as [Vector, Vector, Vector];
    const { facing, area } = planeOf(points);
    const [[x, y, z]] = points;
    const offset = area === 0 ? 0 : -(facing[0] * x + facing[1] * y + facing[2] * z);
    for (const vertex of corners) error.addPlane(vertex, facing, offset, area);
  }
  return error;
}

/**
 * Упрощает сетку до нужного числа треугольников. Сначала стягивает рёбра, без которых форма почти не
 * меняется.
 */
export function simplify(surface: Surface, target: number): Surface {
  const vertexCount = surface.points.length / 3;
  const mesh = createShrinkingMesh(surface);
  const error = measureShape(mesh, vertexCount);
  const edges = createCheapestFirst<Edge>();
  const versions = new Int32Array(vertexCount);
  const versionsOf = (a: number, b: number) => [versions[a], versions[b]] as [number, number];

  /** Выбирает, в какой точке сойдутся концы ребра, и узнаёт, чего это будет стоить. */
  function addEdge(a: number, b: number) {
    const [from, to] = [mesh.pointOf(a), mesh.pointOf(b)];
    const square = squareBetween(from, to);
    const middle = from.map((value, axis) => (value + (to[axis] as number)) / 2) as Vector;
    const candidates = [from, to, middle];
    const best = error.findBestPoint(a, b);
    if (best && squareBetween(best, from) < 4 * square) candidates.push(best);
    let least = Infinity;
    let point = from;
    for (const candidate of candidates) {
      const loss = error.measure(a, b, candidate);
      if (loss < least) {
        least = loss;
        point = candidate;
      }
    }
    // Из одинаково безвредных рёбер первым стягивается короткое.
    const cost = Math.max(least, 0) + square * square * 2e-3 + square * 1e-9;
    edges.add({ cost, a, b, versions: versionsOf(a, b), point });
  }

  function isOutdated({ a, b, versions: [versionA, versionB] }: Edge) {
    return versions[a] !== versionA || versions[b] !== versionB || a === b;
  }

  /** У концов обычного ребра ровно два общих соседа. Иначе поверхность слиплась бы сама с собой. */
  function canJoin({ a, b, point }: Edge): boolean {
    const nearB = mesh.around(b);
    const common = [...mesh.around(a)].filter(
      (each) => each !== a && each !== b && nearB.has(each),
    );
    return common.length === 2 && !turnsOver(mesh, a, b, point) && !turnsOver(mesh, b, a, point);
  }

  function join({ a, b, point }: Edge) {
    error.join(a, b);
    mesh.join(a, b, point);
    versions[a] = (versions[a] as number) + 1;
    versions[b] = goneVersion;
    for (const neighbour of mesh.around(a)) if (neighbour !== a) addEdge(a, neighbour);
  }

  for (let face = 0; face < surface.triangles.length / 3; face++) {
    const corners = mesh.cornersOf(face);
    corners.forEach((a, corner) => {
      const b = corners[(corner + 1) % 3] as number;
      if (a < b) addEdge(a, b);
    });
  }
  while (mesh.countFaces() > target) {
    const edge = edges.take();
    if (!edge) break;
    if (!isOutdated(edge) && canJoin(edge)) join(edge);
  }
  return mesh.finish();
}
