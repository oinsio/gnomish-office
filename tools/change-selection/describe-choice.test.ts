import { expect, test } from "vitest";
import { describeChoice } from "./describe-choice.ts";

const scenarios = (capability: string, count: number) =>
  Array.from({ length: count }, (_, index) => ({ capability, name: `Пример ${index + 1}` }));
/** Сценарии незаконченного изменения стоят в конце, поэтому порядок не всегда алфавитный. */
const runnable = [
  ...scenarios("app/launch", 5),
  ...scenarios("app/volume", 2),
  ...scenarios("app/bell", 3),
];

// Scenario: tooling/check-layers / Выбрана часть сценариев
test.each([
  [
    "сценарии двух возможностей",
    ["app/volume / Пример 1", "app/bell / Пример 2", "app/bell / Пример 3"],
    "3 из 10. Возможности: app/bell, app/volume",
  ],
  ["связанных сценариев нет", [], "0 из 10"],
])("Выбрана часть сценариев: %s", (_case, linked, expected) => {
  expect(describeChoice({ kind: "some", linked, unknown: undefined }, runnable)).toBe(
    `Сценарии по правке: ${expected}\n`,
  );
});

// Scenario: tooling/check-layers / Правок нет
test("Правок нет: сценарии не нужны", () => {
  expect(describeChoice({ kind: "noChanges" }, runnable)).toBe(
    "Сценарии по правке: не нужны, правок нет\n",
  );
});

// Scenario: tooling/check-layers / Файл удалён
test("Файл удалён: сообщение говорит именно об удалении", () => {
  const unknown = { path: "src/shared/sound.ts", isDeleted: true };
  expect(describeChoice({ kind: "some", linked: [], unknown }, runnable)).toBe(
    "Сценарии по правке: 3 из 10. Из каждой возможности по одному, потому что удалён src/shared/sound.ts. Все сценарии выполнит проверка перед отправкой\n",
  );
});
