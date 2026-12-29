// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import { supportDialogs } from "../../../tests/fixtures/dialog-window.ts";
import { factory } from "../../../tests/fixtures/factory-lists.ts";
import {
  inCard,
  inWork,
  linesOf,
  openCard,
  section,
} from "../../../tests/fixtures/open-workshop.tsx";
import {
  aboutDocuments,
  awaiting170,
  readDocuments,
  recordedAttempt,
  stoppedWith,
} from "../../../tests/fixtures/shown-documents.ts";
import type { DocumentsTrouble } from "../../observation/documents-contract.ts";

beforeAll(supportDialogs);
afterEach(() => {
  cleanup();
  history.replaceState(null, "", "/");
});

const reading = "Документы задачи читаются";
const statusLines = () =>
  inCard()
    .queryAllByRole("status")
    .map(({ textContent }) => textContent);
const sections = () =>
  inCard()
    .queryAllByRole("heading", { level: 3 })
    .map(({ textContent }) => textContent);
const unknown = (trouble: DocumentsTrouble) => aboutDocuments({ state: "unknown", trouble });
const notRead = (reason: string) => `Документы задачи не прочитаны: ${reason}`;

describe("Приложение узнаёт, карточка какой задачи открыта", () => {
  // Scenario: observation/task-documents / Карточку закрыли
  test("Карточку открыли, пришли новые сведения, карточку закрыли", async () => {
    const showTask = vi.fn();
    const { user, learn } = await openCard({ requests: { showTask } });
    learn({ ...inWork("170"), slotCount: 5 });
    const task = { factory: factory("bakery"), taskId: "github:anna/bakery#170" };
    expect(showTask.mock.calls).toEqual([[task]]);
    await user.click(inCard().getByRole("button", { name: "Закрыть" }));
    expect(showTask.mock.calls).toEqual([[task], [undefined]]);
  });
});

describe("Название, описание и решения", () => {
  // Scenario: ui/task-card / Название из документа задачи и ссылка
  test("Название есть и в документе, и в списке ждущих: показано название из документа", async () => {
    await openCard({ known: {}, awaiting: awaiting170, documents: readDocuments() });
    expect(inCard().getByText("Добавить выгрузку")).toBeTruthy();
    expect(inCard().queryByText("Починить тест")).toBeNull();
  });

  // Scenario: ui/task-card / Разметка в описании видна как знаки
  test("Название содержит <b>: знаки видны в заголовке", async () => {
    await openCard({ documents: readDocuments({ record: { title: "<b>Важно</b>" } }) });
    expect(inCard().getByText("<b>Важно</b>")).toBeTruthy();
    expect(screen.getByRole("dialog").querySelector("b")).toBeNull();
  });

  // Scenario: ui/task-card / Описание и решение
  test.each(["", "  \n\t\n "])("Описание %j считается пустым", async (body) => {
    await openCard({ documents: readDocuments({ record: { body } }) });
    expect(linesOf("Описание")).toEqual(["Описания нет"]);
  });

  // Scenario: ui/task-card / Описание и решение
  test("Описание показано знак в знак", async () => {
    const body = "Первая   строка\n\n\tвторая [ссылка](https://example.com)\n";
    await openCard({ documents: readDocuments({ record: { body } }) });
    expect(linesOf("Описание")).toEqual([body]);
    expect(section("Описание")?.querySelector("a")).toBeNull();
  });

  // Scenario: ui/task-card / Описание и решение
  test("У решений записано разное", async () => {
    const blank = { author: null, stage: null, madeAt: null, question: null };
    const decisions = [
      { ...blank, text: "Только текст" },
      { ...blank, text: "Арбитр", author: "arbiter:opus", stage: "implement" },
      { ...blank, text: "Со временем", madeAt: "2026-01-14T21:30:00Z" },
    ];
    await openCard({ documents: readDocuments({ record: { decisions } }) });
    expect(linesOf("Решения").filter((line) => line?.trim())).toEqual([
      "Только текст",
      "Арбитр",
      "arbiter:opus, этап implement",
      "Со временем",
      "2026-01-15 02:30",
    ]);
  });

  // Scenario: ui/task-card / Раздел стоит выше описания
  test("Есть решения: порядок разделов", async () => {
    const decision = { text: "Да", author: null, stage: null, madeAt: null, question: null };
    const outcome = {
      kind: "stopped" as const,
      report: { kind: "attemptsExhausted" as const, limit: 3 },
    };
    await openCard({
      known: {},
      awaiting: awaiting170,
      documents: readDocuments({ record: { decisions: [decision], outcome } }),
    });
    expect(sections()).toEqual(["Чего ждёт фабрика", "Описание", "Решения", "Путь задачи"]);
  });
});

