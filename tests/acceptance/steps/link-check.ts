import { expect } from "@playwright/test";
import { changeFile, type LinkedProject } from "../linked-project.ts";
import { Given, Then, When } from "../scenario-test.ts";

Given("все связи проекта верны", ({ linkedProject }) => {
  expect(linkedProject.files.size).toBeGreaterThan(0);
});

When("агент запускает проверку связей", ({ linkedProject, lastCheck }) => {
  linkedProject.checks.check();
  Object.assign(lastCheck, linkedProject.checks.lastRun());
});

const expectProblems = (project: LinkedProject, count: number) => {
  const { problems, exitCode, output } = project.checks.lastRun();
  expect(problems, output).toHaveLength(count);
  expect(exitCode, output).toBe(count === 0 ? 0 : 1);
};

Then("ошибок нет", ({ linkedProject }) => {
  expectProblems(linkedProject, 0);
});

Then("найдена одна ошибка", ({ linkedProject }) => {
  expectProblems(linkedProject, 1);
});

const expectNamed = (project: LinkedProject, name: string) => {
  const messages = project.checks.lastRun().problems.map(({ message }) => message);
  expect(messages.join("\n")).toContain(name);
};

Then("найдены две ошибки", ({ linkedProject }) => {
  expectProblems(linkedProject, 2);
});

Then("проверка завершается с признаком ошибки", ({ lastCheck }) => {
  expect(lastCheck.exitCode, lastCheck.output).toBe(1);
});

Then("ошибка называет {value}", ({ linkedProject }, name: string) => {
  expectNamed(linkedProject, name);
});

Then("ошибка называет {text}", ({ linkedProject }, name: string) => {
  expectNamed(linkedProject, `«${name}»`);
});

Then("ошибка называет предложение изменения {value}", ({ linkedProject }, change: string) => {
  const files = linkedProject.checks.lastRun().problems.map(({ file }) => file);
  expect(files).toEqual([changeFile(change, "proposal.md")]);
});

Then("ошибка называет папку {value}", ({ linkedProject }, folder: string) => {
  expectNamed(linkedProject, `Папки ${folder} нет`);
});

Then("у каждой ошибки есть файл, строка и совет", ({ linkedProject }) => {
  expect(linkedProject.checks.lastRun().problems).toEqual([
    {
      file: changeFile("add-bell", "proposal.md"),
      line: 19,
      message: "Требование FR3 не называет цель.",
      advice: "Назови цель сразу после номера: `- **FR3** (G1) …`",
    },
    {
      file: "src/launch.test.ts",
      line: 12,
      message: "Сценария «Простой запуск» нет в app/launch.",
      advice: "Перепиши путь и название из спецификации знак в знак или убери комментарий.",
    },
  ]);
});

Then("последней строкой написано число ошибок", ({ linkedProject }) => {
  const { output, problems } = linkedProject.checks.lastRun();
  expect(output.trimEnd().split("\n").at(-1)).toBe(`Найдено ошибок: ${problems.length}`);
});

Then(
  "программа пишет, что проверила {int} изменение, {int} сценариев и {int} исключения",
  ({ linkedProject }, changes: number, scenarios: number, exceptions: number) => {
    expect(linkedProject.checks.lastRun().output).toContain(
      `Проверено: ${changes} изменение, ${scenarios} сценариев и ${exceptions} исключения`,
    );
  },
);

Then("проверка заняла не больше {seconds}", ({ linkedProject }, limitMs: number) => {
  expect(linkedProject.checks.lastRun().lastedMs).toBeLessThanOrEqual(limitMs);
});

When("агент делает коммит", ({ linkedProject }) => {
  linkedProject.checks.commit();
});

Then("коммит создан", ({ linkedProject }) => {
  expect(linkedProject.checks.countCommits(), linkedProject.checks.lastRun().output).toBe(1);
});

Then("коммит не создан", ({ linkedProject }) => {
  expect(linkedProject.checks.countCommits()).toBe(0);
});
