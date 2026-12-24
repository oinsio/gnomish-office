import { z } from "zod";
import { compareNames } from "../../shared/alphabet.ts";

function isLanguageTag(code: string): boolean {
  try {
    return Intl.getCanonicalLocales(code)[0] === code;
  } catch {
    return false;
  }
}

const descriptionSchema = z.object({
  code: z.string().refine(isLanguageTag, "code не похож на код языка"),
  name: z.string().min(1),
  nativeName: z.string().min(1),
  baseLanguage: z.string().min(1),
  emoji: z.string().min(1),
});

const localeFileSchema = z.object({ _meta: descriptionSchema }).catchall(z.json());

/** Один язык: описание из раздела `_meta` его файла и тексты. */
export type Locale = z.infer<typeof descriptionSchema> & {
  texts: Record<string, z.core.util.JSONType>;
};

function readLocale(fileName: string, content: unknown): Locale {
  const parsed = localeFileSchema.safeParse(content);
  if (!parsed.success) {
    throw new Error(`Файл языка ${fileName} описан неверно.\n${z.prettifyError(parsed.error)}`);
  }
  const { _meta, ...texts } = parsed.data;
  if (`${_meta.code}.json` !== fileName) {
    throw new Error(`Файл языка ${fileName} называет в поле code другой язык: ${_meta.code}.`);
  }
  return { ..._meta, texts };
}

// Requirement: ui/interface-language / Новый язык одним файлом
/** Собирает языки из файлов. Ключ в `files` это имя файла, например `ru.json`. */
export function buildLocales(files: Record<string, unknown>): Locale[] {
  return Object.entries(files)
    .map(([fileName, content]) => readLocale(fileName, content))
    .sort((first, second) => compareNames(first.name, second.name));
}
