// @vitest-environment jsdom
import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { factory, factoryList } from "../../../tests/fixtures/factory-lists.ts";
import {
  awaitingOf,
  factoryDetails,
  factoryRow,
  heading,
  knownTasks,
  openSettings,
  showOffice,
} from "../../../tests/fixtures/show-office.tsx";
import type { AskingTrouble, AwaitingKnowledge, StatusReport } from "../../observation/contract.ts";

afterEach(() => {
  cleanup();
  localStorage.clear();
  history.replaceState(null, "", "/");
});

const bakery = factory("bakery");
const weather = factory("weather");
const writtenAt = "2026-01-14T18:30:00Z";
const path = "/code/bakery/.gnomish/factory/gnomish";

const isShown = (text: string | RegExp) => screen.queryByText(text) !== null;
const button = (name: string) => screen.queryByRole("button", { name });
const showStatus = (report: StatusReport, language = "ru") =>
  showOffice({ language, details: factoryDetails([{ report }]) });
const showKnowledge = (knowledge: AwaitingKnowledge, language = "ru") =>
  showOffice({ language, details: factoryDetails([{}]), awaiting: awaitingOf(knowledge) });

// Scenario: ui/factory-overview / Состояния в списке фабрик
test.each([
  [{ status: "running" }, "работает", "running"],
  [{ status: "draining" }, "заканчивает задачи", "finishing its tasks"],
  [{ status: "stopping" }, "завершается", "shutting down"],
  [{ status: "stopped", writtenAt }, "остановлена", "stopped"],
  [{ status: "unresponsive", writtenAt }, "не отвечает", "not responding"],
  [{ status: "unknown", reason: "noSnapshot" }, "неизвестно", "unknown"],
] as [StatusReport, string, string][])(
  "Состояния в списке фабрик: %j на двух языках",
  (report, russian, english) => {
    showStatus(report);
    expect(isShown(russian)).toBe(true);
    cleanup();
    showStatus(report, "en");
    expect(isShown(english)).toBe(true);
  },
);

// Scenario: ui/factory-overview / Время последнего снимка
test.each([
  ["ru", "Последний снимок состояния записан 14 янв. 2026 г., 23:30."],
  ["en", "The last snapshot was written on Jan 14, 2026, 11:30 PM."],
])("Время последнего снимка: язык %s", (language, text) => {
  showStatus({ status: "stopped", writtenAt }, language);
  // Между временем и PM стоит особый узкий пробел.
  expect(screen.getByText(/14/).textContent?.replaceAll(" ", " ")).toBe(text);
});

// Scenario: ui/factory-overview / Время последнего снимка
test.each([
  [{ status: "unknown", reason: "noSnapshot" }, "У фабрики bakery нет снимка состояния."],
  [
    { status: "unknown", reason: "unfamiliarFormat", version: "2" },
    "Снимок состояния фабрики bakery записан в незнакомом формате 2.",
  ],
  [
    { status: "unknown", reason: "unfamiliarFormat", version: null },
    "Снимок состояния фабрики bakery не называет номер своего формата.",
  ],
  [
    { status: "unknown", reason: "unfamiliarStatus", word: "resting" },
    "Фабрика bakery назвала незнакомое состояние resting.",
  ],
] as [StatusReport, string][])(
  "Время последнего снимка: у неизвестного состояния его нет, есть причина %j",
  (report, reason) => {
    showStatus(report);
    expect(isShown(reason)).toBe(true);
    expect(isShown(/Последний снимок/)).toBe(false);
  },
);

// Scenario: ui/factory-overview / Поиск не идёт по состоянию
test.each(["работает", "ждут", "3"])("Поиск не идёт по состоянию: «%s»", async (query) => {
  const factories = Array.from({ length: 12 }, (_, index) =>
    factory(`shop-${String.fromCharCode(97 + index)}`),
  );
  const { user } = showOffice({
    list: factoryList(factories),
    details: factoryDetails(factories.map((about) => ({ factory: about }))),
    awaiting: factories.flatMap((about) => awaitingOf(knownTasks(3), { about })),
  });
  await user.click(factoryRow());
  expect(screen.getAllByRole("option")).toHaveLength(12);
  await user.keyboard(query);
  expect(screen.queryAllByRole("option")).toEqual([]);
});

