// @vitest-environment jsdom
import { act, cleanup, screen } from "@testing-library/react";
import { afterEach, expect, onTestFinished, test, vi } from "vitest";
import {
  annaHome,
  factory,
  factoryList,
  searchPlace,
  workHome,
} from "../../tests/fixtures/factory-lists.ts";
import {
  factoryRow,
  heading,
  openSettings,
  showOffice,
} from "../../tests/fixtures/show-office.tsx";
import type { OfficeRequests } from "./office-requests.ts";

afterEach(() => {
  cleanup();
  localStorage.clear();
  history.replaceState(null, "", "/");
});

const languageRow = () => screen.getByRole("button", { name: /^(Язык|Language): / });
const optionNames = () =>
  screen.getAllByRole("option").map((option) => option.querySelector(".choice-name")?.textContent);
const isDisabled = (name: string | RegExp) =>
  (screen.getByRole("button", { name }) as HTMLButtonElement).disabled;

const twelveFactories = [
  ...Array.from({ length: 11 }, (_, index) => factory(`shop-${index}`)),
  factory("bakery", "second"),
];

// Scenario: ui/factory-choice / Поиск по имени экземпляра
test("Поиск по имени экземпляра: часть показанного пути", async () => {
  const factories = [...twelveFactories, factory("bakery", "second", workHome)];
  const { user } = showOffice({ list: factoryList(factories) });
  await user.click(factoryRow());
  await user.keyboard("volumes/work");
  expect(optionNames()).toEqual(["bakery · second · /Volumes/work/gnomish"]);
});

test("Открытая фабрика: её имя в заголовке", () => {
  showOffice();
  expect(heading()).toBe("bakery");
});

test("Прошлая фабрика не найдена: сообщение есть, другая не открыта", async () => {
  const both = factoryList([factory("bakery"), factory("weather")]);
  const { user, update } = showOffice({ list: both });
  await user.click(factoryRow());
  await user.click(screen.getByRole("option", { name: "weather" }));
  update({ list: factoryList([factory("bakery")]) });
  expect(screen.getByText(/^Фабрика weather не найдена/)).toBeTruthy();
  expect(heading()).toBeUndefined();
  expect(factoryRow().textContent).toContain("Выберите фабрику");
  update({ list: both });
  expect(heading()).toBe("weather");
});

test("Пока список не получен, о фабриках ничего не сказано", () => {
  showOffice({ list: undefined });
  expect(screen.queryByText("Фабрик не найдено")).toBeNull();
});

test("Папка внутри места, которую не удалось прочитать, названа", () => {
  const closed = `${annaHome}/projects/closed`;
  showOffice({
    list: factoryList([factory("bakery")], {
      searchPlaces: [searchPlace(annaHome, { unreadableFolders: [closed] })],
    }),
  });
  expect(screen.getByText(`Не удалось прочитать ${closed}`)).toBeTruthy();
});

// Scenario: observation/search-places / Человек ввёл верный путь
test("Человек ввёл верный путь: поле очищается", async () => {
  const addPlace = vi.fn(async () => ({ outcome: "changed" as const }));
  const { user } = showOffice({ requests: { addPlace } });
  const field = screen.getByRole("textbox", { name: "Путь к папке фабрик" });
  await user.type(field, `${workHome}{Enter}`);
  expect(addPlace).toHaveBeenCalledWith(workHome);
  expect(field).toHaveProperty("value", "");
  expect(isDisabled("Выбрать папку")).toBe(false);
});

test.each([
  [{ outcome: "refused" as const, reason: "notFound" as const }, "Такой папки нет"],
  [
    { outcome: "refused" as const, reason: "notResponding" as const },
    "Папка не отвечает. Проверьте, доступен ли диск",
  ],
  [
    { outcome: "notSaved" as const, file: "/Users/anna/places.json" },
    "Не удалось сохранить место в файл /Users/anna/places.json. Список мест прежний.",
  ],
  [{ outcome: "noAnswer" as const }, "Приложение не ответило. Попробуйте ещё раз."],
])("Отказ виден, а путь остаётся в поле: %j", async (answer, message) => {
  const { user } = showOffice({ requests: { addPlace: async () => answer } });
  const field = screen.getByRole("textbox", { name: "Путь к папке фабрик" });
  await user.type(field, "/Volumes/none{Enter}");
  expect((await screen.findByRole("alert")).textContent).toBe(message);
  expect(field).toHaveProperty("value", "/Volumes/none");
});

