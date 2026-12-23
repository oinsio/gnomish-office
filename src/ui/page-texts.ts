import { readChosenLanguage } from "./interface-language/language-choice.tsx";
import { prepareTexts } from "./interface-texts.ts";

const localePaths = import.meta.glob<unknown>("./locales/*.json", {
  eager: true,
  import: "default",
});

/** Тексты для страницы на языке, который человек выбрал раньше или настроил в браузере. */
export function preparePageTexts() {
  const files = Object.fromEntries(
    Object.entries(localePaths).map(([path, content]) => [path.replace("./locales/", ""), content]),
  );
  return prepareTexts(files, { chosen: readChosenLanguage(), preferred: navigator.languages });
}