describe("Сведений из документов нет", () => {
  // Scenario: ui/task-card / Причина вместо разделов
  test.each<[DocumentsTrouble, string]>([
    [{ reason: "cloneNotChosen" }, "Клон не выбран"],
    [{ reason: "noRepository", path: "/code/bakery" }, "По пути клона нет хранилища Git"],
    [{ reason: "branchMissing" }, "Ветки задачи нет в клоне"],
    [{ reason: "noDocuments" }, "В ветке задачи нет документов"],
    [{ reason: "gitMissing" }, "Программа git не найдена"],
    [{ reason: "gitSilent" }, "Git не ответил за 30 секунд"],
    [{ reason: "gitFailed", message: "fatal: not a tree" }, "fatal: not a tree"],
    [{ reason: "gitFailed", message: "" }, "Git завершился с ошибкой"],
  ])("Документы неизвестны: %j", async (trouble, reason) => {
    await openCard({ documents: unknown(trouble) });
    expect(statusLines()).toEqual([notRead(reason)]);
    expect(sections()).toEqual([]);
  });

  // Scenario: ui/task-card / Причина вместо разделов
  test("Документ состояния записан с ошибкой: остальные разделы есть", async () => {
    const trouble = { reason: "brokenDocument" as const, document: "state.json" };
    await openCard({
      documents: readDocuments({ attempts: { state: "unknown", trouble } }),
    });
    expect(statusLines()).toEqual([notRead("Документ state.json записан с ошибкой")]);
    expect(sections()).toEqual(["Описание"]);
  });

  // Scenario: ui/task-card / Один документ не прочитан
  test.each([
    ["2", "Документ task.json записан в незнакомом формате 2"],
    [null, "Документ task.json не называет номер формата"],
  ])("Документ задачи в формате %j", async (version, reason) => {
    const trouble = { reason: "unfamiliarFormat" as const, document: "task.json", version };
    await openCard({ documents: readDocuments({ task: { state: "unknown", trouble } }) });
    expect(statusLines()).toEqual([notRead(reason)]);
    expect(sections()).toEqual(["Путь задачи"]);
  });

  // Scenario: ui/task-card / Чужая ждущая задача с копией ветки
  test("У чужой задачи нет ни ветки, ни копии: название взято из списка ждущих", async () => {
    const documents = unknown({ reason: "branchMissing" });
    await openCard({ known: {}, awaiting: awaiting170, documents });
    expect(statusLines()).toEqual([notRead("Ветки задачи нет в клоне")]);
    expect(inCard().getByText("Починить тест")).toBeTruthy();
  });

  // Scenario: ui/task-card / Причина вместо разделов
  test("Пришли документы другой задачи: в карточке их нет", async () => {
    const [other] = readDocuments();
    const documents = other ? [{ ...other, taskId: "github:anna/bakery#171" }] : [];
    await openCard({ documents });
    expect(statusLines()).toEqual([reading]);
    expect(inCard().queryByText("Добавить выгрузку")).toBeNull();
  });
});