// Scenario: ui/factory-overview / Форма числа
test.each([
  [0, "Вас никто не ждёт"],
  [1, "Вас ждёт 1 задача"],
  [2, "Вас ждут 2 задачи"],
  [4, "Вас ждут 4 задачи"],
  [5, "Вас ждут 5 задач"],
  [11, "Вас ждут 11 задач"],
  [21, "Вас ждёт 21 задача"],
  [100, "Вас ждут 100 задач"],
])("Форма числа: %i", (count, text) => {
  showKnowledge(knownTasks(count));
  expect(isShown(text)).toBe(true);
});

// Scenario: ui/factory-overview / Форма числа
test.each([
  [0, "No tasks are waiting for you"],
  [1, "1 task is waiting for you"],
  [2, "2 tasks are waiting for you"],
])("Форма числа: %i по-английски", (count, text) => {
  showKnowledge(knownTasks(count), "en");
  expect(isShown(text)).toBe(true);
});

const silent: AskingTrouble = { reason: "silent" };
const outdated = (count: number): AwaitingKnowledge => ({
  ...knownTasks(count),
  state: "outdated",
  trouble: silent,
});

// Scenario: ui/factory-overview / Числа в списке фабрик
test.each([
  [{ state: "notYet" }, "ждут: узнаём"],
  [{ state: "unknown", trouble: silent }, "ждут: неизвестно"],
  [knownTasks(3), "ждут: 3"],
  [outdated(3), "ждут: 3, сведения устарели"],
] as [AwaitingKnowledge, string][])("Числа в списке фабрик: %#", async (knowledge, text) => {
  const { user } = showKnowledge(knowledge);
  await user.click(factoryRow());
  expect(within(screen.getByRole("option", { name: "bakery" })).queryByText(text)).not.toBeNull();
});

// Scenario: ui/factory-overview / Название задачи не переводится
test("Название задачи не переводится: другой язык, эмодзи и разметка показаны как есть", () => {
  const titles = ["テストを直す 🔧", "<b>Срочно</b>"];
  const knowledge = knownTasks(2);
  const tasks = knowledge.list.tasks.map((task, index) => ({
    ...task,
    title: titles[index] ?? "",
  }));
  showKnowledge({ ...knowledge, list: { tasks, mayBeIncomplete: false } });
  expect(titles.map(isShown)).toEqual([true, true]);
});

// Scenario: ui/factory-overview / Задачи другой фабрики не показаны
// Scenario: ui/factory-overview / Обновление без связи
test("Ни одна фабрика не открыта: нет ни задач, ни кнопки обновления", () => {
  showOffice({
    list: factoryList([bakery, weather]),
    details: factoryDetails([{ factory: bakery }, { factory: weather }]),
    awaiting: awaitingOf(knownTasks(3)),
  });
  expect(heading()).toBeUndefined();
  expect(isShown("Задача 155")).toBe(false);
  expect(button("Обновить")).toBeNull();
});

// Scenario: ui/factory-overview / Время получения
test.each([
  ["сегодня", "2026-01-15T09:05:00Z", "Сведения о задачах получены в 14:05."],
  ["вчера", "2026-01-14T09:05:00Z", "Сведения о задачах получены 14 янв. 2026 г., 14:05."],
])("Время получения: сведения получены %s", (_case, receivedAt, text) => {
  showKnowledge({ ...knownTasks(3), receivedAt });
  expect(isShown(text)).toBe(true);
});

// Scenario: ui/factory-overview / Время получения
test("Время получения: число неизвестно, поэтому времени нет", () => {
  showKnowledge({ state: "unknown", trouble: silent });
  expect(isShown("Неизвестно, сколько задач вас ждёт")).toBe(true);
  expect(isShown(/получены/)).toBe(false);
});

// Scenario: observation/awaiting-tasks / Трекер стал недоступен
test("Сведения устарели: видны и список, и время, и причина", () => {
  showKnowledge(outdated(3));
  expect(isShown("Вас ждут 3 задачи")).toBe(true);
  expect(isShown("Сведения о задачах получены в 14:05 и устарели.")).toBe(true);
  expect(isShown("Исполняемый файл фабрики bakery не ответил за 30 секунд.")).toBe(true);
});

// Scenario: ui/factory-overview / Задачи ждут
// Scenario: ui/factory-overview / Число неизвестно
test("Задачи ждут: заголовок вкладки меняется вместе с тем, что известно", () => {
  const { update } = showKnowledge({ state: "notYet" });
  expect(document.title).toBe("Gnomish Office");
  update({ awaiting: awaitingOf(knownTasks(2)) });
  expect(document.title).toBe("(2) Gnomish Office");
  update({ awaiting: awaitingOf(outdated(3)) });
  expect(document.title).toBe("(3) Gnomish Office");
  update({ awaiting: awaitingOf(knownTasks(0)) });
  expect(document.title).toBe("Gnomish Office");
});

