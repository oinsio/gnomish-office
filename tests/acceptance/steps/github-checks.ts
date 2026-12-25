import { readFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { parse } from "yaml";
import { Given, Then, When } from "../scenario-test.ts";

Given("настройки проверок на GitHub такие, как в репозитории", ({ githubChecks }) => {
  githubChecks.text = readFileSync(".github/workflows/checks.yml", "utf8");
});

When(
  "агент читает, что выполняется в запросе на слияние и после отправки в `main`",
  ({ githubChecks }) => {
    githubChecks.settings = parse(githubChecks.text);
  },
);

Then("в обоих случаях выполняется {value}", ({ githubChecks }, command: string) => {
  const { on, jobs } = githubChecks.settings ?? {};
  expect(on).toMatchObject({ push: { branches: ["main"] }, pull_request: null });
  // Условие исключает только ежедневный запуск, в котором код не менялся.
  expect(jobs?.code?.if).toBe("github.event_name != 'schedule'");
  const steps = jobs?.code?.steps ?? [];
  expect(steps.map(({ run }) => run)).toContain(command);
  // Без истории ветку не с чем сравнить, и пропуски отбора не посчитать.
  expect(steps[0]).toMatchObject({ with: { "fetch-depth": 0 } });
});
