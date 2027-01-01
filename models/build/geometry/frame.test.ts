import { expect, test } from "vitest";
import type { Vector } from "../model-description.ts";
import { curve } from "./curve.ts";
import { Frame, facingOf, findLanding, inFrame, landOn } from "./frame.ts";
import { sphere } from "./solids.ts";

const close = (point: Vector) => point.map((value) => expect.closeTo(value, 3));
const ball = sphere([0, 1, 0], 0.5);

test("поверхность шара смотрит от его середины", () => {
  const facing = facingOf(ball, [0.3, 1.4, 0]);
  expect(facing[0]).toBeCloseTo(0.6, 4);
  expect(facing[1]).toBeCloseTo(0.8, 4);
  expect(facing[2]).toBeCloseTo(0, 4);
});

test("луч останавливается на поверхности и ставит там оси", () => {
  const frame = landOn(ball, [0, 1, 2], [0, 0, -1]);
  expect(frame.origin[2]).toBeCloseTo(0.5, 2);
  expect(frame.direct(0, 0, 1)).toEqual(close([0, 0, 1]));
});

test("луч мимо тела не даёт собрать модель", () => {
  expect(() => landOn(ball, [0, 5, 2], [0, 0, 1])).toThrow("луч из точки 0,5,2 прошёл мимо тела");
  expect(findLanding(ball, [0, 5, 2], [0, 0, 1])).toBeUndefined();
});

test("точка в местных осях и обратно остаётся на месте", () => {
  const frame = new Frame([1, 2, 3], [1, 0, 0]);
  const { X, Y, Z } = frame.at(1, 2.5, 3);
  expect([X, Y, Z]).toEqual(close([0, 0.5, 0]));
  expect(frame.out(0.1, 0.2, 0.3)).toEqual(close([1.3, 2.2, 2.9]));
  const ahead = inFrame(frame, sphere([0, 0, 2], 0.5));
  expect(ahead(3, 2, 3)).toBeCloseTo(-0.5, 9);
});

test("у наклонных осей точка возвращается на место, а длины не меняются", () => {
  const frame = new Frame([1, 2, 3], [0.3, -0.5, 0.8], [0.2, 1, 0.1]);
  const point: Vector = [0.4, -1.2, 2.5];
  const { X, Y, Z } = frame.at(...point);
  expect(frame.out(X, Y, Z)).toEqual(close(point));
  expect(Math.hypot(X, Y, Z)).toBeCloseTo(Math.hypot(0.6, 3.2, 0.5), 9);
  expect(Math.hypot(...frame.direct(3, 4, 12))).toBeCloseTo(13, 9);
  // Ось Z смотрит вперёд, а ось Y остаётся сверху.
  const ahead = [0.3, -0.5, 0.8].map((value) => value / Math.hypot(0.3, -0.5, 0.8));
  expect(frame.direct(0, 0, 1)).toEqual(close(ahead as Vector));
  expect(frame.direct(0, 1, 0)[1]).toBeGreaterThan(0.8);
});

test("кривая между точками плавная: над двумя равными она чуть выгибается", () => {
  const arch = curve([
    [0, 0, 0],
    [1, 1, 0],
    [2, 1, 0],
    [3, 0, 0],
  ]);
  expect(arch(0.5)).toEqual(close([1.5, 1.125, 0]));
  expect(arch(0.5 + 1 / 12)).toEqual(close([1.75, 1.094, 0]));
});

test("кривая проходит через концы и точки между ними", () => {
  const points: Vector[] = [
    [0, 0, 0],
    [1, 2, 0],
    [2, 0, 1],
  ];
  const line = curve(points);
  expect([line(0), line(0.5), line(1)]).toEqual(points);
});
