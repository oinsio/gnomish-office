import { z } from "zod";
import type { ValueOf } from "../shared/named-values.ts";
import { CheckKeeper, CheckKind, ExecutorKind, type Pipeline } from "../workshop/pipeline.ts";
import { factorySchema, Knowledge } from "./contract.ts";

const executorSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal(ExecutorKind.agent) }),
  z.object({ kind: z.literal(ExecutorKind.command) }),
  z.object({ kind: z.literal(ExecutorKind.program), name: z.string() }),
  z.object({ kind: z.literal(ExecutorKind.unknown), word: z.string() }),
]);

const checkSchema = z.object({
  label: z.string().nullable(),
  kind: z.enum(CheckKind).nullable(),
  kindWord: z.string(),
  keeper: z.enum(CheckKeeper).nullable(),
  command: z.string().nullable(),
  givenName: z.string().nullable(),
  isAdvisory: z.boolean(),
});

const pipelineSchema = z.object({
  stages: z.array(
    z.object({
      name: z.string(),
      executor: executorSchema,
      checks: z.array(checkSchema),
      hasArbiter: z.boolean(),
      hasCheckpoint: z.boolean(),
    }),
  ),
}) satisfies z.ZodType<Pipeline>;

/** Почему конвейер неизвестен. */
export const PipelineTrouble = {
  noClones: "noClones",
  cloneNotChosen: "cloneNotChosen",
  noRepository: "noRepository",
  mainBranchUnknown: "mainBranchUnknown",
  branchMissing: "branchMissing",
  noPipeline: "noPipeline",
  brokenFile: "brokenFile",
  unfamiliarFormat: "unfamiliarFormat",
  unnamedFormat: "unnamedFormat",
  gitFailed: "gitFailed",
  gitMissing: "gitMissing",
  gitSilent: "gitSilent",
} as const;

const pipelineTroubleSchema = z.discriminatedUnion("reason", [
  z.object({ reason: z.literal(PipelineTrouble.noClones) }),
  z.object({ reason: z.literal(PipelineTrouble.cloneNotChosen) }),
  z.object({ reason: z.literal(PipelineTrouble.noRepository), path: z.string() }),
  z.object({ reason: z.literal(PipelineTrouble.mainBranchUnknown) }),
  z.object({ reason: z.literal(PipelineTrouble.branchMissing), branch: z.string() }),
  z.object({ reason: z.literal(PipelineTrouble.noPipeline) }),
  /** Файл назван так, как он лежит в хранилище: `.gnomish/pipeline.yaml`. */
  z.object({ reason: z.literal(PipelineTrouble.brokenFile), file: z.string() }),
  z.object({ reason: z.literal(PipelineTrouble.unfamiliarFormat), version: z.string() }),
  z.object({ reason: z.literal(PipelineTrouble.unnamedFormat) }),
  z.object({ reason: z.literal(PipelineTrouble.gitFailed), message: z.string() }),
  z.object({ reason: z.literal(PipelineTrouble.gitMissing) }),
  z.object({ reason: z.literal(PipelineTrouble.gitSilent) }),
]);
export type PipelineTrouble = z.infer<typeof pipelineTroubleSchema>;

const pipelineKnowledgeSchema = z.discriminatedUnion("state", [
  z.object({ state: z.literal(Knowledge.notYet) }),
  z.object({
    state: z.literal(Knowledge.known),
    pipeline: pipelineSchema,
    /** Предел задач в работе из того же коммита. */
    workLimit: z.number(),
    /** Коммит, из которого прочитан конвейер, и его дата. */
    commit: z.string(),
    committedAt: z.iso.datetime(),
  }),
  z.object({ state: z.literal(Knowledge.unknown), trouble: pipelineTroubleSchema }),
]);
export type PipelineKnowledge = z.infer<typeof pipelineKnowledgeSchema>;

/** Что известно о конвейере каждой фабрики и как часто приложение его сверяет. */
export const pipelinesSchema = z.object({
  factories: z.array(z.object({ factory: factorySchema, knowledge: pipelineKnowledgeSchema })),
  checkIntervalSeconds: z.number(),
  /** Путь к испорченному файлу с настройками приложения. */
  brokenSettingsFile: z.string().nullable(),
});
export type Pipelines = z.infer<typeof pipelinesSchema>;

/** Чем кончилась просьба задать промежуток сверки. */
export const IntervalOutcome = {
  accepted: "accepted",
  refused: "refused",
  notSaved: "notSaved",
  fileBroken: "fileBroken",
} as const;
export type IntervalOutcome = ValueOf<typeof IntervalOutcome>;

export const intervalAnswerSchema = z.discriminatedUnion("outcome", [
  z.object({ outcome: z.literal(IntervalOutcome.accepted) }),
  z.object({ outcome: z.literal(IntervalOutcome.refused) }),
  z.object({ outcome: z.literal(IntervalOutcome.notSaved), file: z.string() }),
  z.object({ outcome: z.literal(IntervalOutcome.fileBroken), file: z.string() }),
]);
export type IntervalAnswer = z.infer<typeof intervalAnswerSchema>;
