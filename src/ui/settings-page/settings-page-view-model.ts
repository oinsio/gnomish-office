import { useTranslation } from "react-i18next";
import type { ChoiceListModel } from "../choice-list/choice-list-view-model.ts";
import { useLanguageChoice } from "../interface-language/language-choice-view-model.ts";
import type { Locale } from "../interface-language/locale.ts";

export type SettingsPageModel = {
  title: string;
  languages: ChoiceListModel;
  back: { text: string; act: () => void };
};

// Requirement: ui/settings-page / Переход к настройкам
/** Страница, где человек меняет настройки приложения. */
export function useSettingsPage(locales: readonly Locale[], onBack: () => void): SettingsPageModel {
  const { t } = useTranslation();
  return {
    title: t("settings.title"),
    languages: useLanguageChoice(locales),
    back: { text: t("settings.back"), act: onBack },
  };
}
