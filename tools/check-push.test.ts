import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { createCheckedProject } from "../tests/fixtures/checked-project.ts";

const bellSpec = "openspec/specs/app/bell/spec.md";
const otherCommit =
  "Отправляется не последний коммит этой папки, поэтому здесь его не проверить. Его проверит GitHub в запросе на слияние\n";

/** Проект с двумя возможностями, в ветке которого по очереди изменены эти файлы. */
function createProject(...changed: string[]) {
  const project = createCheckedProject();
  onTestFinished(project.destroy);
  for (const name of ["app/bell", "app/launch"]) project.capabilities.add(name);
  for (const path of changed) project.editInBranch(path);
  return project;
}

type Project = ReturnType<typeof createProject>;

function pushSuccessfully(project: Project, words?: string[], extra?: NodeJS.ProcessEnv) {
  const { exitCode, output } = project.shared.push(words, extra);
  expect(exitCode, output).toBe(0);
  return output;
}

// Scenario: tooling/check-layers / Ветка отправлена после всех сценариев
test("Ветка отправлена после всех сценариев: ветки main нет, и ветку отправляют впервые", () => {
  const project = createProject("docs/prd.md");
  project.history.mainBranch = "trunk";
  expect(pushSuccessfully(project)).toContain(
    "Сценарии перед отправкой: все 4, потому что сравнить с main не удалось: нет ветки main\n",
  );
  expect(project.checks.executedScenarios()).toHaveLength(4);
});

// Scenario: tooling/check-layers / Ветка отправлена после всех сценариев
test("Ветка отправлена после всех сценариев: коммита из общего хранилища нет на этом компьютере", () => {
  const project = createProject("docs/prd.md");
  project.shared.commitByOther("change");
  expect(pushSuccessfully(project, ["--force", "change"])).toContain(
    "Сценарии перед отправкой: все 4, потому что сравнить с прошлой отправкой не удалось: git diff: ",
  );
  expect(project.checks.executedScenarios()).toHaveLength(4);
});

// Scenario: tooling/check-layers / Ветка отправлена после всех сценариев
test("Ветка отправлена после всех сценариев: Git передал программе свои переменные", () => {
  const project = createProject("docs/prd.md");
  // С чужим списком файлов Git решил бы, что из проекта удалено всё.
  const foreign = { GIT_INDEX_FILE: join(project.root, "..", "foreign-index") };
  pushSuccessfully(project, ["change"], foreign);
  expect(project.checks.executedScenarios()).toEqual([]);
});

// Scenario: tooling/check-layers / Ветка отправлена после всех сценариев
test("Ветка отправлена после всех сценариев: своей ветки main коммиты ещё не отправлены", () => {
  const project = createProject("docs/prd.md");
  project.shared.connect();
  project.agent.edit("package.json");
  project.agent.commit("package.json");
  project.checks.callGit(["branch", "--force", "main", "change"]);
  expect(pushSuccessfully(project)).toContain(
    "Сценарии перед отправкой: все 4, потому что в сравнении с main изменён package.json\n",
  );
});

// Scenario: tooling/check-layers / Перед отправкой упал сценарий
test("Перед отправкой упал сценарий: его исправили и отправили ветку снова", () => {
  const project = createProject("package.json");
  project.capabilities.addFailingScenario("app/launch", "Обычный запуск");
  expect(project.shared.push().exitCode).not.toBe(0);
  project.capabilities.failingScenarios().pop();
  pushSuccessfully(project);
  expect(project.checks.executedScenarios()).toHaveLength(5);
});

// Scenario: tooling/check-layers / Все сценарии уже прошли
test("Все сценарии уже прошли: прошлая отправка прошла проверку, но не состоялась", () => {
  const project = createProject("package.json");
  project.shared.refusePushes();
  expect(project.shared.push().exitCode).not.toBe(0);
  expect(project.checks.executedScenarios()).toHaveLength(4);
  project.shared.acceptPushes();
  expect(pushSuccessfully(project)).toContain("Эти файлы уже прошли проверку");
  expect(project.checks.startedPrograms()).toEqual([]);
});

