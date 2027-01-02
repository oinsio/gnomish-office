import { expect } from "@playwright/test";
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

/**
 * Например: `Сценарии по правке: 2 из 8. Из каждой возможности по одному, потому что изменён
 * package.json. Все сценарии выполнит проверка перед отправкой`, только одной строкой.
 */
const oneByOneBecauseOfFile = /^Сценарии по правке: .+ потому что (?:изменён|удалён) (.+)\. Все /m;

/** Например: `Сценарии по правке: все 8, потому что отбор не удался: нет ветки main`. */
const allBecauseOfFailure = (count: number) =>
  new RegExp(`^Сценарии по правке: все ${count}, потому что отбор не удался: \\S.+$`, "m");

Then("остальные проверки выполнены", ({ checkedProject, lastCheck }) => {
  expect(checkedProject.checks.startedPrograms()).toEqual(otherChecks);
  expect(lastCheck.exitCode, lastCheck.output).toBe(0);
});

Then("программа называет причиной {value}", ({ lastCheck }, path: string) => {
  const [, reason] = lastCheck.output.match(oneByOneBecauseOfFile) ?? [];
  expect(reason, lastCheck.output).toBe(path);
});

Then("программа пишет {text}", ({ lastCheck }, line: string) => {
  expect(lastCheck.output.split("\n")).toContain(line);
});

Then("программа пишет, что отбор не удался, и называет причину", ({ lastCheck }) => {
  expect(lastCheck.output).toMatch(allBecauseOfFailure(4));
});

Then(
  "программа пишет, что выбраны все {int} сценариев, потому что отбор не удался",
  ({ lastCheck }, count: number) => {
    expect(lastCheck.output).toMatch(allBecauseOfFailure(count));
  },
);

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
