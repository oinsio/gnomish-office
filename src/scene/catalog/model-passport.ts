import { z } from "zod";
import { Action } from "../roles.ts";

/** Лицензии, с которыми модель можно брать. `own` помечает модель, сделанную в самом проекте. */
const allowedLicenses = ["CC0-1.0", "own"] as const;

const passportSchema = z.strictObject({
  /** Имя файла в папке `models` набора. */
  file: z.string(),
  license: z.enum(allowedLicenses),
  /** Во сколько раз увеличить модель из файла. */
  scale: z.number().positive().default(1),
  /** Имена материалов модели, которые красятся в цвет акцента. */
  accentParts: z.array(z.string()).default([]),
  /** Имя материала, на месте которого появляется текст вывески или номер куба. */
  textPart: z.string().optional(),
});

const motionSchema = z.strictObject({
  /** Название движения в файле модели. */
  motion: z.string(),
  /** Имя части модели, которую видно только во время этого движения. */
  part: z.string().optional(),
});

const actorPassportSchema = passportSchema.extend({
  /** Какими движениями показать действие. Действие без движения в паспорте не названо. */
  motions: z.partialRecord(z.enum(Action), z.array(motionSchema).min(1)).default({}),
});

/** Запись о модели. Её поле `file` хранит уже адрес, по которому браузер загружает файл. */
export type ModelPassport = z.infer<typeof passportSchema>;

/** Паспорт персонажа называет ещё и движения. */
export type ActorPassport = z.infer<typeof actorPassportSchema>;

/** Паспорт или слова о том, чем он не годится. */
export type ReadPassport<Passport> = { passport: Passport } | { gap: string };

function readBy<Passport extends ModelPassport>(
  schema: z.ZodType<Passport>,
  written: unknown,
  models: Record<string, string>,
): ReadPassport<Passport> {
  const { success, data, error } = schema.safeParse(written);
  if (!success) return { gap: `не годится. ${describeIssues(error)}` };
  const address = models[data.file];
  if (address === undefined) {
    return { gap: `называет файл ${data.file}, а его нет в папке models` };
  }
  return { passport: { ...data, file: address } };
}

/** Читает паспорт предмета и подставляет в него адрес файла. */
export const readPropPassport = (written: unknown, models: Record<string, string>) =>
  readBy(passportSchema, written, models);

// Requirement: scene/model-actions / Движения в паспорте
/** То же для персонажа. Есть ли его движения в файле, сверяет тест наборов репозитория. */
export const readActorPassport = (written: unknown, models: Record<string, string>) =>
  readBy(actorPassportSchema, written, models);

/** Все замечания одной строкой, чтобы рядом с ними остались набор и роль. */
const describeIssues = ({ issues }: z.ZodError) =>
  issues.map(({ path, message }) => `${path.join(".")}: ${message}`).join("; ");
