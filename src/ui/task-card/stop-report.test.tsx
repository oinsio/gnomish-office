// @vitest-environment jsdom
import { cleanup } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, test } from "vitest";
import { supportDialogs } from "../../../tests/fixtures/dialog-window.ts";
import { inCard, linesOf, openCard, section } from "../../../tests/fixtures/open-workshop.tsx";
import { awaiting170, stoppedWith } from "../../../tests/fixtures/shown-documents.ts";
import type { StopReport } from "../../workshop/task-record.ts";

beforeAll(supportDialogs);
afterEach(() => {
  cleanup();
  history.replaceState(null, "", "/");
});

const title = "Чего ждёт фабрика";
const openStopped = (report: StopReport) =>
  openCard({ known: {}, awaiting: awaiting170, documents: stoppedWith(report) });
const question = (changed: Partial<Extract<StopReport, { kind: "decisionNeeded" }>> = {}) => ({
  kind: "decisionNeeded" as const,
  question: "Удалять?",
  options: ["Да", "Нет"],
  consults: [],
  ...changed,
});
const detailsButton = () => inCard().queryByRole("button", { name: "Подробности" });

// Scenario: ui/task-card / Первая строка раздела по виду остановки
test.each<[StopReport, string[]]>([
  [question(), ["Гном спрашивает", "Удалять?", "Варианты ответа", "1. Да", "2. Нет"]],
  [{ kind: "attemptsExhausted", limit: 3 }, ["Попытки кончились. Предел: 3"]],
  [{ kind: "budgetExhausted", bound: "20 USD" }, ["Бюджет кончился: 20 USD"]],
  [
    { kind: "cannotVerify", check: "judge:a.md", reason: "сбой", details: null },
    ["Не удалось проверить", "Проверка: judge:a.md", "сбой"],
  ],
  [{ kind: "cannotExecute", cause: "сбой" }, ["Не удалось выполнить", "сбой"]],
  [
    { kind: "pipelineMismatch", staleStage: "review", executorVersion: null },
    ["Конвейер изменился", "Этапа review больше нет"],
  ],
  [
    {
      kind: "pipelineMismatch",
      staleStage: null,
      executorVersion: { executor: "claude", recorded: "1.0", current: "2.0" },
    },
    ["Конвейер изменился", "Исполнитель claude был версии 1.0, а стал 2.0"],
  ],
  [{ kind: "pipelineMismatch", staleStage: null, executorVersion: null }, ["Конвейер изменился"]],
  [{ kind: "awaitingApproval", stage: "specify" }, ["Этап specify пройден и ждёт одобрения"]],
  [
    { kind: "aborted", round: "implement#2", cause: "disk is full" },
    ["Фабрика не смогла сохранить работу", "Круг: implement#2", "disk is full"],
  ],
  [
    { kind: "aborted", round: null, cause: "disk is full" },
    ["Фабрика не смогла сохранить работу", "disk is full"],
  ],
  [{ kind: "unknown", word: "solarFlare" }, ["Фабрика назвала причину словом solarFlare"]],
])("Раздел по виду остановки: %j", async (report, lines) => {
  await openStopped(report);
  expect(linesOf(title)).toEqual(lines);
});

describe("Вопрос гнома", () => {
  // Scenario: ui/task-card / Вопрос с вариантами
  test("Вариантов нет: подписи о них тоже нет", async () => {
    await openStopped(question({ options: [] }));
    expect(linesOf(title)).toEqual(["Гном спрашивает", "Удалять?"]);
  });

  // Scenario: ui/task-card / Вопрос с вариантами
  test("Десять вариантов пронумерованы от 1 до 10", async () => {
    await openStopped(question({ options: Array.from({ length: 10 }, () => "Да") }));
    expect(linesOf(title).slice(3)).toEqual(
      ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"].map((number) => `${number}. Да`),
    );
  });

  // Scenario: ui/task-card / Вопрос с вариантами
  test("Длинный вопрос с переносами показан целиком", async () => {
    const long = "Строка вопроса\n".repeat(107);
    await openStopped(question({ question: long }));
    expect(linesOf(title)[1]).toBe(long);
  });

  // Scenario: ui/task-card / Разметка в описании видна как знаки
  test("Вопрос содержит картинку: видны знаки", async () => {
    const markup = '<img src=x onerror="alert(1)">';
    await openStopped(question({ question: markup }));
    expect(linesOf(title)[1]).toBe(markup);
    expect(section(title)?.querySelector("img")).toBeNull();
  });

  // Scenario: ui/task-card / Арбитр не смог выбрать
  test("Арбитр выбрал, но задача ждёт: строки об арбитре нет", async () => {
    await openStopped(question({ consults: [{ verdict: "decided", reason: null }] }));
    expect(linesOf(title).at(-1)).toBe("2. Нет");
  });

  // Scenario: ui/task-card / Арбитр не смог выбрать
  test("Арбитра спрашивали дважды: обе строки по порядку под вариантами", async () => {
    const consults = [
      { verdict: "cannotConsult" as const, reason: "нет связи" },
      { verdict: "cannotDecide" as const, reason: "мало сведений" },
    ];
    await openStopped(question({ consults }));
    expect(linesOf(title).slice(-3)).toEqual([
      "2. Нет",
      "Арбитра спросить не удалось: нет связи",
      "Арбитр не смог выбрать: мало сведений",
    ]);
  });
});

describe("Служебный текст ошибки", () => {
  const cause = "Первая строка\n  вторая строка\nтретья";

  // Scenario: ui/task-card / Служебный текст ошибки под кнопкой
  test.each(["{Enter}", " "])("Кнопку нажали клавишей %j, потом ещё раз", async (key) => {
    const { user } = await openStopped({ kind: "cannotExecute", cause });
    expect(linesOf(title)).toEqual(["Не удалось выполнить", "Первая строка", "Подробности"]);
    expect(detailsButton()?.getAttribute("aria-expanded")).toBe("false");
    detailsButton()?.focus();
    await user.keyboard(key);
    expect(linesOf(title)).toContain(cause);
    expect(detailsButton()?.getAttribute("aria-expanded")).toBe("true");
    await user.keyboard(key);
    expect(linesOf(title)).toContain("Первая строка");
  });

  // Scenario: ui/task-card / Причина из одной строки
  test.each([
    ["кончается переносом строки", "disk is full\n", ["disk is full\n"]],
    ["пустая", "\n", []],
  ])("Причина %s: кнопки нет", async (_case, written, lines) => {
    await openStopped({ kind: "cannotExecute", cause: written });
    expect(linesOf(title).slice(1)).toEqual(lines);
    expect(detailsButton()).toBeNull();
  });

  // Scenario: ui/task-card / Не удалось проверить
  test("Подробности проверки показаны целиком и без кнопки", async () => {
    const report = { check: "judge:a.md", reason: "сбой", details: cause };
    await openStopped({ kind: "cannotVerify", ...report });
    expect(linesOf(title).at(-1)).toBe(cause);
    expect(detailsButton()).toBeNull();
  });

  // Scenario: ui/task-card / Задача перешла на другой этап при открытой карточке
  test("Те же сведения пришли ещё раз: подробности не свернулись", async () => {
    const { user, update } = await openStopped({ kind: "cannotExecute", cause });
    const button = detailsButton();
    if (button) await user.click(button);
    update({ documents: stoppedWith({ kind: "cannotExecute", cause }) });
    expect(linesOf(title)).toContain(cause);
  });
});
