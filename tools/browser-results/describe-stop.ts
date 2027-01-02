import { type BrowserTest, mostFailures } from "./browser-results.ts";

// Requirement: tooling/check-layers / Остановка после многих падений
/** Говорит, что набор выполнен не весь. После остановки у части тестов нет ни одного результата. */
export const describeStop = (tests: BrowserTest[]): string =>
  tests.every(({ isExecuted }) => isExecuted)
    ? ""
    : `Проверка остановлена после ${mostFailures} падений, поэтому часть сценариев не выполнена\n`;
