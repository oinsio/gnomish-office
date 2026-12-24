import { createInstance, type i18n as InterfaceTexts } from "i18next";
import {
  fallbackLanguage,
  type LanguageWishes,
  pickInitialLanguage,
} from "./interface-language/initial-language.ts";
import { buildLocales, type Locale } from "./interface-language/locale.ts";

export type { InterfaceTexts, Locale };

// Requirement: ui/interface-language / Недостающий текст
/** Готовит тексты приложения из файлов языков. Этим пользуются и страница, и терминал. */
export function prepareTexts(
  files: Record<string, unknown>,
  wishes: LanguageWishes,
): { i18n: InterfaceTexts; locales: Locale[] } {
  const locales = buildLocales(files);
  const i18n = createInstance({
    lng: pickInitialLanguage(wishes, locales),
    resources: Object.fromEntries(locales.map(({ code, texts }) => [code, { translation: texts }])),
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
