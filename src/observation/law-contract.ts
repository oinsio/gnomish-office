import { z } from "zod";
import { factorySchema, Knowledge } from "./contract.ts";
import { GitTrouble, gitTroubleSchemas } from "./git-contract.ts";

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