test("Убрать можно только добавленное место", async () => {
  const removePlace = vi.fn(async () => ({ outcome: "changed" as const }));
  const { user } = showOffice({
    list: factoryList([factory("bakery")], {
      searchPlaces: [searchPlace(annaHome), searchPlace(workHome)],
    }),
    requests: { removePlace },
  });
  expect(screen.queryByRole("button", { name: `Убрать ${annaHome}` })).toBeNull();
  await user.click(screen.getByRole("button", { name: `Убрать ${workHome}` }));
  expect(removePlace).toHaveBeenCalledWith(workHome);
});

test("Файл с местами испорчен: он назван, а менять места нельзя", () => {
  const file = "/Users/anna/.gnomish-office/search-places.json";
  showOffice({ list: factoryList([factory("bakery")], { brokenPlacesFile: file }) });
  expect(screen.getByText(new RegExp(`Файл ${file} с местами поиска`))).toBeTruthy();
  expect(isDisabled("Добавить")).toBe(true);
  expect(isDisabled("Выбрать папку")).toBe(true);
});

// Scenario: app/connection / Изменение мест поиска без связи
test("Изменение мест поиска без связи: убрать место тоже нельзя", () => {
  showOffice({
    isConnected: false,
    list: factoryList([factory("bakery")], {
      searchPlaces: [searchPlace(annaHome), searchPlace(workHome)],
    }),
  });
  expect(isDisabled("Добавить")).toBe(true);
  expect(isDisabled("Выбрать папку")).toBe(true);
  expect(isDisabled(`Убрать ${workHome}`)).toBe(true);
  expect(
    screen.getByText("Менять места поиска можно, только когда есть связь с приложением."),
  ).toBeTruthy();
});

// В jsdom нет showModal. Настоящее окно проверяют тесты в браузере.
HTMLDialogElement.prototype.showModal = function open() {
  this.open = true;
};

const openedFolder = (path: string, inner: string[] = []) => ({
  outcome: "opened" as const,
  path,
  parent: "/Users",
  folders: inner.map((name) => ({ name, path: `${path}/${name}` })),
});

// Scenario: observation/search-places / Человек вошёл в другую папку, не дождавшись первой
test("Человек вошёл в другую папку, не дождавшись первой: о первой пришёл отказ", async () => {
  const late = Promise.withResolvers<{ outcome: "refused"; reason: "notResponding" }>();
  const answers: Record<string, ReturnType<OfficeRequests["openFolder"]>> = {
    "/Users/anna/work": late.promise,
    "/Users/anna/notes": Promise.resolve(openedFolder("/Users/anna/notes")),
  };
  const home = openedFolder("/Users/anna", ["notes", "work"]);
  const openFolder = async (path?: string) => (path && answers[path]) || home;
  const { user } = showOffice({ requests: { openFolder } });
  await user.click(screen.getByRole("button", { name: "Выбрать папку" }));
  await user.click(await screen.findByRole("button", { name: "work" }));
  await user.click(screen.getByRole("button", { name: "notes" }));
  await act(async () => late.resolve({ outcome: "refused", reason: "notResponding" }));
  expect(screen.getByText("/Users/anna/notes")).toBeTruthy();
  expect(screen.queryByRole("alert")).toBeNull();
});

// Scenario: ui/interface-language / Браузер запрещает хранить выбор
test("Браузер запрещает хранить выбор: читать можно, а записать нельзя", async () => {
  const forbidden = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Хранить нельзя", "SecurityError");
  });
  onTestFinished(() => forbidden.mockRestore());
  const { user } = openSettings();
  await user.click(languageRow());
  await user.click(screen.getByRole("option", { name: "🇺🇸 English" }));
  expect(heading()).toBe("Settings");
  expect(document.documentElement.lang).toBe("en");
  await user.click(screen.getByRole("button", { name: "Back" }));
  expect(screen.getByText("Finding out how many tasks are waiting for you")).toBeTruthy();
});

// Scenario: ui/settings-page / Человек возвращается к фабрике
test("Человек возвращается к фабрике: настройки открыли сразу по адресу", async () => {
  const { user } = openSettings();
  expect(heading()).toBe("Настройки");
  await user.click(screen.getByRole("button", { name: "Назад" }));
  expect(heading()).toBe("bakery");
  expect(location.pathname).toBe("/");
});
