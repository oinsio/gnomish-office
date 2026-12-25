import { z } from "zod";
import type { ValueOf } from "../shared/named-values.ts";

/** Почему фабрику или проект нельзя скрыть. */
export const HidingRefusal = {
  /** У проекта есть фабрика, поэтому целиком он не скрывается. */
  hasFactory: "hasFactory",
  notFound: "notFound",
} as const;
export type HidingRefusal = ValueOf<typeof HidingRefusal>;

/** Чем кончилась просьба скрыть или вернуть. Повтор просьбы ничего не меняет, но отказом не считается. */
export const HidingOutcome = {
  accepted: "accepted",
  refused: "refused",
  notSaved: "notSaved",
  fileBroken: "fileBroken",
} as const;

export const hidingAnswerSchema = z.discriminatedUnion("outcome", [
  z.object({ outcome: z.literal(HidingOutcome.accepted) }),
  z.object({ outcome: z.literal(HidingOutcome.refused), reason: z.enum(HidingRefusal) }),
  z.object({ outcome: z.literal(HidingOutcome.notSaved), file: z.string() }),
  z.object({ outcome: z.literal(HidingOutcome.fileBroken), file: z.string() }),
]);
export type HidingAnswer = z.infer<typeof hidingAnswerSchema>;
