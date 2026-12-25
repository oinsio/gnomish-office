import type { JSONReport, JSONReportSuite } from "@playwright/test/reporter";

/** Сюда Playwright записывает, чем кончились тесты в браузере. */
export const resultsFile = ".features-gen/results.json";

/** Так в `playwright.config.ts` называется проект со сценариями из спецификаций. */
const scenariosProject = "scenarios";

export type Scenario = { capability: string; name: string };

/**
 * Упавшие сценарии набора. Путь к тесту состоит из файла, возможности, требования и сценария. Если
 * у сценария есть таблица, за ним идёт номер примера.
 */
function findFailedIn(suite: JSONReportSuite, above: string[]): Scenario[] {
  const path = [...above, suite.title];
  const own = suite.specs
    .filter(({ ok, tests }) => !ok && tests.some((each) => each.projectName === scenariosProject))
    .map(({ title }) => {
      const [, capability = "", , name = ""] = [...path, title];
      return { capability, name };
    });
  return [...own, ...(suite.suites ?? []).flatMap((inner) => findFailedIn(inner, path))];
}

/** Упавшие сценарии из отчёта Playwright. */
export const findFailed = ({ suites }: JSONReport): Scenario[] =>
  suites.flatMap((suite) => findFailedIn(suite, []));
