import { z } from "zod";

/** Лицензии, с которыми модель можно брать. `own` помечает модель, сделанную в самом проекте. */
const allowedLicenses = ["CC0-1.0", "own"] as const;
const licenseSchema = z.enum(allowedLicenses);

/** Готовая модель проекта: адрес файла и то, что о ней говорит опись моделей. */
type BuiltModel = {
  file: string;
  license: string;
  parts: readonly string[];
};
/** Готовые модели проекта по названиям. */
export type BuiltModels = Record<string, BuiltModel>;

/** Откуда набор берёт модели. */
export type KnownModels = {
  /** Адреса файлов из папки `models` набора по именам. */
  models: Record<string, string>;
  built: BuiltModels;
};

/** Поля паспорта, которые говорят, где взять модель: файл в папке набора или готовая модель. */
export const writtenSource = {
  file: z.string().optional(),
  built: z.string().optional(),
  license: z.string().optional(),
};
export type WrittenSource = {
  file?: string | undefined;
  built?: string | undefined;
  license?: string | undefined;
};

/** Найденная модель. Её поле `file` хранит уже адрес, по которому браузер загружает файл. */
export type ModelSource = {
  file: string;
  license: z.infer<typeof licenseSchema>;
  /** Название готовой модели проекта. Его нет у модели из папки набора. */
  built?: string;
};

/** Слова о том, чем запись не годится. */
export type Gap = { gap: string };

/** Лицензия, если модель с ней можно брать. */
const readLicense = (license: string | undefined) => licenseSchema.safeParse(license);

/** Находит готовую модель. Лицензию называет опись, а не паспорт. */
export function findBuilt(name: string, built: BuiltModels): ModelSource | Gap {
  const model = built[name];
  if (!model) return { gap: `называет готовую модель ${name}, а её нет в описи моделей` };
  const { success, data } = readLicense(model.license);
  if (!success) {
    return { gap: `называет готовую модель ${name}, а её лицензия ${model.license} не подходит` };
  }
  return { file: model.file, license: data, built: name };
}

// Requirement: scene/model-sets / Модель набора является файлом
// Requirement: scene/model-sets / Лицензия модели
/** Находит модель, которую назвал паспорт: файл в папке набора или готовую модель проекта. */
export function findSource(
  { file, built, license }: WrittenSource,
  known: KnownModels,
): ModelSource | Gap {
  if (built !== undefined) {
    if (file !== undefined) return { gap: `называет и файл ${file}, и готовую модель ${built}` };
    if (license !== undefined) {
      return { gap: `называет license готовой модели ${built}, а её называет опись моделей` };
    }
    return findBuilt(built, known.built);
  }
  if (file === undefined) return { gap: "не называет ни файла, ни готовой модели" };
  const { success, data } = readLicense(license);
  if (!success) return { gap: `не годится. license: нужна ${allowedLicenses.join(" или ")}` };
  const address = known.models[file];
  if (address === undefined) return { gap: `называет файл ${file}, а его нет в папке models` };
  return { file: address, license: data };
}