describe("Пока документы читаются", () => {
  // Scenario: ui/task-card / Git отвечает медленно
  test("Чтение закончилось отказом: слов о чтении больше нет", async () => {
    const { update } = await openCard({ documents: aboutDocuments({ state: "notYet" }) });
    expect(statusLines()).toEqual([reading]);
    expect(sections()).toEqual([]);
    update({ documents: unknown({ reason: "noDocuments" }) });
    expect(statusLines()).toEqual([notRead("В ветке задачи нет документов")]);
  });
});

describe("Сведения из копии ветки с сервера", () => {
  // Scenario: ui/task-card / Чужая ждущая задача с копией ветки
  test("Копия названа вместе с временем последней записи", async () => {
    await openCard({ documents: readDocuments({ origin: "serverCopy" }) });
    expect(statusLines()).toEqual([
      "Сведения взяты из копии ветки с сервера. Последняя запись в ней сделана 2026-01-15 10:17",
    ]);
  });
});

describe("Открытая карточка обновляется", () => {
  const damaged = readDocuments({
    task: { state: "unknown", trouble: { reason: "brokenDocument", document: "task.json" } },
    list: [recordedAttempt(), recordedAttempt({ attempt: 1 })],
  });
  const described = readDocuments({
    record: { body: "Тест падает" },
    list: [recordedAttempt()],
  });

  // Scenario: ui/task-card / Новое чтение не удалось
  test("Испорчен один документ, потом чтение удалось", async () => {
    const { update } = await openCard({ documents: described });
    update({ documents: damaged });
    expect(statusLines()).toEqual([notRead("Документ task.json записан с ошибкой")]);
    expect(linesOf("Описание")).toEqual(["Тест падает"]);
    expect(linesOf("Путь задачи")).toContain("Попытка 1: пройдена");
    update({ documents: readDocuments({ record: { body: "Новое описание" } }) });
    expect(statusLines()).toEqual([]);
    expect(linesOf("Описание")).toEqual(["Новое описание"]);
  });

  // Scenario: ui/task-card / Новое чтение не удалось
  test("Git отказал: прежние разделы остались", async () => {
    const { update } = await openCard({ documents: described });
    update({ documents: unknown({ reason: "gitSilent" }) });
    expect(statusLines()).toEqual([notRead("Git не ответил за 30 секунд")]);
    expect(sections()).toEqual(["Описание", "Путь задачи"]);
  });

  // Scenario: ui/task-card / Задача ушла из цеха при открытой карточке
  test("Связь пропала, и сведений о документах нет: разделы остались", async () => {
    const { update } = await openCard({ documents: described });
    update({ documents: undefined, details: undefined });
    expect(statusLines()).toEqual([]);
    expect(linesOf("Описание")).toEqual(["Тест падает"]);
    expect(inCard().getByText("Этап: 1. specify")).toBeTruthy();
  });

  // Scenario: ui/task-card / Фабрика остановила задачу при открытой карточке
  test("Ждущую задачу взяла фабрика: раздела «Чего ждёт фабрика» нет", async () => {
    const documents = stoppedWith({ kind: "attemptsExhausted", limit: 3 });
    const { learn } = await openCard({ known: {}, awaiting: awaiting170, documents });
    expect(sections()).toContain("Чего ждёт фабрика");
    learn(inWork("170"));
    expect(inCard().getByText("В работе")).toBeTruthy();
    expect(sections()).not.toContain("Чего ждёт фабрика");
  });
});

// Scenario: ui/task-card / Карточка на английском
test("Язык сменили при открытой карточке: подписи новые, тексты задачи прежние", async () => {
  const { speak } = await openCard({
    documents: readDocuments({ record: { body: "Тест падает" }, list: [recordedAttempt()] }),
  });
  await speak("en");
  expect(sections()).toEqual(["Description", "Task journey"]);
  expect(linesOf("Description")).toEqual(["Тест падает"]);
  expect(linesOf("Task journey")).toEqual(["1. specify", "Attempt 0: passed"]);
});
