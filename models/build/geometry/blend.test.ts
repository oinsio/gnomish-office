import fc from "fast-check";
import { expect, test } from "vitest";
import { cut, smax, smin } from "./blend.ts";
import { clamp, mix, step } from "./numbers.ts";

test("посередине перехода тело на четверть ширины толще", () => {
  expect(smin(0.5, 0.5, 0.2)).toBeCloseTo(0.45, 9);
  expect(smax(0.5, 0.5, 0.2)).toBeCloseTo(0.55, 9);
});

test("за пределами перехода остаётся ближайшее тело", () => {
  expect(smin(0.1, 0.9, 0.2)).toBe(0.1);
  expect(smax(0.1, 0.9, 0.2)).toBe(0.9);
});

test("вырез убирает из тела то, что внутри другого", () => {
  expect(cut(-1, -0.5)).toBe(0.5);
  expect(cut(-1, 2)).toBe(-1);
});

test("порядок тел ничего не меняет", () => {
  const distance = fc.double({ min: -1, max: 1, noNaN: true });
  const width = fc.double({ min: 0.001, max: 1, noNaN: true });
  fc.assert(fc.property(distance, distance, width, (a, b, w) => smin(a, b, w) === smin(b, a, w)));
});

test("плавный рост начинается и кончается на границах, а посередине равен половине", () => {
  expect([1, 2, 3, 4, 5].map((value) => step(2, 4, value))).toEqual([0, 0, 0.5, 1, 1]);
  expect(step(2, 4, 2.5)).toBe(0.15625);
  expect(step(4, 2, 2.5)).toBe(0.84375);
});

test("число не выходит за границы, а середина лежит между двумя числами", () => {
  expect([clamp(-1), clamp(0.3), clamp(2), clamp(5, 1, 3)]).toEqual([0, 0.3, 1, 3]);
  expect(mix(2, 6, 0.25)).toBe(3);
});
