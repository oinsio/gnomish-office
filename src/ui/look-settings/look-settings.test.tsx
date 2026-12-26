// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { openSettings } from "../../../tests/fixtures/show-office.tsx";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
  history.replaceState(null, "", "/");
});

const row = (caption: string) => screen.getByRole("button", { name: new RegExp(`^${caption}: `) });
const locationSwitch = () => screen.getByRole<HTMLInputElement>("switch");
const usual = [
  ["Набор моделей", "Гномы и котята"],
  ["Тема", "Как на устройстве"],
  ["Цвет акцента", "Оранжевый"],
  ["Время суток", "По часам"],
] as const;

// Scenario: ui/look-settings / Раздел при первом открытии
test.each(usual)("Раздел при первом открытии: %s", (caption, chosen) => {
  openSettings();
  expect(row(caption).getAttribute("aria-label")).toBe(`${caption}: ${chosen}`);
  expect(locationSwitch().checked).toBe(false);
});

const spoiled = [
  ["model-set", '"dragons"', "Набор моделей", "Гномы и котята"],
  ["theme", '"розовая"', "Тема", "Как на устройстве"],
  ["accent-color", '"розовый"', "Цвет акцента", "Оранжевый"],
  ["daytime", "7", "Время суток", "По часам"],
] as const;

// Scenario: ui/look-settings / Сохранённый выбор не годится
test.each(spoiled)("Сохранённый выбор не годится: %s = %s", (name, saved, caption, chosen) => {
  localStorage.setItem(`gnomish-office.${name}`, saved);
  openSettings();
  expect(row(caption).getAttribute("aria-label")).toBe(`${caption}: ${chosen}`);
});

// Scenario: ui/look-settings / Сохранённый выбор не годится
test("Положение переключателя записано словом: он выключен", () => {
  localStorage.setItem("gnomish-office.use-location", '"да"');
  openSettings();
  expect(locationSwitch().checked).toBe(false);
});

const chosen = [
  ["Набор моделей", "Простые фигуры"],
  ["Тема", "Тёмная"],
  ["Цвет акцента", "Бирюзовый"],
  ["Время суток", "Вечер"],
] as const;

// Scenario: ui/look-settings / Выбор после обновления страницы
test.each(chosen)("Выбор виден после нового открытия: %s", async (caption, name) => {
  const { user } = openSettings();
  await user.click(row(caption));
  await user.click(screen.getByRole("option", { name }));
  cleanup();
  openSettings();
  expect(row(caption).getAttribute("aria-label")).toBe(`${caption}: ${name}`);
});

// Scenario: ui/look-settings / Выбор после обновления страницы
test("Положение переключателя видно после нового открытия", async () => {
  const { user } = openSettings();
  await user.click(locationSwitch());
  cleanup();
  openSettings();
  expect(locationSwitch().checked).toBe(true);
});

// Scenario: ui/look-settings / Выбор после обновления страницы
test("Хранилище браузера недоступно: выбор действует до закрытия страницы", async () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("Хранить данные запрещено");
  });
  const { user } = openSettings();
  await user.click(row("Цвет акцента"));
  await user.click(screen.getByRole("option", { name: "Золотой" }));
  await user.click(screen.getByRole("button", { name: "Назад" }));
  await user.click(screen.getByRole("button", { name: "Настройки" }));
  expect(row("Цвет акцента").getAttribute("aria-label")).toBe("Цвет акцента: Золотой");
});

// Scenario: ui/look-settings / Человек отказывает браузеру
test("Страница открыта по незащищённому адресу: место узнать не удалось", async () => {
  expect("geolocation" in navigator).toBe(false);
  const { user } = openSettings();
  const text = "Место узнать не удалось. Время суток идёт по часам устройства";
  expect(screen.queryByText(text)).toBeNull();
  await user.click(screen.getByRole("switch", { name: "Учитывать моё место" }));
  expect(screen.getByText(text)).toBeTruthy();
});
