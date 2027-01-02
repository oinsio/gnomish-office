import { readdirSync } from "node:fs";
import { expect, onTestFinished, test } from "vitest";
import { createTemporaryFolder } from "../../tests/fixtures/temporary-folder.ts";
import { writeFiles } from "../../tests/fixtures/write-files.ts";
import { describeStop } from "./describe-stop.ts";
import { describeParts, forgetOldResults, readParts } from "./part-results.ts";

/** Отчёт Playwright с одним тестом. */
const report = (title: string, ok = true, projectName = "scenarios") =>
  JSON.stringify({
    suites: [
      {
        title: "bell.feature.spec.js",
        specs: [],
        suites: [
          {
            title: "app/bell",
            specs: [],
            suites: [
              {
                title: "Звук",
                specs: [{ title, ok, tests: [{ projectName, results: [{ duration: 0 }] }] }],
              },
            ],
          },
        ],
      },
    ],
  });
const empty = '{ "suites": [] }';

/** Папка с файлами, которые оставили части. */
function createResults(files: Record<string, string>) {
  const folder = createTemporaryFolder();
  onTestFinished(folder.remove);
  writeFiles(folder.path, Object.entries(files));
  return folder.path;
}
const sumUp = (files: Record<string, string>) => describeParts(readParts(createResults(files)));
const passed = (text = "") => ({ passed: true, text });
const notPassed = (text: string) => ({ passed: false, text });

// Scenario: tooling/check-layers / Все части прошли
test("Все части прошли: в одной из них не было ни одного сценария", () => {
  expect(sumUp({ "1-of-2.json": report("Звонок"), "2-of-2.json": empty })).toEqual(passed());
});

// Scenario: tooling/check-layers / Результатов части нет
test("Результатов части нет: потерялись две", () => {
  expect(sumUp({ "2-of-4.json": empty, "4-of-4.json": empty })).toEqual(
    notPassed(
      "Нет результатов части 1 из 4. Причину ищи в журнале этой части\n" +
        "Нет результатов части 3 из 4. Причину ищи в журнале этой части\n",
    ),
  );
});

// Scenario: tooling/check-layers / Результатов части нет
test.each([
  ["записан наполовину", '{ "suites": ['],
  ["не похож на отчёт", "{}"],
])("Результатов части нет: файл %s", (_case, text) => {
  expect(sumUp({ "1-of-2.json": empty, "2-of-2.json": text })).toEqual(
    notPassed("Нет результатов части 2 из 2. Причину ищи в журнале этой части\n"),
  );
});

// Scenario: tooling/check-layers / Результатов части нет
test("Результатов части нет: частей больше девяти", () => {
  expect(sumUp({ "12-of-12.json": empty }).text).toContain("Нет результатов части 11 из 12.");
});

// Scenario: tooling/check-layers / Результатов части нет
test("Результатов части нет: потерялись все", () => {
  expect(sumUp({})).toEqual(
    notPassed("Нет результатов ни одной части. Причину ищи в журналах частей\n"),
  );
});

// Scenario: tooling/check-layers / В одной части упал сценарий
test("В одной части упал сценарий: упали сценарии в двух частях, и названы оба", () => {
  const files = {
    "1-of-2.json": report("Звонок", false),
    "2-of-2.json": report("Тишина", false),
  };
  expect(sumUp(files)).toEqual(
    notPassed("Упал сценарий: app/bell / Звонок\nУпал сценарий: app/bell / Тишина\n"),
  );
});

// Scenario: tooling/check-layers / В одной части упал сценарий
test("В одной части упал сценарий: упали две строки его таблицы, и он назван один раз", () => {
  const files = { "1-of-2.json": report("Звонок", false), "2-of-2.json": report("Звонок", false) };
  expect(sumUp(files)).toEqual(notPassed("Упал сценарий: app/bell / Звонок\n"));
});

// Scenario: tooling/check-layers / В одной части упал сценарий
test("В одной части упал сценарий: упал тест, у которого сценария нет", () => {
  const files = { "1-of-1.json": report("Громкость", false, "browser") };
  expect(sumUp(files)).toEqual(
    notPassed("Упал тест: bell.feature.spec.js / app/bell / Звук / Громкость\n"),
  );
});

test("Перед запуском части убраны её прежние результаты и результаты другого деления", () => {
  const folder = createResults({
    "1-of-2.json": empty,
    "2-of-2.json": empty,
    "1-of-22.json": empty,
  });
  forgetOldResults({ number: 2, total: 2 }, folder);
  expect(readdirSync(folder)).toEqual(["1-of-2.json"]);
});

test("Посторонний файл в папке частей результатом не считается, и перед запуском его убирают", () => {
  const folder = createResults({ "1-of-1.json": empty, "notes.json": report("Звонок", false) });
  expect(describeParts(readParts(folder))).toEqual(passed());
  forgetOldResults({ number: 2, total: 1 }, folder);
  expect(readdirSync(folder)).toEqual(["1-of-1.json"]);
});

// Scenario: tooling/check-layers / Сломано общее
test("Сломано общее: остановилась одна часть из двух, и итог об этом знает", () => {
  const stopped = report("Звонок").replace('"results":[{"duration":0}]', '"results":[]');
  const folder = createResults({ "1-of-2.json": empty, "2-of-2.json": stopped });
  expect(describeStop(readParts(folder).tests)).toBe(
    "Проверка остановлена после 20 падений, поэтому часть сценариев не выполнена\n",
  );
});
