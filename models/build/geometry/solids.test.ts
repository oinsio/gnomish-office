import { expect, test } from "vitest";
import type { Shape, Vector } from "../model-description.ts";
import * as solids from "./solids.ts";

const middle: Vector = [1, 2, 3];
/** Точка, сдвинутая от середины тела. */
const at = (shape: Shape, [x, y, z]: Vector) => shape(middle[0] + x, middle[1] + y, middle[2] + z);

const { box, capsule, disc, discX, discY, ellipsoid, gear, ring, sphere, tube } = solids;
const plate = disc(middle, 0.5, 0.1);

const cases: [string, Shape, Vector, number][] = [
  ["шар: середина", sphere(middle, 0.5), [0, 0, 0], -0.5],
  ["шар: снаружи", sphere(middle, 0.5), [0, 3, 4], 4.5],
  ["эллипсоид: конец длинной оси", ellipsoid(middle, [1, 2, 3]), [0, 0, 3], 0],
  ["эллипсоид: середина", ellipsoid(middle, [1, 2, 3]), [0, 0, 0], -1],
  ["капсула: сбоку", capsule(middle, [1, 4, 3], 0.1), [0.5, 1, 0], 0.4],
  ["капсула: за концом", capsule(middle, [1, 4, 3], 0.1, 0.3), [0, 3, 0], 0.7],
  ["ящик: над крышкой", box(middle, [1, 2, 3]), [0, 2.5, 0], 0.5],
  ["ящик: внутри у стенки", box(middle, [1, 2, 3]), [0.9, 0, 0], -0.1],
  ["диск: над серединой", plate, [0, 0, 0.3], 0.2],
  ["диск: сбоку", plate, [0.8, 0, 0], 0.3],
  ["диск с осью Y: над серединой", discY(middle, 0.5, 0.1), [0, 0.3, 0], 0.2],
  ["диск с осью X: над серединой", discX(middle, 0.5, 0.1), [0.3, 0, 0], 0.2],
  ["кольцо: в дырке", ring(middle, 1, 0.1), [0, 0, 0], 0.9],
  ["кольцо: внутри обода", ring(middle, 1, 0.1), [0, 1, 0], -0.1],
  ["труба: в дырке", tube(middle, 1, [0.1, 0.5]), [0, 0, 0], 0.9],
  ["труба: в стенке", tube(middle, 1, [0.1, 0.5]), [1, 0, 0], -0.1],
];

test.each(cases)("расстояние до тела: %s", (_case, shape, point, distance) => {
  expect(at(shape, point)).toBeCloseTo(distance, 6);
});

test("у шестерёнки есть зубцы и впадины, а в середине дырка", () => {
  const wheel = gear(1, 0.2, 10);
  const along = (angle: number, radius: number) =>
    wheel(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
  const rim = Array.from({ length: 100 }, (_, i) => along((i / 100) * Math.PI * 2, 1));
  const crossings = rim.filter((value, i) => value < 0 && (rim[(i + 1) % 100] as number) >= 0);
  expect(crossings).toHaveLength(10);
  expect(along(0, 3)).toBeGreaterThan(1);
});

test("полоса лежит на заданной высоте над телом и не выходит за свой край", () => {
  const strip = solids.strip(0.1, 0.02, 0.005);
  expect(strip(0.1, -1)).toBeCloseTo(-0.02, 6);
  expect(strip(0.2, -1)).toBeCloseTo(0.08, 6);
  expect(strip(0.1, 0.3)).toBeCloseTo(0.3, 6);
});
