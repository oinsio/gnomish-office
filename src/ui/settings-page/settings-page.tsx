import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { LanguageChoice } from "../interface-language/language-choice.tsx";
import type { Locale } from "../interface-language/locale.ts";
import "./settings-page.css";

type SettingsPageProps = { locales: readonly Locale[]; onBack: () => void };

// Requirement: ui/settings-page / Переход к настройкам
// Requirement: ui/settings-page / Возврат из настроек
/** Страница, где человек меняет настройки приложения. */
export function SettingsPage({ locales, onBack }: SettingsPageProps) {
  const { t } = useTranslation();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // Если Esc закрыл открытый список, страница остаётся.
      if (event.key === "Escape" && !event.defaultPrevented) onBack();
    };
    addEventListener("keydown", onKeyDown);
    return () => removeEventListener("keydown", onKeyDown);
  }, [onBack]);

  return (
    <section className="settings-page">
      <button type="button" onClick={onBack}>
        {t("settings.back")}
      </button>
      <h1>{t("settings.title")}</h1>
      <LanguageChoice locales={locales} />
    </section>
  );
}
