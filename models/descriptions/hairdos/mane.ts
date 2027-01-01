import { mix } from "../../build/geometry/numbers.ts";
import { layFringe } from "./fringe.ts";
import { BACK, createHanging, FACE, type HangingStrand, SPLIT } from "./hanging-strand.ts";
import type { HeadMap } from "./head-map.ts";
import { layShortNape } from "./short-nape.ts";
import type { StrandLayer } from "./strand-layer.ts";
import { fine } from "./widths.ts";

/** До этого угла пряди ложатся за ухо. Они лежат чаще, чем на затылке. */
const BEHIND_EAR = SPLIT + 12;

type Layer = {
  /** Сколько прядей и между какими углами. */
  places: [count: number, from: number, to: number][];
  /** Размеры пряди. Каждый раз выбирает новые случайные числа. */
  look: (pick: StrandLayer["pick"]) => Omit<HangingStrand, "side" | "angle">;
};

/** Слои волос с одной стороны, от кожи наружу. */
const layers: Layer[] = [
  // Тёмная подкладка не даёт увидеть сквозь волосы шею и пустоту.
  {
    places: [[4, FACE + 3, SPLIT - 3]],
    look: (pick) => ({
      height: 0.006,
      length: pick(0.5, 0.56),
      width: 0.054,
      thickness: 0.02,
      shade: 0.55,
      segments: 15,
    }),
  },
  {
    places: [
      [3, SPLIT, BEHIND_EAR],
      [9, BEHIND_EAR, BACK],
    ],
    look: (pick) => ({
      height: 0.006,
      length: pick(0.5, 0.58),
      width: 0.06,
      thickness: 0.02,
      shade: 0.52,
      segments: 15,
    }),
  },
  // Крупные пряди в два ряда.
  {
    places: [[5, FACE + 2, SPLIT - 2]],
    look: (pick) => ({
      height: 0.024,
      length: pick(0.56, 0.64),
      width: pick(0.044, 0.056),
      thickness: 0.034,
      shade: pick(0.74, 0.9),
    }),
  },
  {
    places: [
      [3, SPLIT, BEHIND_EAR],
      [9, BEHIND_EAR, BACK],
    ],
    look: (pick) => ({
      height: 0.024,
      length: pick(0.56, 0.66),
      width: pick(0.05, 0.064),
      thickness: 0.034,
      shade: pick(0.72, 0.88),
    }),
  },
  {
    places: [[6, FACE, SPLIT - 1]],
    look: (pick) => ({
      height: 0.04,
      length: pick(0.58, 0.7),
      width: pick(0.032, 0.05),
      thickness: 0.034,
      shade: pick(0.92, 1.14),
    }),
  },
  {
    places: [
      [4, SPLIT, BEHIND_EAR],
      [11, BEHIND_EAR, BACK],
    ],
    look: (pick) => ({
      height: 0.042,
      length: pick(0.58, 0.7),
      width: pick(0.04, 0.058),
      thickness: 0.034,
      shade: pick(0.88, 1.12),
    }),
  },
  // Тонкие пряди сверху: из них складываются гладкие прямые волосы.
  {
    places: [[5, FACE - 2, SPLIT]],
    look: (pick) => ({
      height: 0.056,
      length: pick(0.54, 0.72),
      width: pick(0.01, 0.018),
      thickness: 0.016,
      shade: pick(1.02, 1.2),
      shape: fine,
    }),
  },
  {
    places: [[7, SPLIT, BACK]],
    look: (pick) => ({
      height: 0.06,
      length: pick(0.54, 0.72),
      width: pick(0.011, 0.02),
      thickness: 0.017,
      shade: pick(1, 1.18),
      shape: fine,
    }),
  },
];
const strayCount = 8;

/** Длинные распущенные волосы: пробор, редкая чёлка до бровей и прямые пряди до груди. */
export function growMane(strands: StrandLayer, head: HeadMap) {
  const { pick } = strands;
  const hang = createHanging(strands, head);

  /** Углы прядей, которые разложены почти поровну. */
  const spread = ([count, from, to]: Layer["places"][number]) =>
    Array.from({ length: count }, (_, index) =>
      mix(from, to, (index + 0.5 + pick(-0.5, 0.5) * 0.5) / count),
    );

  for (const side of [-1, 1]) {
    for (const { places, look } of layers) {
      for (const angle of places.flatMap(spread)) hang({ side, angle, ...look(pick) });
    }
  }
  layFringe(strands, head);
  // Несколько волосков выбиваются из причёски.
  for (let index = 0; index < strayCount; index++) {
    hang({
      side: index % 2 ? 1 : -1,
      angle: pick(FACE, BACK),
      height: pick(0.066, 0.074),
      length: pick(0.4, 0.66),
      width: pick(0.004, 0.006),
      thickness: 0.006,
      segments: 22,
      shade: 1.1,
      shape: fine,
    });
  }
  layShortNape(strands, head);
}
