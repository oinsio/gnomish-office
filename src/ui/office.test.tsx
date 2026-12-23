// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, onTestFinished, test, vi } from "vitest";
import {
  annaHome,
  factory,
  factoryList,
  searchPlace,
  workHome,
} from "../../tests/fixtures/factory-lists.ts";
import type { FactoryList } from "../observation/contract.ts";
import { Temporal } from "../shared/clock.ts";
import { prepareTexts } from "./interface-texts.ts";
import en from "./locales/en.json";
import ru from "./locales/ru.json";
import { Office } from "./office.tsx";
import type { OfficeRequests } from "./office-requests.ts";

const localeFiles: Record<string, unknown> = { "en.json": en, "ru.json": ru };

afterEach(() => {
  cleanup();
  localStorage.clear();
  history.replaceState(null, "", "/");
});

type Shown = {
  list?: FactoryList | undefined;
  isConnected?: boolean;
  requests?: Partial<OfficeRequests>;
  files?: Record<string, unknown>;
};

const noAnswer = async () => ({ outcome: "noAnswer" as const });

function showOffice(shown: Shown = {}) {
  const receivedAt = Temporal.Instant.from("2026-01-15T09:05:00Z");
  const texts = prepareTexts(shown.files ?? localeFiles, { chosen: "ru", preferred: [] });
  const page = (changed: Shown) => {
    const { isConnected = true, requests, ...rest } = { ...shown, ...changed };
    const list = "list" in rest ? rest.list : factoryList([factory("bakery")]);
    return (
      <Office
        texts={texts}
        connectionStatus={<p>Состояние связи</p>}
        received={list && { list, isConnected, receivedAt }}
        timeZone="Asia/Yekaterinburg"
        requests={{ addPlace: noAnswer, removePlace: noAnswer, openFolder: noAnswer, ...requests }}
      />
    );
  };
  const { rerender } = render(page({}));
  return {
    user: userEvent.setup(),
    update: (changed: Shown) => rerender(page(changed)),
  };
}

const heading = () => screen.queryByRole("heading", { level: 1 })?.textContent;
const factoryRow = () => screen.getByRole("button", { name: /^Фабрика: / });
const languageRow = () => screen.getByRole("button", { name: /^(Язык|Language): / });
const optionTexts = () => screen.getAllByRole("option").map(({ textContent }) => textContent);
const isDisabled = (name: string | RegExp) =>
  (screen.getByRole("button", { name }) as HTMLButtonElement).disabled;

const twelveFactories = [
  ...Array.from({ length: 11 }, (_, index) => factory(`shop-${index}`)),
  factory("bakery", "second"),
];

// Scenario: ui/factory-choice / Поиск по имени экземпляра
test("Поиск по имени экземпляра", async () => {
  const { user } = showOffice({ list: factoryList(twelveFactories) });
  await user.click(factoryRow());
  await user.keyboard("second");
  expect(optionTexts()).toEqual(["bakery · second"]);
});

// Scenario: ui/factory-choice / Поиск по имени экземпляра
test("Поиск по имени экземпляра: часть показанного пути", async () => {
  const factories = [...twelveFactories, factory("bakery", "second", workHome)];
  const { user } = showOffice({ list: factoryList(factories) });
  await user.click(factoryRow());
  await user.keyboard("volumes/work");
  expect(optionTexts()).toEqual(["bakery · second · /Volumes/work/gnomish"]);
});

// Scenario: ui/factory-choice / Рядом с фабриками есть незапускавшийся проект
test("Рядом с фабриками есть незапускавшийся проект", async () => {
  const { user } = showOffice({
    list: factoryList([factory("bakery")], {
      neverStartedProjects: [{ home: annaHome, project: "new-shop" }],
    }),
  });
  expect(screen.getByText("Фабрику проекта new-shop ещё не запускали.")).toBeTruthy();
  await user.click(factoryRow());
  expect(optionTexts()).toEqual(["bakery"]);
});

