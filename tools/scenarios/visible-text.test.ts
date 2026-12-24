import { expect, test } from "vitest";
import { isListItem, visibleText } from "./visible-text.ts";

test.each([
  ["блок кода", "до\n```markdown\n- пример\n```\nпосле", "до\n\n\n\nпосле"],
  ["блок кода с отступом", "до\n  ~~~\n- пример\n  ~~~\nпосле", "до\n\n\n\nпосле"],
  ["комментарий на две строки", "до <!-- a\nb --> после", "до \n после"],
  ["два блока и текст между ними", "```\na\n```\nтекст\n```\nb\n```", "\n\n\nтекст\n\n\n"],
])("Пример пропадает, а номера строк остаются прежними: %s", (_case, text, visible) => {
  expect(visibleText(text)).toBe(visible);
});

test.each([
  ["блок кода не закрыт", "```\n- пункт"],
  ["комментарий не закрыт", "<!-- a\n- пункт"],
  ["кавычки внутри строки", "слово ``` слово\n- пункт\n``` слово"],
])("Остаток документа не пропадает: %s", (_case, text) => {
  expect(visibleText(text)).toBe(text);
});

test.each([
  ["- пункт", true],
  ["  * вложенный", true],
  ["12. пункт", true],
  ["слово - слово", false],
  ["**жирный** текст", false],
  ["2026 год", false],
])("Пункт списка «%s»: %s", (line, expected) => {
  expect(isListItem(line)).toBe(expected);
});
