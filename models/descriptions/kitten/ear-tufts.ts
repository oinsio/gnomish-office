import { createRandom, createSpread } from "../../build/geometry/noise.ts";
import { mix } from "../../build/geometry/numbers.ts";
import { add, scale, unit } from "../../build/geometry/vectors.ts";
import type { Shape, Vector } from "../../build/model-description.ts";
import { earFrame, inShell } from "./ear.ts";
import { headPiece } from "./fur-flow.ts";
import { createFur } from "./fur-strands.ts";
import type { KittenHead } from "./kitten.ts";

const { PI, sin } = Math;

/** Волоски в ушах белые наполовину. */
const paleMarks = [0, 0.62, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
const hairCount = 20;

/** Точка левой стороны остаётся на месте, а для правой стороны отражается. */
export const onSide = (side: number, [x, y, z]: Vector): Vector => [side * x, y, z];

/**
 * Пучки внутри ушей: светлые волоски растут от внутреннего края и прикрывают раковину. У кёрла вместо
 * них свои кисточки, поэтому это отдельная сетка.
 */
export function tufts(head: KittenHead, body: Shape) {
  const random = createRandom(17);
  const spread = createSpread(random);
  const { mesh, addStrand } = createFur(random, head, body);
  const normal = earFrame.direct(-0.2, 0, 1);

  function addHair(side: number, index: number) {
    const place = index / (hairCount - 1);
    const across = mix(-0.066, -0.034, place) + spread(-0.006, 0.006);
    const root = inShell(across, -0.01 + index * 0.007, 0.012);
    const way = unit(earFrame.direct(spread(0.35, 0.7), spread(0.7, 1.1), 0.25));
    const long = spread(0.075, 0.115) * mix(1, 0.6, place);
    addStrand({
      piece: headPiece,
      path: (share) => {
        const arch = scale(normal, 0.012 * sin(PI * share * 0.8));
        return onSide(side, add(root, add(scale(way, long * share), arch)));
      },
      normal: onSide(side, normal),
      width: spread(0.0045, 0.0075),
      height: 0.003,
      tone: spread(0.95, 1.1),
      root: 0.8,
      ownMarks: paleMarks,
    });
  }

  for (const side of [1, -1]) {
    for (let index = 0; index < hairCount; index++) addHair(side, index);
  }
  return mesh;
}
