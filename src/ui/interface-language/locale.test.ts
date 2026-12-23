import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { buildLocales } from "./locale.ts";

const german = {
  code: "de",
  name: "German",
  nativeName: "Deutsch",
  baseLanguage: "de",
  emoji: "🇩🇪",
};
const english = {
  code: "en",
  name: "English",
  nativeName: "English",
  baseLanguage: "en",
  emoji: "🇺🇸",
};

// Scenario: ui/interface-language / Добавили файл немецкого языка
test("Добавили файл немецкого языка", () => {
  const locales = buildLocales({
    "de.json": { _meta: german, settings: { title: "Einstellungen" } },
    "en.json": { _meta: english, settings: { title: "Settings" } },
  });
  expect(locales).toEqual([
    { ...english, texts: { settings: { title: "Settings" } } },
    { ...german, texts: { settings: { title: "Einstellungen" } } },
  ]);
});

// Scenario: ui/interface-language / Файл языка описан неполно
test.each(["code", "name", "nativeName", "baseLanguage", "emoji"])(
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

function textNames(texts: object, prefix = ""): string[] {
  return Object.entries(texts).flatMap(([name, text]) =>
    typeof text === "string" ? [prefix + name] : textNames(text, `${prefix}${name}.`),
  );
}

test("Все файлы языков приложения описаны полно", () => {
  expect(buildLocales(localeFiles).map(({ code }) => code)).toEqual(["en", "ru"]);
});

test("В языках приложения нет текстов, которых нет в английском", () => {
  const locales = buildLocales(localeFiles);
  const known = new Set(
    locales.filter(({ code }) => code === "en").flatMap(({ texts }) => textNames(texts)),
  );
  const unknown = locales.flatMap(({ code, texts }) =>
    textNames(texts)
      .filter((name) => !known.has(name))
      .map((name) => `${code}: ${name}`),
  );
  expect(unknown).toEqual([]);
});
