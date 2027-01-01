import { BuildFailure } from "./build-failure.ts";
import type { ModelDescription, Origin } from "./model-description.ts";

/** Разрешённые лицензии и слова, которыми они записаны в самом файле модели. */
const allowed: Record<string, string> = { "CC0-1.0": "CC0", own: "сделано в проекте" };
const allowedNames = Object.keys(allowed).join(" и ");

function checkLicense(model: string, license: string | undefined) {
  if (!license) {
    throw new BuildFailure(`Модель ${model}: лицензия не названа. Разрешены ${allowedNames}`);
  }
  if (!Object.hasOwn(allowed, license)) {
    throw new BuildFailure(
      `Модель ${model}: лицензия ${license} не разрешена. Разрешены ${allowedNames}`,
    );
  }
}

/** Не даёт собрать модель, если её лицензия или лицензия взятых со стороны частей не подходит. */
// Requirement: models/model-build / Лицензия в описании
export function checkLicenses(
  model: string,
  { license, origin }: Pick<ModelDescription, "license" | "origin">,
) {
  checkLicense(model, license);
  if (origin) checkLicense(model, origin.license);
}

/** Строка о скелете и движениях для файла модели. */
export const creditOrigin = (origin: Origin | undefined): string =>
  origin
    ? `Скелет и движения: ${origin.name}, ${allowed[origin.license]}`
    : `Скелет и движения: ${allowed.own}`;
