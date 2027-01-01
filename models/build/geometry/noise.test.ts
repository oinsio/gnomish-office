import { expect, test } from "vitest";
import { createRandom, layeredNoise, noise } from "./noise.ts";

const points = Array.from({ length: 500 }, (_, i) => [i * 0.37, i * 0.11 - 20, i * 0.053] as const);

test("случайный узор всегда один и тот же", () => {
  expect(points.map((point) => noise(...point))).toEqual(points.map((point) => noise(...point)));
  const [first, again, other] = [createRandom(7), createRandom(7), createRandom(8)];
  const take = (random: () => number) => Array.from({ length: 5 }, random);
  const numbers = take(first);
  expect(take(again)).toEqual(numbers);
  expect(take(other)).not.toEqual(numbers);
});

test("узор бывает и больше нуля, и меньше, но не выходит за единицу", () => {
  const values = points.flatMap((point) => [noise(...point), layeredNoise(...point)]);
  expect(Math.max(...values)).toBeGreaterThan(0.3);
  expect(Math.min(...values)).toBeLessThan(-0.3);
  expect(values.filter((value) => Math.abs(value) > 1)).toEqual([]);
});

test("узор плавный: рядом стоящие точки почти одинаковы", () => {
  const jumps = points.map(([x, y, z]) => Math.abs(noise(x, y, z) - noise(x + 1e-4, y, z)));
  expect(Math.max(...jumps)).toBeLessThan(0.001);
});
