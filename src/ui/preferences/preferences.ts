import { z } from "zod";
import { readStoredChoice, storeChoice } from "../stored-choice/stored-choice.ts";

/** Все настройки человека на этом устройстве. Новая добавляется строкой здесь. */
const preferencesSchema = z.object({
  /** Код языка интерфейса. */
  language: z.string(),
});

export type Preferences = z.infer<typeof preferencesSchema>;

/** Настройка, которую человек выбрал в этом браузере. Каждая хранится под своим именем. */
export function readPreference<Name extends keyof Preferences>(
  name: Name,
): Preferences[Name] | undefined {
  return readStoredChoice(name, preferencesSchema.shape[name]);
}

export function savePreference<Name extends keyof Preferences>(
  name: Name,
  value: Preferences[Name],
): void {
  storeChoice(name, value);
}
