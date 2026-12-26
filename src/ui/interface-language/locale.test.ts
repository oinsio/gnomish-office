import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { modelSets } from "../../scene/model-sets.ts";
import { buildLocales } from "./locale.ts";
import { findSetTextGaps, findTranslationGaps } from "./translation-gaps.ts";

const german = {
  code: "de",
  name: "German",
  nativeName: "Deutsch",
  baseLanguage: "de",
  emoji: "🇩🇪",
};

// Scenario: ui/interface-language / Файл языка описан неполно
test.each(["code", "name", "nativeName", "baseLanguage"])(
  "Файл языка описан неполно: нет поля %s",
  (field) => {
    const meta = Object.fromEntries(Object.entries(german).filter(([name]) => name !== field));
    expect(() => buildLocales({ "de.json": { _meta: meta } })).toThrow(
      new RegExp(`de\\.json.*${field}`, "s"),
    );
  },
);

test("Код языка спорит с названием файла", () => {
  expect(() => buildLocales({ "fr.json": { _meta: german } })).toThrow(/fr\.json.*code/s);
});

const localesFolder = "src/ui/locales";
const localeFiles = Object.fromEntries(
  readdirSync(localesFolder).map((name) => [
    name,
    JSON.parse(readFileSync(`${localesFolder}/${name}`, "utf8")) as unknown,
  ]),
);

test("Все файлы языков приложения описаны полно", () => {
  expect(() => buildLocales(localeFiles)).not.toThrow();
});

// Scenario: ui/interface-language / Новый основной язык переведён не полностью
test("Тексты языков приложения не расходятся с английскими", () => {
  const locales = buildLocales(localeFiles);
  const english = locales.filter(({ code }) => code === "en");
  expect(english).toHaveLength(1);
  const gaps = english.flatMap((original) =>
    locales.flatMap((locale) => findTranslationGaps(locale, original)),
  );
  expect(gaps).toEqual([]);
});

// Scenario: ui/interface-language / В наборе потеряна русская фраза
// Scenario: ui/interface-language / В наборе лишняя русская фраза
// Scenario: ui/interface-language / Новый язык без фраз наборов проходит проверки
test.each(modelSets)("Фразы набора $code не расходятся с английскими", ({ code, texts }) => {
  const gaps = buildLocales(localeFiles).flatMap((locale) => {
    const translated = texts[locale.code];
    return translated ? findSetTextGaps(code, { ...locale, texts: translated }, texts.en) : [];
  });
  expect(gaps).toEqual([]);
});
