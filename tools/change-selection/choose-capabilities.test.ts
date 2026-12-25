import { expect, test } from "vitest";
import { type ChangedFile, chooseCapabilities } from "./choose-capabilities.ts";
import { createImportGraph } from "./import-graph.ts";

const bell = "src/bell/bell.ts";
const launch = "src/launch/launch.ts";
const alarm = "src/bell/alarm.ts";
const sound = "src/shared/sound.ts";
const unlinked = "src/shared/unused.ts";

/** Колокольчик и будильник берут друг друга по кругу, и оба берут звук. Запуск ни от кого не зависит. */
const imports = new Map([
  [bell, [alarm, sound]],
  [alarm, [bell]],
  [launch, []],
  [sound, []],
  ["src/bell/bell.test.ts", [bell]],
  [unlinked, []],
  ["src/shared/unused.test.ts", [unlinked]],
]);
const marks = new Map([
  [bell, ["app/bell"]],
  [alarm, ["app/alarm"]],
  [launch, ["app/launch", "app/connection"]],
  ["src/bell/bell.test.ts", ["app/volume"]],
]);
const project = {
  readGraph: () => createImportGraph(imports),
  capabilitiesMarkedIn: (path: string) => marks.get(path) ?? [],
  capabilitiesOfChange: (change: string) =>
    change === "add-bell" ? ["app/volume", "app/bell"] : [],
};

const changed = (...paths: string[]): ChangedFile[] =>
  paths.map((path) => ({ path, isDeleted: false }));
const choose = (...paths: string[]) => chooseCapabilities(changed(...paths), project);
const some = (...capabilities: string[]) => ({ kind: "some", capabilities });
const all = (path: string, isDeleted = false) => ({ kind: "all", because: { path, isDeleted } });
const documentsOnly = { kind: "documentsOnly" };

// Scenario: tooling/check-layers / Изменён общий файл
test.each([
  ["файлы берут друг друга по кругу", [alarm], some("app/alarm", "app/bell", "app/volume")],
  ["в файле пометки двух возможностей", [launch], some("app/connection", "app/launch")],
  ["пометка стоит в файле теста", ["src/bell/bell.test.ts"], some("app/volume")],
  ["зависимость через другой файл", [sound], some("app/alarm", "app/bell", "app/volume")],
])("Изменён общий файл: %s", (_case, paths, expected) => {
  expect(choose(...paths)).toEqual(expected);
});

// Scenario: tooling/check-layers / Файл удалён
test("Файл удалён: это документ, а не код", () => {
  const removed = [{ path: "docs/prd.md", isDeleted: true }];
  expect(chooseCapabilities(removed, project)).toEqual(documentsOnly);
});

// Scenario: tooling/check-layers / Правка кода одной возможности
test("Правка кода одной возможности: файл переименован", () => {
  const renamed = [
    { path: bell, isDeleted: false },
    { path: "src/bell/ring.ts", isDeleted: true },
  ];
  expect(chooseCapabilities(renamed, project)).toEqual(all("src/bell/ring.ts", true));
});

// Scenario: tooling/check-layers / Изменена спецификация
test.each([
  ["внутри изменения", "openspec/changes/add-bell/specs/app/bell/spec.md", some("app/bell")],
  [
    "в архиве",
    "openspec/changes/archive/2026/12/2026-12-24-add-bell/specs/app/bell/spec.md",
    documentsOnly,
  ],
])("Изменена спецификация: %s", (_case, path, expected) => {
  expect(choose(path)).toEqual(expected);
});

// Scenario: tooling/check-layers / В изменении отмечена задача
test.each([
  ["изменение описывает две возможности", "add-bell", some("app/bell", "app/volume")],
  ["у изменения нет спецификаций", "add-door", some()],
])("В изменении отмечена задача: %s", (_case, change, expected) => {
  expect(choose(`openspec/changes/${change}/tasks.md`)).toEqual(expected);
});

// Scenario: tooling/check-layers / Документ и код вместе
test.each([
  ["документ и файл, который касается всего", ["docs/prd.md", "package.json"]],
  ["код одной возможности и файл, который касается всего", [bell, "package.json"]],
])("Документ и код вместе: %s", (_case, paths) => {
  expect(choose(...paths)).toEqual(all("package.json"));
});

// Scenario: tooling/check-layers / Изменён файл, который касается всего
test("Изменён файл, который касается всего: изменено два таких файла", () => {
  expect(choose("vite.config.ts", "package.json")).toEqual(all("package.json"));
});

// Scenario: tooling/check-layers / Изменён файл, который касается всего
test.each([
  "src/notes.md",
  "src/app/index.html",
  "openspec/config.yaml",
  "openspec/changes/add-bell/specs/notes.txt",
  "bin/gnomish-office.js",
  "tests/browser/settings.spec.ts",
  ".github/workflows/checks.yml",
  "docs.ts",
  "notes/README.md",
])("Файла %s нет в правилах отбора: выполняются все сценарии", (path) => {
  expect(choose(path)).toEqual(all(path));
});

// Scenario: tooling/check-layers / Связь файла с возможностями не нашлась
test.each([
  ["от него никто не зависит, и пометок в нём нет", [unlinked]],
  ["вместе с ним изменён файл, у которого связь нашлась", [bell, unlinked]],
  ["вместе с ним изменён его тест", ["src/shared/unused.test.ts", unlinked]],
])("Связь файла с возможностями не нашлась: %s", (_case, paths) => {
  expect(choose(...paths)).toEqual(all(unlinked));
});

// Scenario: tooling/check-layers / Изменён тест рядом с кодом
test("Изменён тест рядом с кодом: пометок в нём нет, и сценарии не нужны", () => {
  expect(choose("src/shared/unused.test.ts")).toEqual(some());
});

// Scenario: tooling/check-layers / Правок нет
test("Правок нет: выбирать нечего", () => {
  expect(choose()).toEqual({ kind: "noChanges" });
});

test("Граф импортов не строится, пока код не изменён", () => {
  const readGraph = () => {
    throw new Error("Граф не нужен");
  };
  const spec = changed("openspec/specs/app/bell/spec.md");
  expect(chooseCapabilities(spec, { ...project, readGraph })).toEqual(some("app/bell"));
});
