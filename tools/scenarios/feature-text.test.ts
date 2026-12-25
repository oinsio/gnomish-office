import { expect, test } from "vitest";
import { toFeatureText } from "./feature-text.ts";

const spec = `# Настройки

## ADDED Requirements

### Requirement: Возврат из настроек
Человек должен (MUST) вернуться.

#### Scenario: Человек возвращается
- **GIVEN** открыта фабрика \`bakery\`
- **WHEN** он делает \`<действие>\`
- **THEN** открыта главная страница
- **AND** список закрыт

| действие |
|---|
| нажимает Esc |

#### Scenario: Esc при открытом списке
- **WHEN** человек нажимает Esc
- **THEN** список закрыт
`;

test("Строки сценариев остаются на своих местах, поэтому ошибка указывает на строку спецификации", () => {
  expect(toFeatureText("ui/settings-page", spec).split("\n")).toEqual([
    "Feature: ui/settings-page",
    "",
    "",
    "",
    "Rule: Возврат из настроек",
    "",
    "",
    "Scenario Outline: Человек возвращается",
    "Given открыта фабрика `bakery`",
    "When он делает `<действие>`",
    "Then открыта главная страница",
    "And список закрыт",
    "Examples:",
    "| действие |",
    "",
    "| нажимает Esc |",
    "",
    "Scenario: Esc при открытом списке",
    "When человек нажимает Esc",
    "Then список закрыт",
    "",
  ]);
});

test("Сценарий, который сейчас не выполняется, отмечен меткой", () => {
  const skipped = (scenario: string) => scenario === "Esc при открытом списке";
  const lines = toFeatureText("ui/settings-page", spec, skipped).split("\n");
  expect(lines.slice(16, 18)).toEqual(["@skipped", "Scenario: Esc при открытом списке"]);
  expect(lines.filter((line) => line === "@skipped")).toHaveLength(1);
});

test("Пропустить сценарий нельзя, если перед заголовком нет пустой строки", () => {
  const tight = "# Настройки\n#### Scenario: Первый\n- **WHEN** шаг\n#### Scenario: Второй\n";
  const skipped = (scenario: string) => scenario === "Второй";
  expect(() => toFeatureText("ui/settings-page", tight, skipped)).toThrow(
    "ui/settings-page, строка 4: перед сценарием, который не выполняется, нужна пустая строка",
  );
});

test.each([
  ["шаг без ключевого слова", "- человек нажимает Esc"],
  ["продолжение шага на новой строке", "и ждёт"],
])("Непонятная строка в сценарии не пропадает молча: %s", (_case, line) => {
  const broken = `# Настройки\n#### Scenario: Проба\n${line}\n`;
  expect(() => toFeatureText("ui/settings-page", broken)).toThrow(
    `ui/settings-page, строка 3: не понимаю «${line}»`,
  );
});

test("Таблица вплотную к шагам", () => {
  const tight = "# Настройки\n#### Scenario: Проба\n- **WHEN** шаг\n| а |\n|---|\n| 1 |\n";
  expect(() => toFeatureText("ui/settings-page", tight)).toThrow(
    "ui/settings-page, строка 4: перед таблицей нужна пустая строка",
  );
});