// Scenario: tooling/check-layers / С прошлой отправки изменился только документ
test("С прошлой отправки изменился только документ: в спецификации изменился один сценарий", () => {
  const project = createProject("package.json");
  pushSuccessfully(project);
  project.agent.replace(bellSpec, "проходит минута", "проходит час");
  project.agent.commit(bellSpec);
  expect(pushSuccessfully(project)).toContain(
    "Сценарии перед отправкой: 1 из 4, потому что в сравнении с прошлой отправкой приложение и тесты не изменились\n",
  );
  expect(project.checks.executedScenarios()).toEqual([
    { capability: "app/bell", scenario: "Пример 1" },
  ]);
});

// Scenario: tooling/check-layers / С прошлой отправки изменился только документ
test("С прошлой отправки изменился только документ: package.json изменён другим коммитом", () => {
  const project = createProject("src/bell/bell.ts");
  pushSuccessfully(project);
  for (const path of ["package.json", "docs/prd.md"]) {
    project.agent.create(path, "{}\n");
    project.agent.commit(path);
  }
  expect(pushSuccessfully(project)).toContain(
    "Сценарии перед отправкой: все 4, потому что в сравнении с прошлой отправкой изменён package.json\n",
  );
  expect(project.checks.executedScenarios()).toHaveLength(4);
});

// Scenario: tooling/check-layers / Отправлена другая ветка
test("Отправлена другая ветка: вместе с ней отправлена и ветка этой папки", () => {
  const project = createProject("package.json");
  project.history.otherBranches.push("other");
  expect(pushSuccessfully(project, ["other", "change"])).toContain(otherCommit);
  expect(project.checks.executedScenarios()).toHaveLength(4);
});

// Scenario: tooling/check-layers / Отправлена другая ветка
test("Отправлена другая ветка: отправлен предпоследний коммит ветки этой папки", () => {
  const project = createProject("package.json", "docs/prd.md");
  expect(pushSuccessfully(project, ["change~1:refs/heads/change"])).toContain(otherCommit);
  expect(project.checks.startedPrograms()).toEqual([]);
});

// Scenario: tooling/check-layers / Отправлена другая ветка
test("Отправлена другая ветка: незаписанные правки к ней не относятся", () => {
  const project = createProject("package.json");
  project.history.otherBranches.push("other");
  project.agent.create("docs/notes.md", "Заметки\n");
  expect(pushSuccessfully(project, ["other"])).not.toContain("незаписанные правки");
});

test("Последний коммит отправлен сразу в две ветки, и сценарии второй не посчитаны дважды", () => {
  const project = createProject("docs/prd.md");
  pushSuccessfully(project, ["change", "change:copy"]);
  project.agent.replace(bellSpec, "проходит минута", "проходит час");
  project.agent.commit(bellSpec);
  expect(pushSuccessfully(project, ["change", "change:copy"])).toContain(
    "Сценарии перед отправкой: 1 из 4, ",
  );
});

test("Последний коммит отправлен сразу в две ветки, и одной из них нужны все сценарии", () => {
  const project = createProject("package.json");
  pushSuccessfully(project);
  project.agent.replace(bellSpec, "проходит минута", "проходит час");
  project.agent.commit(bellSpec);
  expect(pushSuccessfully(project, ["change", "change:copy"])).toContain(
    "Сценарии перед отправкой: все 4, потому что в сравнении с main изменён package.json\n",
  );
});

test("Отправлять нечего, поэтому проверки и сообщений нет", () => {
  const project = createProject("package.json");
  pushSuccessfully(project);
  expect(pushSuccessfully(project)).toBe("Everything up-to-date\n");
  expect(project.checks.startedPrograms()).toEqual([]);
});

test("Команду запустили руками, и она говорит, какую взять вместо неё", () => {
  const project = createProject("package.json");
  expect(project.checks.run("check-push")).toEqual({
    exitCode: 1,
    output:
      "Эту команду запускает Git перед отправкой ветки. Проверить всё самому: npm run check:full\n",
  });
  expect(project.checks.startedPrograms()).toEqual([]);
});
