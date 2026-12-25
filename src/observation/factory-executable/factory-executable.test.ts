import { expect, test } from "vitest";
import {
  choiceOf,
  chooseClone,
  choosePath,
  findExecutable,
  pickClone,
} from "./factory-executable.ts";

const bakery = "/Users/anna/code/bakery";
const runner = "/Users/anna/code/bakery-runner";
const demo = "/Users/anna/code/bakery-demo";
const homeFolder = "/Users/anna";
const usualPath = ".gnomish/factory/gnomish";

// Scenario: observation/factory-executable / Человек выбирает клон
// Scenario: observation/factory-executable / У проекта два клона
test.each([
  { clones: [], chosen: bakery, clone: null },
  { clones: [], chosen: undefined, clone: null },
  { clones: [bakery], chosen: undefined, clone: bakery },
  { clones: [bakery], chosen: bakery, clone: bakery },
  { clones: [bakery], chosen: demo, clone: bakery },
  { clones: [bakery, runner], chosen: undefined, clone: null },
  { clones: [bakery, runner, demo], chosen: undefined, clone: null },
  { clones: [bakery, runner], chosen: runner, clone: runner },
  { clones: [bakery, runner], chosen: demo, clone: null },
])("Какой клон у фабрики: $clones, выбран $chosen", ({ clones, chosen, clone }) => {
  expect(pickClone(clones, chosen)).toBe(clone);
});

// Scenario: observation/factory-executable / Выбранный клон убрали из проекта
test("Выбранный клон убрали из проекта: когда его вернули, выбор снова действует", () => {
  const seen = [
    [bakery, runner],
    [bakery, demo],
    [bakery, runner],
  ];
  expect(seen.map((clones) => pickClone(clones, runner))).toEqual([runner, null, runner]);
});

// Scenario: observation/factory-executable / Человек указал другой путь
// Scenario: observation/factory-executable / Путь по умолчанию
test.each([
  { path: usualPath, clone: bakery, found: `${bakery}/${usualPath}` },
  { path: "gnomish", clone: bakery, found: `${bakery}/gnomish` },
  { path: "../tools/gnomish", clone: bakery, found: "/Users/anna/code/tools/gnomish" },
  { path: "/opt/gnomish", clone: bakery, found: "/opt/gnomish" },
  { path: "/opt/gnomish", clone: null, found: "/opt/gnomish" },
  { path: "~/tools/gnomish", clone: null, found: "/Users/anna/tools/gnomish" },
  { path: usualPath, clone: null, found: undefined },
])("Где лежит исполняемый файл: $path от клона $clone", ({ path, clone, found }) => {
  expect(findExecutable({ clone, path }, homeFolder)).toBe(found);
});

const factory = { home: "/Users/anna/.gnomish", project: "bakery", instanceName: "default" };
const sameNameElsewhere = { ...factory, home: "/Volumes/work/gnomish" };

test("Человек ничего не выбирал: путь обычный, клона нет", () => {
  expect(choiceOf([], factory)).toEqual({ path: usualPath });
});

// Scenario: observation/factory-executable / У двух фабрик проекта разные клоны
test("У двух фабрик проекта разные клоны: одинаковые имена в разных папках фабрик", () => {
  const choices = chooseClone(chooseClone([], factory, bakery), sameNameElsewhere, runner);
  expect(choiceOf(choices, factory).clone).toBe(bakery);
  expect(choiceOf(choices, sameNameElsewhere).clone).toBe(runner);
});

// Scenario: observation/factory-executable / Клон и исполняемый файл после нового запуска
test("Клон и путь выбирают по отдельности, и один выбор не стирает другой", () => {
  const choices = choosePath(chooseClone([], factory, runner), factory, "gnomish");
  expect(choices).toEqual([{ factory, clone: runner, path: "gnomish" }]);
  expect(chooseClone(choices, factory, bakery)).toEqual([
    { factory, clone: bakery, path: "gnomish" },
  ]);
});

// Scenario: observation/factory-executable / Человек выбирает клон
test("Человек выбирает клон: тот же клон второй раз ничего не меняет", () => {
  const once = chooseClone([], factory, runner);
  expect(chooseClone(once, factory, runner)).toEqual(once);
});

// Scenario: observation/factory-executable / Пустой путь возвращает путь по умолчанию
test.each(["", "   "])("Пустой путь возвращает путь по умолчанию: «%s»", (typed) => {
  const choices = choosePath(choosePath([], factory, "gnomish"), factory, typed);
  expect(choiceOf(choices, factory).path).toBe(usualPath);
});

// Scenario: observation/factory-executable / Человек указал другой путь
test("Человек указал другой путь: пробелы по краям отброшены", () => {
  expect(choiceOf(choosePath([], factory, "  bin/my gnomish "), factory).path).toBe(
    "bin/my gnomish",
  );
});
