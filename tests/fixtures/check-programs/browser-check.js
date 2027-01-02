import { globSync, readFileSync, writeFileSync } from "node:fs";
import "../../../tools/scenarios/write-features.ts";

/** Например: `Scenario: Обычный запуск`, а строкой выше может стоять метка `@skipped`. */
const scenarioLine = /^(@skipped)?\n(?:Scenario|Scenario Outline): (.+)$/gm;

/** Сценарии, которые выполнил бы браузер. */
const executed = globSync(".features-gen/features/**/*.feature").flatMap((file) => {
  const text = readFileSync(file, "utf8");
  const [, capability = ""] = text.match(/^Feature: (.+)$/m) ?? [];
  return [...text.matchAll(scenarioLine)]
    .filter(([, skipped]) => !skipped)
    .map(([, , scenario = ""]) => ({ capability, scenario }));
});
writeFileSync(process.env.EXECUTED_FILE ?? "", JSON.stringify(executed));

const failing = (process.env.FAILING_SCENARIOS ?? "").split("\n");
const isFailing = ({ capability = "", scenario = "" }) =>
  failing.includes(`${capability} / ${scenario}`);

const seconds = new Map(JSON.parse(process.env.SCENARIO_SECONDS ?? "[]"));
const durationOf = ({ capability = "", scenario = "" }) =>
  (seconds.get(`${capability} / ${scenario}`) ?? 0) * 1000;

/** Отчёт в том виде, в каком его пишет Playwright. */
const suites = executed.map((each) => ({
  title: `${each.capability}.feature.spec.js`,
  specs: [],
  suites: [
    {
      title: each.capability,
      specs: [],
      suites: [
        {
          title: "Требование",
          specs: [
            {
              title: each.scenario,
              ok: !isFailing(each),
              tests: [{ projectName: "scenarios", results: [{ duration: durationOf(each) }] }],
            },
          ],
        },
      ],
    },
  ],
}));
writeFileSync(".features-gen/results.json", JSON.stringify({ suites }));
if (executed.some(isFailing)) process.exitCode = 1;
