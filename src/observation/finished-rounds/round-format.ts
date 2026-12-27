import { z } from "zod";
import { Temporal } from "../../shared/clock.ts";
import { CheckOutcome, Happening, type TimedObservation } from "../../workshop/task-observation.ts";
import { taskNumberIn } from "../factory-words/factory-words.ts";
import { parseJson } from "../folder-reading/json-text.ts";

/** Так фабрика называет круг, в котором работал гном, а не проверяющий. */
const workRole = "transform";

const roundSchema = z
  .object({
    version: z.literal(1),
    type: z.literal("roundOutcome"),
    status: z.literal("completed"),
    taskId: z.string().min(1),
    stage: z.string().min(1),
    attempt: z.int().nonnegative(),
    at: z.iso.datetime().transform((text) => Temporal.Instant.from(text)),
  })
  .and(
    z.discriminatedUnion("role", [
      z.object({ role: z.literal(workRole) }),
      z.object({
        role: z.literal("verdict"),
        check: z.int().nonnegative(),
        severity: z.unknown().optional(),
      }),
    ]),
  );

const advisory = "advisory";

// Requirement: observation/finished-rounds / Законченные круги по журналу
// Requirement: observation/finished-rounds / Незнакомый формат записи о круге
/** Законченный круг из строки журнала. Остальные строки и строки незнакомого вида пропускает. */
export function translateRoundLine(line: string): TimedObservation | undefined {
  const round = roundSchema.safeParse(parseJson(line)).data;
  if (!round) return undefined;
  const { stage, attempt, at } = round;
  const work = { taskNumber: taskNumberIn(round.taskId), stage, attempt, at };
  if (round.role === workRole) return { ...work, kind: Happening.workRoundFinished };
  return {
    ...work,
    kind: Happening.checkFinished,
    keeper: null,
    checkIndex: round.check,
    outcome: CheckOutcome.unknown,
    isAdvisory: round.severity === advisory,
  };
}
