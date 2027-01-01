import type { StatusReport } from "../../observation/contract.ts";
import { accentColors } from "../../scene/look.ts";
import type { ModelSet } from "../../scene/model-sets.ts";
import type { SceneOrder, SceneTheme } from "../../scene/scene-order.ts";
import { buildFloorPlan } from "../../scene/workshop-plan.ts";
import type { Chance } from "../../shared/chance.ts";
import type { Clock } from "../../shared/clock.ts";
import { countCheckersStaff } from "../../workshop/staff.ts";
import { readCoatOrder } from "../look-settings/coat-order.ts";
import type { Look } from "../look-settings/look-choice.ts";
import { useShownDaytime } from "./shown-daytime.ts";
import { numberStation } from "./station-label.ts";
import { useSteady } from "./steady-value.ts";
import type { KnownPipeline } from "./workshop-obstacle.ts";
import { useWorkshopSign } from "./workshop-sign.ts";

export type OrderSettings = {
  known: KnownPipeline;
  report: StatusReport | undefined;
  modelSet: ModelSet;
  look: Look;
  theme: SceneTheme;
  clock: Clock;
  chance: Chance;
};

/** Заказ для сцены. Он меняется, только когда в цехе и правда что-то стало другим. */
export function useSceneOrder(settings: OrderSettings): SceneOrder {
  const { known, report, modelSet, look, theme, clock, chance } = settings;
  const daytime = useShownDaytime(look, clock);
  const sign = useWorkshopSign({ report, modelSet, chance });
  const plan = useSteady(
    buildFloorPlan(known.pipeline, known.workLimit, countCheckersStaff(known.workLimit)),
  );
  const { coats } = modelSet.passports.kitten;
  return useSteady({
    plan,
    stationLabels: plan.stations.map(({ name }, index) => ({
      number: numberStation(index),
      name,
    })),
    stationLabelStyle: modelSet.stationLabelStyle,
    passports: modelSet.passports,
    gnomes: modelSet.gnomes,
    coatOrder: readCoatOrder(look["coat-orders"], { code: modelSet.code, coats }),
    theme,
    accent: accentColors[look["accent-color"]],
    daytime,
    sign,
  });
}
