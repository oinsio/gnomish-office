import { readFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { parse } from "yaml";
import { findJob, finishAfter } from "../../fixtures/github-checks.ts";
import { Given, Then, When } from "../scenario-test.ts";

/** Условие исключает только ежедневный запуск, в котором код не менялся. */
const notDaily = "github.event_name != 'schedule'";
const codeChecks = "npm run check:code";
const browserChecks = "npm run check:browser";
const partsResult = "npm run check:parts";

const numbersUpTo = (count: number) => Array.from({ length: count }, (_, index) => index + 1);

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
  const [, job] = findJob(githubChecks, command);
  expect(githubChecks.settings?.on).toMatchObject({
    push: { branches: ["main"] },
    pull_request: null,
  });
  expect(job.if).toBe(notDaily);
});

Then(
  "одновременно с ней выполняются {int} части проверки в браузере",
  ({ githubChecks }, count: number) => {
    const [, job] = findJob(githubChecks, browserChecks);
    expect(job).toMatchObject({
      if: notDaily,
      strategy: { "fail-fast": false, matrix: { part: numbersUpTo(count) } },
    });
    expect(job.needs).toBeUndefined();
    const step = job.steps.find(({ run }) => run === browserChecks);
    expect(step?.env).toEqual({ PART: `\${{ matrix.part }}/\${{ strategy.job-total }}` });
  },
);

Then("после них выполняется {value}", ({ githubChecks }, command: string) => {
  const [, job] = findJob(githubChecks, command);
  expect(job.needs).toHaveLength(2);
  // Без истории ветку не с чем сравнить, и пропуски отбора не посчитать.
  expect(job.steps[0]).toMatchObject({ with: { "fetch-depth": 0 } });
});

Then("итог ждёт проверки без сценариев и все {int} части", ({ githubChecks }, count: number) => {
  const [code] = findJob(githubChecks, codeChecks);
  const [scenarios, { strategy }] = findJob(githubChecks, browserChecks);
  expect(strategy?.matrix.part).toHaveLength(count);
  const [, result] = findJob(githubChecks, partsResult);
  expect(result).toMatchObject({ name: "Код", needs: [code, scenarios] });
});

Then("итог не проходит, если не прошла хотя бы одна из них", ({ githubChecks }) => {
  const [code] = findJob(githubChecks, codeChecks);
  const [scenarios] = findJob(githubChecks, browserChecks);
  const [, result] = findJob(githubChecks, partsResult);
  // Обычно GitHub пропускает задание, если упало то, чего оно ждало, а пропущенное считает прошедшим.
  expect(result.if).toBe(`always() && ${notDaily}`);
  expect(result.steps.at(-1)?.if).toBe("always()");
  expect(finishAfter(result, { [code]: "success", [scenarios]: "success" })).toBe(0);
  for (const failure of ["failure", "cancelled", "skipped"]) {
    expect(finishAfter(result, { [code]: failure, [scenarios]: "success" })).toBe(1);
    expect(finishAfter(result, { [code]: "success", [scenarios]: failure })).toBe(1);
  }
});
