import type { Chance } from "../../shared/chance.ts";
import type { Action } from "../roles.ts";
import type { ActorPassport } from "./model-passport.ts";

/** Через столько секунд персонаж меняет движение, если у действия их несколько. */
const changeSeconds = 7.5;

export type Motion = NonNullable<ActorPassport["motions"][Action]>[number];

/** Один персонаж и движение, которое он сейчас играет. Случай даёт число от нуля до единицы. */
export function createMotionChoice(motions: ActorPassport["motions"], chance: Chance) {
  let shown: { action: Action; motion: Motion | undefined; seconds: number } | undefined;

  // Requirement: scene/model-actions / Действие без движения
  const motionsOf = (action: Action) => motions[action] ?? motions.stand ?? [];

  const pick = (from: readonly Motion[]) => from[Math.floor(chance() * from.length)];

  // Requirement: scene/model-actions / Несколько движений у действия
  /** Движение, которым показать действие в следующие секунды. Без него персонаж неподвижен. */
  function next(action: Action, seconds: number): Motion | undefined {
    if (shown?.action !== action) {
      shown = { action, motion: pick(motionsOf(action)), seconds: 0 };
    } else if (shown.seconds >= changeSeconds) {
      const { motion } = shown;
      const others = motionsOf(action).filter((other) => other !== motion);
      shown = { action, motion: pick(others) ?? motion, seconds: 0 };
    }
    shown.seconds += seconds;
    return shown.motion;
  }
  return { next };
}
