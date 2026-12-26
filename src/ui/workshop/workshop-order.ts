import { useState } from "react";
import type { StatusReport } from "../../observation/contract.ts";
import { accentColors } from "../../scene/look.ts";
import type { ModelSet } from "../../scene/model-sets.ts";
import type { SceneOrder, SceneTheme } from "../../scene/scene-order.ts";
import { buildFloorPlan } from "../../scene/workshop-plan.ts";
import type { Chance } from "../../shared/chance.ts";
import type { Clock } from "../../shared/clock.ts";
import type { Look } from "../look-settings/look-choice.ts";
import { useShownDaytime } from "./shown-daytime.ts";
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

/** Прежнее значение, пока новое ему равно. Сведения приходят часто, но меняются редко. */
function useSteady<Value>(value: Value): Value {
  const [kept, setKept] = useState(value);
  if (kept === value || JSON.stringify(kept) === JSON.stringify(value)) return kept;
  setKept(value);
  return value;
}

/** Заказ для сцены. Он меняется, только когда в цехе и правда что-то стало другим. */
export function useSceneOrder(settings: OrderSettings): SceneOrder {
  const { known, report, modelSet, look, theme, clock, chance } = settings;
  const daytime = useShownDaytime(look, clock);
  const sign = useWorkshopSign({ report, modelSet, chance });
  return useSteady({
    plan: buildFloorPlan(known.pipeline, known.workLimit),
    passports: modelSet.passports,
    theme,
    accent: accentColors[look["accent-color"]],
    daytime,
    sign,
  });
}
