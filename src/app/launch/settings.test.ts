import { expect, test } from "vitest";
import { readSettings } from "./settings.ts";

const anna = { homeFolder: "/Users/anna", systemLanguage: "ru-RU" };
const read = (environment: NodeJS.ProcessEnv, keys: string[] = []) =>
  readSettings({ environment, keys, computer: anna });

test("Без настроек действуют обычные значения", () => {
  expect(read({ PATH: "/bin" })).toEqual({
    port: 4747,
    opensBrowser: true,
    isDevelopment: false,
    searchPlaces: {
      homeFolder: "/Users/anna",
      defaultHome: "/Users/anna/.gnomish",
      placesFile: "/Users/anna/.gnomish-office/search-places.json",
    },
    hiddenFile: "/Users/anna/.gnomish-office/hidden.json",
    settingsFile: "/Users/anna/.gnomish-office/settings.json",
    executablesFile: "/Users/anna/.gnomish-office/factory-executables.json",
  });
});

test("Пустая переменная считается незаданной", () => {
  expect(read({ GNOMISH_OFFICE_PORT: "", GNOMISH_HOME: "" })).toEqual(read({}));
});

test("Папку фабрик и ключи команды видно в настройках", () => {
  const keys = ["--no-open", "--dev"];
  expect(read({ GNOMISH_HOME: "/Volumes/work/gnomish" }, keys)).toMatchObject({
    opensBrowser: false,
    isDevelopment: true,
    searchPlaces: { defaultHome: "/Volumes/work/gnomish" },
  });
});

// Scenario: app/launch / Человек задал другой порт
test.each([
  ["1", 1],
  ["4700", 4700],
  ["65535", 65535],
])("Человек задал другой порт: %s", (value, port) => {
  expect(read({ GNOMISH_OFFICE_PORT: value })).toMatchObject({ port });
});

// Scenario: app/launch / Порт задан неверно
test.each(["abc", "0", "65536", "46.5", "-1", "0x10", "1e3"])("Порт задан неверно: %s", (value) => {
  expect(read({ GNOMISH_OFFICE_PORT: value })).toEqual({
    wrong: { name: "GNOMISH_OFFICE_PORT", value },
  });
});
