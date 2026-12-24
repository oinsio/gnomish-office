import { useTranslation } from "react-i18next";
import { type ChoiceListModel, useChoiceList } from "../choice-list/choice-list-view-model.ts";
import { savePreference } from "../preferences/preferences.ts";
import type { Locale } from "./locale.ts";

// Requirement: ui/interface-language / Выбор языка
// Requirement: ui/interface-language / Вид языка в списке
export function useLanguageChoice(locales: readonly Locale[]): ChoiceListModel {
  const { t, i18n } = useTranslation();
  return useChoiceList({
    caption: t("settings.language"),
    placeholder: t("settings.chooseLanguage"),
    choices: locales.map(({ code, name, nativeName, emoji }) => ({
      id: code,
      text: `${emoji} ${nativeName}`,
      searchTexts: [nativeName, name, code],
    })),
    chosenId: i18n.language,
    onChoose: (code) => {
      savePreference("language", code);
      void i18n.changeLanguage(code);
    },
  });
}
