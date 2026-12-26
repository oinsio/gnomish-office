import { z } from "zod";
import {
  type Check,
  CheckKind,
  createCheck,
  ExecutorKind,
  findRepeatedStage,
  type Pipeline,
  type Stage,
  type StageExecutor,
} from "../../workshop/pipeline.ts";
import { isWorkLimit, usualWorkLimit, type WorkLimit } from "../../workshop/work-limit.ts";
import { PipelineTrouble } from "../pipeline-contract.ts";
import { parseYaml, readCommentsAbove } from "./yaml-text.ts";

const knownVersion = "1";

const factoryFolder = ".gnomish";
export const configPath = `${factoryFolder}/config.yaml`;
export const pipelinePath = `${factoryFolder}/pipeline.yaml`;
export const stagePath = (name: string) => `${factoryFolder}/stages/${name}/stage.yaml`;

const broken = (file: string): PipelineTrouble => ({ reason: PipelineTrouble.brokenFile, file });

const configSchema = z
  .object({
    schemaVersion: z.union([z.string(), z.number()]).nullish(),
    "task-branch": z
      .object({ base: z.object({ default: z.string().nullish() }).nullish() })
      .nullish(),
  })
  .nullable();

const limitSchema = z.object({
  tracker: z.object({ "wip-limit": z.custom<WorkLimit>(isWorkLimit).nullish() }).nullish(),
});

/** Название этапа служит именем папки, поэтому косой черты и перевода строки в нём нет. */
const pipelineSchema = z.object({ stages: z.array(z.string().regex(/^[^/\n\0]+$/)).min(1) });

const ExecutorWord = { agent: "agent-cli", api: "api", command: "command", program: "program" };
const AdvancementWord = { auto: "auto", manual: "manual" } as const;
const SeverityWord = { advisory: "advisory", blocking: "blocking" } as const;

const CheckWord = {
  judge: "judge",
  command: "command",
  builtin: "builtin",
  external: "external",
} as const;
/** Слова фабрики о видах проверки. Проверки командой здесь нет, потому что она записана иначе. */
const checkKindByWord = new Map<string, CheckKind>([
  [CheckWord.judge, CheckKind.judgement],
  [CheckWord.builtin, CheckKind.builtIn],
  [CheckWord.external, CheckKind.external],
]);
/** У проверки отдельным исполнителем вида нет, вместо него стоит ключ с этим именем. */
const separateWord = "executor";

const severitySchema = z.enum(SeverityWord).nullish();
const checkSchema = z.union([
  z.object({ type: z.literal(CheckWord.command), command: z.string(), severity: severitySchema }),
  z.object({
    type: z.string().refine((word) => word !== CheckWord.command),
    name: z.string().nullish(),
    checkId: z.string().nullish(),
    severity: severitySchema,
  }),
  z.object({ type: z.undefined().optional(), executor: z.string(), severity: severitySchema }),
]);
type WrittenCheck = z.infer<typeof checkSchema>;

const stageSchema = z.object({
  executor: z.object({ type: z.string(), name: z.string().nullish() }),
  advancement: z.enum(AdvancementWord),
  verify: z.array(checkSchema).nullish(),
  decisions: z.unknown().optional(),
});

/** Настройки фабрики. Без файла они пусты, а если он записан с ошибкой, возвращает `undefined`. */
const readConfig = (text: string | undefined) =>
  text === undefined ? null : configSchema.safeParse(parseYaml(text)).data;

/** Другая ветка для новых задач, если настройки фабрики её называют. */
export function readNewTaskBranch(
  config: string | undefined,
): string | undefined | PipelineTrouble {
  const content = readConfig(config);
  if (content === undefined) return broken(configPath);
  return content?.["task-branch"]?.base?.default || undefined;
}

// Requirement: observation/pipeline-reading / Незнакомый формат конвейера
/** Почему формат не подходит. Если подходит, возвращает `undefined`. */
function findFormatTrouble(config: string | undefined): PipelineTrouble | undefined {
  const content = readConfig(config);
  if (content === undefined) return broken(configPath);
  const version = content?.schemaVersion ?? undefined;
  if (version === undefined) return { reason: PipelineTrouble.unnamedFormat };
  if (String(version) === knownVersion) return undefined;
  return { reason: PipelineTrouble.unfamiliarFormat, version: String(version) };
}

