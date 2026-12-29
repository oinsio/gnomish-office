import { z } from "zod";
import type { ValueOf } from "../shared/named-values.ts";
import { CheckOutcome, ConsultVerdict } from "../workshop/task-observation.ts";
import {
  type RecordedAttempt,
  StopKind,
  type StopReport,
  type TaskRecord,
  WorkOutcome,
} from "../workshop/task-record.ts";
import { factorySchema, Knowledge } from "./contract.ts";
import { GitTrouble, gitTroubleSchemas } from "./git-contract.ts";
import { taskLawSchema } from "./task-law-contract.ts";

/** Почему неизвестен один из двух документов. */
export const DocumentTrouble = {
  brokenDocument: "brokenDocument",
  unfamiliarFormat: "unfamiliarFormat",
} as const;

const documentTroubleSchema = z.discriminatedUnion("reason", [
  z.object({ reason: z.literal(DocumentTrouble.brokenDocument), document: z.string() }),
  z.object({
    reason: z.literal(DocumentTrouble.unfamiliarFormat),
    document: z.string(),
    /** `null`, если номер формата не назван. */
    version: z.string().nullable(),
  }),
]);
export type DocumentTrouble = z.infer<typeof documentTroubleSchema>;

/** Почему неизвестны оба документа. */
export const DocumentsTrouble = {
  cloneNotChosen: "cloneNotChosen",
  branchMissing: "branchMissing",
  noDocuments: "noDocuments",
  ...GitTrouble,
} as const;

const documentsTroubleSchema = z.discriminatedUnion("reason", [
  z.object({ reason: z.literal(DocumentsTrouble.cloneNotChosen) }),
  z.object({ reason: z.literal(DocumentsTrouble.branchMissing) }),
  z.object({ reason: z.literal(DocumentsTrouble.noDocuments) }),
  ...gitTroubleSchemas,
]);
export type DocumentsTrouble = z.infer<typeof documentsTroubleSchema>;

const text = z.string();
const maybeText = z.string().nullable();

const consultSchema = z.object({ verdict: z.enum(ConsultVerdict), reason: maybeText });
const executorVersionSchema = z.object({ executor: text, recorded: text, current: text });

const stopReportSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal(StopKind.decisionNeeded),
    question: text,
    options: z.array(text),
    consults: z.array(consultSchema),
  }),
  z.object({ kind: z.literal(StopKind.attemptsExhausted), limit: z.number() }),
  z.object({ kind: z.literal(StopKind.budgetExhausted), bound: text }),
  z.object({
    kind: z.literal(StopKind.cannotVerify),
    check: text,
    reason: text,
    details: maybeText,
  }),
  z.object({ kind: z.literal(StopKind.cannotExecute), cause: text }),
  z.object({
    kind: z.literal(StopKind.pipelineMismatch),
    staleStage: maybeText,
    executorVersion: executorVersionSchema.nullable(),
  }),
  z.object({ kind: z.literal(StopKind.awaitingApproval), stage: text }),
  z.object({ kind: z.literal(StopKind.aborted), round: maybeText, cause: text }),
  z.object({ kind: z.literal(StopKind.unknown), word: text }),
]) satisfies z.ZodType<StopReport>;

const taskRecordSchema = z.object({
  taskId: text,
  title: text,
  body: text,
  decisions: z.array(
    z.object({
      text,
      author: maybeText,
      stage: maybeText,
      madeAt: maybeText,
      question: maybeText,
    }),
  ),
  outcome: z
    .discriminatedUnion("kind", [
      z.object({ kind: z.literal(WorkOutcome.completed) }),
      z.object({ kind: z.literal(WorkOutcome.stopped), report: stopReportSchema }),
    ])
    .nullable(),
}) satisfies z.ZodType<TaskRecord>;

const attemptSchema = z.object({
  stage: text,
  attempt: z.number(),
  result: text,
  startedAt: maybeText,
  checks: z.array(
    z.object({
      name: text,
      outcome: z.enum(CheckOutcome),
      outcomeWord: text,
      reason: maybeText,
      details: maybeText,
      findings: z.array(z.object({ text, place: maybeText, details: maybeText })),
    }),
  ),
}) satisfies z.ZodType<RecordedAttempt>;

const unknownDocumentSchema = z.object({
  state: z.literal(Knowledge.unknown),
  trouble: documentTroubleSchema,
});

/** Из какой ветки взяты документы. */
export const BranchOrigin = {
  own: "own",
  /** Копия ветки с сервера, которая уже лежала в клоне. */
  serverCopy: "serverCopy",
} as const;
export type BranchOrigin = ValueOf<typeof BranchOrigin>;

const runSchema = z.object({
  /** Когда фабрика взяла задачу или вернула её в работу. */
  startedAt: z.iso.datetime(),
  law: taskLawSchema,
  /** Когда сделан коммит закона. `null`, если закон неизвестен или коммита нет в клоне. */
  committedAt: z.iso.datetime().nullable(),
});

const runsSchema = z.discriminatedUnion("state", [
  /** Подходы от первого к последнему. Их нет, если в ветке нет записей о взятии и возвратах. */
  z.object({ state: z.literal(Knowledge.known), list: z.array(runSchema) }),
  /** Git не дал прочитать записи ветки задачи или историю её базовой ветки. */
  z.object({ state: z.literal(Knowledge.unknown) }),
]);
/** Подходы задачи с их коммитами закона. */
export type ReadRuns = z.infer<typeof runsSchema>;

const readDocumentsSchema = z.object({
  origin: z.enum(BranchOrigin),
  /** Когда в ветке сделан последний коммит. */
  committedAt: z.iso.datetime(),
  task: z.discriminatedUnion("state", [
    z.object({ state: z.literal(Knowledge.known), record: taskRecordSchema }),
    unknownDocumentSchema,
  ]),
  attempts: z.discriminatedUnion("state", [
    z.object({
      state: z.literal(Knowledge.known),
      /** Попытки в том порядке, в каком их записывала фабрика. */
      list: z.array(attemptSchema),
      /** Часть прежних записей состояния прочитать не удалось. */
      isPartial: z.boolean(),
    }),
    unknownDocumentSchema,
  ]),
  runs: runsSchema,
});
/** Прочитанные документы. Один из двух может быть неизвестен. */
export type ReadDocuments = z.infer<typeof readDocumentsSchema>;

const documentsKnowledgeSchema = z.discriminatedUnion("state", [
  z.object({ state: z.literal(Knowledge.notYet) }),
  z.object({ state: z.literal(Knowledge.known), documents: readDocumentsSchema }),
  z.object({ state: z.literal(Knowledge.unknown), trouble: documentsTroubleSchema }),
]);
export type DocumentsKnowledge = z.infer<typeof documentsKnowledgeSchema>;

/** Задача, карточку которой открыл человек, и фабрика, в цехе которой он это сделал. */
export const openTaskSchema = z.object({ factory: factorySchema, taskId: z.string() });
export type OpenTask = z.infer<typeof openTaskSchema>;

/** Что известно из документов каждой задачи, карточка которой открыта. */
export const taskDocumentsSchema = z.array(
  openTaskSchema.extend({ knowledge: documentsKnowledgeSchema }),
);
export type TaskDocuments = z.infer<typeof taskDocumentsSchema>;
