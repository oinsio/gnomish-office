import { z } from "zod";
import {
  type ActorRole,
  actorRoles,
  type PropRole,
  propRoles,
  type SingleModelRole,
  singleModelRoles,
} from "../roles.ts";
import { type StationLabelStyle, signStatuses, stationLabelStyles } from "../scene-order.ts";
import {
  type ActorPassport,
  type KittenPassport,
  type ModelPassport,
  type ReadPassport,
  readActorPassport,
  readKittenPassport,
  readPropPassport,
} from "./model-passport.ts";

/** Русские имена ролей для сообщений проверок. */
export const roleNames: Record<PropRole | ActorRole, string> = {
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
  taskCube: "куб",
  escalationSign: "знак вопроса",
  infraSign: "знак сбоя",
  checkpointSign: "знак контрольной точки",
  worker: "работник",
  judge: "судья",
  arbiter: "арбитр",
  kitten: "котёнок",
};

const descriptionSchema = z.strictObject({
  code: z.string().min(1),
  stationLabel: z.enum(stationLabelStyles),
  props: z.partialRecord(z.enum(propRoles), z.unknown()),
  actors: z.partialRecord(z.enum(actorRoles), z.unknown()),
});

const setTextsSchema = z.strictObject({
  /** Название набора. */
  name: z.string().optional(),
  /** Названия окрасов котёнка по кодам. */
  coats: z.record(z.string(), z.string()).default({}),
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

/** Паспорта всех ролей набора. */
export type Passports = Record<PropRole, ModelPassport> &
  Record<SingleModelRole, ActorPassport> & { kitten: KittenPassport };

/** Полный набор: модель есть для каждой роли, а английская фраза для каждой вывески. */
export type ModelSet = {
  code: string;
  passports: Passports;
  /** Как выглядят подписи участков на полу. */
  stationLabelStyle: StationLabelStyle;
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

function findTextGaps(
  { name, phrases = {}, coats = {} }: Partial<SetTexts>,
  kitten: KittenPassport | undefined,
): string[] {
  const unnamed = (kitten?.coats ?? []).filter(({ code }) => !coats[code]?.trim());
  const missing = signStatuses.filter(
    (status) => !Object.values(phrases[status] ?? {}).some((phrase) => phrase.trim()),
  );
  return [
    ...(name?.trim() ? [] : ["нет английского названия"]),
    ...missing.map((status) => `нет английской фразы для состояния ${status}`),
    ...unnamed.map(({ code }) => `нет английского названия окраса ${code}`),
  ];
}

// Requirement: scene/model-sets / Полнота набора
// Requirement: scene/model-sets / Фразы для каждого состояния
// Requirement: scene/model-sets / Модель набора является файлом
// Requirement: scene/model-sets / Лицензия модели
/** Собирает набор из его папки. Неполный набор не собирается, и ошибка называет всё, чего в нём нет. */
export function buildModelSet(folder: SetFolder): ModelSet {
  const { code, stationLabel, props, actors } = readDescription(folder);
  const gaps: string[] = [];

  function readAll<Role extends PropRole | ActorRole, Passport>(
    roles: readonly Role[],
    written: Partial<Record<Role, unknown>>,
    read: (written: unknown, models: SetFolder["models"]) => ReadPassport<Passport>,
  ): Partial<Record<Role, Passport>> {
    const passports: Partial<Record<Role, Passport>> = {};
    for (const role of roles) {
      if (written[role] === undefined) {
        gaps.push(`нет паспорта роли «${roleNames[role]}»`);
        continue;
      }
      const result = read(written[role], folder.models);
      if ("gap" in result) gaps.push(`паспорт роли «${roleNames[role]}» ${result.gap}`);
      else passports[role] = result.passport;
    }
    return passports;
  }

  const passports = {
    ...readAll(propRoles, props, readPropPassport),
    ...readAll(singleModelRoles, actors, readActorPassport),
    ...readAll(["kitten"], actors, readKittenPassport),
  };
  const texts = readTexts(folder);
  gaps.push(...findTextGaps(texts.en ?? {}, passports.kitten));
  if (gaps.length > 0) throw new Error(gaps.map((gap) => `Набор ${code}: ${gap}`).join("\n"));
  return { code, passports, stationLabelStyle: stationLabel, texts } as ModelSet;
}
