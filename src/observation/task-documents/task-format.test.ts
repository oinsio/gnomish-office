import { describe, expect, test } from "vitest";
import { writtenTask } from "../../../tests/fixtures/written-documents.ts";
import { translateTask } from "./task-format.ts";

/** Запись о задаче. Если документ не прочитан, вместо неё причина. */
const recordOf = (changed: Record<string, unknown>) =>
  translateTask(JSON.stringify(writtenTask("github:anna/bakery#155", changed)));
const outcomeOf = (outcome: unknown) => {
  const record = recordOf({ outcome });
  return "reason" in record ? record : record.outcome;
};
const reportOf = (report: unknown) => {
  const outcome = outcomeOf({ type: "escalated", report });
  return outcome && "report" in outcome ? outcome.report : outcome;
};
const broken = { reason: "brokenDocument", document: "task.json" };

describe("Что известно из документа задачи", () => {
  // Scenario: observation/task-documents / Название, описание и решение
  test("У решения записан только текст", () => {
    const decision = { body: "Удалять сразу", author: null, stage: null, at: null };
    expect(recordOf({ decisions: [decision] })).toMatchObject({
      decisions: [
        { text: "Удалять сразу", author: null, stage: null, madeAt: null, question: null },
      ],
    });
  });

  // Scenario: observation/task-documents / Название, описание и решение
  test("У решения записано всё", () => {
    const decision = {
      body: "Удалять сразу",
      author: "anna",
      stage: "implement",
      at: "2026-12-26T07:35:37Z",
      question: "Удалять или спросить?",
    };
    expect(recordOf({ decisions: [decision] })).toMatchObject({
      decisions: [
        {
          text: "Удалять сразу",
          author: "anna",
          stage: "implement",
          madeAt: "2026-12-26T07:35:37Z",
          question: "Удалять или спросить?",
        },
      ],
    });
  });

  // Scenario: observation/task-documents / Название, описание и решение
  test("Три решения идут в том порядке, в каком записаны", () => {
    const record = recordOf({ decisions: ["в", "а", "б"].map((body) => ({ body })) });
    expect(record).toMatchObject({ decisions: [{ text: "в" }, { text: "а" }, { text: "б" }] });
  });

  // Scenario: observation/task-documents / Название, описание и решение
  test("Описание длиной 100 000 знаков прочитано целиком", () => {
    const body = "Строка \t описания\n\n".repeat(6000);
    expect(recordOf({ body })).toMatchObject({ body });
  });

  // Scenario: observation/task-documents / Название, описание и решение
  test("Незнакомое поле пропущено", () => {
    expect(recordOf({ mood: "good" })).toEqual({
      taskId: "github:anna/bakery#155",
      title: "Задача",
      body: "",
      decisions: [],
      outcome: null,
    });
  });
});

// Scenario: observation/task-documents / Документ записан с ошибкой
test.each([
  ["нет названия", JSON.stringify(writtenTask("github:anna/bakery#155", { title: undefined }))],
  ["файл оборван", JSON.stringify(writtenTask("github:anna/bakery#155")).slice(0, 60)],
  ["вместо документа список", "[]"],
  ["файла нет", undefined],
])("Документ записан с ошибкой: %s", (_case, text) => {
  expect(translateTask(text)).toEqual(broken);
});

