import { expect, test } from "vitest";
import type { Surface, Vector } from "../model-description.ts";
import { pack } from "./pack.ts";
import { sculptSurface } from "./sculpt-surface.ts";
import { simplify } from "./simplify.ts";
import { box, sphere } from "./solids.ts";
import { unwrap } from "./unwrap.ts";
import { cross, subtract, vectorAt } from "./vectors.ts";

const around: [Vector, Vector] = [
  [-0.6, -0.6, -0.6],
  [0.6, 0.6, 0.6],
];
const ball = simplify(sculptSurface(sphere([0, 0, 0], 0.5), around, 0.05), 400);
const cube = simplify(sculptSurface(box([0, 0, 0], [0.4, 0.4, 0.4]), around, 0.05), 600);

const areaOf = ({ points, triangles }: Surface, face: number) => {
  const [a, b, c] = vectorAt(triangles, face).map((vertex) => vectorAt(points, vertex)) as [
    Vector,
    Vector,
    Vector,
  ];
  return Math.hypot(...cross(subtract(b, a), subtract(c, a))) / 2;
};

/** Площадь треугольника на плоскости. У перевёрнутого она меньше нуля. */
function flatArea(corners: [number, number][]) {
  const [[ax, ay], [bx, by], [cx, cy]] = corners as [
    [number, number],
    [number, number],
    [number, number],
  ];
  return ((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) / 2;
}

/** Площади треугольников сетки и тех же треугольников на развёртке. */
const areasOf = (surface: Surface) =>
  unwrap(surface).flatMap(({ faces, verts, uv }) =>
    faces.map((face) => ({
      solid: areaOf(surface, face),
      flat: flatArea(
        [...vectorAt(surface.triangles, face)].map(
          (vertex) => uv[verts.indexOf(vertex)] as [number, number],
        ),
      ),
    })),
  );

test.each([
  ["шара", ball],
  ["куба", cube],
])("каждый треугольник %s лежит на развёртке ровно один раз", (_case, surface) => {
  const faces = unwrap(surface).flatMap((chart) => chart.faces);
  const all = Array.from({ length: surface.triangles.length / 3 }, (_, face) => face);
  expect(faces.toSorted((a, b) => a - b)).toEqual(all);
});

test("на развёртке треугольники не перевёрнуты и не растянуты", () => {
  const areas = areasOf(ball);
  const sign = Math.sign(areas[0]?.flat as number);
  expect(areas.filter(({ flat }) => flat * sign < -1e-9)).toEqual([]);
  expect(areas.filter(({ flat, solid }) => Math.abs(flat) > solid * 1.001)).toEqual([]);
});

test("у куба лоскутов столько же, сколько граней, или немного больше", () => {
  const large = unwrap(cube).filter(({ faces }) => faces.length > 6);
  expect(large).toHaveLength(6);
});

test("лоскуты на картинке не заходят друг на друга и за её край", () => {
  const charts = unwrap(ball).map((chart) => ({ ...chart, detail: 1 }));
  const placed = pack(charts, 256, 4);
  const places = placed.map(({ x, y, width, height, scale }) => ({
    x,
    y,
    right: x + width * scale,
    top: y + height * scale,
  }));
  const isApart = (a: (typeof places)[number], b: (typeof places)[number]) =>
    a.right + 4 <= b.x || b.right + 4 <= a.x || a.top + 4 <= b.y || b.top + 4 <= a.y;
  expect(placed.map(({ faces }) => faces)).toEqual(charts.map(({ faces }) => faces));
  expect(
    places.filter(({ x, y, right, top }) => x < 4 || y < 4 || right > 252 || top > 252),
  ).toEqual([]);
  const touching = places.filter((a) => places.some((b) => a !== b && !isApart(a, b)));
  expect(touching).toEqual([]);
});

test("подробный лоскут занимает на картинке больше места", () => {
  const square = { faces: [], verts: [], uv: [], width: 1, height: 1 };
  const [plain, detailed] = pack(
    [
      { ...square, detail: 1 },
      { ...square, detail: 2 },
    ],
    256,
    2,
  );
  expect(detailed?.scale).toBe((plain?.scale as number) * 2);
});

test("если места мало даже самым мелким лоскутам, сборка отказывает", () => {
  const charts = Array.from({ length: 50 }, () => ({
    faces: [],
    verts: [],
    uv: [],
    width: 1,
    height: 1,
    detail: 1,
  }));
  expect(() => pack(charts, 8, 4)).toThrow("лоскуты не помещаются на картинку");
});
