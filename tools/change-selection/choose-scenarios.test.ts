import { expect, test } from "vitest";
import type { ChangedFile } from "./changed-files.ts";
import { chooseScenarios } from "./choose-scenarios.ts";
import { createImportGraph } from "./import-graph.ts";

const bell = "src/bell/bell.ts";
const launch = "src/launch/launch.ts";
const alarm = "src/bell/alarm.ts";
const sound = "src/shared/sound.ts";
const unlinked = "src/shared/unused.ts";
const unlinkedTest = "src/shared/unused.test.ts";
const bellSteps = "tests/acceptance/steps/bell.ts";
const doorSteps = "tests/acceptance/steps/door.ts";
const bellSpec = "openspec/specs/app/bell/spec.md";

/** Колокольчик и будильник берут друг друга по кругу, и оба берут звук. Запуск ни от кого не зависит. */
const imports = new Map([
  [bell, [alarm, sound]],
  [alarm, [bell]],
  [launch, []],
  [sound, []],
  ["src/bell/bell.test.ts", [bell]],
  [unlinked, []],
  [unlinkedTest, [unlinked]],
]);
const marks = new Map([
  [bell, ["app/bell"]],
  [alarm, ["app/alarm"]],
  [launch, ["app/launch", "app/connection"]],
  ["src/bell/bell.test.ts", ["app/volume"]],
]);
const phrases = new Map([
  [bellSteps, ["app/bell / Звонок", "app/launch / Запуск со звуком"]],
  [doorSteps, ["app/launch / Запуск со звуком"]],
]);
const capabilities = ["app/alarm", "app/bell", "app/connection", "app/launch", "app/volume"];
const project = {
  runnable: capabilities.map((capability) => ({ capability, name: "Пример" })),
  readGraph: () => createImportGraph(imports),
  capabilitiesMarkedIn: (path: string) => marks.get(path) ?? [],
  findUsing: (files: string[]) => files.flatMap((file) => phrases.get(file) ?? []),
  findNewOrChanged: () => ["app/bell / Тишина"],
};

const existing = (path: string): ChangedFile => ({ path, isDeleted: false });
const deleted = (path: string): ChangedFile => ({ path, isDeleted: true });
const choose = (...files: (string | ChangedFile)[]) =>
  chooseScenarios(
    files.map((file) => (typeof file === "string" ? existing(file) : file)),
    project,
  );

const only = (...linked: string[]) => ({ kind: "some", linked, unknown: undefined });
/** Выбраны все сценарии этих возможностей, а в каждой из них один сценарий. */
const ofCapabilities = (...names: string[]) => only(...names.map((name) => `${name} / Пример`));
const withUnknown = (unknown: ChangedFile, ...linked: string[]) => ({
  kind: "some",
  linked,
  unknown,
});
const documentsOnly = { kind: "documentsOnly" };

// Scenario: tooling/check-layers / Изменён общий файл
test.each([
  ["файлы берут друг друга по кругу", alarm, ["app/alarm", "app/bell", "app/volume"]],
  ["в файле пометки двух возможностей", launch, ["app/connection", "app/launch"]],
  ["пометка стоит в файле теста", "src/bell/bell.test.ts", ["app/volume"]],
  ["зависимость через другой файл", sound, ["app/alarm", "app/bell", "app/volume"]],
])("Изменён общий файл: %s", (_case, path, expected) => {
  expect(choose(path)).toEqual(ofCapabilities(...expected));
});

// Scenario: tooling/check-layers / Влияние файла неизвестно
test.each([
  "src/notes.md",
  "src/app/index.html",
  "src/ui/locales/ru.json",
  "openspec/config.yaml",
  "openspec/changes/add-bell/specs/notes.txt",
  "bin/gnomish-office.js",
  "tests/acceptance/usual-wait.ts",
  "tests/acceptance/steps/notes.txt",
  "tests/browser/settings.spec.ts",
  ".github/workflows/checks.yml",
  "docs.ts",
  "notes/README.md",
])("Влияние файла неизвестно: %s нет в правилах отбора", (path) => {
  expect(choose(path)).toEqual(withUnknown(existing(path)));
});

// Scenario: tooling/check-layers / Влияние файла неизвестно
test("Влияние файла неизвестно: изменено два таких файла", () => {
  expect(choose("vite.config.ts", unlinked, "package.json")).toEqual(
    withUnknown(existing("package.json")),
  );
});

