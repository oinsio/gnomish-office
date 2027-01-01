import { expect, test } from "vitest";
import type { Vector } from "../../build/model-description.ts";
import { headShape } from "./head-shape.ts";
import { type GnomeName, KINDS } from "./kinds.ts";
import { weighGnome } from "./weigh.ts";

/** Кости, которые ведут точку основы бороды. Кости с нулевой долей пропущены. */
function beardBaseBones(name: GnomeName, point: Vector) {
  const weigh = weighGnome(KINDS[name]);
  const bones = weigh("основа бороды", `Gnome_${headShape(name).beard?.node}`, point, undefined);
  return bones.filter(([, share]) => share > 0);
}

const lowOnTheLeft: Vector = [0.2, 1.2, 0.2];

test("Низ основы у деда ведёт левая прядь, а не голова", () => {
  expect(beardBaseBones("elder", lowOnTheLeft)).toEqual([["beard.l", 1]]);
});

test("Верх основы у деда ведёт голова", () => {
  expect(beardBaseBones("elder", [0.2, 1.5, 0.2])).toEqual([["head", 1]]);
});

test("Низ основы у седого гнома ведёт средняя прядь, потому что борода собрана в кольцо", () => {
  expect(beardBaseBones("sage", lowOnTheLeft)).toEqual([["beard.m", 1]]);
});

test("Кольцо целиком ведёт средняя прядь, даже у верхнего края", () => {
  const weigh = weighGnome(KINDS.sage);
  expect(weigh("кольцо бороды", "Gnome_Beard", [0.05, 1.3, 0.3], undefined)).toEqual([
    ["beard.m", 1],
  ]);
});
