import { expect, test } from "vitest";
import type { Surface, Vector } from "../model-description.ts";
import { sculptSurface } from "./sculpt-surface.ts";
import { simplify } from "./simplify.ts";
import { sphere } from "./solids.ts";
import { compact, normals } from "./surface.ts";
import { cornersAt, cross, dot, subtract, vectorAt } from "./vectors.ts";

const middle: Vector = [0.1, 0.2, 0.3];
const ball = sphere(middle, 0.5);
const box: [Vector, Vector] = [
  [-0.5, -0.4, -0.3],
  [0.7, 0.8, 0.9],
];
const sculpted = sculptSurface(ball, box, 0.05);

const pointsOf = ({ points }: Surface) =>
  Array.from({ length: points.length / 3 }, (_, vertex) => vectorAt(points, vertex));
const facesOf = ({ points, triangles }: Surface) =>
  Array.from({ length: triangles.length / 3 }, (_, face) =>
    cornersAt(points, vectorAt(triangles, face)),
  );

/** Объём тела внутри сетки. Он верен, только если сетка без дыр и все треугольники смотрят наружу. */
const volumeOf = (surface: Surface) =>
  facesOf(surface).reduce((sum, [a, b, c]) => sum + dot(a, cross(b, c)) / 6, 0);

/** Рёбра, у которых треугольник только с одной стороны. */
function openEdges({ triangles }: Surface): string[] {
  const edges = new Set<string>();
  for (let face = 0; face < triangles.length / 3; face++) {
    const [a, b, c] = vectorAt(triangles, face);
    for (const [from, to] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      if (!edges.delete(`${to} ${from}`)) edges.add(`${from} ${to}`);
    }
  }
  return [...edges];
}

const exactVolume = (4 / 3) * Math.PI * 0.5 ** 3;

test("вылепленный шар замкнут, лежит на поверхности и смотрит наружу", () => {
  expect(openEdges(sculpted)).toEqual([]);
  const farthest = Math.max(...pointsOf(sculpted).map((point) => Math.abs(ball(...point))));
  expect(farthest).toBeLessThan(0.001);
  expect(volumeOf(sculpted)).toBeCloseTo(exactVolume, 1);
});

test("если тела в коробке нет, сетка пуста", () => {
  const empty = sculptSurface(sphere([5, 5, 5], 0.5), box, 0.05);
  expect(empty).toEqual({ points: new Float64Array(), triangles: new Int32Array() });
});

test("прореженный шар остаётся замкнутым шаром, а треугольников не больше, чем просили", () => {
  const thinned = simplify(sculpted, 200);
  expect(thinned.triangles.length / 3).toBeLessThanOrEqual(200);
  expect(thinned.triangles.length / 3).toBeGreaterThan(150);
  expect(openEdges(thinned)).toEqual([]);
  expect(volumeOf(thinned)).toBeCloseTo(exactVolume, 1);
  const farthest = Math.max(...pointsOf(thinned).map((point) => Math.abs(ball(...point))));
  expect(farthest).toBeLessThan(0.03);
});

test("направления вершин шара смотрят от его середины", () => {
  const facings = normals(sculpted);
  const likeness = pointsOf(sculpted).map((point, vertex) =>
    dot(vectorAt(facings, vertex), subtract(point, middle)),
  );
  expect(Math.min(...likeness)).toBeGreaterThan(0.49);
});

test("из двух граней у вершины больше значит та, чей угол шире", () => {
  // Первая грань смотрит вдоль Z и занимает у общей вершины 90 градусов, вторая вдоль X и 45.
  const points = Float64Array.from([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1]);
  const triangles = Int32Array.from([0, 1, 2, 0, 2, 3]);
  expect(vectorAt(normals({ points, triangles }), 0)).toEqual([
    expect.closeTo(0.447214, 6),
    0,
    expect.closeTo(0.894427, 6),
  ]);
});

test("вершины, которыми не пользуется ни один треугольник, пропадают", () => {
  const P = Float64Array.from([9, 9, 9, 0, 0, 0, 1, 0, 0, 8, 8, 8, 0, 1, 0]);
  expect(compact({ points: P, triangles: Int32Array.from([1, 2, 4]) })).toEqual({
    points: Float64Array.from([0, 0, 0, 1, 0, 0, 0, 1, 0]),
    triangles: Int32Array.from([0, 1, 2]),
  });
});
