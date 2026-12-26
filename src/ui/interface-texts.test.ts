import { expect, test } from "vitest";
import { prepareTexts, type SetTextName, translateSetText } from "./interface-texts.ts";

const localeFile = (code: string, texts: object, baseLanguage = code) => ({
  _meta: { code, name: code, nativeName: code, baseLanguage, emoji: "🏳️" },
  ...texts,
});

const files = {
  "en.json": localeFile("en", { connection: { connected: "Connected" } }),
  "ru.json": localeFile("ru", { connection: { connected: "Связь есть" } }),
};

test("Негодный код языка из настроек пропускается", () => {
  expect(prepareTexts(files, { preferred: ["C", "ru"] }).i18n.language).toBe("ru");
});

test("Выбранный человеком язык важнее настроек браузера", () => {
  expect(prepareTexts(files, { chosen: "en", preferred: ["ru"] }).i18n.language).toBe("en");
});

test("Опечатку в имени подстановки находит проверка типов", () => {
  const { t } = prepareTexts(
    { "en.json": localeFile("en", { connection: { stale: "Received at {{time}}" } }) },
    { preferred: [] },
  ).i18n;
  expect(t("connection.stale", { time: "10:30" })).toBe("Received at 10:30");
  // @ts-expect-error Если проверка типов пропустит опечатку, эта строка сама станет ошибкой.
  t("connection.stale", { tme: "10:30" });
});

const robots = {
  code: "robots",
  texts: {
    en: { name: "Robots", phrases: { stopped: { 1: "Off", 2: "Out of power" } } },
    ru: { phrases: { stopped: { 1: "Выключены", 2: "Сели батарейки" } } },
    "ru-x-gnome": { phrases: { stopped: { 2: "Молчат, железяки" } } },
  },
};

function phraseOf(language: string, name: SetTextName) {
  const dialect = { "ru-x-gnome.json": localeFile("ru-x-gnome", {}, "ru") };
  const german = { "de.json": localeFile("de", {}) };
  const wishes = { chosen: language, preferred: [] };
  const { i18n } = prepareTexts({ ...files, ...dialect, ...german }, wishes, [robots]);
  return translateSetText(i18n, "robots", name);
}

// Scenario: ui/interface-language / Диалект без фраз набора
test.each([
  ["своя фраза диалекта", "phrases.stopped.2", "Молчат, железяки"],
  ["фраза основного языка", "phrases.stopped.1", "Выключены"],
] as const)("Диалект перевёл одну фразу из двух: %s", (_case, name, text) => {
  expect(phraseOf("ru-x-gnome", name)).toBe(text);
});

// Scenario: ui/interface-language / Основной язык без фраз набора
test.each([
  ["de", "phrases.stopped.1", "Off"],
  ["ru", "name", "Robots"],
] as const)("Текста набора на языке %s нет: %s", (language, name, text) => {
  expect(phraseOf(language, name)).toBe(text);
});
