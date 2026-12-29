import { describe, expect, test } from "vitest";
import { readItemSettings, readLawSettings } from "./law-settings.ts";

const valuesOf = (text: string) =>
  readLawSettings(text).map(({ name, values }) => [name, ...values]);
const commentsOf = (text: string) => readLawSettings(text).map(({ comment }) => comment);

// Scenario: observation/pipeline-reading / Настройки этапа, проверки и арбитра
// Scenario: observation/pipeline-reading / Настройка с незнакомым названием
test.each([
  ["список пуст", "a: []\n", [["a"]]],
  ["блок пуст", "a: {}\n", [["a"]]],
  ["значения нет", "a:\n", [["a"]]],
  ["строка пуста", 'a: ""\n', [["a"]]],
  ["вложенность в три уровня", "a:\n  b:\n    c: 7\n", [["a.b.c", "7"]]],
  ["число записано с нулём на конце", "a: 1.10\n", [["a", "1.10"]]],
  ["строка в кавычках", 'a: "x: y"\n', [["a", "x: y"]]],
  ["ложь", "a: false\n", [["a", "false"]]],
  ["текст в две строки", "a: |-\n  x\n  y\n", [["a", "x\ny"]]],
  [
    "незнакомый блок целиком",
    "a:\n  b: 1\n  c: [x, z]\n",
    [
      ["a.b", "1"],
      ["a.c", "x", "z"],
    ],
  ],
  ["список записей", "a:\n  - {k: 1, m: 2}\n  - k: 3\n", [["a", "k: 1, m: 2", "k: 3"]]],
  ["вложенное в пункте списка", "a:\n  - {k: {m: [1, 2]}}\n", [["a", "k: {m: [1, 2]}"]]],
  [
    "ссылка на другую запись",
    "a: &x 5\nb: *x\n",
    [
      ["a", "5"],
      ["b", "5"],
    ],
  ],
  ["ссылка на саму себя", "a: &x\n  - *x\n", [["a", "*x"]]],
  ["файл пуст", "", []],
])("Значение: %s", (_case, text, expected) => {
  expect(valuesOf(text)).toEqual(expected);
});

describe("Комментарий настройки", () => {
  // Scenario: observation/pipeline-reading / Настройки исполнителя работы
  // Scenario: observation/pipeline-reading / Настройка без комментария
  test.each([
    ["три строки", "# Раз.\n# Два.\n# Три.\na: 1\n", ["Раз.\nДва.\nТри."]],
    ["пустая строка и отступ", "# Раз:\n#\n#   - два\na: 1\n", ["Раз:\n\n  - два"]],
    ["одна решётка", "#\na: 1\n", [null]],
    ["над вложенной записью", "a:\n  # Свой\n  b: 1\n  c: 2\n", ["Свой", null]],
    ["отделён пустой строкой", "# Чужой\n\na: 1\n", [null]],
    ["стоит в той же строке", "a: 1 # Рядом\nb: 2\n", [null, null]],
    ["нет", "a: 1\n", [null]],
    ["запись не первая в строке", "# О блоке\na: {b: 1, c: 2}\n", [null, null]],
    ["строка с решёткой в чужом тексте", "a: |\n  x\n  # y\nb: 1\n", [null, null]],
  ])("%s", (_case, text, expected) => {
    expect(commentsOf(text)).toEqual(expected);
  });
});

// Scenario: observation/pipeline-reading / Настройки этапа, проверки и арбитра
test("Записи каждого пункта списка: комментарий над пунктом относится не к записи", () => {
  const text = "verify:\n  # О проверке\n  - a: 1\n    # О записи\n    b: 2\n  - c: 3\n  - слово\n";
  expect(readItemSettings(text, "verify")).toEqual([
    [
      { name: "a", values: ["1"], comment: null },
      { name: "b", values: ["2"], comment: "О записи" },
    ],
    [{ name: "c", values: ["3"], comment: null }],
    [],
  ]);
});

test("Под этим названием списка нет", () => {
  expect(readItemSettings("verify: 1\n", "verify")).toEqual([]);
});
