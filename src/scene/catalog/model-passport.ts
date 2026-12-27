import { z } from "zod";
import { Action } from "../roles.ts";

/** Лицензии, с которыми модель можно брать. `own` помечает модель, сделанную в самом проекте. */
const allowedLicenses = ["CC0-1.0", "own"] as const;

/** Файл в папке `models` набора и его лицензия. */
const modelFile = { file: z.string(), license: z.enum(allowedLicenses) };

const passportSchema = z.strictObject({
  ...modelFile,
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

/** Какими движениями показать действие. Действие без движения в паспорте не названо. */
const motions = z.partialRecord(z.enum(Action), z.array(motionSchema).min(1)).default({});
const actorPassportSchema = passportSchema.extend({ motions });

const coatSchema = z.strictObject({ code: z.string().min(1), ...modelFile });
const kittenPassportSchema = z.strictObject({
  scale: passportSchema.shape.scale,
  motions,
  /** Окрасы проверяются по одному, чтобы замечание назвало окрас. */
  coats: z.array(z.looseObject({ code: z.string().min(1) })).min(1),
});

/** Запись о модели. Её поле `file` хранит уже адрес, по которому браузер загружает файл. */
export type ModelPassport = z.infer<typeof passportSchema>;

/** Паспорт персонажа называет ещё и движения. */
export type ActorPassport = z.infer<typeof actorPassportSchema>;

/** Окрас котёнка. Его поле `file`, как и у моделей, хранит адрес. */
type Coat = z.infer<typeof coatSchema>;

/** У котёнка файлов несколько: по одному на окрас. Размер и движения у всех окрасов общие. */
export type KittenPassport = Pick<ActorPassport, "scale" | "motions"> & { coats: Coat[] };

/** Паспорт или слова о том, чем он не годится. */
export type ReadPassport<Passport> = { passport: Passport } | { gap: string };

/** Читает запись, в которой назван файл модели, и подставляет вместо него адрес. */
function readBy<Passport extends { file: string }>(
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

/** Замечания к окрасам паспорта. Каждое называет окрас. */
function findCoatGaps(codes: readonly string[], coats: readonly ReadPassport<Coat>[]): string[] {
  const repeated = new Set(codes.filter((code, index) => codes.indexOf(code) !== index));
  return [
    ...[...repeated].map((code) => `называет окрас ${code} дважды`),
    ...coats.flatMap((coat, index) =>
      "gap" in coat ? [`в окрасе ${codes[index]} ${coat.gap}`] : [],
    ),
  ];
}

// Requirement: scene/model-sets / Окрасы котёнка в паспорте
/** Читает паспорт котёнка со всеми его окрасами. */
export function readKittenPassport(
  written: unknown,
  models: Record<string, string>,
): ReadPassport<KittenPassport> {
  const { success, data, error } = kittenPassportSchema.safeParse(written);
  if (!success) return { gap: `не годится. ${describeIssues(error)}` };
  const coats = data.coats.map((coat) => readBy(coatSchema, coat, models));
  const gaps = findCoatGaps(
    data.coats.map(({ code }) => code),
    coats,
  );
  if (gaps.length > 0) return { gap: gaps.join("; ") };
  return {
    passport: {
      ...data,
      coats: coats.flatMap((coat) => ("passport" in coat ? [coat.passport] : [])),
    },
  };
}

/** Все замечания одной строкой, чтобы рядом с ними остались набор и роль. */
const describeIssues = ({ issues }: z.ZodError) =>
  issues.map(({ path, message }) => `${path.join(".")}: ${message}`).join("; ");
