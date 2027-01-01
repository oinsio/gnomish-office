import { expect, onTestFinished, test } from "vitest";
import { createCheckedProject } from "../tests/fixtures/checked-project.ts";

/** Проект, в котором модели описаны, но ни разу не собраны. Остальные проверки в нём проходят. */
function createProjectWithoutInventory() {
  const project = createCheckedProject();
  onTestFinished(project.destroy);
  project.files.add("models/descriptions/pebble.model.ts");
  return project;
}

const noInventory = "Описи моделей нет. Запусти npm run models:build";
const failedChecks = (output: string) =>
  [...output.matchAll(/^✗ (.+), /gm)].map(([, name]) => name);

// Scenario: models/model-inventory / Коммит с непересобранной моделью
test("Коммит с непересобранной моделью: остальные проверки прошли", () => {
  const project = createProjectWithoutInventory();
  const { exitCode, output } = project.checks.run("check-commit");
  expect(failedChecks(output)).toEqual(["Опись моделей"]);
  expect(output).toContain(noInventory);
  expect(exitCode).toBe(1);
});

// Scenario: models/model-inventory / Коммит с собранными моделями
test("Коммит с собранными моделями: правка только в документах, а сверка всё равно идёт", () => {
  const project = createProjectWithoutInventory();
  project.agent.edit("docs/north-star.md");
  const { output } = project.checks.run("check-commit");
  expect(output).toContain("Сценарии по правке: не нужны, изменены только документы");
  expect(output).toContain(noInventory);
});
