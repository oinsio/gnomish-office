import { existsSync, readFileSync } from "node:fs";
import type { JSONReport, JSONReportSpec, JSONReportSuite } from "@playwright/test/reporter";
import { fullName, type Scenario } from "../scenarios/scenario-selection.ts";

/** Сюда Playwright записывает, чем кончились тесты в браузере. */
export const resultsFile = ".features-gen/results.json";

/** Когда сломано общее, падают сотни тестов. Причину видно по первым, и ждать остальных незачем. */
export const mostFailures = 20;

/** Так в настройках Playwright называется проект со сценариями из спецификаций. */
export const scenariosProject = "scenarios";

/** Один тест в браузере. У сценария с таблицей примеров такой тест есть на каждую её строку. */
export type BrowserTest = {
  /** Полное название сценария или весь путь к другому тесту. */
  name: string;
  /** Сценарий спецификации. У остальных тестов его нет. */
  scenario?: Scenario | undefined;
  isFailed: boolean;
  /** До теста дошла очередь. После остановки часть тестов остаётся без результата. */
  isExecuted: boolean;
  durationMs: number;
};

const sum = (numbers: number[]) => numbers.reduce((total, each) => total + each, 0);

/**
 * Путь к тесту сценария состоит из файла, возможности, требования и сценария. Если у сценария есть
 * таблица, за ним идёт номер примера.
 */
function readScenario([, capability = "", , name = ""]: string[]): Scenario {
  return { capability, name };
}

function readTest({ ok, tests }: JSONReportSpec, path: string[]): BrowserTest {
  const isScenario = tests.some(({ projectName }) => projectName === scenariosProject);
  const scenario = isScenario ? readScenario(path) : undefined;
  const results = tests.flatMap((each) => each.results);
  return {
    name: scenario ? fullName(scenario.capability, scenario.name) : path.join(" / "),
    scenario,
    isFailed: !ok,
    isExecuted: results.length > 0,
    durationMs: sum(results.map(({ duration }) => duration)),
  };
}

function readTestsIn(suite: JSONReportSuite, above: string[]): BrowserTest[] {
  const path = [...above, suite.title];
  const own = suite.specs.map((spec) => readTest(spec, [...path, spec.title]));
  return [...own, ...(suite.suites ?? []).flatMap((inner) => readTestsIn(inner, path))];
}

/** Тесты из отчёта Playwright. */
export const readTests = ({ suites }: JSONReport): BrowserTest[] =>
  suites.flatMap((suite) => readTestsIn(suite, []));

/** Тесты последнего запуска. Если до браузера дело не дошло, отчёта нет. */
export const readLastRun = (): BrowserTest[] =>
  existsSync(resultsFile) ? readTests(JSON.parse(readFileSync(resultsFile, "utf8"))) : [];

/** Упавшие сценарии. Сценарий с таблицей назван столько раз, сколько упало её строк. */
export const findFailed = (tests: BrowserTest[]): Scenario[] =>
  tests.flatMap(({ scenario, isFailed }) => (isFailed && scenario ? [scenario] : []));
