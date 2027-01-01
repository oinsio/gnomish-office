import { expect, test } from "vitest";
import { checkLicenses, creditOrigin } from "./licenses.ts";

const woodland = { name: "Woodland Kit", license: "CC0-1.0" };

// Scenario: models/model-build / Лицензия разрешена
test("Лицензия разрешена: взятых со стороны частей нет", () => {
  expect(() => checkLicenses("pebble", { license: "own" })).not.toThrow();
  expect(creditOrigin(undefined)).toBe("Скелет и движения: сделано в проекте");
});

// Scenario: models/model-build / Лицензия разрешена
test("Лицензия разрешена: файл модели называет источник движений", () => {
  expect(() => checkLicenses("pebble", { license: "own", origin: woodland })).not.toThrow();
  expect(creditOrigin(woodland)).toBe("Скелет и движения: Woodland Kit, CC0");
});

// Scenario: models/model-build / Лицензия не разрешена
test.each(["CC-BY-4.0", "constructor"])(
  "Лицензия не разрешена: сама модель помечена %s",
  (license) => {
    expect(() => checkLicenses("pebble", { license, origin: woodland })).toThrow(
      `Модель pebble: лицензия ${license} не разрешена. Разрешены CC0-1.0 и own`,
    );
  },
);

const unnamed = "Модель pebble: лицензия не названа. Разрешены CC0-1.0 и own";

// Scenario: models/model-build / Лицензия не названа
test("Лицензия не названа: у источника движений её нет", () => {
  // Описание пишут руками, и забытое поле проверка типов увидит не всегда.
  const origin = { name: "Woodland Kit" } as typeof woodland;
  expect(() => checkLicenses("pebble", { license: "own", origin })).toThrow(unnamed);
});

// Scenario: models/model-build / Лицензия не названа
test("Лицензия не названа: вместо неё пустая строка", () => {
  expect(() => checkLicenses("pebble", { license: "" })).toThrow(unnamed);
});
