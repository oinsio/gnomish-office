import { expect } from "@playwright/test";
import type { CheckedProject } from "../../fixtures/checked-project.ts";
import { Then, When } from "../scenario-test.ts";

/** Всё, что проверка перед коммитом запускает кроме сценариев. */
const otherChecks = [
  "biome check --error-on-warnings",
  "knip --no-progress --treat-config-hints-as-errors",
  "npm run build",
  "npm run check:boundaries",
  "npm run check:browser",
  "npm run check:links",
  "npm run check:models",
  "openspec validate --all --strict",
  "tsc ",
  "vitest run --project fast",
  "vitest run --project thorough",
];

When("агент запускает проверку перед коммитом", ({ checkedProject, lastCheck }) => {
  Object.assign(lastCheck, checkedProject.checks.run("check-commit"));
});

When("агент запускает полную проверку", ({ checkedProject, lastCheck }) => {
  Object.assign(lastCheck, checkedProject.checks.run("check-full"));
});

const scenariosOf = (project: CheckedProject, capability: string) =>
  project.capabilities.allScenarios().filter((each) => each.capability === capability);

/** Например: `Сценарии по правке: все 4, потому что изменён package.json` */
const allBecauseOfFile = /^Сценарии по правке: все \d+, потому что (?:изменён|удалён) (.+)$/m;

Then("выполнены сценарии возможности {value}", ({ checkedProject }, capability: string) => {
  const expected = scenariosOf(checkedProject, capability);
  expect(expected).not.toHaveLength(0);
  expect(checkedProject.checks.executedScenarios()).toEqual(expect.arrayContaining(expected));
});

Then("сценарии возможности {value} не выполнены", ({ checkedProject }, capability: string) => {
  expect(scenariosOf(checkedProject, capability)).not.toHaveLength(0);
  const executed = checkedProject.checks.executedScenarios().map((each) => each.capability);
  expect(executed).not.toContain(capability);
});

Then("выполнены все сценарии", ({ checkedProject }) => {
  const byName = (a: { capability: string }, b: { capability: string }) =>
    a.capability.localeCompare(b.capability);
  expect(checkedProject.checks.executedScenarios().sort(byName)).toEqual(
    checkedProject.capabilities.allScenarios().sort(byName),
  );
});

Then("ни один сценарий не выполнен", ({ checkedProject }) => {
  expect(checkedProject.checks.executedScenarios()).toEqual([]);
});

Then("остальные проверки выполнены", ({ checkedProject, lastCheck }) => {
  expect(checkedProject.checks.startedPrograms()).toEqual(otherChecks);
  expect(lastCheck.exitCode, lastCheck.output).toBe(0);
});

Then("программа называет причиной {value}", ({ lastCheck }, path: string) => {
  const [, reason] = lastCheck.output.match(allBecauseOfFile) ?? [];
  expect(reason, lastCheck.output).toBe(path);
});

Then("программа пишет {text}", ({ lastCheck }, line: string) => {
  expect(lastCheck.output.split("\n")).toContain(line);
});

Then("программа пишет, что отбор не удался, и называет причину", ({ lastCheck }) => {
  expect(lastCheck.output).toMatch(
    /^Сценарии по правке: все 4, потому что отбор не удался: \S.+$/m,
  );
});

Then("программа не пишет о пропуске отбора", ({ lastCheck }) => {
  expect(lastCheck.output).toContain("✗ Тесты в браузере");
  expect(lastCheck.output).not.toMatch(/пропус/i);
});

Then(
  "программа пишет, что пропуски отбора не считались, потому что нет ветки `main`",
  ({ lastCheck }) => {
    expect(lastCheck.output).toContain("Пропуски отбора не считались, потому что нет ветки main\n");
  },
);
