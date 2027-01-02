import type { Passports } from "../catalog/model-set.ts";
import type { ShownCharacter } from "../movement/crew.ts";
import { topOf } from "./cube-model.ts";
import type { PropModels } from "./model-files.ts";

/** Насколько прыжок поднимается над прямой от пола до верстака, в метрах. */
const leapHeight = 0.35;

/** Считает, на какой высоте стоит персонаж: на полу, на мебели, на верстаке или в прыжке. */
export function createSupportHeights(models: PropModels, passports: Passports) {
  const tops = {
    workbench: topOf(models.workbench, passports.workbench),
    catBed: topOf(models.catBed, passports.catBed),
    sofa: passports.sofa.seatHeight,
    armchair: passports.armchair.seatHeight,
    arbiterSeat: passports.arbiterSeat.seatHeight,
  };
  return ({ support }: ShownCharacter): number => {
    if (!support) return 0;
    const { role, share } = support;
    return tops[role] * share + leapHeight * Math.sin(Math.PI * share);
  };
}
