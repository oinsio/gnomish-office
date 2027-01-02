import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, symlinkSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { createCheckedProject } from "../tests/fixtures/checked-project.ts";
import { resultsFile } from "./browser-results/browser-results.ts";

const bell = "src/bell/bell.ts";
const allSixBecause = "Сценарии по правке: все 6, потому что";

/** Проект с тремя возможностями по два сценария. Код есть у колокольчика и запуска. */
function createProject() {
  const project = createCheckedProject();
  onTestFinished(project.destroy);
  for (const name of ["app/bell", "app/launch", "app/volume"]) project.capabilities.add(name);
  project.files.mark("app/bell", bell);
  project.files.mark("app/launch", "src/launch/launch.ts");
  return project;
}

// Scenario: tooling/check-layers / Правка кода одной возможности
test("Правка кода одной возможности: добавлен новый файл с пометкой требования", () => {
  const project = createProject();
  project.agent.create(
    "src/bell/volume.ts",
    "// Requirement: app/volume / Требование\nexport {};\n",
  );
  const { output } = project.checks.run("check-commit");
  expect(output).toContain("Сценарии по правке: 2 из 6. Возможности: app/volume\n");
});

// Scenario: tooling/check-layers / Правка кода одной возможности
test("Правка кода одной возможности: файл переименован, причиной назван прежний путь", () => {
  const project = createProject();
  project.agent.rename(bell, "src/bell/ring.ts");
  expect(project.checks.run("check-commit").output).toContain(`${allSixBecause} удалён ${bell}\n`);
});

// Scenario: tooling/check-layers / Выбрана часть сценариев
test("Выбрана часть сценариев: в числах нет исключений и тех, кто ждёт своей задачи", () => {
  const project = createProject();
  const exception = "- app/bell / Пример 1 => src/bell/bell.test.ts\n";
  project.files.put("openspec/test-exceptions.md", exception);
  project.capabilities.addChange("add-bell", "app/bell");
  project.agent.edit(bell);
  const { output } = project.checks.run("check-commit");
  expect(output).toContain("Сценарии по правке: 1 из 5. Возможности: app/bell\n");
  expect(project.checks.executedScenarios()).toEqual([
    { capability: "app/bell", scenario: "Пример 2" },
  ]);
});

// Scenario: tooling/check-layers / Отбору что-то помешало
test("Отбору что-то помешало: программа git не найдена", () => {
  const project = createProject();
  const { output } = project.checks.run("check-commit", {
    PATH: resolve("tests/fixtures/check-programs"),
  });
  expect(output).toContain(`${allSixBecause} отбор не удался: программа git не найдена\n`);
});

// Scenario: tooling/check-layers / Сравнить с main нельзя
test("Сравнить с main нельзя: текущая ветка и есть main", () => {
  const project = createProject();
  project.agent.edit(bell);
  project.capabilities.addFailingScenario("app/launch", "Обычный запуск");
  const { exitCode, output } = project.checks.run("check-full");
  expect(exitCode).toBe(1);
  expect(output).toContain(
    "Пропуски отбора не считались, потому что проверяется сама ветка main\n",
  );
});

// Scenario: tooling/check-layers / Упал сценарий, которого отбор не выбрал бы
test("Упал сценарий, которого отбор не выбрал бы: на GitHub есть только копия ветки main", () => {
  const project = createProject();
  Object.assign(project.history, { isInBranch: true, isDownloaded: true });
  project.agent.edit(bell);
  project.capabilities.addFailingScenario("app/launch", "Обычный запуск");
  expect(project.checks.run("check-full").output).toContain(
    "Отбор по правке пропустил бы: app/launch / Обычный запуск\n",
  );
});

/** Проект, в котором сценарии выполняет настоящий Playwright, а их шаги браузер не открывают. */
function createProjectWithPlaywright() {
  const project = createProject();
  const { scripts } = JSON.parse(readFileSync("package.json", "utf8"));
  const replaced = ["build", "check:boundaries", "check:links", "check:models"];
  const others = Object.fromEntries(replaced.map((name) => [name, "true"]));
  const settings = { type: "module", scripts: { ...scripts, ...others } };
  project.files.put("package.json", JSON.stringify(settings));
  cpSync("tools", join(project.root, "tools"), { recursive: true });
  cpSync("playwright.config.ts", join(project.root, "playwright.config.ts"));
  symlinkSync(resolve("node_modules"), join(project.root, "node_modules"));
  mkdirSync(join(project.root, "tests/acceptance"), { recursive: true });
  cpSync("tests/fixtures/checked-steps.ts", join(project.root, "tests/acceptance/steps.ts"));
  // Отсюда настройки Playwright берут предел ожидания.
  const usualWait = "tests/acceptance/usual-wait.ts";
  cpSync(usualWait, join(project.root, usualWait));
  return project;
}

/** Проверка в браузере идёт через настоящий npm, поэтому команда берётся из `package.json`. */
const realNpm = { REAL_NPM: execFileSync("which", ["npm"], { encoding: "utf8" }).trim() };