// Scenario: ui/factory-overview / Число меняется вместе с фабрикой
test("Число меняется вместе с фабрикой: на странице настроек его нет", async () => {
  const { user } = showKnowledge(knownTasks(3));
  expect(document.title).toBe("(3) Gnomish Office");
  await user.click(screen.getByRole("button", { name: "Настройки" }));
  expect(document.title).toBe("Gnomish Office");
});

// Scenario: ui/factory-overview / Кнопка есть, когда дело в настройке
test.each([
  [{ reason: "noClones" }, "У проекта bakery нет клонов.", false],
  [{ reason: "cloneNotChosen" }, "Для фабрики bakery не выбран клон.", true],
  [
    { reason: "executableMissing", path },
    `Исполняемого файла фабрики bakery нет по пути ${path}.`,
    true,
  ],
  [{ reason: "executableNotRunnable", path }, `Файл ${path} нельзя запускать.`, true],
  [
    { reason: "failed", message: "" },
    "Исполняемый файл фабрики bakery завершился с ошибкой.",
    false,
  ],
  [silent, "Исполняемый файл фабрики bakery не ответил за 30 секунд.", false],
  [
    { reason: "unfamiliarFormat", version: "2" },
    "Исполняемый файл фабрики bakery ответил в незнакомом формате 2.",
    false,
  ],
  [{ reason: "unclear" }, "Ответ исполняемого файла фабрики bakery не удалось разобрать.", false],
] as [AskingTrouble, string, boolean][])(
  "Кнопка есть, когда дело в настройке: %j",
  (trouble, text, hasButton) => {
    showKnowledge({ state: "unknown", trouble });
    expect(isShown(text)).toBe(true);
    expect(button("Открыть настройки") !== null).toBe(hasButton);
  },
);

// Scenario: ui/factory-overview / Обновление с клавиатуры
test("Обновление с клавиатуры: пока запрос идёт, кнопка говорит об этом", async () => {
  const refreshAwaiting = vi.fn(async () => ({ outcome: "asked" as const }));
  const awaiting = awaitingOf(knownTasks(1));
  const { user, update } = showOffice({ awaiting, requests: { refreshAwaiting } });
  await user.click(screen.getByRole("button", { name: "Обновить" }));
  expect(refreshAwaiting).toHaveBeenCalledWith(bakery);
  update({ awaiting: awaitingOf(knownTasks(1), { isAsking: true }) });
  expect(button("Узнаём задачи")).not.toBeNull();
});

test("Приложение не ответило на просьбу обновить: страница говорит об этом", async () => {
  const { user } = showKnowledge(knownTasks(1));
  await user.click(screen.getByRole("button", { name: "Обновить" }));
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toBe("Приложение не ответило. Попробуйте ещё раз.");
});

// Scenario: ui/factory-choice / Страница выбранной фабрики
test("Страница выбранной фабрики: состояние неизвестно, а задачи известны", () => {
  const report: StatusReport = { status: "unknown", reason: "unreadable" };
  showOffice({ details: factoryDetails([{ report }]), awaiting: awaitingOf(knownTasks(2)) });
  expect(isShown("Снимок состояния фабрики bakery не удалось прочитать.")).toBe(true);
  expect(isShown("Вас ждут 2 задачи")).toBe(true);
});

// Scenario: ui/factory-choice / Страница выбранной фабрики
test("Страница выбранной фабрики: фабрика остановлена, а задачи ждут", () => {
  const report: StatusReport = { status: "stopped", writtenAt };
  showOffice({ details: factoryDetails([{ report }]), awaiting: awaitingOf(knownTasks(2)) });
  expect(isShown("остановлена")).toBe(true);
  expect([isShown("Задача 155"), isShown("Задача 156")]).toEqual([true, true]);
});

// Scenario: observation/awaiting-tasks / Человек открыл другую фабрику
test("Человек открыл другую фабрику: страница сообщает о ней приложению", async () => {
  const showFactory = vi.fn();
  const { user } = showOffice({ list: factoryList([bakery, weather]), requests: { showFactory } });
  expect(showFactory).toHaveBeenLastCalledWith(undefined);
  await user.click(factoryRow());
  await user.click(screen.getByRole("option", { name: "weather" }));
  expect(showFactory).toHaveBeenLastCalledWith(weather);
});

test("Настройки открыли сразу по адресу: заголовок без числа", () => {
  openSettings({ awaiting: awaitingOf(knownTasks(3)) });
  expect(document.title).toBe("Gnomish Office");
});
