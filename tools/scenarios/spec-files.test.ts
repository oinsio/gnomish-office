import { expect, test } from "vitest";
import { isSpecFile, listRunnable, readSpecifications } from "./spec-files.ts";

const bell = "openspec/specs/app/bell/spec.md";
const launch = "openspec/specs/app/launch/spec.md";
const addBell = "openspec/changes/add-bell";

/** Спецификация с одним требованием «Звук». Текст сценария повторяет его название. */
const describeSound = (section: string, ...scenarios: string[]) =>
  `# Возможность\n\n${section}\n\n### Requirement: Звук\n\n${scenarios
    .map((name) => `#### Scenario: ${name}\n- **WHEN** ${name}\n\n`)
    .join("")}`;
const ready = (...scenarios: string[]) => describeSound("## Requirements", ...scenarios);
const modified = (...scenarios: string[]) =>
  describeSound("## MODIFIED Requirements", ...scenarios);

const listIn = (files: Record<string, string>) =>
  listRunnable(readSpecifications(new Map(Object.entries(files)))).map(
    ({ capability, name }) => `${capability} / ${name}`,
  );

test("Сценарий выполняемого списка знает свою возможность и свой текст", () => {
  const files = new Map([[bell, ready("Звонок", "Тишина")]]);
  expect(listRunnable(readSpecifications(files))).toEqual([
    { capability: "app/bell", name: "Звонок", text: "- **WHEN** Звонок" },
    { capability: "app/bell", name: "Тишина", text: "- **WHEN** Тишина" },
  ]);
});

test("Список идёт по алфавиту, в каком бы порядке ни пришли файлы", () => {
  expect(listIn({ [launch]: ready("Запуск"), [bell]: ready("Звонок") })).toEqual([
    "app/bell / Звонок",
    "app/launch / Запуск",
  ]);
});

test("Исключение касается только названной возможности", () => {
  const files = {
    [bell]: ready("Звонок"),
    [launch]: ready("Звонок"),
    "openspec/test-exceptions.md": "- app/bell / Звонок => src/bell/bell.test.ts\n",
  };
  expect(listIn(files)).toEqual(["app/launch / Звонок"]);
});

test("Пока изменение в работе, действуют и прежние сценарии, и уже готовые новые", () => {
  const files = {
    [bell]: ready("Звонок"),
    [`${addBell}/specs/app/bell/spec.md`]: modified("Громкий звонок", "Тихий звонок"),
    [`${addBell}/tasks.md`]:
      "- [x] 1.1 Раз. Сценарии: «Громкий звонок»\n- [ ] 1.2 Два. Сценарии: «Тихий звонок»\n",
  };
  expect(listIn(files)).toEqual(["app/bell / Звонок", "app/bell / Громкий звонок"]);
});

test("Законченное изменение заменяет требование только своей возможности", () => {
  const files = {
    [bell]: ready("Звонок"),
    [launch]: ready("Запуск"),
    [`${addBell}/specs/app/bell/spec.md`]: modified("Громкий звонок"),
    [`${addBell}/tasks.md`]: "- [x] 1.1 Сделать. Сценарии: «Громкий звонок»\n",
  };
  expect(listIn(files)).toEqual(["app/launch / Запуск", "app/bell / Громкий звонок"]);
});

test.each([
  bell,
  "openspec/test-exceptions.md",
  `${addBell}/specs/app/bell/spec.md`,
  `${addBell}/tasks.md`,
])("От файла %s зависит, какие сценарии выполняются", (path) => {
  expect(isSpecFile(path)).toBe(true);
});

test.each([
  "openspec/changes/archive/2026/12/2026-12-24-add-bell/specs/app/bell/spec.md",
  "openspec/changes/archive/tasks.md",
  `${addBell}/proposal.md`,
  `${addBell}/specs/notes.txt`,
  `${addBell}/specs/app/bell/spec.md.orig`,
  `${addBell}/tasks.md.orig`,
  `${addBell}/old/tasks.md`,
  `${bell}.orig`,
  `docs/${bell}`,
  `docs/${addBell}/tasks.md`,
  `docs/${addBell}/specs/app/bell/spec.md`,
])("От файла %s выполняемые сценарии не зависят", (path) => {
  expect(isSpecFile(path)).toBe(false);
});
