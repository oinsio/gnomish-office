import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { readRuleStart } from "./rule-start.ts";

const fixture = (name: string) => readFileSync(`tests/fixtures/law/${name}`, "utf8");

// Scenario: observation/shared-instructions / Правило с перечнем файлов и без него
test("Правило с перечнем файлов: оно условное, а начало в текст не входит", () => {
  expect(readRuleStart(fixture("rule-with-paths.md"))).toEqual({
    loadedWith: ["**/*.test.ts", "tests/**"],
    text: "\n# Как придумывать случаи\n\nСначала составь список случаев по спецификации, потом пиши тесты.\n",
  });
});

// Scenario: observation/shared-instructions / Правило с перечнем файлов и без него
test.each([
  ["начала нет", "Сначала упавший тест", null, "Сначала упавший тест"],
  ["поле записано одной строкой", '---\npaths: "src/**"\n---\nТекст', ["src/**"], "Текст"],
  ["поле есть и пусто", "---\npaths: []\n---\nТекст", null, "Текст"],
  ["поле без значения", "---\npaths:\n---\nТекст", null, "Текст"],
  ["поле названо пустой строкой", '---\npaths: ""\n---\nТекст', null, "Текст"],
  ["есть другие поля, а этого нет", "---\ndescription: Тесты\n---\nТекст", null, "Текст"],
  ["начало пусто", "---\n---\nТекст", null, "Текст"],
  ["переносы строк Windows", "---\r\npaths: a/**\r\n---\r\nТекст", ["a/**"], "Текст"],
  ["после начала ничего нет", "---\npaths: a/**\n---", ["a/**"], ""],
])("Правило, у которого %s", (_case, written, loadedWith, text) => {
  expect(readRuleStart(written)).toEqual({ loadedWith, text });
});

// Scenario: observation/shared-instructions / Начало правила записано с ошибкой
test.each([
  ["начало не разбирается", fixture("rule-with-broken-start.md")],
  ["закрывающей строки нет", "---\npaths: a/**\nТекст"],
  ["строки стоят в середине текста", "Текст\n---\npaths: a/**\n---\nЕщё текст"],
  ["начало записано списком, а не полями", "---\n- a\n- b\n---\nТекст"],
  ["в перечне стоит не строка", "---\npaths: [1, {a: b}]\n---\nТекст"],
  ["поле названо дважды", "---\npaths: a/**\npaths: b/**\n---\nТекст"],
  ["в начале стоит текст, а не поля", "---\nпросто слова\n---\nТекст"],
  ["перед первой строкой стоит пробел", " ---\npaths: a/**\n---\nТекст"],
  ["текст начинается с черты из четырёх знаков", "----\nТекст\n---\npaths: a/**\n---\nЕщё"],
])("Правило загружается всегда, а текст показан целиком: %s", (_case, written) => {
  expect(readRuleStart(written)).toEqual({ loadedWith: null, text: written });
});
