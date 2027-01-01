import { expect, test } from "vitest";
import type { Bone, Motion, Vector } from "../model-description.ts";
import { boneNumber, carry, durationOf, momentsOf, type Place, pose } from "./pose.ts";
import {
  around,
  between,
  combine,
  degree,
  noRotation,
  reverse,
  rotationOfAxes,
  turn,
} from "./rotations.ts";

const quarter = around([0, 0, 1], 90 * degree);
const bones: Bone[] = [
  { name: "root", parent: -1, place: [1, 0, 0], rotation: noRotation },
  { name: "arm", parent: 0, place: [0, 2, 0], rotation: noRotation },
];
const swing: Motion = {
  name: "Swing",
  tracks: [
    {
      name: "root",
      path: "rotation",
      times: [0, 1],
      values: [...noRotation, ...quarter],
      mode: "LINEAR",
    },
    { name: "arm", path: "translation", times: [0, 2], values: [0, 2, 0, 0, 4, 0], mode: "LINEAR" },
    { name: "arm", path: "scale", times: [0, 2], values: [1, 1, 1, 5, 5, 5], mode: "LINEAR" },
  ],
};
const close = ([x, y, z]: Vector) => [
  expect.closeTo(x, 6),
  expect.closeTo(y, 6),
  expect.closeTo(z, 6),
];
const placeOf = (places: Place[], bone: string) => places[boneNumber(bones, bone)] as Place;

test("без движения кости стоят там, где их поставили", () => {
  expect(placeOf(pose(bones), "arm").place).toEqual([1, 2, 0]);
});

test("кость идёт за своей опорой, а растяжение на её место не влияет", () => {
  expect(placeOf(pose(bones, swing, 1), "arm").place).toEqual(close([-2, 0, 0]));
});

test("между ключами движение идёт плавно, а после последнего стоит", () => {
  const halfway = turn(around([0, 0, 1], 45 * degree), [0, 2.5, 0]);
  expect(placeOf(pose(bones, swing, 0.5), "arm").place).toEqual(
    close([1 + halfway[0], halfway[1], 0]),
  );
  expect(pose(bones, swing, 9)).toEqual(pose(bones, swing, 2));
});

test("из двух записей одного поворота движение берёт ближнюю", () => {
  const far = quarter.map((value) => -value);
  const track = { name: "root", path: "rotation", times: [0, 1], mode: "LINEAR" } as const;
  const flipped = { name: "Far", tracks: [{ ...track, values: [...noRotation, ...far] }] };
  const plain = { name: "Near", tracks: [{ ...track, values: [...noRotation, ...quarter] }] };
  expect(pose(bones, flipped, 0.3)).toEqual(pose(bones, plain, 0.3));
});

test("движение длится до последнего ключа, и промежутки его делят поровну", () => {
  expect(durationOf(swing)).toBe(2);
  expect([...momentsOf(swing, 2)]).toEqual([0, 0.5, 1, 1.5, 2]);
  expect([...momentsOf(swing, 0.1)]).toEqual([0, 1, 2]);
});

test("точка на теле переезжает вместе с костью", () => {
  const rest = placeOf(pose(bones), "root");
  const now = placeOf(pose(bones, swing, 1), "root");
  expect(carry(rest, now, [3, 0, 0])).toEqual(close([1, 2, 0]));
});

test("движение из нескольких ключей проходит через каждый, а между ними идёт по своему отрезку", () => {
  const time = [0, 1, 3];
  const v = [0, 0, 0, 0, 2, 0, 0, 6, 0];
  const track = {
    name: "root",
    path: "translation",
    times: time,
    values: v,
    mode: "LINEAR",
  } as const;
  const heightAt = (moment: number) =>
    placeOf(pose(bones, { name: "Rise", tracks: [track] }, moment), "root").place[1];
  expect([0, 0.5, 1, 2, 3].map(heightAt)).toEqual([0, 1, 2, 4, 6]);
});

test("два поворота подряд дают то же, что один составной", () => {
  const first = around([1, 2, 3], 0.7);
  const second = around([-2, 0.5, 1], 1.9);
  const vector: Vector = [0.3, -0.7, 0.2];
  expect(turn(combine(second, first), vector)).toEqual(close(turn(second, turn(first, vector))));
  expect(Math.hypot(...turn(first, vector))).toBeCloseTo(Math.hypot(...vector), 9);
});

test.each([
  ["небольшой", [1, 2, 3], 0.4],
  ["почти вокруг оси X", [5, 1, 1], 3],
  ["почти вокруг оси Y", [1, 5, 2], 3],
  ["почти вокруг оси Z", [1, 2, 5], 3],
] satisfies [string, Vector, number][])(
  "поворот по трём осям ставит их туда, куда просили: %s",
  (_case, axis, angle) => {
    const turned = (vector: Vector) => turn(around(axis, angle), vector);
    const axes = [turned([1, 0, 0]), turned([0, 1, 0]), turned([0, 0, 1])] as const;
    const rotation = rotationOfAxes(...axes);
    expect(turn(rotation, [1, 0, 0])).toEqual(close(axes[0]));
    expect(turn(rotation, [0, 1, 0])).toEqual(close(axes[1]));
    expect(turn(rotation, [0, 0, 1])).toEqual(close(axes[2]));
    expect(turn(reverse(rotation), axes[0])).toEqual(close([1, 0, 0]));
    expect(turn(reverse(rotation), axes[1])).toEqual(close([0, 1, 0]));
  },
);

test("обратный поворот возвращает вектор на место", () => {
  const vector: Vector = [0.3, -0.7, 0.2];
  expect(turn(combine(reverse(quarter), quarter), vector)).toEqual(close(vector));
});

const directions: [string, Vector, Vector][] = [
  ["в соседнюю сторону", [1, 0, 0], [0, 0, 1]],
  ["в противоположную", [0, 1, 0], [0, -1, 0]],
  ["в противоположную вдоль X", [1, 0, 0], [-1, 0, 0]],
];
test.each(directions)("поворот от одного направления к другому: %s", (_case, from, to) => {
  expect(turn(between(from, to), from)).toEqual(close(to));
});

const turns: [string, Vector, number][] = [
  ["небольшой", [1, 0.1, 0], 10],
  ["почти назад вокруг X", [1, 0.1, 0], 170],
  ["почти назад вокруг Y", [0.1, 1, 0], 170],
  ["почти назад вокруг Z", [0, 0.1, 1], 170],
];
test.each(turns)("поворот узнаётся по трём осям: %s", (_case, axis, angle) => {
  const rotation = around(axis, angle * degree);
  const axes = [
    turn(rotation, [1, 0, 0]),
    turn(rotation, [0, 1, 0]),
    turn(rotation, [0, 0, 1]),
  ] as const;
  expect(turn(rotationOfAxes(...axes), [1, 2, 3])).toEqual(close(turn(rotation, [1, 2, 3])));
});
