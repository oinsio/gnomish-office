import { z } from "zod";
import { factorySchema, Knowledge } from "./contract.ts";
import { GitTrouble, gitTroubleSchemas } from "./git-contract.ts";
import { PipelineTrouble, pipelineTroubleSchemas, stageSchema } from "./pipeline-contract.ts";

/** Почему текст закона или файл по ссылке не прочитан. */
export const LawTrouble = {
  cloneNotChosen: "cloneNotChosen",
  fileMissing: "fileMissing",
  outsideLaw: "outsideLaw",
  notText: "notText",
  tooLarge: "tooLarge",
  ...GitTrouble,
} as const;

const lawTroubleSchema = z.discriminatedUnion("reason", [
  z.object({ reason: z.literal(LawTrouble.cloneNotChosen) }),
  z.object({ reason: z.literal(LawTrouble.fileMissing) }),
  z.object({ reason: z.literal(LawTrouble.outsideLaw) }),
  z.object({ reason: z.literal(LawTrouble.notText) }),
  z.object({ reason: z.literal(LawTrouble.tooLarge) }),
  ...gitTroubleSchemas,
]);
export type LawTrouble = z.infer<typeof lawTroubleSchema>;

const lawTextSchema = z.discriminatedUnion("state", [
  z.object({
    state: z.literal(Knowledge.known),
    text: z.string(),
    /** Пути из текста, по которым в том же коммите лежит файл, без знаков `./` в начале. */
    paths: z.array(z.string()),
  }),
  z.object({ state: z.literal(Knowledge.unknown), trouble: lawTroubleSchema }),
]);
/** Что известно о тексте одного файла. */
export type LawText = z.infer<typeof lawTextSchema>;

/** Полный номер коммита. Название ветки и ключ команды Git им не бывают. */
const commitSchema = z.string().regex(/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/);

/** Этап, окно которого открыто на странице, и коммит, закон которого оно показывает. */
export const openStageSchema = z.object({
  factory: factorySchema,
  stage: z.string(),
  commit: commitSchema,
  /** Файлы с текстами этапа. Пути такие, какими их назвал файл этапа: от папки закона. */
  files: z.array(z.string()),
});
export type OpenStage = z.infer<typeof openStageSchema>;

/** Прочитанные тексты этапов, окна которых открыты. Этапа, который ещё читается, здесь нет. */
export const stageLawsSchema = z.array(
  openStageSchema
    .omit({ files: true })
    .extend({ texts: z.array(z.object({ file: z.string(), text: lawTextSchema })) }),
);
export type StageLaws = z.infer<typeof stageLawsSchema>;

/** Файл, который человек открыл по ссылке. Путь считается от корня проекта. */
export const lawFileWishSchema = z.object({
  factory: factorySchema,
  commit: commitSchema,
  path: z.string(),
});
export type LawFileWish = z.infer<typeof lawFileWishSchema>;

export const lawFileSchema = z.object({
  /** Лежит ли файл в папке закона. */
  isLaw: z.boolean(),
  text: lawTextSchema,
});
export type LawFile = z.infer<typeof lawFileSchema>;

/** Коммит закона, общие инструкции которого человек хочет прочитать. */
export const sharedInstructionsWishSchema = z.object({
  factory: factorySchema,
  commit: commitSchema,
});
export type SharedInstructionsWish = z.infer<typeof sharedInstructionsWishSchema>;

const sharedFileSchema = z.object({
  /** Путь от корня проекта. */
  path: z.string(),
  /** Текст без начала правила между строками `---`. */
  text: lawTextSchema,
  /** Файлы, при работе с которыми агент загружает условное правило. `null`, если файл загружается всегда. */
  loadedWith: z.array(z.string()).nullable(),
});
export type SharedFile = z.infer<typeof sharedFileSchema>;

/**
 * Общие инструкции одного коммита: файлы, которые программа агента читает сама. В закон они
 * не входят, но читаются из его коммита теми же правилами, что и файл по ссылке.
 */
export const sharedInstructionsSchema = z.discriminatedUnion("state", [
  z.object({
    state: z.literal(Knowledge.known),
    /** Агенты, у которых в коммите есть файлы, и их файлы по порядку путей. */
    agents: z.array(z.object({ agent: z.string(), files: z.array(sharedFileSchema) })),
    /** Агенты, файлы которых приложение знает. Об остальных оно ничего не угадывает. */
    knownAgents: z.array(z.string()),
  }),
  z.object({ state: z.literal(Knowledge.unknown), trouble: lawTroubleSchema }),
]);
export type SharedInstructions = z.infer<typeof sharedInstructionsSchema>;

/** Этап, закон которого человек хочет прочитать из коммита задачи, а не из коммита конвейера. */
export const lawStageWishSchema = z.object({
  factory: factorySchema,
  commit: commitSchema,
  stage: z.string(),
  /** Коммит, с которым сравнивается папка этапа. Обычно это коммит конвейера. */
  comparedTo: commitSchema,
});
export type LawStageWish = z.infer<typeof lawStageWishSchema>;

/** Почему этап из коммита не прочитан. Кроме причин конвейера, коммита может не быть в клоне. */
export const LawStageTrouble = { ...PipelineTrouble, commitMissing: "commitMissing" } as const;

const lawStageTroubleSchema = z.discriminatedUnion("reason", [
  ...pipelineTroubleSchemas,
  z.object({ reason: z.literal(LawStageTrouble.commitMissing) }),
]);
export type LawStageTrouble = z.infer<typeof lawStageTroubleSchema>;

export const lawStageSchema = z.discriminatedUnion("state", [
  z.object({
    state: z.literal(Knowledge.known),
    /** `null`, если в этом коммите такого этапа нет. */
    stage: stageSchema.nullable(),
    /** Совпадает ли папка этапа с папкой в коммите, с которым её сравнивают. */
    isSame: z.boolean(),
  }),
  z.object({ state: z.literal(Knowledge.unknown), trouble: lawStageTroubleSchema }),
]);
/** Этап, как он записан в названном коммите. */
export type LawStage = z.infer<typeof lawStageSchema>;
