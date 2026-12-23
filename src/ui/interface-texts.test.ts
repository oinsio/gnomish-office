import { expect, test } from "vitest";
import { prepareTexts } from "./interface-texts.ts";

const localeFile = (code: string, texts: object, baseLanguage = code) => ({
  _meta: { code, name: code, nativeName: code, baseLanguage, emoji: "🏳️" },
  ...texts,
});

const files = {
  "en.json": localeFile("en", { connection: { connected: "Connected" } }),
  "ru.json": localeFile("ru", { connection: { connected: "Связь есть" } }),
};

// Scenario: ui/interface-language / Язык из настроек браузера
test.each([
  [["ru-RU", "en-US"], "ru"],
  [["fr-FR", "ru"], "ru"],
  [["en-GB"], "en"],
  [["fr-FR"], "en"],
])("Язык из настроек браузера: %j", (preferred, language) => {
  expect(prepareTexts(files, { preferred }).i18n.language).toBe(language);
});

test("Негодный код языка из настроек пропускается", () => {
  expect(prepareTexts(files, { preferred: ["C", "ru"] }).i18n.language).toBe("ru");
});

test("Выбранный человеком язык важнее настроек браузера", () => {
  expect(prepareTexts(files, { chosen: "en", preferred: ["ru"] }).i18n.language).toBe("en");
});

// Scenario: ui/interface-language / Сохранённого языка больше нет
test("Сохранённого языка больше нет", () => {
  expect(prepareTexts(files, { chosen: "de", preferred: ["ru-RU"] }).i18n.language).toBe("ru");
});

// Scenario: ui/interface-language / Диалект без части текстов
test("Диалект без части текстов", () => {
  const withDialect = { ...files, "ru-x-gnome.json": localeFile("ru-x-gnome", {}, "ru") };
  const { i18n } = prepareTexts(withDialect, { chosen: "ru-x-gnome", preferred: [] });
  expect(i18n.t("connection.connected")).toBe("Связь есть");
});

// Scenario: ui/interface-language / Текста нет и в основном языке
test("Текста нет и в основном языке", () => {
  const withoutRussianText = {
    "en.json": files["en.json"],
    "ru.json": localeFile("ru", {}),
    "ru-x-gnome.json": localeFile("ru-x-gnome", {}, "ru"),
  };
  const { i18n } = prepareTexts(withoutRussianText, { chosen: "ru-x-gnome", preferred: [] });
  expect(i18n.t("connection.connected")).toBe("Connected");
});
