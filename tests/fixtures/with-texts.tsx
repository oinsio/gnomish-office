import type { PropsWithChildren } from "react";
import { I18nextProvider } from "react-i18next";
import { prepareTexts } from "../../src/ui/interface-texts.ts";
import en from "../../src/ui/locales/en.json";
import ru from "../../src/ui/locales/ru.json";

const { i18n } = prepareTexts({ "en.json": en, "ru.json": ru }, { chosen: "ru", preferred: [] });

/** Показывает часть страницы с русскими текстами приложения. */
export function WithTexts({ children }: PropsWithChildren) {
  return <I18nextProvider i18n={i18n}>{children}</I18nextProvider>;
}