test("Открытая фабрика: заголовок и слова о цехе", () => {
  showOffice();
  expect(heading()).toBe("bakery");
  expect(screen.getByText("Цех этой фабрики ещё не построен.")).toBeTruthy();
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

// Scenario: ui/factory-choice / Нет самой папки
test("Нет самой папки", () => {
  showOffice({
    list: factoryList([], { searchPlaces: [searchPlace(annaHome, { availability: "notFound" })] }),
  });
  expect(heading()).toBe("Фабрик не найдено");
  expect(screen.getByText(annaHome).closest("li")?.textContent).toContain("папка не найдена");
  expect(screen.getByRole("textbox", { name: "Путь к папке фабрик" })).toBeTruthy();
  expect(isDisabled("Выбрать папку")).toBe(false);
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

// Scenario: ui/factory-choice / Нужной фабрики нет среди найденных
test("Нужной фабрики нет среди найденных", async () => {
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

// Scenario: app/connection / Список остаётся на экране
test("Список остаётся на экране", async () => {
  const { user } = showOffice({ isConnected: false });
  expect(screen.getByText("Эти сведения получены в 14:05 и могут быть старыми.")).toBeTruthy();
  await user.click(factoryRow());
  expect(optionTexts()).toEqual(["bakery"]);
});

// Scenario: app/connection / Изменение мест поиска без связи
test("Изменение мест поиска без связи", () => {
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

const anna = {
  outcome: "opened" as const,
  path: "/Users/anna",
  parent: "/Users",
  folders: [{ name: "closed", path: "/Users/anna/closed" }],
};

// В jsdom нет showModal. Настоящее окно проверяют тесты в браузере.
HTMLDialogElement.prototype.showModal = function open() {
  this.open = true;
};

// Scenario: observation/search-places / В папку нельзя войти
test("В папку нельзя войти: причина видна, содержимое прежнее", async () => {
  const openFolder: OfficeRequests["openFolder"] = async (path) =>
    path === "/Users/anna/closed" ? { outcome: "refused", reason: "noAccess" } : anna;
  const { user } = showOffice({ requests: { openFolder } });
  await user.click(screen.getByRole("button", { name: "Выбрать папку" }));
  await user.click(await screen.findByRole("button", { name: "closed" }));
  expect((await screen.findByRole("alert")).textContent).toBe("Нет прав на чтение этой папки");
  expect(screen.getByText("/Users/anna")).toBeTruthy();
  expect(screen.getByRole("button", { name: "closed" })).toBeTruthy();
});

function openSettings(shown: Shown = {}) {
  history.replaceState(null, "", "/settings");
  return showOffice(shown);
}

// Scenario: ui/interface-language / Список языков
test("Список языков", async () => {
  const { user } = openSettings();
  await user.click(languageRow());
  expect(optionTexts()).toEqual(["🇺🇸 English", "🇷🇺 Русский"]);
  expect(screen.getByRole("option", { selected: true }).textContent).toBe("🇷🇺 Русский");
});

const german = {
  _meta: { code: "de", name: "German", nativeName: "Deutsch", baseLanguage: "de", emoji: "🇩🇪" },
};
const otherLanguages = Object.fromEntries(
  ["cs", "es", "fi", "fr", "it", "ja", "pl"].map((code) => [
    `${code}.json`,
    { _meta: { code, name: code, nativeName: code, baseLanguage: code, emoji: "🏳️" } },
  ]),
);

// Scenario: ui/interface-language / Поиск языка
test.each(["deutsch", "german", "de"])("Поиск языка: %s", async (typed) => {
  const { user } = openSettings({
    files: { ...localeFiles, "de.json": german, ...otherLanguages },
  });
  await user.click(languageRow());
  await user.keyboard(typed);
  expect(optionTexts()).toEqual(["🇩🇪 Deutsch"]);
});

// Scenario: ui/interface-language / Браузер запрещает хранить выбор
test("Браузер запрещает хранить выбор", async () => {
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
  expect(screen.getByText("The workshop of this factory is not built yet.")).toBeTruthy();
});

// Scenario: ui/settings-page / Человек возвращается к фабрике
test("Человек возвращается к фабрике: настройки открыли сразу по адресу", async () => {
  const { user } = openSettings();
  expect(heading()).toBe("Настройки");
  await user.click(screen.getByRole("button", { name: "Назад" }));
  expect(heading()).toBe("bakery");
  expect(location.pathname).toBe("/");
});

// Scenario: ui/settings-page / Esc при открытом списке языков
test("Esc при открытом списке языков", async () => {
  const { user } = openSettings();
  await user.click(languageRow());
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("listbox")).toBeNull();
  expect(heading()).toBe("Настройки");
  await user.keyboard("{Escape}");
  expect(heading()).toBe("bakery");
});
