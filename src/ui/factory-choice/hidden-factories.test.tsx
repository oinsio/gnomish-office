// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { annaHome, factory, factoryList, workHome } from "../../../tests/fixtures/factory-lists.ts";
import { factoryRow, heading, showOffice } from "../../../tests/fixtures/show-office.tsx";
import type { Factory, HiddenRecord } from "../../observation/contract.ts";
import { findOpening } from "./selected-factory.ts";

afterEach(() => {
  cleanup();
  localStorage.clear();
  history.replaceState(null, "", "/");
});

const bakery = factory("bakery");
const weather = factory("weather");
const library = factory("library");
const hiddenFactory = (about: Factory): HiddenRecord => ({ kind: "factory", ...about });
const project = (name: string, home = annaHome): HiddenRecord => ({
  kind: "project",
  home,
  project: name,
});

// Scenario: ui/factory-choice / Открытую фабрику скрыли
test.each<[string, Factory[], HiddenRecord[], string]>([
  ["найдена", [bakery, weather], [], "open"],
  ["скрыта", [bakery], [hiddenFactory(weather)], "hidden"],
  ["скрыт её проект", [bakery], [project("weather")], "hidden"],
  ["пропала", [bakery], [], "missing"],
  ["пропала, а скрыта другая", [bakery], [hiddenFactory(library)], "missing"],
  [
    "пропала, а скрыта соседняя фабрика проекта",
    [bakery],
    [hiddenFactory(factory("weather", "second"))],
    "missing",
  ],
  [
    "пропала, а скрыт такой же проект в другой папке",
    [bakery],
    [project("weather", workHome)],
    "missing",
  ],
])("Выбранная фабрика %s", (_case, found, hidden, state) => {
  expect(findOpening(weather, found, hidden)).toEqual({ state, factory: weather });
});

// Scenario: ui/factory-choice / Открытую фабрику скрыли
test("Фабрику скрыли на другой странице, потом она исчезла с диска, потом её вернули", async () => {
  const both = factoryList([bakery, weather]);
  const { user, update } = showOffice({ list: both });
  await user.click(factoryRow());
  await user.click(screen.getByRole("option", { name: "weather" }));
  const hidden = "Фабрика weather скрыта. Вернуть её можно в настройках.";
  update({ list: factoryList([bakery], { hidden: [hiddenFactory(weather)] }) });
  expect(screen.getByText(hidden)).toBeTruthy();
  expect(heading()).toBeUndefined();
  update({ list: both });
  expect(heading()).toBe("weather");
  expect(screen.queryByText(hidden)).toBeNull();
});

// Scenario: ui/factory-choice / Скрытую фабрику вернули
test("Пока фабрика была скрыта, человек выбрал другую: после возврата открыта другая", async () => {
  const { user, update } = showOffice({ list: factoryList([bakery, weather, library]) });
  await user.click(factoryRow());
  await user.click(screen.getByRole("option", { name: "weather" }));
  update({ list: factoryList([bakery, library], { hidden: [hiddenFactory(weather)] }) });
  await user.click(factoryRow());
  await user.click(screen.getByRole("option", { name: "library" }));
  update({ list: factoryList([bakery, weather, library]) });
  expect(heading()).toBe("library");
});

const hint = () => screen.queryByText(/^Скрыто фабрик/)?.textContent;

// Scenario: ui/factory-choice / Все фабрики скрыты
test.each<[string, Factory[], HiddenRecord[], string | undefined]>([
  ["скрыта 1", [], [hiddenFactory(bakery)], "Скрыто фабрик: 1"],
  [
    "скрыто 5, и ещё проект",
    [],
    [...["a", "b", "c", "d", "e"].map((name) => hiddenFactory(factory(name))), project("new-shop")],
    "Скрыто фабрик: 5",
  ],
  ["скрыт только проект", [], [project("new-shop")], undefined],
  ["одна найдена, одна скрыта", [bakery], [hiddenFactory(weather)], undefined],
])("Подсказка о скрытых фабриках: %s", (_case, found, hidden, text) => {
  showOffice({ list: factoryList(found, { hidden }) });
  expect(hint()).toBe(text);
});
