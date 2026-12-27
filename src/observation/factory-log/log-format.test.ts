import { describe, expect, test } from "vitest";
import { Temporal } from "../../shared/clock.ts";
import { translateLogLine } from "./log-format.ts";

/** Начало настоящей строки журнала, в котором заменены имена. */
const beginning =
  "2026-12-16 14:28:25,479 [gnomish-slot-github:anna/bakery#170] INFO  [taskId=github:anna/bakery#170, stage=implement, attempt=2, component=] c.g.o.g.status.LoggingEventListener - ";
const read = (words: string) => translateLogLine(beginning + words);

const work = {
  taskNumber: "170",
  stage: "implement",
  attempt: 2,
  localTime: Temporal.PlainDateTime.from("2026-12-16T14:28:25.479"),
};
const started = "check started: command:npm test";

describe("Проверки по текстовому журналу", () => {
  // Scenario: observation/factory-log / Котёнок проверяет
  test("Котёнок проверяет: образцы настоящих строк", () => {
    expect(read(started)).toEqual({ ...work, kind: "checkStarted", keeper: "kitten" });
    expect(read("check finished: command:npm test -> Pass (blocking)")).toEqual({
      ...work,
      kind: "checkFinished",
      keeper: "kitten",
      checkIndex: null,
      outcome: "passed",
      isAdvisory: false,
    });
  });

  // Scenario: observation/factory-log / Котёнок проверяет
  // Scenario: observation/factory-log / Судья проверяет
  // Scenario: observation/factory-log / Незнакомое начало названия проверки
  test.each([
    ["builtin:branch-clean", "kitten"],
    ["external:github:build", "kitten"],
    ["judge:stages/implement/acceptance.md", "judge"],
    ["oracle:ask", null],
    ["[truncated, showing last 2000 of 2701 chars] command:npm test", null],
  ])("Проверка %s: исполнитель %s", (name, keeper) => {
    expect(read(`check started: ${name}`)).toMatchObject({ kind: "checkStarted", keeper });
  });

  // Scenario: observation/factory-log / Исход по слову фабрики
  test.each([
    ["Fail (blocking)", { outcome: "failed", isAdvisory: false }],
    ["CannotVerify (advisory)", { outcome: "cannotVerify", isAdvisory: true }],
    ["Skipped (blocking)", { outcome: "unknown", isAdvisory: false }],
    ["Pass", { outcome: "passed", isAdvisory: false }],
  ])("Исход %s", (word, known) => {
    expect(read(`check finished: command:npm test -> ${word}`)).toMatchObject(known);
  });

  // Scenario: observation/factory-log / Исход по слову фабрики
  test("В команде есть стрелка: исход стоит после последней", () => {
    const words = "check finished: command:echo a -> Pass (blocking) -> Fail (blocking)";
    expect(read(words)).toMatchObject({ outcome: "failed" });
  });
});

describe("Вопрос гнома, арбитр и начало попытки", () => {
  const round = (summary: string) => `round finished: tokens={x=6/5/2/5}, summary=${summary}`;

  // Scenario: observation/factory-log / Гном задал вопрос на этапе с арбитром
  test("Гном задал вопрос: слов вопроса в наблюдении нет", () => {
    const summary = '{"outcome":"decision_request","question":"Удалять сразу или спросить?"}';
    expect(read(round(summary))).toEqual({ ...work, kind: "questionAsked" });
  });

  // Scenario: observation/factory-log / Гном задал вопрос на этапе с арбитром
  test.each([
    ["гном сдал работу", '{"outcome":"done"}'],
    ["сводка обрезана", '[truncated, showing last 2000 of 2700 chars]стион":"Удалять?"}'],
    ["судья закончил оценку", '{"passed":true,"findings":[]}'],
  ])("Вопроса нет: %s", (_case, summary) => {
    expect(read(round(summary))).toBeUndefined();
  });

  // Scenario: observation/factory-log / Арбитра спросили
  test.each([
    ["decided", "decided"],
    ["cannot-decide", "cannotDecide"],
    ["cannot-consult", "cannotConsult"],
  ])("Арбитра спросили, итог %s", (word, verdict) => {
    const words = `arbiter consulted: task=github:anna/bakery#170, stage=implement, round=0, verdict=${word}, author=claude, request=verdict=other`;
    expect(read(words)).toEqual({ ...work, kind: "arbiterConsulted", verdict });
  });

  // Scenario: observation/factory-log / Арбитра спросили
  test("Итог арбитра назван незнакомым словом: строка пропущена", () => {
    expect(read("arbiter consulted: round=0, verdict=maybe, author=claude")).toBeUndefined();
  });

  // Scenario: observation/factory-log / Гном взялся за доработку раньше, чем обновился снимок
  test("Гном начал попытку", () => {
    const key = "AttemptKey[taskId=github:anna/bakery#170, stage=implement, attempt=2]";
    expect(read(`attempt started: ${key}`)).toEqual({ ...work, kind: "attemptStarted" });
  });
});

describe("Начало строки", () => {
  const changed = (from: string, to: string) =>
    translateLogLine((beginning + started).replace(from, to));

  // Scenario: observation/factory-log / Котёнок проверяет
  // Scenario: observation/factory-log / Между строками о проверке стоит незнакомая строка
  test.each([
    ["задача не названа", "taskId=github:anna/bakery#170,", "taskId=,"],
    ["этап не назван", "stage=implement", "stage="],
    ["попытка не названа", "attempt=2", "attempt="],
    ["даты нет", "2026-12-16 ", ""],
    ["такой даты не бывает", "2026-12-16", "2026-99-99"],
    ["слова незнакомы", started, "slot released"],
  ])("Строка пропущена: %s", (_case, from, to) => {
    expect(changed(from, to)).toBeUndefined();
  });

  // Scenario: workshop/stage-progress / Пояс времени текстового журнала не важен
  test.each([
    ["время не читается", "14:28", "вчера", null],
    ["назван пояс", "25,479", "25,479+05:00", "2026-12-16T09:28:25.479"],
  ])("Строка прочитана: %s", (_case, from, to, time) => {
    const localTime = time && Temporal.PlainDateTime.from(time);
    expect(changed(from, to)).toEqual({
      ...work,
      localTime,
      kind: "checkStarted",
      keeper: "kitten",
    });
  });
});
