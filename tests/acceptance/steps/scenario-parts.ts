import { rmSync } from "node:fs";
import { join } from "node:path";
import { expect } from "@playwright/test";
import { fullNameOf } from "../../fixtures/checked-capabilities.ts";
import { Given, Then, When } from "../scenario-test.ts";

Given("все {int} части проверки в браузере выполнены", ({ checkedProject }, total: number) => {
  checkedProject.checks.runParts(total);
});

Given("результаты части {int} потерялись", ({ checkedProject }, number: number) => {
  const total = checkedProject.checks.executedInParts().length;
  rmSync(join(checkedProject.root, `.features-gen/parts/${number}-of-${total}.json`));
});

When("агент подводит итог частей", ({ checkedProject, lastCheck }) => {
  Object.assign(lastCheck, checkedProject.checks.run("check-parts"));
});

When(
  "агент по очереди запускает все {int} части проверки в браузере",
  ({ checkedProject }, total: number) => {
    checkedProject.checks.runParts(total);
  },
);

When(
  "агент запускает проверку в браузере для части {value}",
  ({ checkedProject, lastCheck }, part: string) => {
    Object.assign(lastCheck, checkedProject.checks.runBrowser({ PART: part }));
  },
);

Then("каждый сценарий выполнен ровно в одной части", ({ checkedProject }) => {
  const all = checkedProject.capabilities.allScenarios().map(fullNameOf).sort();
  expect(checkedProject.checks.executedInParts().flat().map(fullNameOf).sort()).toEqual(all);
});

Then(
  /^в частях выполнено (\d+(?:, \d+)* и \d+) сценари[йя]$/,
  ({ checkedProject }, list: string) => {
    const sizes = checkedProject.checks.executedInParts().map(({ length }) => length);
    expect(sizes).toEqual(list.split(/, | и /).map(Number));
  },
);
