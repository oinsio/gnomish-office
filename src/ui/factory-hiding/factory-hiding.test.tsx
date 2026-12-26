// @vitest-environment jsdom
import { act, cleanup, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { annaHome, factory, factoryList, workHome } from "../../../tests/fixtures/factory-lists.ts";
import {
  chooseEnglish,
  factoryDetails,
  openSettings,
} from "../../../tests/fixtures/show-office.tsx";
import type { Factory, FactoryList, HiddenRecord } from "../../observation/contract.ts";

afterEach(() => {
  cleanup();
  localStorage.clear();
  history.replaceState(null, "", "/");
});

const bakery = factory("bakery");
const oldShop = factory("old-shop");
const newShop = { home: annaHome, project: "new-shop" };
const library = { home: annaHome, project: "library" };
const hiddenFactory = (about: Factory): HiddenRecord => ({ kind: "factory", ...about });
const hiddenProject = (about: typeof newShop): HiddenRecord => ({ kind: "project", ...about });

const known = (factories: Factory[], changed: Partial<FactoryList> = {}) => ({
  list: factoryList(factories, changed),
  details: factoryDetails(factories.map((about) => ({ factory: about }))),
});

const accepted = async () => ({ outcome: "accepted" as const });
const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });
const listUnder = (title: string) => {
  const list = screen.getByRole("heading", { name: title }).nextElementSibling;
  return Array.from(list?.children ?? [], (item) => item.querySelector("span")?.textContent);
};

// Scenario: ui/factory-hiding / Человек скрывает фабрику в настройках
test("Скрыта последняя фабрика: фабрик не найдено, а скрытое показано", async () => {
  const hide = vi.fn(accepted);
  const { user, update } = openSettings({ ...known([bakery]), requests: { hide } });
  await user.click(button("Скрыть фабрику bakery"));
  expect(hide).toHaveBeenCalledWith({ kind: "factory", ...bakery });
  update(known([], { hidden: [hiddenFactory(bakery)] }));
  expect(screen.getByText("Фабрик не найдено")).toBeTruthy();
  expect(listUnder("Скрытые")).toEqual(["bakery"]);
});

// Scenario: ui/factory-hiding / Человек скрывает незапускавшийся проект в настройках
test("Незапускавшихся проектов два, один скрыли: заголовок остаётся", async () => {
  const hide = vi.fn(accepted);
  const both = known([bakery], { neverStartedProjects: [newShop, library] });
  const { user, update } = openSettings({ ...both, requests: { hide } });
  expect(listUnder("Проекты, которые ещё не запускали")).toEqual(["library", "new-shop"]);
  await user.click(button("Скрыть проект new-shop"));
  expect(hide).toHaveBeenCalledWith({ kind: "project", ...newShop });
  update(known([bakery], { neverStartedProjects: [library], hidden: [hiddenProject(newShop)] }));
  expect(listUnder("Проекты, которые ещё не запускали")).toEqual(["library"]);
});

// Scenario: ui/factory-hiding / Человек скрывает фабрику в настройках
test("Человек нажал «Скрыть» дважды, пока приложение отвечает: ушла одна просьба", async () => {
  const answer = Promise.withResolvers<{ outcome: "notSaved"; file: string }>();
  const hide = vi.fn(() => answer.promise);
  const { user } = openSettings({ ...known([bakery]), requests: { hide } });
  await user.dblClick(button("Скрыть фабрику bakery"));
  expect(hide).toHaveBeenCalledOnce();
  await act(async () => answer.resolve({ outcome: "notSaved", file: "/hidden.json" }));
  await user.click(button("Скрыть фабрику bakery"));
  expect(hide).toHaveBeenCalledTimes(2);
});

