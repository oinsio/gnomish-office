import type { Surface, Vector } from "../model-description.ts";
import { cross, subtract, vectorAt } from "./vectors.ts";

/** Треугольник без площади тоже должен куда-то смотреть, поэтому на ноль не делим. */
const smallestSize = 1e-12;

/** Номер ребра, одинаковый для обоих треугольников, которые им соединены. */
const edgeKey = (a: number, b: number) => (a < b ? a * 1e7 + b : b * 1e7 + a);

/** Соседи каждого треугольника через общее ребро. */
function findNeighbours(faces: Vector[]): number[][] {
  const neighbours: number[][] = faces.map(() => []);
  const openEdges = new Map<number, number>();
  faces.forEach(([a, b, c], face) => {
    for (const edge of [edgeKey(a, b), edgeKey(b, c), edgeKey(c, a)]) {
      const other = openEdges.get(edge);
      if (other === undefined) {
        openEdges.set(edge, face);
        continue;
      }
      neighbours[face]?.push(other);
      neighbours[other]?.push(face);
    }
  });
  return neighbours;
}

/** Направления треугольников, их площади и соседи. */
export function inspectFaces({ points, triangles }: Surface) {
  const faces = Array.from({ length: triangles.length / 3 }, (_, face) =>
    vectorAt(triangles, face),
  );
  const areas: number[] = [];
  const facings = faces.map((corners) => {
    const [a, b, c] = corners.map((vertex) => vectorAt(points, vertex)) as [Vector, Vector, Vector];
    const facing = cross(subtract(b, a), subtract(c, a));
    const size = Math.hypot(...facing) || smallestSize;
    areas.push(size / 2);
    return facing.map((value) => value / size) as Vector;
  });
  const neighbours = findNeighbours(faces);
  return {
    count: faces.length,
    areaOf: (face: number) => areas[face] as number,
    facingOf: (face: number) => facings[face] as Vector,
    neighboursOf: (face: number) => neighbours[face] as number[],
  };
}
