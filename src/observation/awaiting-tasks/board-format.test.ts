import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { translateBoard } from "./board-format.ts";

const path = "/Users/anna/code/bakery/gnomish";
const sample = JSON.parse(readFileSync("tests/fixtures/factory-files/board.json", "utf8"));

const answered = (output: string) => ({ end: "exited" as const, code: 0, output, errors: "" });
const failed = (errors: string) => ({ end: "exited" as const, code: 1, output: "", errors });

/** Верный ответ, в котором заменено что-то одно. */
const board = (changed: Record<string, unknown> = {}) =>
  translateBoard(answered(JSON.stringify({ ...sample, ...changed })), path);

const row = (changed: Record<string, unknown> = {}) => ({
  id: "github:anna/bakery#155",
  title: "Починить нестабильный тест",
  parkReason: "escalation",
  ...changed,
});

// Scenario: observation/awaiting-tasks / Три задачи ждут человека
// Scenario: observation/awaiting-tasks / Очередь задач у исполняемого файла не запрашивается
test("Три задачи ждут человека: образец ответа настоящего исполняемого файла", () => {
  expect(sample.truncated).toBe(true);
  expect(board()).toEqual({
    tasks: [
      {
        taskId: "github:anna/bakery#100",
        taskNumber: "100",
        title: "Задача 100",
        stopReason: "checkpoint",
      },
      {
        taskId: "github:anna/bakery#101",
        taskNumber: "101",
        title: "Задача 101",
        stopReason: "infra",
      },
      {
        taskId: "github:anna/bakery#102",
        taskNumber: "102",
        title: "Задача 102",
        stopReason: "escalation",
      },
    ],
    mayBeIncomplete: false,
  });
});

// Scenario: observation/awaiting-tasks / Три задачи ждут человека
test.each([
  ["jira:BAKE-7", "jira:BAKE-7"],
  ["github:anna/c#-tools#12", "12"],
  ["github:anna/bakery#", "github:anna/bakery#"],
])("Три задачи ждут человека: номер задачи %s", (id, taskNumber) => {
  expect(board({ awaitingHuman: [row({ id })] })).toMatchObject({ tasks: [{ taskNumber }] });
});

// Scenario: observation/awaiting-tasks / Три задачи ждут человека
test.each(["", "я".repeat(500), "<b>Срочно</b>"])(
  "Три задачи ждут человека: название остаётся прежним, «%s»",
  (title) => {
    expect(board({ awaitingHuman: [row({ title })] })).toMatchObject({ tasks: [{ title }] });
  },
);

// Scenario: observation/awaiting-tasks / Незнакомая причина остановки
test.each([undefined, "", "ESCALATION", "weather", 5])(
  "Незнакомая причина остановки: %j",
  (parkReason) => {
    const awaitingHuman = [row({ parkReason }), row({ parkReason: "checkpoint" })];
    expect(board({ awaitingHuman })).toMatchObject({
      tasks: [{ stopReason: null }, { stopReason: "checkpoint" }],
    });
  },
);

// Scenario: observation/awaiting-tasks / Задач в ожидании ровно сто
// Scenario: observation/awaiting-tasks / Задач в ожидании меньше ста
test.each([
  [99, false],
  [100, true],
  [101, true],
])("Задач в ожидании ровно сто: %i задач", (count, mayBeIncomplete) => {
  const awaitingHuman = Array.from({ length: count }, () => row());
  expect(board({ awaitingHuman })).toMatchObject({ mayBeIncomplete });
});

// Scenario: observation/awaiting-tasks / Незнакомый формат ответа
test("Незнакомый формат ответа: назван номер", () => {
  expect(board({ version: 2 })).toEqual({ reason: "unfamiliarFormat", version: "2" });
});

// Scenario: observation/awaiting-tasks / Ответ не удалось разобрать
test.each([
  ["версии нет", { version: undefined }],
  ["список не список", { awaitingHuman: 3 }],
  ["списка нет", { awaitingHuman: undefined }],
  ["в задаче нет идентификатора", { awaitingHuman: [row({ id: undefined })] }],
])("Ответ не удалось разобрать: %s", (_case, changed) => {
  expect(board(changed)).toEqual({ reason: "unclear" });
});

// Scenario: observation/awaiting-tasks / Исполняемый файл сообщил об ошибке
// Scenario: observation/awaiting-tasks / Ответ не удалось разобрать
test("Исполняемый файл завершился без ошибки, но ничего не ответил или ответил слишком много", () => {
  expect(translateBoard(answered(""), path)).toEqual({ reason: "unclear" });
  expect(translateBoard({ end: "tooLong" }, path)).toEqual({ reason: "unclear" });
});

// Scenario: observation/awaiting-tasks / Исполняемый файл сообщил об ошибке
test.each([
  ["500 знаков", "ы".repeat(500), "ы".repeat(500)],
  ["501 знак", "ы".repeat(501), "ы".repeat(500)],
  ["знак из двух частей на границе", `${"ы".repeat(499)}🔧🔧`, `${"ы".repeat(499)}🔧`],
  ["ничего не написано", "", ""],
  ["пустые строки по краям", "\ntracker unreachable\n", "tracker unreachable"],
])("Исполняемый файл сообщил об ошибке: %s", (_case, errors, message) => {
  expect(translateBoard(failed(errors), path)).toEqual({ reason: "failed", message });
});

test("Программа не запустилась: сказано, что файла нет, или показано сообщение системы", () => {
  expect(translateBoard({ end: "missing" }, path)).toEqual({ reason: "executableMissing", path });
  expect(translateBoard({ end: "notStarted", message: "spawn ENOEXEC" }, path)).toEqual({
    reason: "failed",
    message: "spawn ENOEXEC",
  });
});
