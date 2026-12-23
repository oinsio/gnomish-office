import { join, resolve } from "node:path";

// Requirement: observation/search-places / Место по умолчанию
/** Папка фабрик по умолчанию. Переменная `GNOMISH_HOME` переносит её так же, как у самой фабрики. */
export function defaultFactoryHome(gnomishHome: string | undefined, homeFolder: string): string {
  return gnomishHome ? resolve(gnomishHome) : join(homeFolder, ".gnomish");
}
