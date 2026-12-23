import { useTranslation } from "react-i18next";
import { z } from "zod";
import { ChoiceList } from "../choice-list/choice-list.tsx";
import { readStoredChoice, storeChoice } from "../stored-choice/stored-choice.ts";
import type { Locale } from "./locale.ts";

const storedName = "language";

/** Язык, который человек выбрал в этом браузере. */
export const readChosenLanguage = () => readStoredChoice(storedName, z.string());

// Requirement: ui/interface-language / Выбор языка
// Requirement: ui/interface-language / Вид языка в списке
export function LanguageChoice({ locales }: { locales: readonly Locale[] }) {
  const { t, i18n } = useTranslation();
  return (
    <ChoiceList
      caption={t("settings.language")}
      placeholder={t("settings.chooseLanguage")}
      choices={locales.map(({ code, name, nativeName, emoji }) => ({
        id: code,
        text: `${emoji} ${nativeName}`,
        searchTexts: [nativeName, name, code],
      }))}
      chosenId={i18n.language}
      onChoose={(code) => {
        storeChoice(storedName, code);
        void i18n.changeLanguage(code);
      }}
    />
  );
}
