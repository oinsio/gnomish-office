import { useState } from "react";
import type { FloorPlan } from "../../scene/workshop-plan.ts";
import { type Staging, stageWorkshop } from "../../scene/workshop-staging.ts";
import type { WorkshopSituation } from "../../workshop/workshop-situation.ts";

type Staged = { situation: WorkshopSituation | null; plan: FloorPlan; staging: Staging | null };

/**
 * Расстановка по этой обстановке. Она помнит прежнюю, чтобы кубы не перескакивали без причины, а в
 * новом зале начинает заново.
 */
export function useStaging(situation: WorkshopSituation | null, plan: FloorPlan): Staging | null {
  const stage = (previous?: Staging | null): Staged => ({
    situation,
    plan,
    staging: situation && stageWorkshop(situation, plan, previous ?? undefined),
  });
  const [kept, setKept] = useState(() => stage());
  if (kept.situation === situation && kept.plan === plan) return kept.staging;
  const next = stage(kept.plan === plan ? kept.staging : null);
  setKept(next);
  return next.staging;
}
