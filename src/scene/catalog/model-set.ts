import { z } from "zod";
import { type ActorRole, actorRoles, type PropRole, propRoles } from "../roles.ts";
import { signStatuses } from "../scene-order.ts";
import { type ModelPassport, readPassport } from "./model-passport.ts";

const roleNames: Record<PropRole | ActorRole, string> = {
  floor: "пол",
  wall: "стена",
  window: "окно",
  doorway: "дверной проём",
  workbench: "верстак",
  sofa: "диван",
  armchair: "кресло",
  catBed: "лежанка",
  arbiterSeat: "место арбитра",
  waitingRug: "ковёр зоны ожидания",
  statusSign: "вывеска",
  banner: "знамя",
  worker: "работник",
  judge: "судья",
  arbiter: "арбитр",
  kitten: "котёнок",
};

const descriptionSchema = z.strictObject({
  code: z.string().min(1),
  props: z.partialRecord(z.enum(propRoles), z.unknown()),
  actors: z.partialRecord(z.enum(actorRoles), z.unknown()),
});

const setTextsSchema = z.strictObject({
  /** Название набора. */
  name: z.string().optional(),
  /** Фразы вывески под номерами: недостающую фразу языка можно взять из другого языка. */
  phrases: z.partialRecord(z.enum(signStatuses), z.record(z.string(), z.string())).default({}),
});

type SetTexts = z.infer<typeof setTextsSchema>;

/** Папка набора, как она лежит в `model-sets`. */
export type SetFolder = {
  name: string;
  /** Содержимое `set.json`. */
  description: unknown;
  /** Адреса файлов моделей по именам файлов. */
  models: Record<string, string>;
  /** Содержимое файлов с текстами по кодам языков. */
  texts: Record<string, unknown>;
};

/** Полный набор: модель есть для каждой роли, а английская фраза для каждой вывески. */
export type ModelSet = {
  code: string;
  passports: Record<PropRole | ActorRole, ModelPassport>;
  texts: Record<string, SetTexts> & { en: SetTexts };
};

function readDescription({ name, description }: SetFolder) {
  const read = descriptionSchema.safeParse(description);
  if (!read.success) {
    throw new Error(`Набор ${name} описан неверно.\n${z.prettifyError(read.error)}`);
  }
  if (read.data.code !== name) {
    throw new Error(`Папка набора ${name} называет в поле code другой набор: ${read.data.code}`);
  }
  return read.data;
}

function readTexts({ name, texts }: SetFolder): Record<string, SetTexts> {
  const read = z.record(z.string(), setTextsSchema).safeParse(texts);
  if (read.success) return read.data;
  throw new Error(`Тексты набора ${name} записаны неверно.\n${z.prettifyError(read.error)}`);
}

function findTextGaps({ name, phrases = {} }: Partial<SetTexts>): string[] {
  const missing = signStatuses.filter(
    (status) => !Object.values(phrases[status] ?? {}).some((phrase) => phrase.trim()),
  );
  return [
    ...(name?.trim() ? [] : ["нет английского названия"]),
    ...missing.map((status) => `нет английской фразы для состояния ${status}`),
  ];
}

// Requirement: scene/model-sets / Полнота набора
// Requirement: scene/model-sets / Фразы для каждого состояния
// Requirement: scene/model-sets / Модель набора является файлом
// Requirement: scene/model-sets / Лицензия модели
/** Собирает набор из его папки. Неполный набор не собирается, и ошибка называет всё, чего в нём нет. */
export function buildModelSet(folder: SetFolder): ModelSet {
  const { code, props, actors } = readDescription(folder);
  const written: Partial<Record<PropRole | ActorRole, unknown>> = { ...props, ...actors };
  const gaps: string[] = [];
  const passports: Partial<Record<PropRole | ActorRole, ModelPassport>> = {};
  for (const role of [...propRoles, ...actorRoles]) {
    if (written[role] === undefined) {
      gaps.push(`нет паспорта роли «${roleNames[role]}»`);
      continue;
    }
    const read = readPassport(written[role], folder.models);
    if ("gap" in read) gaps.push(`паспорт роли «${roleNames[role]}» ${read.gap}`);
    else passports[role] = read.passport;
  }
  const texts = readTexts(folder);
  gaps.push(...findTextGaps(texts.en ?? {}));
  if (gaps.length > 0) throw new Error(gaps.map((gap) => `Набор ${code}: ${gap}`).join("\n"));
  return { code, passports, texts } as ModelSet;
}
