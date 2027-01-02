import { join } from "node:path";
import { expect } from "@playwright/test";
import type { CheckedProject } from "../../fixtures/checked-project.ts";
import { writeFiles } from "../../fixtures/write-files.ts";
import { Given, Then, When } from "../scenario-test.ts";

type Command = Parameters<CheckedProject["checks"]["run"]>[0];

function passCheck(project: CheckedProject, command: Command, extra: NodeJS.ProcessEnv = {}) {
  const { exitCode, output } = project.checks.run(command, extra);
  expect(exitCode, output).toBe(0);
  expect(project.checks.startedPrograms()).not.toHaveLength(0);
}

Given("проверка перед коммитом прошла", ({ checkedProject }) =>
  passCheck(checkedProject, "check-commit"),
);

Given("полная проверка прошла", ({ checkedProject }) => passCheck(checkedProject, "check-full"));

Given("проверка перед коммитом не прошла", ({ checkedProject }) => {
  const { exitCode, output } = checkedProject.checks.run("check-commit");
  expect(exitCode, output).toBe(1);
});

Given(
  "проверка перед коммитом прошла, а агент за это время изменил {value}",
  ({ checkedProject }, path: string) => {
    checkedProject.files.add(path);
    passCheck(checkedProject, "check-commit", { EDITED_DURING_CHECK: path });
  },
);

Given("агент записал {value} коммитом", ({ checkedProject }, path: string) => {
  checkedProject.agent.commit(path);
});

Given("агент отменил последний коммит и оставил его файлы на диске", ({ checkedProject }) => {
  checkedProject.agent.undoCommit();
});

Given("агент добавил {value}", ({ checkedProject }, path: string) => {
  expect(checkedProject.files.has(path)).toBe(false);
  checkedProject.agent.create(path, "Новый файл\n");
});

Given("агент установил другие библиотеки", ({ checkedProject }) => {
  const installed = '{ "packages": { "node_modules/three": { "version": "1.2.3" } } }\n';
  writeFiles(join(checkedProject.root, "node_modules"), [[".package-lock.json", installed]]);
});

When("агент снова запускает проверку перед коммитом", ({ checkedProject, lastCheck }) => {
  Object.assign(lastCheck, checkedProject.checks.run("check-commit"));
});

Then("ни одна проверка не запущена", ({ checkedProject }) => {
  expect(checkedProject.checks.startedPrograms()).toEqual([]);
});

Then("проверка проходит", ({ lastCheck }) => {
  expect(lastCheck.exitCode, lastCheck.output).toBe(0);
});
