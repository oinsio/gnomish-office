// @vitest-environment jsdom
import { afterEach, expect, test } from "vitest";
import { factory, workHome } from "../../../tests/fixtures/factory-lists.ts";
import { createSelectedFactory, findOpening } from "./selected-factory.ts";

afterEach(() => localStorage.clear());

const bakery = factory("bakery");
const weather = factory("weather");

function openPage(factories = [bakery, weather]) {
  const store = createSelectedFactory();
  store.getState().acceptFound(factories);
  return {
    choose: store.getState().choose,
    find: (found: typeof factories) => store.getState().acceptFound(found),
    opening: (found = factories) => findOpening(store.getState().selected, found),
  };
}

// Scenario: ui/factory-choice / Прошлый выбор
test("Прошлый выбор", () => {
  openPage().choose(weather);
  expect(openPage().opening()).toEqual({ state: "open", factory: weather });
});

test("Прошлый выбор отличает одинаковые фабрики в разных папках", () => {
  const other = factory("bakery", "default", workHome);
  openPage().choose(other);
  expect(openPage([bakery, other]).opening()).toEqual({ state: "open", factory: other });
});

// Scenario: ui/factory-choice / Прошлый выбор
test.each(["{", '{"project":"weather"}', "null"])(
  "Прошлый выбор: в браузере сохранены испорченные данные %s",
  (saved) => {
    localStorage.setItem("gnomish-office.selected-factory", saved);
    expect(openPage().opening()).toEqual({ state: "none" });
  },
);

// Scenario: ui/factory-choice / Единственная фабрика
test("Единственная фабрика", () => {
  expect(openPage([bakery]).opening()).toEqual({ state: "open", factory: bakery });
});

test("Рядом с единственной фабрикой появилась вторая: прежняя остаётся открытой", () => {
  const page = openPage([bakery]);
  page.find([bakery, weather]);
  expect(page.opening([bakery, weather])).toEqual({ state: "open", factory: bakery });
});

test("Фабрика, которая открылась сама, не считается выбором человека", () => {
  openPage([bakery]);
  expect(openPage([bakery, weather]).opening()).toEqual({ state: "none" });
});

// Scenario: ui/factory-choice / Несколько фабрик без прошлого выбора
test("Несколько фабрик без прошлого выбора", () => {
  expect(openPage().opening()).toEqual({ state: "none" });
});

// Scenario: ui/factory-choice / Прошлой фабрики больше нет
test("Прошлой фабрики больше нет", () => {
  openPage().choose(weather);
  expect(openPage([bakery]).opening()).toEqual({ state: "missing", factory: weather });
});

// Scenario: ui/factory-choice / Фабрика вернулась
test("Фабрика вернулась", () => {
  openPage().choose(weather);
  const page = openPage([bakery]);
  page.find([bakery, weather]);
  expect(page.opening([bakery, weather])).toEqual({ state: "open", factory: weather });
});
