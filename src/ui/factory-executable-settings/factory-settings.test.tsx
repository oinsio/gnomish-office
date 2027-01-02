// @vitest-environment jsdom
import { act, cleanup, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { factory, factoryList, workHome } from "../../../tests/fixtures/factory-lists.ts";
import { factoryDetails, openSettings } from "../../../tests/fixtures/show-office.tsx";
import type { Factory, FactoryExecutable } from "../../observation/contract.ts";

afterEach(() => {
  cleanup();
  localStorage.clear();
  history.replaceState(null, "", "/");
});

const bakery = factory("bakery");
const weather = factory("weather");
const changed = async () => ({ outcome: "changed" as const });

/** Имена фабрик по порядку. У группы фабрики есть заголовок, а у очереди окрасов его нет. */
const names = () =>
  screen.getAllByRole("group").flatMap((group) => group.querySelector("h3")?.textContent ?? []);
const settingsOf = (name: string) => within(screen.getByRole("group", { name }));
const pathField = (name = "bakery") =>
  settingsOf(name).getByLabelText<HTMLInputElement>("Путь к исполняемому файлу");
const cloneRow = () => screen.queryByRole<HTMLButtonElement>("button", { name: /^Клон: / });

const known = (factories: Factory[], executable: Partial<FactoryExecutable> = {}) => ({
  list: factoryList(factories),
  details: factoryDetails(factories.map((about) => ({ factory: about, executable }))),
});

// Scenario: ui/factory-executable-settings / Раздел с двумя фабриками
test("Раздел с двумя фабриками: одинаковые в разных папках названы с путём", () => {
  openSettings(known([factory("bakery", "default", workHome), bakery]));
  expect(names()).toEqual(["bakery · /Users/anna/.gnomish", "bakery · /Volumes/work/gnomish"]);
});

// Scenario: ui/factory-executable-settings / Раздел с двумя фабриками
test("Раздел с двумя фабриками: новая появилась без обновления", () => {
  const { update } = openSettings(known([weather]));
  expect(names()).toEqual(["weather"]);
  update(known([weather, bakery]));
  expect(names()).toEqual(["bakery", "weather"]);
});

// Scenario: ui/factory-executable-settings / Клон нужно выбрать
test("Клон нужно выбрать: клонов больше десяти, поэтому в списке есть поиск", async () => {
  const clones = Array.from({ length: 11 }, (_, index) => `/code/clone-${index}`);
  const { user } = openSettings(known([bakery], { clones, clone: null }));
  await user.click(screen.getByRole("button", { name: "Клон: Выберите клон" }));
  expect(screen.getByRole("textbox", { name: "Поиск" })).toBeTruthy();
});

// Scenario: ui/factory-executable-settings / Единственный клон показан выбранным
test("Единственный клон показан выбранным: а без клонов списка нет, есть текст", () => {
  openSettings(known([bakery], { clones: [], clone: null, location: null }));
  expect(cloneRow()).toBeNull();
  expect(screen.getByText("У проекта bakery нет клонов.")).toBeTruthy();
});

test("Человек выбирает клон: приложение получает фабрику и клон", async () => {
  const chooseClone = vi.fn(changed);
  const executable = { clones: ["/code/bakery", "/code/runner"], clone: null };
  const { user } = openSettings({ ...known([bakery], executable), requests: { chooseClone } });
  await user.click(screen.getByRole("button", { name: "Клон: Выберите клон" }));
  await user.click(screen.getByRole("option", { name: "/code/runner" }));
  expect(chooseClone).toHaveBeenCalledWith(bakery, "/code/runner");
});

// Scenario: ui/factory-executable-settings / Человек меняет путь к исполняемому файлу
test("Человек меняет путь к исполняемому файлу: набранное не стирают новые сведения", async () => {
  const { user, update } = openSettings(known([bakery]));
  await user.clear(pathField());
  await user.type(pathField(), "bin");
  update(known([bakery], { path: "other/gnomish" }));
  expect(pathField().value).toBe("bin");
});

// Scenario: ui/factory-executable-settings / Enter сохраняет путь
test("Enter сохраняет путь: после сохранения поле показывает то, что действует", async () => {
  const choosePath = vi.fn(changed);
  const { user, update } = openSettings({ ...known([bakery]), requests: { choosePath } });
  await user.clear(pathField());
  await user.type(pathField(), "gnomish{Enter}");
  expect(choosePath).toHaveBeenCalledWith(bakery, "gnomish");
  update(known([bakery], { path: "gnomish" }));
  expect(pathField().value).toBe("gnomish");
  await user.type(pathField(), "{Enter}");
  expect(choosePath).toHaveBeenLastCalledWith(bakery, "gnomish");
  expect(screen.queryByRole("alert")).toBeNull();
});

test("Человек начал вводить другой путь, пока прежний сохранялся: набранное остаётся", async () => {
  const saved = Promise.withResolvers<{ outcome: "changed" }>();
  const { user } = openSettings({
    ...known([bakery]),
    requests: { choosePath: () => saved.promise },
  });
  await user.type(pathField(), "-2{Enter}-3");
  await act(async () => saved.resolve({ outcome: "changed" }));
  expect(pathField().value).toBe(".gnomish/factory/gnomish-2-3");
});

// Scenario: ui/factory-executable-settings / Клон не выбран, путь показан от клона
test("Клон не выбран, а путь полный: сказано, найден ли исполняемый файл", () => {
  const location = { path: "/opt/gnomish", presence: "found" as const };
  const clones = ["/a", "/b"];
  openSettings(known([bakery], { clones, clone: null, path: "/opt/gnomish", location }));
  expect(pathField().value).toBe("/opt/gnomish");
  expect(screen.getByText("Исполняемый файл фабрики bakery найден.")).toBeTruthy();
  expect(screen.getByText("Для фабрики bakery не выбран клон.")).toBeTruthy();
});

test("Клон и исполняемый файл на месте: исправлять нечего", () => {
  openSettings(known([bakery]));
  expect(screen.getByText("Исполняемый файл фабрики bakery найден.")).toBeTruthy();
  expect(document.querySelectorAll(".factory-settings .trouble")).toHaveLength(0);
});

test.each([
  ["missing" as const, "Исполняемого файла фабрики bakery нет по пути /opt/gnomish."],
  ["notRunnable" as const, "Файл /opt/gnomish нельзя запускать."],
])("Клон не выбран и файл не годится: названы обе причины, %s", (presence, text) => {
  const location = { path: "/opt/gnomish", presence };
  openSettings(known([bakery], { clones: ["/a", "/b"], clone: null, location }));
  expect(screen.getByText("Для фабрики bakery не выбран клон.")).toBeTruthy();
  expect(screen.getByText(text)).toBeTruthy();
  expect(screen.queryByText("Исполняемый файл фабрики bakery найден.")).toBeNull();
});

const file = "/Users/anna/.gnomish-office/factory-executables.json";

// Scenario: ui/factory-executable-settings / Путь не удалось сохранить
test.each([
  [
    { outcome: "notSaved" as const, file },
    `Не удалось сохранить клон и исполняемый файл в файл ${file}. Действуют прежние значения.`,
  ],
  [{ outcome: "refused" as const, reason: "unknownFactory" as const }, "Такой фабрики больше нет."],
  [{ outcome: "noAnswer" as const }, "Приложение не ответило. Попробуйте ещё раз."],
])("Путь не удалось сохранить: сообщение стоит только у этой фабрики, %j", async (answer, text) => {
  const requests = { choosePath: async () => answer };
  const { user } = openSettings({ ...known([bakery, weather]), requests });
  await user.type(pathField("bakery"), "-2{Enter}");
  expect((await settingsOf("bakery").findByRole("alert")).textContent).toBe(text);
  expect(settingsOf("weather").queryByRole("alert")).toBeNull();
  expect(pathField("bakery").value).toBe(".gnomish/factory/gnomish-2");
});

// Scenario: ui/factory-executable-settings / Настройки фабрики без связи
test("Настройки фабрики без связи: выбрать клон тоже нельзя", () => {
  openSettings({ ...known([bakery]), isConnected: false });
  expect(cloneRow()?.disabled).toBe(true);
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "Сохранить" }).disabled).toBe(true);
  const reason = "Менять клон и исполняемый файл можно, только когда есть связь с приложением.";
  expect(screen.getByText(reason)).toBeTruthy();
});

// Scenario: ui/factory-executable-settings / Настройки фабрики без связи
test("Связь пропала при открытом списке клонов: список закрылся", async () => {
  const { user, update } = openSettings(known([bakery]));
  await user.click(screen.getByRole("button", { name: "Клон: /code/bakery" }));
  expect(screen.queryByRole("listbox")).not.toBeNull();
  update({ isConnected: false });
  expect(screen.queryByRole("listbox")).toBeNull();
});

// Scenario: observation/factory-executable / Файл с клонами и исполняемыми файлами испорчен
test("Файл с клонами и исполняемыми файлами испорчен: он назван, а менять нельзя", () => {
  const details = factoryDetails([{}], file);
  openSettings({ details });
  expect(screen.getByText(new RegExp(`^Файл ${file} .* менять клон и .* нельзя\\.$`))).toBeTruthy();
  expect(cloneRow()?.disabled).toBe(true);
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "Сохранить" }).disabled).toBe(true);
});
