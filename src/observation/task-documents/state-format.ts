import { z } from "zod";
import { CheckOutcome } from "../../workshop/task-observation.ts";
import type { RecordedAttempt } from "../../workshop/task-record.ts";
import type { DocumentTrouble } from "../documents-contract.ts";
import { optionalMoment, optionalText, readDocument } from "./document-format.ts";

/** Имя документа в папке фабрики и в сообщениях о нём. */
export const stateDocument = "state.json";

/** Слова фабрики об исходе проверки. */
const outcomeByWord = new Map<string, CheckOutcome>([
  ["pass", CheckOutcome.passed],
  ["fail", CheckOutcome.failed],
  ["cannotVerify", CheckOutcome.cannotVerify],
]);

const findingSchema = z
  .object({ message: z.string(), location: optionalText, details: optionalText })
  .transform(({ message, location, details }) => ({ text: message, place: location, details }));

const checkSchema = z
  .object({
    ref: z.string(),
    verdict: z.string(),
    reason: optionalText,
    details: optionalText,
    findings: z.array(findingSchema),
  })
  .transform(({ ref, verdict, ...check }) => ({
    ...check,
    name: ref,
    outcome: outcomeByWord.get(verdict) ?? CheckOutcome.unknown,
    outcomeWord: verdict,
  }));

const attemptSchema = z
  .object({
    stage: z.string().min(1),
    round: z.int().nonnegative(),
    result: z.string(),
    startedAt: optionalMoment,
    checks: z.array(checkSchema),
  })
  .transform(({ round, ...attempt }) => ({ ...attempt, attempt: round }));

const stateSchema: z.ZodType<RecordedAttempt[]> = z
  .object({ attempts: z.array(attemptSchema) })
  .transform(({ attempts }) => attempts);

// Requirement: observation/task-documents / Что известно из документа состояния
/** Попытки из одной записи состояния или причина, по которой их не узнать. */
export const translateState = (written: string | undefined): RecordedAttempt[] | DocumentTrouble =>
  readDocument(stateDocument, written, stateSchema);
