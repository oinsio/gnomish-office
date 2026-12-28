import { z } from "zod";
import { Temporal } from "../../shared/clock.ts";
import { stopReasonNamed, taskNumberIn } from "../factory-words/factory-words.ts";
import { parseJson } from "../folder-reading/json-text.ts";
import type { TaskOutcome } from "./handed-tasks.ts";

const awaitingHuman = "awaitingHuman";

const outcomeSchema = z.object({
  version: z.literal(1),
  type: z.literal("taskOutcome"),
  taskId: z.string().min(1),
  outcome: z.string(),
  stage: z.string().min(1).nullable().catch(null),
  parkReason: z.unknown().optional(),
  finishedAt: z.iso.datetime().transform((text) => Temporal.Instant.from(text)),
});

// Requirement: observation/handed-tasks / Незнакомый формат строки журнала
/** Исход задачи из строки журнала. Строки других видов, незнакомого формата и испорченные пропускает. */
export function translateLedgerLine(line: string): TaskOutcome | undefined {
  const written = outcomeSchema.safeParse(parseJson(line)).data;
  if (!written) return undefined;
  const { taskId, finishedAt, stage, outcome, parkReason } = written;
  const taskNumber = taskNumberIn(taskId);
  const handed = {
    taskId,
    taskNumber,
    stage,
    stopReason: stopReasonNamed(parkReason),
    handedAt: finishedAt,
  };
  return { taskNumber, finishedAt, handed: outcome === awaitingHuman ? handed : null };
}
