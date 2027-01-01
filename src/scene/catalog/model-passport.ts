import { z } from "zod";
import { Action, traits } from "../roles.ts";
import { type CoatPaint, type CoatPainting, paintingSchema, readCoatPaint } from "./coat-paint.ts";
import {
  findSource,
  type Gap,
  type KnownModels,
  type ModelSource,
  type WrittenSource,
  writtenSource,
} from "./model-source.ts";
import { findSwitchGaps, switchesSchema } from "./part-switches.ts";

/** Во сколько раз увеличить модель из файла. */
const scale = z.number().positive().default(1);

const passportSchema = z.strictObject({
  ...writtenSource,
  scale,
  /** Имена материалов модели, которые красятся в цвет акцента. */
  accentParts: z.array(z.string()).default([]),
  /** Имя материала, на месте которого появляется текст вывески или номер куба. */
  textPart: z.string().optional(),
  /**
   * На какую высоту поднять гнома, который сидит на этом предмете. Ноль годится, если движение из файла
   * модели само сажает гнома на нужную высоту.
   */
  seatHeight: z.number().min(0).default(0),
});

const motionSchema = z.strictObject({
  /** Название движения в файле модели. */
  motion: z.string(),
  /** Имя части модели, которую видно только во время этого движения. */
  part: z.string().optional(),
  /** Какая часть видна из каждой группы сменных частей. */
  parts: z.record(z.string(), z.string()).optional(),
  /** Черты, вещи которых гном снял на время движения. */
  without: z.array(z.enum(traits)).optional(),
  /** Во сколько раз быстрее показать движение, чем оно записано. */
  rate: z.number().positive().optional(),
});
export type Motion = z.infer<typeof motionSchema>;

/** Какими движениями показать действие. Действие без движения в паспорте не названо. */
const motions = z.partialRecord(z.enum(Action), z.array(motionSchema).min(1)).default({});

/** То, что паспорт говорит о движениях любого персонажа. */
const acting = { scale, motions, switches: switchesSchema.optional() };

const actorPassportSchema = z.strictObject({
  ...writtenSource,
  ...acting,
  /** Вещи роли: какие значения черт она разрешает своим гномам. */
  outfit: z.record(z.string(), z.array(z.string())).default({}),
});

const kittenPassportSchema = z.strictObject({
  ...writtenSource,
  ...acting,
  painting: paintingSchema.optional(),
  /** Окрасы проверяются по одному, чтобы замечание назвало окрас. */
  coats: z.array(z.looseObject({ code: z.string().min(1) })).min(1),
});
type WrittenKitten = z.infer<typeof kittenPassportSchema>;

const coatSchema = z.strictObject({
  code: z.string().min(1),
  ...writtenSource,
  paint: z.unknown().optional(),
});

/** Запись о модели предмета. */
export type ModelPassport = ModelSource &
  Pick<z.infer<typeof passportSchema>, "scale" | "accentParts" | "textPart" | "seatHeight">;

/** Что паспорт персонажа говорит о его движениях. */
export type Acting = Pick<z.infer<typeof actorPassportSchema>, "scale" | "motions" | "switches">;

/** У роли нет своей модели, потому что набор назвал модели гномов для всех ролей сразу. */
type NoModel = { file?: never };

export type ActorPassport = Acting &
  (ModelSource | NoModel) &
  Pick<z.infer<typeof actorPassportSchema>, "outfit">;

/** Окрас котёнка. Если он задан краской, его модель общая с другими такими окрасами. */
export type Coat = ModelSource & { code: string; paint?: CoatPaint };

/** У котёнка несколько окрасов. Размер и движения у них общие. */
export type KittenPassport = Acting & {
  /** Общая модель, которую красят краски окрасов. */
  common?: ModelSource;
  painting?: CoatPainting;
  coats: Coat[];
};

/** Паспорт или слова о том, чем он не годится. */
export type ReadPassport<Passport> = { passport: Passport } | Gap;

/** Все замечания одной строкой, чтобы рядом с ними остались набор и роль. */
const describeIssues = ({ issues }: z.ZodError) =>
  issues.map(({ path, message }) => `${path.join(".")}: ${message}`).join("; ");

const unfit = (error: z.ZodError): Gap => ({ gap: `не годится. ${describeIssues(error)}` });

/** Отделяет от записи то, что говорит, где взять модель. */
function takeSource<Written extends WrittenSource>(written: Written) {
  const { file, built, license, ...rest } = written;
  return { source: { file, built, license }, rest };
}

