import { symlinkSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { createTemporaryFolder } from "../../tests/fixtures/temporary-folder.ts";
import { writeFiles } from "../../tests/fixtures/write-files.ts";
import { readSpecFiles, readSpecifications } from "../scenarios/spec-files.ts";
import { findScenariosUsing } from "./step-code.ts";

const bellCode = "tests/acceptance/steps/bell.ts";
const doorCode = "tests/acceptance/steps/door.ts";

/** Файл с кодом фраз. Сам код пуст, потому что фразы здесь никто не выполняет. */
const code = (...phrases: string[]) =>
  [
    'import { createBdd } from "playwright-bdd";',
    "const { Given, Then } = createBdd();",
    ...phrases.map((phrase) => `${phrase};`),
  ].join("\n");

const given = (phrase: string) => `Given("${phrase}", () => {})`;
const then = (phrase: string) => `Then("${phrase}", () => {})`;

/** Папка проекта с такими файлами фраз. */
function createProject(files: Record<string, string>) {
  const folder = createTemporaryFolder();
  onTestFinished(folder.remove);
  writeFiles(folder.path, Object.entries(files));
  symlinkSync(resolve("node_modules"), join(folder.path, "node_modules"));
  return folder.path;
}

const scenario = (name: string, ...lines: string[]) =>
  [`#### Scenario: ${name}`, ...lines, ""].join("\n");

/** Возможность `app/bell` с такими сценариями. */
const describeBell = (...scenarios: string[]) =>
  readSpecifications(
    new Map([
      [
        "openspec/specs/app/bell/spec.md",
        `# bell\n\n### Requirement: Звук\n\n${scenarios.join("\n")}`,
      ],
    ]),
  );

const ring = scenario("Звонок", "- **GIVEN** колокольчик звенит", "- **THEN** дверь открыта");
const silence = scenario("Тишина", "- **GIVEN** дверь открыта", "- **THEN** колокольчик звенит");

// Scenario: tooling/check-layers / Изменён код одной фразы
test("Изменён код одной фразы: фразами файла никто не пользуется", () => {
  const root = createProject({ [bellCode]: code(given("колокольчик сломан")) });
  expect(findScenariosUsing([bellCode], describeBell(ring), root)).toEqual([]);
});

// Scenario: tooling/check-layers / Изменён код одной фразы
test("Изменён код одной фразы: в GIVEN и в THEN у неё код в разных файлах", () => {
  const root = createProject({
    [bellCode]: code(given("колокольчик звенит"), then("дверь открыта")),
    [doorCode]: code(given("дверь открыта"), then("колокольчик звенит")),
  });
  const specifications = describeBell(ring, silence);
  expect(findScenariosUsing([bellCode], specifications, root)).toEqual(["app/bell / Звонок"]);
  expect(findScenariosUsing([doorCode], specifications, root)).toEqual(["app/bell / Тишина"]);
});

// Scenario: tooling/check-layers / Изменён код одной фразы
test("Изменён код одной фразы: она стоит после слова AND", () => {
  const root = createProject({ [bellCode]: code(given("дверь открыта")) });
  const both = scenario("Оба", "- **GIVEN** колокольчик звенит", "- **AND** дверь открыта");
  expect(findScenariosUsing([bellCode], describeBell(ring, both), root)).toEqual([
    "app/bell / Оба",
  ]);
});

// Scenario: tooling/check-layers / Изменён код одной фразы
test("Изменён код одной фразы: значение подставлено из таблицы примеров", () => {
  const root = createProject({ [bellCode]: code(given("звенит будильник")) });
  const table = [
    "- **GIVEN** звенит <что>",
    "",
    "| что |",
    "|---|",
    "| колокольчик |",
    "| будильник |",
  ];
  expect(findScenariosUsing([bellCode], describeBell(scenario("Звуки", ...table)), root)).toEqual([
    "app/bell / Звуки",
  ]);
});

// Scenario: tooling/check-layers / Изменён код одной фразы
test("Изменён код одной фразы: сценарий с ней ждёт своей задачи", () => {
  const root = createProject({ [bellCode]: code(given("колокольчик звенит")) });
  const waiting = readSpecifications(
    new Map([
      ["openspec/changes/add-bell/specs/app/bell/spec.md", `# bell\n\n${ring}\n${silence}`],
      ["openspec/changes/add-bell/tasks.md", "- [ ] 1.1 Сделать. Сценарии: «Звонок»\n"],
    ]),
  );
  expect(findScenariosUsing([bellCode], waiting, root)).toEqual([]);
});

// Scenario: tooling/check-layers / Изменён код одной фразы
test("Изменён код одной фразы: файл содержит ошибку и не загружается", () => {
  const root = createProject({ [bellCode]: "import { ring from './sound.ts';\n" });
  expect(() => findScenariosUsing([bellCode], describeBell(ring), root)).toThrow(
    /^не загружается tests\/acceptance\/steps\/bell\.ts: \S.+$/,
  );
});

// Scenario: tooling/check-layers / Изменён код одной фразы
test("Изменён код одной фразы: это настоящий файл проекта", () => {
  const specifications = readSpecifications(readSpecFiles());
  const found = findScenariosUsing(["tests/acceptance/steps/camera.ts"], specifications);
  const capabilities = found.map((name) => name.split(" / ")[0]);
  expect(capabilities).toContain("scene/camera");
  expect(capabilities).not.toContain("app/launch");
});
