import { globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { resultsFile } from "../../../tools/browser-results/browser-results.ts";
import { partFile } from "../../../tools/browser-results/part-results.ts";
import { readPart } from "../../../tools/scenarios/part.ts";
import { fullNameOf } from "../checked-capabilities.ts";

const executedFile = process.env.EXECUTED_FILE ?? "";
// Пока сценарии не готовы, ни один из них не выполнен.
writeFileSync(executedFile, "[]");
await import("../../../tools/scenarios/write-features.ts");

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
writeFileSync(executedFile, JSON.stringify(executed));

const failing = (process.env.FAILING_SCENARIOS ?? "").split("\n");
/** @param {import("../checked-capabilities.ts").ProjectScenario} each */
const isFailing = (each) => failing.includes(fullNameOf(each));

const seconds = new Map(JSON.parse(process.env.SCENARIO_SECONDS ?? "[]"));
/** @param {import("../checked-capabilities.ts").ProjectScenario} each */
const durationOf = (each) => (seconds.get(fullNameOf(each)) ?? 0) * 1000;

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
const part = readPart(process.env.PART);
const report = part ? partFile(part) : resultsFile;
mkdirSync(dirname(report), { recursive: true });
writeFileSync(report, JSON.stringify({ suites }));
if (executed.some(isFailing)) process.exitCode = 1;