// Scenario: tooling/check-layers / Файл кода не связан с возможностями
test("Файл кода не связан с возможностями: вместе с ним изменён его тест", () => {
  expect(choose(unlinkedTest, unlinked)).toEqual(withUnknown(existing(unlinked)));
});

// Scenario: tooling/check-layers / Файл кода не связан с возможностями
test("Файл кода не связан с возможностями: вместе с ним изменён связанный файл", () => {
  expect(choose(launch, unlinked)).toEqual({
    ...ofCapabilities("app/connection", "app/launch"),
    unknown: existing(unlinked),
  });
});

// Scenario: tooling/check-layers / Неизвестный файл вместе с понятной правкой
test("Неизвестный файл вместе с понятной правкой: изменён документ", () => {
  expect(choose("docs/prd.md", "package.json")).toEqual(withUnknown(existing("package.json")));
});

// Scenario: tooling/check-layers / Файл удалён
test.each([
  ["файл кода", sound],
  ["файл с кодом фраз", bellSteps],
])("Файл удалён: %s", (_case, path) => {
  expect(choose(deleted(path))).toEqual(withUnknown(deleted(path)));
});

// Scenario: tooling/check-layers / Файл удалён
test("Файл удалён: это документ, а не код", () => {
  expect(choose(deleted("docs/prd.md"))).toEqual(documentsOnly);
});

// Scenario: tooling/check-layers / Файл удалён
test("Файл удалён: это тест рядом с кодом, и на сценарии он не влиял", () => {
  expect(choose(deleted("src/bell/bell.test.ts"))).toEqual(only());
});

// Scenario: tooling/check-layers / Правка кода одной возможности
test("Правка кода одной возможности: файл переименован", () => {
  expect(choose(launch, deleted("src/launch/start.ts"))).toEqual({
    ...ofCapabilities("app/connection", "app/launch"),
    unknown: deleted("src/launch/start.ts"),
  });
});

// Scenario: tooling/check-layers / Изменён код одной фразы
test("Изменён код одной фразы: два файла вместе, и общий сценарий назван один раз", () => {
  expect(choose(bellSteps, doorSteps)).toEqual(
    only("app/bell / Звонок", "app/launch / Запуск со звуком"),
  );
});

// Scenario: tooling/check-layers / Изменён текст одного сценария
test.each([
  ["готовая спецификация", existing(bellSpec)],
  ["спецификация изменения", existing("openspec/changes/add-bell/specs/app/bell/spec.md")],
  ["задачи изменения", existing("openspec/changes/add-bell/tasks.md")],
  ["список исключений", existing("openspec/test-exceptions.md")],
  ["спецификация удалена", deleted(bellSpec)],
])("Изменён текст одного сценария: %s", (_case, file) => {
  expect(choose(file)).toEqual(only("app/bell / Тишина"));
});

// Scenario: tooling/check-layers / Изменён текст одного сценария
test("Изменён текст одного сценария: вместе с ним изменён package.json", () => {
  expect(choose(bellSpec, "package.json")).toEqual(
    withUnknown(existing("package.json"), "app/bell / Тишина"),
  );
});

// Scenario: tooling/check-layers / Записан план будущего изменения
test("Записан план будущего изменения: архив считается документом", () => {
  const archived = "openspec/changes/archive/2026/12/2026-12-24-add-bell/specs/app/bell/spec.md";
  expect(choose(archived)).toEqual(documentsOnly);
});

// Scenario: tooling/check-layers / Изменён тест рядом с кодом
test("Изменён тест рядом с кодом: пометок в нём нет, и сценарии не нужны", () => {
  expect(choose(unlinkedTest)).toEqual(only());
});

// Scenario: tooling/check-layers / Правок нет
test("Правок нет: выбирать нечего", () => {
  expect(choose()).toEqual({ kind: "noChanges" });
});

test("Лишнее не читается, пока его не изменили", () => {
  const unwanted = () => {
    throw new Error("Это не нужно");
  };
  const careful = {
    ...project,
    readGraph: unwanted,
    findUsing: unwanted,
    findNewOrChanged: unwanted,
  };
  expect(chooseScenarios([existing("package.json")], careful)).toEqual(
    withUnknown(existing("package.json")),
  );
});
