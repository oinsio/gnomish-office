import { chmodSync, rmSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { createCheckedProject } from "../../tests/fixtures/checked-project.ts";
import { writeFiles } from "../../tests/fixtures/write-files.ts";

/** Проект, в котором изменён один документ. */
function createProject() {
  const project = createCheckedProject();
  onTestFinished(project.destroy);
  project.capabilities.add("app/bell");
  project.agent.edit("docs/prd.md");
  return project;
}

type Project = ReturnType<typeof createProject>;

function passCheck({ checks }: Project, extra: NodeJS.ProcessEnv = {}) {
  const { exitCode, output } = checks.run("check-commit", extra);
  expect(exitCode, output).toBe(0);
}

/** Запускает проверку ещё раз и говорит, выполнялась ли она. */
function isCheckedAgain({ checks }: Project, extra: NodeJS.ProcessEnv = {}) {
  const { exitCode, output } = checks.run("check-commit", extra);
  expect(exitCode, output).toBe(0);
  return checks.startedPrograms().length > 0;
}

// Scenario: tooling/check-memory / Два коммита подряд
test("Два коммита подряд: записаны все файлы, и правок больше нет", () => {
  const project = createProject();
  passCheck(project);
  project.agent.commit("docs/prd.md");
  expect(isCheckedAgain(project)).toBe(false);
});

// Scenario: tooling/check-memory / Два коммита подряд
test("Два коммита подряд: первый записал новый файл", () => {
  const project = createProject();
  project.agent.create("docs/a-new-file.md", "Заметки\n");
  passCheck(project);
  project.agent.commit("docs/a-new-file.md");
  expect(isCheckedAgain(project)).toBe(false);
});

// Scenario: tooling/check-memory / Два коммита подряд
test("Два коммита подряд: первый записал удаление файла", () => {
  const project = createProject();
  project.files.put("docs/old.md", "Старое\n");
  project.agent.remove("docs/old.md");
  passCheck(project);
  project.agent.commit("docs/old.md");
  expect(isCheckedAgain(project)).toBe(false);
});

const chosenChange = { CHANGE: "add-bell" };

function createProjectWithChange() {
  const project = createProject();
  project.capabilities.addChange("add-bell", "app/bell");
  return project;
}

// Scenario: tooling/check-memory / Два коммита подряд
test("Два коммита подряд: вторая проверка просит сценарии изменения", () => {
  const project = createProjectWithChange();
  passCheck(project);
  expect(isCheckedAgain(project, chosenChange)).toBe(true);
});

// Scenario: tooling/check-memory / Два коммита подряд
test("Два коммита подряд: проверка со сценариями изменения не запоминается", () => {
  const project = createProjectWithChange();
  passCheck(project, chosenChange);
  expect(isCheckedAgain(project)).toBe(true);
});

// Scenario: tooling/check-memory / Два коммита подряд
test("Два коммита подряд: первый проверил только одну часть сценариев", () => {
  const project = createProject();
  passCheck(project, { PART: "1/2" });
  expect(isCheckedAgain(project)).toBe(true);
});

// Scenario: tooling/check-memory / После проверки что-то изменилось
test("После проверки что-то изменилось: файл изменили и вернули как было", () => {
  const project = createProject();
  passCheck(project);
  project.agent.edit("docs/prd.md", (text) => `${text}лишнее`);
  project.agent.edit("docs/prd.md", (text) => text.replace("лишнее", ""));
  expect(isCheckedAgain(project)).toBe(false);
});

// Scenario: tooling/check-memory / После проверки что-то изменилось
test("После проверки что-то изменилось: этот файл Git не учитывает", () => {
  const project = createProject();
  passCheck(project);
  writeFiles(project.root, [["dist/page.js", "Сборка\n"]]);
  expect(isCheckedAgain(project)).toBe(false);
});

// Scenario: tooling/check-memory / После проверки что-то изменилось
test("После проверки что-то изменилось: новый файл переименован", () => {
  const project = createProject();
  project.agent.create("docs/notes.md", "Заметки\n");
  passCheck(project);
  project.agent.rename("docs/notes.md", "docs/plans.md");
  expect(isCheckedAgain(project)).toBe(true);
});

// Scenario: tooling/check-memory / После проверки что-то изменилось
test("После проверки что-то изменилось: размер файла остался прежним", () => {
  const project = createProject();
  project.agent.create("docs/notes.md", "Семь\n");
  passCheck(project);
  project.agent.edit("docs/notes.md", () => "Пять\n");
  expect(isCheckedAgain(project)).toBe(true);
});

// Scenario: tooling/check-memory / После проверки что-то изменилось
test("После проверки что-то изменилось: файл стало можно запускать", () => {
  const project = createProject();
  passCheck(project);
  chmodSync(join(project.root, "docs/prd.md"), 0o755);
  expect(isCheckedAgain(project)).toBe(true);
});

// Scenario: tooling/check-memory / После проверки что-то изменилось
test("После проверки что-то изменилось: ссылка ведёт в другое место", () => {
  const project = createProject();
  const link = join(project.root, "docs/latest.md");
  passCheck(project);
  symlinkSync("first.md", link);
  passCheck(project);
  rmSync(link);
  symlinkSync("other.md", link);
  expect(isCheckedAgain(project)).toBe(true);
});

// Scenario: tooling/check-memory / После проверки что-то изменилось
test.each([
  ["записан наполовину", '{ "fingerprint": "12'],
  ["не тот, что ожидали", '{ "version": 2 }'],
])("После проверки что-то изменилось: файл памяти %s", (_what, text) => {
  const project = createProject();
  passCheck(project);
  writeFiles(join(project.root, ".git"), [["passed-check.json", text]]);
  expect(isCheckedAgain(project)).toBe(true);
});

// Scenario: tooling/check-memory / После проверки что-то изменилось
test("После проверки что-то изменилось: проект лежит вне хранилища Git", () => {
  const project = createProject();
  project.history.hasRepository = false;
  passCheck(project);
  expect(isCheckedAgain(project)).toBe(true);
});

// Scenario: tooling/check-memory / Файл изменился, пока шла проверка
test("Файл изменился, пока шла проверка, а потом его вернули как было", () => {
  const project = createProject();
  passCheck(project, { EDITED_DURING_CHECK: "docs/prd.md" });
  project.agent.edit("docs/prd.md", (text) => `${text.trimEnd()}\n\n`);
  expect(isCheckedAgain(project)).toBe(true);
});

// Scenario: tooling/check-memory / Прошлая проверка не прошла
test("Прошлая проверка не прошла: после успеха упала полная проверка тех же файлов", () => {
  const project = createProject();
  project.capabilities.addFailingScenario("app/bell", "Звонок");
  passCheck(project);
  expect(project.checks.run("check-full").exitCode).toBe(1);
  expect(isCheckedAgain(project)).toBe(true);
});
