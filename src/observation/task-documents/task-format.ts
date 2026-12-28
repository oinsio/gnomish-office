import { z } from "zod";
import { ConsultVerdict } from "../../workshop/task-observation.ts";
import {
  type RecordedOutcome,
  StopKind,
  type StopReport,
  type TaskRecord,
  WorkOutcome,
} from "../../workshop/task-record.ts";
import type { DocumentTrouble } from "../documents-contract.ts";
import { optionalMoment, optionalText, readDocument } from "./document-format.ts";

/** Имя документа в папке фабрики и в сообщениях о нём. */
export const taskDocument = "task.json";

const text = z.string();
const typedSchema = z.looseObject({ type: text });

const consultSchema = z
  .object({ type: z.enum(ConsultVerdict), reason: optionalText })
  .transform(({ type, reason }) => ({ verdict: type, reason }));

/** Подробности каждого вида остановки. Всё остальное в отчёт не попадает. */
const familiarReportSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal(StopKind.decisionNeeded),
    question: text,
    options: z.array(text),
    consults: z
      .array(consultSchema)
      .nullish()
      .transform((consults) => consults ?? []),
  }),
  z.object({ kind: z.literal(StopKind.attemptsExhausted), limit: z.int() }),
  z.object({ kind: z.literal(StopKind.budgetExhausted), bound: text }),
  z.object({
    kind: z.literal(StopKind.cannotVerify),
    check: text,
    reason: text,
    details: optionalText,
  }),
  z.object({ kind: z.literal(StopKind.cannotExecute), cause: text }),
  z.object({
    kind: z.literal(StopKind.pipelineMismatch),
    staleStage: optionalText,
    executorVersion: z
      .object({ executor: text, recorded: text, current: text })
      .nullish()
      .transform((version) => version ?? null),
  }),
]);
const reportWords = new Set<string>(
  familiarReportSchema.options.map(({ shape }) => shape.kind.value),
);

const reportSchema = z.union([
  typedSchema
    .refine(({ type }) => reportWords.has(type))
    .transform(({ type, ...details }) => ({ ...details, kind: type }))
    .pipe(familiarReportSchema),
  typedSchema
    .refine(({ type }) => !reportWords.has(type))
    .transform(({ type }) => ({ kind: StopKind.unknown, word: type })),
]);

const stoppedWith = (report: StopReport): RecordedOutcome => ({
  kind: WorkOutcome.stopped,
  report,
});

/** Слова фабрики о том, чем кончилась работа. */
const OutcomeWord = {
  completed: "completed",
  paused: "paused",
  escalated: "escalated",
  aborted: "aborted",
} as const;

const familiarOutcomeSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal(OutcomeWord.completed) }),
  z.object({ type: z.literal(OutcomeWord.paused), passedStage: text }),
  z.object({ type: z.literal(OutcomeWord.escalated), report: reportSchema }),
  z.object({ type: z.literal(OutcomeWord.aborted), failedAt: optionalText, cause: text }),
]);
const outcomeWords = new Set<string>(
  familiarOutcomeSchema.options.map(({ shape }) => shape.type.value),
);

function translateOutcome(written: z.infer<typeof familiarOutcomeSchema>): RecordedOutcome {
  switch (written.type) {
    case OutcomeWord.completed:
      return { kind: WorkOutcome.completed };
    case OutcomeWord.paused:
      return stoppedWith({ kind: StopKind.awaitingApproval, stage: written.passedStage });
    case OutcomeWord.escalated:
      return stoppedWith(written.report);
    case OutcomeWord.aborted: {
      const { failedAt, cause } = written;
      return stoppedWith({ kind: StopKind.aborted, round: failedAt, cause });
    }
  }
}

const outcomeSchema = z.union([
  familiarOutcomeSchema.transform(translateOutcome),
  typedSchema
    .refine(({ type }) => !outcomeWords.has(type))
    .transform(({ type }) => stoppedWith({ kind: StopKind.unknown, word: type })),
]);

const decisionSchema = z
  .object({
    body: text,
    author: optionalText,
    stage: optionalText,
    at: optionalMoment,
    question: optionalText,
  })
  .transform(({ body, at, ...decision }) => ({ ...decision, text: body, madeAt: at }));

const taskSchema: z.ZodType<TaskRecord> = z.object({
  taskId: text,
  title: text,
  body: text,
  decisions: z.array(decisionSchema),
  outcome: outcomeSchema.nullable(),
});

// Requirement: observation/task-documents / Что известно из документа задачи
// Requirement: observation/task-documents / Итог работы в документе задачи
/** Что фабрика записала о задаче или почему этого не узнать. */
export const translateTask = (written: string | undefined): TaskRecord | DocumentTrouble =>
  readDocument(taskDocument, written, taskSchema);
