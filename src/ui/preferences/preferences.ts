import { z } from "zod";
import { accentColors } from "../../scene/look.ts";
import { modelSets } from "../../scene/model-sets.ts";
import { Daytime } from "../../scene/scene-order.ts";
import type { ValueOf } from "../../shared/named-values.ts";
import { readStoredChoice, storeChoice } from "../stored-choice/stored-choice.ts";

export const ThemeChoice = { device: "device", light: "light", dark: "dark" } as const;
export type ThemeChoice = ValueOf<typeof ThemeChoice>;

export type AccentColor = keyof typeof accentColors;
export const accentColorNames = Object.keys(accentColors) as AccentColor[];

/** Время суток, которое закрепил человек, или `clock`, если оно идёт само. */
export const DaytimeChoice = { clock: "clock", ...Daytime } as const;
export type DaytimeChoice = ValueOf<typeof DaytimeChoice>;

const hasModelSet = (code: string) => modelSets.some((set) => set.code === code);

/** Все настройки человека на этом устройстве. Новая добавляется строкой здесь. */
const preferencesSchema = z.object({
  /** Код языка интерфейса. */
  language: z.string(),
  /** Код набора моделей. */
  "model-set": z.string().refine(hasModelSet),
  theme: z.enum(ThemeChoice),
  "accent-color": z.enum(accentColorNames),
  daytime: z.enum(DaytimeChoice),
  /** Разрешил ли человек учитывать место устройства. */
  "use-location": z.boolean(),
  /** Очередь окрасов каждого набора. Каждую проверяет раздел «Оформление», как и вид на цех. */
  "coat-orders": z.record(z.string(), z.unknown()),
  /** Вид на цех каждой фабрики. Каждый вид проверяет цех, чтобы один негодный не унёс остальные. */
  "camera-views": z.record(z.string(), z.unknown()),
});

export type Preferences = z.infer<typeof preferencesSchema>;

/** Та же схема по частям. Так TypeScript связывает имя настройки с её значением. */
const schemas: { [Name in keyof Preferences]: z.ZodType<Preferences[Name]> } =
  preferencesSchema.shape;

/** Настройка, которую человек выбрал в этом браузере. Каждая хранится под своим именем. */
export function readPreference<Name extends keyof Preferences>(
  name: Name,
): Preferences[Name] | undefined {
  return readStoredChoice(name, schemas[name]);
}

export function savePreference<Name extends keyof Preferences>(
  name: Name,
  value: Preferences[Name],
): void {
  storeChoice(name, value);
}
