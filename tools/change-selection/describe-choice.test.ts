import { expect, test } from "vitest";
import { describeChoice } from "./describe-choice.ts";

const scenarios = (capability: string, count: number) =>
  Array.from({ length: count }, (_, index) => ({ capability, name: `Пример ${index + 1}` }));
const runnable = [
  ...scenarios("app/bell", 3),
  ...scenarios("app/launch", 5),
  ...scenarios("app/volume", 2),
];

// Scenario: tooling/check-layers / Выбрана часть сценариев
test.each([
  [
    "несколько возможностей",
    ["app/bell", "app/volume"],
    "5 из 10. Возможности: app/bell, app/volume",
  ],
  ["связанных возможностей нет", [], "0 из 10"],
  ["у возможности ещё нет сценариев", ["app/door"], "0 из 10. Возможности: app/door"],
])("Выбрана часть сценариев: %s", (_case, capabilities, expected) => {
  expect(describeChoice({ kind: "some", capabilities }, runnable)).toBe(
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
  const because = { path: "src/shared/sound.ts", isDeleted: true };
  expect(describeChoice({ kind: "all", because }, runnable)).toBe(
    "Сценарии по правке: все 10, потому что удалён src/shared/sound.ts\n",
  );
});