type Project = ReturnType<typeof createProject>;

/** Файлы, тесты из которых выполнил настоящий Playwright. */
const executedIn = (project: Project, results = resultsFile) => {
  const { suites } = JSON.parse(readFileSync(join(project.root, results), "utf8"));
  return suites.map(({ title }: { title: string }) => title);
};

/** Запускает одну часть проверки в браузере и говорит, тесты из каких файлов она выполнила. */
function executedInPart(project: Project, number: number, total: number) {
  const { exitCode, output } = project.checks.runBrowser({
    ...realNpm,
    PART: `${number}/${total}`,
  });
  expect(exitCode, output).toBe(0);
  return executedIn(project, `.features-gen/parts/${number}-of-${total}.json`);
}

// Scenario: tooling/check-layers / Правка кода одной возможности
test("Правка кода одной возможности: настоящему браузеру переданы только её сценарии", () => {
  const project = createProjectWithPlaywright();
  project.agent.edit(bell);
  const { exitCode, output } = project.checks.run("check-commit", realNpm);
  expect(exitCode, output).toBe(0);
  expect(output).toContain("Сценарии по правке: 2 из 6. Возможности: app/bell\n");
  expect(executedIn(project)).toEqual([".features-gen/tests/specs/app/bell.feature.spec.js"]);
});

// Scenario: tooling/check-layers / Упал сценарий, которого отбор не выбрал бы
test("Упал сценарий, которого отбор не выбрал бы: о падении сообщил настоящий Playwright", () => {
  const project = createProjectWithPlaywright();
  project.history.isInBranch = true;
  project.agent.edit(bell);
  project.capabilities.addFailingScenario("app/bell", "Звонок");
  project.capabilities.addFailingScenario("app/launch", "Обычный запуск");
  const { exitCode, output } = project.checks.run("check-full", realNpm);
  expect(exitCode).toBe(1);
  const missed = output.split("\n").filter((line) => line.startsWith("Отбор по правке"));
  expect(missed, output).toEqual(["Отбор по правке пропустил бы: app/launch / Обычный запуск"]);
});

// Scenario: tooling/check-layers / Сломано общее
test("Сломано общее", () => {
  const project = createProjectWithPlaywright();
  project.capabilities.add("app/bell", 60);
  project.capabilities.failAll("app/bell");
  const { exitCode, output } = project.checks.run("check-full", realNpm);
  expect(exitCode).toBe(1);
  expect(output.split("\n")).toContain(
    "Проверка остановлена после 20 падений, поэтому часть сценариев не выполнена",
  );
});

// Scenario: tooling/check-layers / Сценарии разделены на части
test("Сценарии разделены на части: остальные тесты в браузере выполняет только первая", () => {
  const project = createProjectWithPlaywright();
  const door = 'import { test } from "@playwright/test";\ntest("Дверь открыта", () => {});\n';
  project.files.put("tests/browser/door.spec.ts", door);
  expect(executedInPart(project, 1, 6)).toEqual([
    "tests/browser/door.spec.ts",
    ".features-gen/tests/specs/app/bell.feature.spec.js",
  ]);
  expect(executedInPart(project, 6, 6)).toEqual([
    ".features-gen/tests/specs/app/volume.feature.spec.js",
  ]);
});

// Scenario: tooling/check-layers / Сценарии разделены на части
test("Сценарии разделены на части: лишняя часть пуста и проходит", () => {
  expect(executedInPart(createProjectWithPlaywright(), 7, 7)).toEqual([]);
});

/** Единственный сценарий возможности, у которого есть таблица примеров из двух строк. */
const scenarioWithTable = `# Колокольчик

### Requirement: Требование
Текст.

#### Scenario: Громкость
- **WHEN** проходит минута
- **THEN** ничего не меняется

| громкость |
|---|
| тихо |
| громко |
`;

// Scenario: tooling/check-layers / Сценарии разделены на части
test("Сценарии разделены на части: все строки таблицы примеров выполняет одна", () => {
  const project = createProjectWithPlaywright();
  project.files.put("openspec/specs/app/bell/spec.md", scenarioWithTable);
  executedInPart(project, 1, 5);
  const report = readFileSync(join(project.root, ".features-gen/parts/1-of-5.json"), "utf8");
  expect(report.match(/"title": "Example #\d"/g)).toEqual([
    '"title": "Example #1"',
    '"title": "Example #2"',
  ]);
});

// Scenario: tooling/check-layers / В одной части упал сценарий
test("В одной части упал сценарий: отбор по правке ветки не выбрал бы его", () => {
  const project = createProject();
  project.history.isInBranch = true;
  project.agent.edit(bell);
  project.capabilities.addFailingScenario("app/launch", "Обычный запуск");
  project.checks.runParts(2);
  const { exitCode, output } = project.checks.run("check-parts");
  expect(exitCode).toBe(1);
  expect(output).toContain("Отбор по правке пропустил бы: app/launch / Обычный запуск\n");
});
