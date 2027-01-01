import type { Surface, Vector } from "../model-description.ts";
import { alongAxis, axesOf } from "./flat-chart.ts";
import type { Patch } from "./patchwork.ts";
import { vectorAt } from "./vectors.ts";

type Flat = [number, number];
/** Треугольник, положенный на плоскость лоскута, и его высота над ней. */
type FlatFace = {
  face: number;
  vertices: Vector;
  corners: [Flat, Flat, Flat];
  height: number;
  min: Flat;
  max: Flat;
};

/** На столько треугольники могут заходить друг на друга: это погрешность счёта. */
const tolerance = 1.5e-4;

function layDown(surface: Surface, patch: Patch): FlatFace[] {
  const [across, along, away] = axesOf(patch);
  return patch.faces.map((face) => {
    const vertices = vectorAt(surface.triangles, face);
    const corners = vertices.map((vertex) => [
      alongAxis(surface, vertex, across),
      alongAxis(surface, vertex, along),
    ]) as FlatFace["corners"];
    const [a, b, c] = corners;
    const heights = vertices.map((vertex) => alongAxis(surface, vertex, away)) as Vector;
    return {
      face,
      vertices,
      corners,
      height: heights[0] + heights[1] + heights[2],
      min: [Math.min(a[0], b[0], c[0]), Math.min(a[1], b[1], c[1])],
      max: [Math.max(a[0], b[0], c[0]), Math.max(a[1], b[1], c[1])],
    };
  });
}

/** Лежит ли треугольник целиком по ту сторону какой-нибудь стороны другого. */
const isBeyondSide = ({ corners }: FlatFace, other: FlatFace): boolean =>
  corners.some((from, corner) => {
    const to = corners[(corner + 1) % 3] as Flat;
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    const size = Math.hypot(dx, dy) || 1;
    return other.corners.every(
      ([x, y]) => (dx * (y - from[1]) - dy * (x - from[0])) / size < tolerance,
    );
  });

const isOverlapping = (a: FlatFace, b: FlatFace) =>
  !a.vertices.some((vertex) => b.vertices.includes(vertex)) &&
  !isBeyondSide(a, b) &&
  !isBeyondSide(b, a);

/** Клетки плоскости, которые задевает треугольник. Сравниваем только тех, кто в одной клетке. */
function* cellsOf({ min, max }: FlatFace, side: number) {
  for (let i = Math.floor(min[0] / side); i <= Math.floor(max[0] / side); i++) {
    for (let j = Math.floor(min[1] / side); j <= Math.floor(max[1] / side); j++) yield i * 1e5 + j;
  }
}

/** Сторона клетки: средний размер треугольника. */
const cellSideFor = (faces: FlatFace[]): number =>
  faces.reduce((sum, { min, max }) => sum + max[0] - min[0] + max[1] - min[1], 0) / faces.length ||
  1;

/**
 * Находит треугольники, которые на плоскости закрыты другими. Так бывает, когда нос нависает над
 * губой.
 */
export function findCovered(surface: Surface, patch: Patch): Set<number> {
  const faces = layDown(surface, patch);
  const side = cellSideFor(faces);
  const cells = new Map<number, FlatFace[]>();
  const covered = new Set<number>();

  function compare(face: FlatFace, other: FlatFace) {
    if (covered.has(face.face) || covered.has(other.face) || !isOverlapping(face, other)) return;
    covered.add(face.height < other.height ? face.face : other.face);
  }

  for (const face of faces) {
    for (const cell of cellsOf(face, side)) {
      const near = cells.get(cell) ?? [];
      for (const other of near) compare(face, other);
      near.push(face);
      cells.set(cell, near);
    }
  }
  return covered;
}