// Scenario: ui/factory-hiding / Как названы скрытые записи
test("Записи стоят по алфавиту и отличаются именем, папкой и видом", () => {
  const hidden = [
    hiddenFactory(factory("weather", "second")),
    hiddenFactory(factory("weather")),
    hiddenProject({ home: annaHome, project: "weather" }),
    hiddenFactory(factory("bakery", "default", workHome)),
  ];
  openSettings(known([oldShop], { hidden }));
  expect(listUnder("Скрытые")).toEqual([
    "bakery · /Volumes/work/gnomish",
    "weather",
    "weather",
    "weather · second",
  ]);
  const kinds = [...document.querySelectorAll(".record-kind")].map((kind) => kind.textContent);
  expect(kinds.toSorted()).toEqual(["проект", "фабрика", "фабрика", "фабрика"]);
});

// Scenario: ui/factory-hiding / Скрытая фабрика в списке скрытого
test("Скрытое на английском", () => {
  const hidden = [hiddenFactory(oldShop), hiddenProject(newShop)];
  openSettings({ ...known([bakery], { hidden }), language: "en" });
  expect(listUnder("Hidden")).toEqual(["new-shop", "old-shop"]);
  expect(screen.getByText("factory", { exact: true })).toBeTruthy();
  expect(screen.getByText("project", { exact: true })).toBeTruthy();
  expect(screen.getAllByText("Bring back")).toHaveLength(2);
  expect(screen.getByText("Hide")).toBeTruthy();
});

const file = "/Users/anna/.gnomish-office/hidden.json";

// Scenario: ui/factory-hiding / Скрытие с клавиатуры
test("Скрытие клавишей пробела: фокус на заголовке, программа чтения узнаёт о скрытии", async () => {
  const { user } = openSettings({ ...known([bakery, oldShop]), requests: { hide: accepted } });
  button("Скрыть фабрику old-shop").focus();
  await user.keyboard(" ");
  expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Фабрики" }));
  expect(document.querySelector(".factories-section [aria-live]")?.textContent).toBe(
    "Фабрика old-shop скрыта.",
  );
});

// Scenario: ui/factory-hiding / Возврат с клавиатуры
test("Вернули проект: программа чтения узнаёт, что возвращён проект", async () => {
  const reveal = vi.fn(accepted);
  const shown = known([bakery], { hidden: [hiddenProject(newShop)] });
  const { user } = openSettings({ ...shown, requests: { reveal } });
  await user.click(button("Вернуть проект new-shop"));
  expect(reveal).toHaveBeenCalledWith({ kind: "project", ...newShop });
  expect(document.querySelector(".factories-section [aria-live]")?.textContent).toBe(
    "Проект new-shop возвращён.",
  );
});

// Scenario: ui/factory-hiding / Скрытие с клавиатуры
// Scenario: ui/factory-hiding / Скрытие не удалось сохранить
test.each([
  [
    { outcome: "notSaved" as const, file },
    `Не удалось запомнить скрытое в файле ${file}. Всё осталось по-прежнему.`,
  ],
  [
    { outcome: "fileBroken" as const, file },
    `Файл ${file} со скрытым не читается или содержит ошибку. Пока его не исправят, скрывать и возвращать нельзя.`,
  ],
  [
    { outcome: "refused" as const, reason: "notFound" as const },
    "Среди найденных и скрытых этого больше нет.",
  ],
  [
    { outcome: "refused" as const, reason: "hasFactory" as const },
    "У проекта уже есть фабрика, поэтому скрыть можно только её.",
  ],
  [{ outcome: "noAnswer" as const }, "Приложение не ответило. Попробуйте ещё раз."],
])("Скрытие не удалось: причина рядом с фабрикой, фокус на кнопке, %j", async (answer, text) => {
  const requests = { hide: async () => answer };
  const { user } = openSettings({ ...known([bakery, oldShop]), requests });
  await user.click(button("Скрыть фабрику old-shop"));
  const settings = within(screen.getByRole("group", { name: "old-shop" }));
  expect(settings.getByRole("alert").textContent).toBe(text);
  expect(screen.getAllByRole("alert")).toHaveLength(1);
  expect(document.activeElement).toBe(button("Скрыть фабрику old-shop"));
});