/** Читает паспорт предмета и находит его модель. */
export function readPropPassport(
  written: unknown,
  known: KnownModels,
): ReadPassport<ModelPassport> {
  const { success, data, error } = passportSchema.safeParse(written);
  if (!success) return unfit(error);
  const { source, rest } = takeSource(data);
  const found = findSource(source, known);
  return "gap" in found ? found : { passport: { ...rest, ...found } };
}

const switchGaps = ({ switches = {}, motions }: Acting) =>
  findSwitchGaps(switches, Object.values(motions).flat());

// Requirement: scene/model-actions / Движения в паспорте
/** Читает паспорт гнома. Есть ли его движения в файле, сверяет тест наборов репозитория. */
function readGnome(
  written: unknown,
  findModel: (source: WrittenSource) => ModelSource | NoModel | Gap,
): ReadPassport<ActorPassport> {
  const { success, data, error } = actorPassportSchema.safeParse(written);
  if (!success) return unfit(error);
  const gaps = switchGaps(data);
  if (gaps.length > 0) return { gap: gaps.join("; ") };
  const { source, rest } = takeSource(data);
  const found = findModel(source);
  return "gap" in found ? found : { passport: { ...rest, ...found } };
}

/** Паспорт гнома, у которого в наборе одна модель на роль. */
export const readActorPassport = (written: unknown, known: KnownModels) =>
  readGnome(written, (source) => findSource(source, known));

/** Паспорт гнома в наборе, где моделей гномов несколько и они общие для всех ролей. */
export const readCrewPassport = (written: unknown) =>
  readGnome(written, ({ file, built }) =>
    file === undefined && built === undefined
      ? ({} as NoModel)
      : { gap: "называет свою модель, а модели гномов уже назвал набор" },
  );

type Common = Pick<KittenPassport, "common" | "painting">;

function readPaintedCoat(code: string, written: unknown, { common, painting }: Common) {
  if (!common || !painting) {
    return { gap: "назвал краску, а общей модели котёнка с описанием покраски нет" };
  }
  const { success, data, error } = readCoatPaint(written, painting);
  return success ? { passport: { ...common, code, paint: data } } : unfit(error);
}

// Requirement: scene/model-sets / Окрас задан файлом или краской
function readCoat(written: unknown, known: KnownModels, common: Common): ReadPassport<Coat> {
  const { success, data, error } = coatSchema.safeParse(written);
  if (!success) return unfit(error);
  const { source, rest } = takeSource(data);
  const { code, paint } = rest;
  const isFileNamed = source.file !== undefined || source.built !== undefined;
  if (paint !== undefined) {
    if (isFileNamed) return { gap: "названы и файл, и краска" };
    return readPaintedCoat(code, paint, common);
  }
  if (!isFileNamed) return { gap: "нет ни файла, ни краски" };
  const found = findSource(source, known);
  return "gap" in found ? found : { passport: { code, ...found } };
}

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

/** Общая модель котёнка. Её нет, если у каждого окраса свой файл. */
function findCommon(written: WrittenKitten, known: KnownModels): { common?: ModelSource } | Gap {
  const { source } = takeSource(written);
  if (Object.values(source).every((value) => value === undefined)) return {};
  const common = findSource(source, known);
  return "gap" in common ? common : { common };
}

// Requirement: scene/model-sets / Окрасы котёнка в паспорте
/** Читает паспорт котёнка со всеми его окрасами. */
export function readKittenPassport(
  written: unknown,
  known: KnownModels,
): ReadPassport<KittenPassport> {
  const { success, data, error } = kittenPassportSchema.safeParse(written);
  if (!success) return unfit(error);
  const found = findCommon(data, known);
  if ("gap" in found) return found;
  const { scale, motions, switches, painting } = data;
  const acted = { scale, motions, ...(switches && { switches }) };
  const common = { ...found, ...(painting && { painting }) };
  const coats = data.coats.map((coat) => readCoat(coat, known, common));
  const codes = data.coats.map(({ code }) => code);
  const gaps = [...switchGaps(data), ...findCoatGaps(codes, coats)];
  if (gaps.length > 0) return { gap: gaps.join("; ") };
  const passports = coats.flatMap((coat) => ("passport" in coat ? [coat.passport] : []));
  return { passport: { ...acted, ...common, coats: passports } };
}
