import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import {
  type WrittenAttempt,
  writtenAttempt,
  writtenCheck,
  writtenState,
} from "../../../tests/fixtures/written-documents.ts";
import { translateState } from "./state-format.ts";

const taskId = "github:anna/bakery#170";
const read = (attempts: unknown[], changed?: Record<string, unknown>) =>
  translateState(JSON.stringify(writtenState(attempts, changed)));
const readOne = (changed: Partial<WrittenAttempt>, round: unknown = 1) =>
  read([writtenAttempt(taskId, "implement", round, changed)]);
const broken = { reason: "brokenDocument", document: "state.json" };

// Scenario: observation/task-documents / Попытка с проверками и замечанием
test("У попытки нет проверок", () => {
  expect(readOne({ result: "qualityFailure" })).toEqual([
    {
      stage: "implement",
      attempt: 1,
      result: "qualityFailure",
      startedAt: "2026-12-26T07:35:37Z",
      checks: [],
    },
  ]);
});

// Scenario: observation/task-documents / Попытка с проверками и замечанием
test("У проверки три замечания, место в коде записано у одного", () => {
  const finding = (message: string, location: string | null = null) => ({
    message,
    location,
    details: null,
  });
  const findings = [finding("первое"), finding("второе", "src/list.ts:12"), finding("третье")];
  const check = writtenCheck("judge:a.md", { verdict: "fail", findings });
  expect(readOne({ checks: [check] })).toMatchObject([
    {
      checks: [
        {
          name: "judge:a.md",
          outcome: "failed",
          findings: [
            { text: "первое", place: null, details: null },
            { text: "второе", place: "src/list.ts:12", details: null },
            { text: "третье", place: null, details: null },
          ],
        },
      ],
    },
  ]);
});

// Scenario: observation/task-documents / Попытка с проверками и замечанием
test("Проверка не смогла вынести исход: известны причина и подробности", () => {
  const changed = { verdict: "cannotVerify", reason: "сбой", details: "строка 1\nстрока 2" };
  expect(readOne({ checks: [writtenCheck("command:npm test", changed)] })).toMatchObject([
    { checks: [{ outcome: "cannotVerify", reason: "сбой", details: "строка 1\nстрока 2" }] },
  ]);
});

// Scenario: observation/task-documents / Попытка с проверками и замечанием
test.each(["yesterday", null])("Время начала %j: попытка известна, времени нет", (startedAt) => {
  expect(readOne({ startedAt })).toMatchObject([{ attempt: 1, startedAt: null }]);
});

// Scenario: observation/task-documents / Попытка с проверками и замечанием
test.each([
  ["номер попытки дробный", [writtenAttempt(taskId, "implement", 1.5)]],
  ["у попытки нет этапа", [{ ...writtenAttempt(taskId, "", 0), stage: undefined }]],
])("Документ записан с ошибкой: %s", (_case, attempts) => {
  expect(read(attempts)).toEqual(broken);
});

// Scenario: observation/task-documents / Попытка с проверками и замечанием
test("Образец настоящего документа состояния прочитан без отказа", () => {
  const attempts = translateState(readFileSync("tests/fixtures/task-documents/state.json", "utf8"));
  expect(attempts).toMatchObject([
    { stage: "implement", attempt: 0, result: "qualityFailure" },
    {
      stage: "implement",
      attempt: 1,
      result: "passed",
      checks: [{ outcome: "passed" }, { outcome: "passed" }],
    },
  ]);
});

// Scenario: observation/task-documents / Документ задачи в формате 2
test.each([
  [2, "2"],
  [undefined, null],
])("Документ состояния в формате %j", (version, named) => {
  expect(read([], { version })).toEqual({
    reason: "unfamiliarFormat",
    document: "state.json",
    version: named,
  });
});

// Scenario: observation/task-documents / Незнакомое слово
test("Незнакомый исход проверки передан как есть", () => {
  expect(
    readOne({ checks: [writtenCheck("command:npm test", { verdict: "skipped" })] }),
  ).toMatchObject([{ checks: [{ outcome: "unknown", outcomeWord: "skipped" }] }]);
});