// Scenario: ui/interface-language / Человек выбирает английский
test.each(["Скрыть фабрику bakery", "Вернуть проект new-shop"])(
  "После отказа человек выбирает английский: отказ переведён, кнопка «%s»",
  async (name) => {
    const answer = async () => ({ outcome: "notSaved" as const, file });
    const shown = known([bakery], { hidden: [hiddenProject(newShop)] });
    const { user } = openSettings({ ...shown, requests: { hide: answer, reveal: answer } });
    await user.click(button(name));
    await chooseEnglish(user);
    expect(screen.getByRole("alert").textContent).toBe(
      `Could not save what is hidden to the file ${file}. Nothing has changed.`,
    );
  },
);

// Scenario: ui/interface-language / Человек выбирает английский
test("После скрытия человек выбирает английский: прежнее объявление убрано", async () => {
  const { user } = openSettings({ ...known([bakery]), requests: { hide: accepted } });
  await user.click(button("Скрыть фабрику bakery"));
  await chooseEnglish(user);
  expect(document.querySelector(".factories-section [aria-live]")?.textContent).toBe("");
});

// Scenario: ui/interface-language / Человек выбирает английский
test("После скрытия человек выбирает английский и снова русский: объявление не вернулось, фокус на выборе языка", async () => {
  const { user } = openSettings({ ...known([bakery]), requests: { hide: accepted } });
  await user.click(button("Скрыть фабрику bakery"));
  await chooseEnglish(user);
  expect(document.activeElement).toBe(button("Language: 🇺🇸 English"));
  await user.click(button("Language: 🇺🇸 English"));
  await user.click(screen.getByRole("option", { name: "🇷🇺 Русский" }));
  expect(document.querySelector(".factories-section [aria-live]")?.textContent).toBe("");
  expect(document.activeElement).toBe(button("Язык: 🇷🇺 Русский"));
});

// Scenario: ui/interface-language / Человек выбирает английский
test.each([
  ["Скрыть фабрику bakery", "Factory bakery is hidden."],
  ["Вернуть проект new-shop", "Project new-shop is back."],
])(
  "Ответ пришёл после выбора английского: объявление на английском, кнопка «%s»",
  async (name, text) => {
    const answer = Promise.withResolvers<{ outcome: "accepted" }>();
    const request = () => answer.promise;
    const shown = known([bakery], { hidden: [hiddenProject(newShop)] });
    const { user } = openSettings({ ...shown, requests: { hide: request, reveal: request } });
    await user.click(button(name));
    await chooseEnglish(user);
    await act(async () => answer.resolve({ outcome: "accepted" }));
    expect(document.querySelector(".factories-section [aria-live]")?.textContent).toBe(text);
  },
);

test("После удачной просьбы прежнее сообщение об отказе пропадает", async () => {
  const hide = vi
    .fn<() => Promise<{ outcome: "noAnswer" } | { outcome: "accepted" }>>()
    .mockResolvedValueOnce({ outcome: "noAnswer" })
    .mockResolvedValueOnce({ outcome: "accepted" });
  const { user } = openSettings({ ...known([bakery]), requests: { hide } });
  await user.click(button("Скрыть фабрику bakery"));
  expect(screen.getAllByRole("alert")).toHaveLength(1);
  await user.click(button("Скрыть фабрику bakery"));
  expect(screen.queryByRole("alert")).toBeNull();
});

// Scenario: ui/factory-hiding / Скрытие не удалось сохранить
test("Файл со скрытым испорчен: он назван, кнопки остаются, но нажать их нельзя", () => {
  openSettings(known([bakery], { brokenHiddenFile: file }));
  expect(
    screen.getByText(new RegExp(`^Файл ${file} .* скрывать и возвращать нельзя`)),
  ).toBeTruthy();
  expect(button("Скрыть фабрику bakery").disabled).toBe(true);
});

// Scenario: ui/factory-hiding / Скрытие без связи
test("Возврат без связи: действие недоступно, причина названа", () => {
  openSettings({ ...known([bakery], { hidden: [hiddenFactory(oldShop)] }), isConnected: false });
  expect(button("Вернуть фабрику old-shop").disabled).toBe(true);
  const reason = "Скрывать и возвращать можно, только когда есть связь с приложением.";
  expect(screen.getByText(reason)).toBeTruthy();
});
