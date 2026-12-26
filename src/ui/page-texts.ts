import { modelSets } from "../scene/model-sets.ts";
import { prepareTexts } from "./interface-texts.ts";
import { readPreference } from "./preferences/preferences.ts";

const localeFiles = import.meta.glob<unknown>("./locales/*.json", {
  eager: true,
  import: "default",
});

/** Тексты для страницы на языке, который человек выбрал раньше или настроил в браузере. */
export function preparePageTexts() {
  const files = Object.fromEntries(
    Object.entries(localeFiles).map(([path, content]) => [path.replace("./locales/", ""), content]),
  );
  const wishes = { chosen: readPreference("language"), preferred: navigator.languages };
  return prepareTexts(files, wishes, modelSets);
}
