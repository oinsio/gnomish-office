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
