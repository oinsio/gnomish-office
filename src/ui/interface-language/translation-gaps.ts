import type { Locale } from "./locale.ts";

/** Тексты на одном языке: приложения или набора моделей. */
type TranslatedTexts = Pick<Locale, "code" | "baseLanguage"> & { texts: object };

/** Имя формы числа в i18next: `tasks_few` для количества, `place_ordinal_few` для порядкового номера. */
const formName = /^(?<text>.+?)(?<ordinal>_ordinal)?_(?:zero|one|two|few|many|other)$/;
/** Форму «ноль» i18next понимает в любом языке, но только для количества. */
const zeroOfCount = /(?<!_ordinal)_zero$/;
const substitution = /\{\{-?\s*([^\s,}]+)/g;

/** Непустые тексты языка под полными именами, например `connection.lost`. */
function namedTexts(texts: object, prefix = ""): [name: string, text: string][] {
  return Object.entries(texts).flatMap(([key, value]): [string, string][] => {
    const name = prefix + key;
    if (typeof value === "string") return value.trim() ? [[name, value]] : [];
    return value ? namedTexts(value, `${name}.`) : [];
  });
}

/** Под какими именами этот английский текст должен быть в другом языке. */
function namesInLanguage(name: string, code: string): string[] {
  const { text, ordinal = "" } = formName.exec(name)?.groups ?? {};
  if (!text) return [name];
  const rules = new Intl.PluralRules(code, { type: ordinal ? "ordinal" : "cardinal" });
  return rules.resolvedOptions().pluralCategories.map((form) => `${text}${ordinal}_${form}`);
}

/** Имена подстановок. Число в форме можно не писать, например «Одна задача». */
function substitutions(name: string, text: string): string {
  const names = new Set([...text.matchAll(substitution)].map(([, found]) => found));
  if (formName.test(name)) names.delete("count");
  return [...names].sort().join(", ");
}

// Requirement: ui/interface-language / Полнота основных языков
// Requirement: ui/interface-language / Формы числа в разных языках
/** Чем тексты языка расходятся с английскими. Приложению это не нужно, это вызывает проверка. */
export function findTranslationGaps(
  locale: TranslatedTexts,
  english: Pick<TranslatedTexts, "texts">,
): string[] {
  const { code, baseLanguage } = locale;
  const translated = new Map(namedTexts(locale.texts));
  const expected = new Map(
    namedTexts(english.texts).flatMap(([name, text]) =>
      namesInLanguage(name, code).map((translatedName) => [translatedName, text] as const),
    ),
  );
  const originalOf = (name: string) =>
    expected.get(name) ?? expected.get(name.replace(zeroOfCount, "_other"));

  const missing = [...expected.keys()].filter((name) => !translated.has(name));
  const extra = [...translated.keys()].filter((name) => originalOf(name) === undefined);
  const different = [...translated].flatMap(([name, text]) => {
    const original = originalOf(name);
    if (original === undefined) return [];
    const [found, needed] = [substitutions(name, text), substitutions(name, original)];
    return found === needed
      ? []
      : [`в тексте ${name} подстановки [${found}], а в английском [${needed}]`];
  });
  return [
    ...(code === baseLanguage ? missing.map((name) => `нет текста ${name}`) : []),
    ...extra.map((name) => `лишний текст ${name}`),
    ...different,
  ].map((gap) => `${code}.json: ${gap}`);
}

// Requirement: ui/interface-language / Полнота фраз набора
/** Чем тексты набора на этом языке расходятся с его английскими. */
export const findSetTextGaps = (set: string, translated: TranslatedTexts, english: object) =>
  findTranslationGaps(translated, { texts: english }).map((gap) => `Набор ${set}, ${gap}`);
