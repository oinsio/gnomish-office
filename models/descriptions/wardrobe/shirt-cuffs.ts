// Рукава кончаются под локтем: закатаны или связаны резинкой.
import { strip } from "../../build/geometry/solids.ts";
import type { Shape } from "../../build/model-description.ts";
import { crease } from "../gnomes/figure.ts";
import { cloth, rgb } from "../paint.ts";
import { ribbedCloth } from "./ribbed-cloth.ts";
import { cuffX, type ShirtCut } from "./shirt-cut.ts";
import type { ShirtPiece } from "./shirt-piece.ts";
import { sleeveHeight } from "./shirt-weave.ts";

const { abs, atan2, cos, min, sin, sqrt } = Math;

const fromArm = (y: number, z: number) => sqrt((y - sleeveHeight) ** 2 + z * z);
const aroundArm = (y: number, z: number) => atan2(z, y - sleeveHeight);

type Cuff = Pick<ShirtPiece, "shape" | "relief" | "paintSpot">;

/** Закатанный рукав: два валика ткани один над другим. */
function rolledCuff({ figure: { arm }, style, print }: ShirtCut): Cuff {
  const color = rgb(style.trim);
  return {
    shape: (x, y, z) => {
      const aside = fromArm(y, z);
      const angle = aroundArm(y, z);
      const wave = 0.004 * sin(angle * 3);
      const outer = sqrt(((x - cuffX - 0.006) * 0.9) ** 2 + (aside - arm * 0.8) ** 2);
      const inner = sqrt(((x - cuffX + 0.02) * 0.8) ** 2 + (aside - arm * 0.87 - wave) ** 2);
      return min(outer - 0.029, inner - 0.028) - crease(angle * 0.25, x * 2, 0, 9) * 0.004;
    },
    paintSpot: (spot, paint) => cloth(paint, spot, print(spot.x, spot.y, spot.z, color)),
  };
}

function ribbedCuff({ figure: { arm }, color }: ShirtCut): Cuff {
  const band = strip(0, 0.017, 0.014);
  const cuff: Shape = (x, y, z) =>
    band(fromArm(y, z) - arm * 0.92 - 0.006 * cos((x - cuffX) * 60), abs(x - cuffX) - 0.032);
  const wave: Shape = (_x, y, z) => sin(aroundArm(y, z) * 30);
  return {
    shape: cuff,
    relief: (x, y, z) => cuff(x, y, z) - 0.003 * wave(x, y, z),
    paintSpot: ribbedCloth(color, wave),
  };
}

const CUFFS = { rolled: rolledCuff, ribbed: ribbedCuff };

export const cuffPiece = (shirt: ShirtCut): ShirtPiece => ({
  name: "край рукава",
  mirror: true,
  keep: true,
  min: [0.43, 1.1, -0.18],
  max: [0.6, 1.46, 0.18],
  step: 0.0075,
  triangleCount: 540,
  detail: 1,
  ...CUFFS[shirt.style.cuff](shirt),
});
