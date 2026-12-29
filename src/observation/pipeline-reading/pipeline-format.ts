import { z } from "zod";
import { findRepeatedStage, type Pipeline, type Stage } from "../../workshop/pipeline.ts";
import { isWorkLimit, usualWorkLimit, type WorkLimit } from "../../workshop/work-limit.ts";
import { PipelineTrouble } from "../pipeline-contract.ts";
import { translateStage } from "./stage-format.ts";
import { parseYaml } from "./yaml-text.ts";

const knownVersion = "1";

const factoryFolder = ".gnomish";
export const configPath = `${factoryFolder}/config.yaml`;
export const pipelinePath = `${factoryFolder}/pipeline.yaml`;
/** Папка, в которой лежит всё, что закон говорит об этапе. */
export const stageFolder = (name: string) => `${factoryFolder}/stages/${name}`;
export const stagePath = (name: string) => `${stageFolder(name)}/stage.yaml`;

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