describe("Итог работы в документе задачи", () => {
  // Scenario: observation/task-documents / Итог без вопроса
  test("Задача пройдена до конца", () => {
    expect(outcomeOf({ type: "completed" })).toEqual({ kind: "completed" });
  });

  // Scenario: observation/task-documents / Итог без вопроса
  test.each([
    [
      { type: "cannotVerify", check: "command:npm test", reason: "сбой", details: "строка" },
      { kind: "cannotVerify", check: "command:npm test", reason: "сбой", details: "строка" },
    ],
    [
      {
        type: "pipelineMismatch",
        executorVersion: { executor: "claude", recorded: "1", current: "2" },
      },
      {
        kind: "pipelineMismatch",
        staleStage: null,
        executorVersion: { executor: "claude", recorded: "1", current: "2" },
      },
    ],
    [
      { type: "pipelineMismatch" },
      { kind: "pipelineMismatch", staleStage: null, executorVersion: null },
    ],
    [
      { type: "cannotExecute", cause: "строка\n".repeat(40), denials: [] },
      { kind: "cannotExecute", cause: "строка\n".repeat(40) },
    ],
  ])("Остановка с отчётом %j", (written, report) => {
    expect(reportOf(written)).toEqual(report);
  });

  // Scenario: observation/task-documents / Итог без вопроса
  test("Пройден этап с контрольной точкой: он ждёт одобрения", () => {
    expect(outcomeOf({ type: "paused", passedStage: "specify" })).toEqual({
      kind: "stopped",
      report: { kind: "awaitingApproval", stage: "specify" },
    });
  });

  // Scenario: observation/task-documents / Итог без вопроса
  test("Работа не сохранена: известны круг и причина", () => {
    const outcome = outcomeOf({ type: "aborted", failedAt: "implement#2", cause: "disk is full" });
    expect(outcome).toEqual({
      kind: "stopped",
      report: { kind: "aborted", round: "implement#2", cause: "disk is full" },
    });
  });

  // Scenario: workshop/task-journey / Подробности по виду остановки
  test("У вида attemptsExhausted записан ещё и вопрос: вопроса в отчёте нет", () => {
    expect(reportOf({ type: "attemptsExhausted", limit: 3, question: "Что делать?" })).toEqual({
      kind: "attemptsExhausted",
      limit: 3,
    });
  });

  // Scenario: observation/task-documents / Гном задал вопрос
  test("Вариантов ответа нет", () => {
    expect(reportOf({ type: "decisionNeeded", question: "Что делать?", options: [] })).toEqual({
      kind: "decisionNeeded",
      question: "Что делать?",
      options: [],
      consults: [],
    });
  });

  // Scenario: observation/task-documents / Гном задал вопрос
  test("Два ответа арбитра известны по порядку", () => {
    const consults = [
      { type: "cannotConsult", author: "judge", scope: null, at: "", reason: "нет связи" },
      { type: "decided", author: "judge", scope: null, at: "", chosen: "А", rationale: null },
      { type: "cannotDecide", author: "judge", scope: null, at: "", reason: "мало сведений" },
    ];
    expect(
      reportOf({ type: "decisionNeeded", question: "А или Б?", options: ["А", "Б"], consults }),
    ).toMatchObject({
      consults: [
        { verdict: "cannotConsult", reason: "нет связи" },
        { verdict: "decided", reason: null },
        { verdict: "cannotDecide", reason: "мало сведений" },
      ],
    });
  });

  // Scenario: observation/task-documents / Гном задал вопрос
  test("У остановки decisionNeeded нет вопроса: документ записан с ошибкой", () => {
    expect(outcomeOf({ type: "escalated", report: { type: "decisionNeeded" } })).toEqual(broken);
  });

  // Scenario: observation/task-documents / Задача возвращена в работу
  test("Записан только прежний отчёт: итога нет", () => {
    const lastEscalation = { type: "attemptsExhausted", limit: 3 };
    expect(recordOf({ outcome: null, lastEscalation })).toMatchObject({ outcome: null });
  });

  // Scenario: observation/task-documents / Незнакомое слово
  test.each([
    [{ type: "escalated", report: { type: "solarFlare", note: "x" } }, "solarFlare"],
    [{ type: "frozen" }, "frozen"],
  ])("Незнакомый вид остановки %j: слово передано как есть, подробностей нет", (written, word) => {
    expect(outcomeOf(written)).toEqual({ kind: "stopped", report: { kind: "unknown", word } });
  });
});

// Scenario: observation/task-documents / Документ задачи в формате 2
test.each([
  [2, "2"],
  ["1", '"1"'],
  [undefined, null],
])("Номер формата %j: документ неизвестен", (version, named) => {
  expect(recordOf({ version })).toEqual({
    reason: "unfamiliarFormat",
    document: "task.json",
    version: named,
  });
});
