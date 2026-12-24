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
