import { createInstance, type i18n as InterfaceTexts } from "i18next";
import {
  fallbackLanguage,
  type LanguageWishes,
  pickInitialLanguage,
} from "./interface-language/initial-language.ts";
import { buildLocales, type Locale } from "./interface-language/locale.ts";

export type { InterfaceTexts, Locale };

/** Тексты набора моделей на языках, которые он знает. */
type SetTexts = { code: string; texts: Record<string, object> };
/** Имя текста набора: его название, название окраса или фраза вывески, например `phrases.stopped.1`. */
export type SetTextName = "name" | `coats.${string}` | `phrases.${string}.${number}`;

/** Тексты каждого набора лежат в своём разделе, поэтому не спорят с текстами приложения. */
const sectionOf = (setCode: string) => `set-${setCode}` as const;

function resourcesOf({ code, texts }: Locale, sets: readonly SetTexts[]) {
  const ofSets = sets.map((set) => [sectionOf(set.code), set.texts[code] ?? {}]);
  return [code, { translation: texts, ...Object.fromEntries(ofSets) }] as const;
}

// Requirement: ui/interface-language / Недостающий текст
/** Готовит тексты приложения из файлов языков. Этим пользуются и страница, и терминал. */
export function prepareTexts(
  files: Record<string, unknown>,
  wishes: LanguageWishes,
  sets: readonly SetTexts[] = [],
): { i18n: InterfaceTexts; locales: Locale[] } {
  const locales = buildLocales(files);
  const i18n = createInstance({
    lng: pickInitialLanguage(wishes, locales),
    resources: Object.fromEntries(locales.map((locale) => resourcesOf(locale, sets))),
    fallbackLng: Object.fromEntries([
      ...locales.map(({ code, baseLanguage }) => [code, [baseLanguage, fallbackLanguage]]),
      ["default", [fallbackLanguage]],
    ]),
    load: "currentOnly",
    initAsync: false,
    returnEmptyString: false,
    // Тексты вставляет React или терминал, поэтому замена знаков HTML только испортила бы их.
    interpolation: { escapeValue: false },
  });
  void i18n.init();
  return { i18n, locales };
}

// Requirement: ui/interface-language / Фразы набора
/** Текст набора на языке интерфейса, иначе на основном языке, иначе на английском. */
export const translateSetText = (i18n: InterfaceTexts, setCode: string, name: SetTextName) =>
  i18n.t(name, { ns: sectionOf(setCode) });
