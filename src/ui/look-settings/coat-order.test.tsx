// @vitest-environment jsdom
import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import { openSettings } from "../../../tests/fixtures/show-office.tsx";
import { readCoatOrder } from "./coat-order.ts";

afterEach(() => {
  cleanup();
  localStorage.clear();
  history.replaceState(null, "", "/");
});

/** Открывает настройки с набором «Простые фигуры» и такой очередью. */
function openWith(...coats: string[]) {
  localStorage.setItem("gnomish-office.model-set", '"blocks"');
  localStorage.setItem("gnomish-office.coat-orders", JSON.stringify({ blocks: coats }));
  return openSettings();
}
const queue = () => screen.getByRole("group", { name: "Очередь котят" });
const inQueue = () =>
  within(queue())
    .queryAllByRole("listitem")
    .map((item) => item.querySelector(".coat-name")?.textContent);
const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });
const additions = () =>
  within(queue())
    .queryAllByRole("button", { name: /^Добавить в очередь: / })
    .map(({ textContent }) => textContent);

describe("Правка очереди окрасов", () => {
  // Scenario: ui/look-settings / Человек убирает окрас из очереди
  test("Из трёх окрасов убрали один: два других остались по порядку", async () => {
    const { user } = openWith("black", "grey", "white");
    await user.click(button("Убрать из очереди: Серый"));
    expect(inQueue()).toEqual(["Чёрный", "Белый"]);
  });

  // Scenario: ui/look-settings / Очередь у набора с четырьмя окрасами
  test.each([
    { order: [], isEmptyTold: true, isAddingOffered: true },
    { order: ["black"], isEmptyTold: false, isAddingOffered: true },
    { order: ["black", "grey", "white", "ginger"], isEmptyTold: false, isAddingOffered: false },
  ])(
    "В очереди $order: слова о пустой очереди и о добавлении к месту",
    ({ order, isEmptyTold, isAddingOffered }) => {
      openWith(...order);
      const isShown = (text: string) => within(queue()).queryByText(text) !== null;
      expect(isShown("В очереди пока никого нет")).toBe(isEmptyTold);
      expect(isShown("Добавить в очередь")).toBe(isAddingOffered);
    },
  );

  // Scenario: ui/look-settings / Человек ставит окрасы в очередь
  test("В очереди все четыре окраса: добавить больше нечего", async () => {
    const { user } = openWith("black", "grey", "white");
    await user.click(button("Добавить в очередь: Рыжий"));
    expect(inQueue()).toEqual(["Чёрный", "Серый", "Белый", "Рыжий"]);
    expect(additions()).toEqual([]);
  });

  // Scenario: ui/look-settings / Первый окрас некуда поднять
  test("Последний окрас некуда опустить, а первый можно", async () => {
    const { user } = openWith("black", "grey");
    expect(button("Ниже: Серый").disabled).toBe(true);
    await user.click(button("Ниже: Чёрный"));
    expect(inQueue()).toEqual(["Серый", "Чёрный"]);
  });

  // Scenario: ui/look-settings / Человек переставляет окрас выше
  test("В очереди один окрас: переставлять его некуда", () => {
    openWith("black");
    expect(button("Выше: Чёрный").disabled).toBe(true);
    expect(button("Ниже: Чёрный").disabled).toBe(true);
  });

  // Scenario: ui/look-settings / Окрас добавляют с клавиатуры
  test.each([
    ["добавил", "Добавить в очередь: Белый"],
    ["убрал", "Убрать из очереди: Чёрный"],
    ["поднял на первое место", "Выше: Серый"],
  ])(
    "Человек %s окрас, и кнопка пропала или погасла: фокус остаётся в очереди",
    async (_case, name) => {
      const { user } = openWith("black", "grey");
      await user.click(button(name));
      expect(document.activeElement).toBe(queue());
    },
  );

  // Scenario: ui/look-settings / Окрас добавляют с клавиатуры
  test("Кнопка осталась рабочей: фокус остаётся на ней", async () => {
    const { user } = openWith("black", "grey", "white");
    await user.click(button("Выше: Белый"));
    expect(document.activeElement).toBe(button("Выше: Белый"));
  });
});

describe("Сохранённая очередь", () => {
  // Scenario: ui/look-settings / Сохранённая очередь не годится
  test("Один окрас записан дважды: в очереди он стоит один раз", () => {
    openWith("grey", "black", "grey");
    expect(inQueue()).toEqual(["Серый", "Чёрный"]);
  });

  const coats = [{ code: "tabby" }, { code: "siamese" }];
  // Scenario: ui/look-settings / Сохранённая очередь не годится
  test.each([
    [undefined, []],
    [{ robots: 7 }, []],
    [{ robots: "tabby" }, []],
    [{ robots: [7, "tabby", null] }, ["tabby"]],
  ])("Сохранено %j: в очереди %j", (saved, expected) => {
    expect(readCoatOrder(saved, { code: "robots", coats })).toEqual(expected);
  });

  // Scenario: ui/look-settings / Очередь переживает смену набора
  test("У двух наборов разные окрасы: каждый показывает свою очередь", () => {
    const saved = { robots: ["siamese"], cats: ["ginger", "grey"] };
    expect(readCoatOrder(saved, { code: "robots", coats })).toEqual(["siamese"]);
    const ofCats = { code: "cats", coats: [{ code: "grey" }, { code: "ginger" }] };
    expect(readCoatOrder(saved, ofCats)).toEqual(["ginger", "grey"]);
  });

  // Scenario: ui/look-settings / Очередь переживает смену набора
  test("Правка очереди не трогает очередь другого набора", async () => {
    const { user } = openWith("black");
    localStorage.setItem("gnomish-office.coat-orders", '{"cats":["tabby"],"blocks":["black"]}');
    cleanup();
    openSettings();
    await user.click(button("Убрать из очереди: Чёрный"));
    expect(JSON.parse(localStorage.getItem("gnomish-office.coat-orders") ?? "")).toEqual({
      cats: ["tabby"],
      blocks: [],
    });
  });
});