// Requirement: observation/pipeline-reading / Предел задач в работе
/** Предел задач в работе. Вызывается, когда формат настроек уже проверен. */
export function readWorkLimit(config: string | undefined): WorkLimit | PipelineTrouble {
  if (config === undefined) return usualWorkLimit;
  const read = limitSchema.safeParse(parseYaml(config));
  if (!read.success) return broken(configPath);
  return read.data.tracker?.["wip-limit"] ?? usualWorkLimit;
}

/** Названия этапов по порядку. */
export function readStageNames(files: {
  config: string | undefined;
  pipeline: string | undefined;
}): string[] | PipelineTrouble {
  if (files.pipeline === undefined) return { reason: PipelineTrouble.noPipeline };
  const formatTrouble = findFormatTrouble(files.config);
  if (formatTrouble) return formatTrouble;
  const names = pipelineSchema.safeParse(parseYaml(files.pipeline)).data?.stages;
  if (!names || findRepeatedStage(names) !== undefined) return broken(pipelinePath);
  return names;
}

// Requirement: workshop/pipeline / Исполнитель этапа
/** Исполнитель этапа. У программы без имени его нет. */
function translateExecutor(
  type: string,
  name: string | null | undefined,
): StageExecutor | undefined {
  switch (type) {
    case ExecutorWord.agent:
    case ExecutorWord.api:
      return { kind: ExecutorKind.agent };
    case ExecutorWord.command:
      return { kind: ExecutorKind.command };
    case ExecutorWord.program:
      return name ? { kind: ExecutorKind.program, name } : undefined;
    default:
      return { kind: ExecutorKind.unknown, word: type };
  }
}

// Requirement: observation/pipeline-reading / Что известно о проверке
function translateCheck(written: WrittenCheck, comment: string | null): Check {
  const shared = { comment, isAdvisory: written.severity === SeverityWord.advisory };
  if ("executor" in written) {
    const separate = { kind: CheckKind.separate, kindWord: separateWord };
    return createCheck({ ...shared, ...separate, command: null, givenName: written.executor });
  }
  if ("command" in written) {
    const byCommand = { kind: CheckKind.command, kindWord: written.type };
    return createCheck({ ...shared, ...byCommand, command: written.command, givenName: null });
  }
  const byWord = { kind: checkKindByWord.get(written.type) ?? null, kindWord: written.type };
  const givenName = written.name ?? written.checkId ?? null;
  return createCheck({ ...shared, ...byWord, command: null, givenName });
}

// Requirement: observation/pipeline-reading / Что известно об этапе
/** Этап из текста его файла. Если файл записан с ошибкой, возвращает `undefined`. */
function translateStage(name: string, text: string): Stage | undefined {
  const written = stageSchema.safeParse(parseYaml(text)).data;
  const executor = written && translateExecutor(written.executor.type, written.executor.name);
  if (!executor) return undefined;
  const comments = readCommentsAbove(text, "verify");
  return {
    name,
    executor,
    checks: (written.verify ?? []).map((check, place) =>
      translateCheck(check, comments[place] ?? null),
    ),
    hasArbiter: (written.decisions ?? null) !== null,
    hasCheckpoint: written.advancement === AdvancementWord.manual,
  };
}

/** Конвейер из этих этапов. Половины конвейера не бывает: один негодный файл делает его неизвестным. */
export function translateStages(
  names: readonly string[],
  /** Тексты файлов по их путям в хранилище. */
  texts: ReadonlyMap<string, string>,
): Pipeline | PipelineTrouble {
  const stages: Stage[] = [];
  for (const name of names) {
    const text = texts.get(stagePath(name));
    const stage = text === undefined ? undefined : translateStage(name, text);
    if (!stage) return broken(stagePath(name));
    stages.push(stage);
  }
  return { stages };
}
