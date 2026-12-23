// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { WithTexts } from "../../../tests/fixtures/with-texts.tsx";
import { ChoiceListView } from "./choice-list-view.tsx";
import { type Choice, useChoiceList } from "./choice-list-view-model.ts";

afterEach(cleanup);

const toChoice = (text: string): Choice => ({ id: text, text, searchTexts: [text] });
const manyNames = (count: number) =>
  Array.from({ length: count }, (_, index) => `shop-${String(index + 1).padStart(2, "0")}`);
/** Двенадцать фабрик, и только в имени `weather` есть буквы `wea`. */
const twelve = [...manyNames(11), "weather"];

function FactoryList(settings: Parameters<typeof useChoiceList>[0]) {
  return <ChoiceListView list={useChoiceList(settings)} />;
}

function Factories({
  names,
  initial,
  onChoose,
}: {
  names: string[];
  initial?: string | undefined;
  onChoose: (id: string) => void;
}) {
  const [chosen, setChosen] = useState(initial);
  const choose = (id: string) => {
    setChosen(id);
    onChoose(id);
  };
  return (
    <WithTexts>
      <FactoryList
        caption="Фабрика"
        placeholder="Выберите фабрику"
        choices={names.map(toChoice)}
        chosenId={chosen}
        onChoose={choose}
      />
      <p>Пустое место</p>
    </WithTexts>
  );
}

function show(names: string[], initial?: string) {
  const onChoose = vi.fn();
  const { rerender } = render(<Factories names={names} initial={initial} onChoose={onChoose} />);
  return {
    user: userEvent.setup(),
    onChoose,
    change: (next: string[]) =>
      rerender(<Factories names={next} initial={initial} onChoose={onChoose} />),
  };
}

const row = () => screen.getByRole("button", { name: /^Фабрика: / });
const list = () => screen.queryByRole("listbox");
const search = () => screen.queryByRole("textbox", { name: "Поиск" });
const shown = () => screen.queryAllByRole("option").map((option) => option.textContent);

test("Пока выбора нет, в строке стоит приглашение", () => {
  show(["bakery", "weather"]);
  expect(row().textContent).toContain("Выберите фабрику");
  expect(list()).toBeNull();
});

// Scenario: ui/choice-list / Человек выбирает из списка
test.each([
  ["другой вариант", "weather"],
  ["тот же вариант", "bakery"],
])("Человек выбирает из списка: %s", async (_case, name) => {
  const { user, onChoose } = show(["bakery", "weather"], "bakery");
  await user.click(row());
  await user.click(screen.getByRole("option", { name }));
  expect(list()).toBeNull();
  expect(row().textContent).toContain(name);
  expect(onChoose).toHaveBeenCalledWith(name);
  expect(document.activeElement).toBe(row());
});

// Scenario: ui/choice-list / Человек передумал выбирать
test.each<[string, (user: ReturnType<typeof userEvent.setup>) => Promise<void>]>([
  ["нажимает Esc", (user) => user.keyboard("{Escape}")],
  ["нажимает на строку списка ещё раз", (user) => user.click(row())],
  ["нажимает на пустое место страницы", (user) => user.click(screen.getByText("Пустое место"))],
])("Человек передумал выбирать: %s", async (_action, act) => {
  const { user, onChoose } = show(["bakery", "weather"], "bakery");
  await user.click(row());
  await act(user);
  expect(list()).toBeNull();
  expect(row().textContent).toContain("bakery");
  expect(onChoose).not.toHaveBeenCalled();
});

test("Фокус ушёл из списка клавишей Tab", async () => {
  const { user } = show(["bakery", "weather"], "bakery");
  render(<button type="button">Дальше</button>);
  await user.click(row());
  await user.tab();
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Дальше" }));
  expect(list()).toBeNull();
});

// Scenario: ui/choice-list / Когда появляется поиск
test.each([
  [9, false],
  [10, true],
])("Когда появляется поиск: %i вариантов", async (count, isShown) => {
  const { user } = show(manyNames(count));
  await user.click(row());
  expect(search() !== null).toBe(isShown);
});

// Scenario: ui/choice-list / Когда появляется поиск
// Scenario: ui/choice-list / Поиск сужает список
test("Поиск сужает список, а поле остаётся", async () => {
  const { user } = show(twelve);
  await user.click(row());
  await user.keyboard(" WEA ");
  expect(shown()).toEqual(["weather"]);
  expect(search()).not.toBeNull();
});

// Scenario: ui/choice-list / Поиск сужает список
test.each([
  ["одни пробелы", [...twelve], "   ", twelve],
  ["знаки над буквами", [...twelve, "Café"], "cafe", ["Café"]],
])("Поиск сужает список: %s", async (_case, names, typed, expected) => {
  const { user } = show(names);
  await user.click(row());
  await user.keyboard(typed);
  expect(shown()).toEqual(expected);
});

// Scenario: ui/choice-list / Поиск сужает список
test("Поиск сужает список: после закрытия введённый текст забывается", async () => {
  const { user } = show(twelve);
  await user.click(row());
  await user.keyboard("wea{Escape}");
  await user.click(row());
  expect(search()).toHaveProperty("value", "");
  expect(shown()).toEqual(twelve);
});

// Scenario: ui/choice-list / Поиск ничего не нашёл
test("Поиск ничего не нашёл", async () => {
  const { user } = show(twelve);
  await user.click(row());
  await user.keyboard("zzz");
  expect(shown()).toEqual([]);
  expect(screen.getByText("Ничего не найдено")).toBeTruthy();
  expect(search()).not.toBeNull();
});

const focused = () => document.activeElement?.textContent;

// Scenario: ui/choice-list / Поиск и выбор с клавиатуры
test("Поиск и выбор с клавиатуры: на последнем варианте фокус остаётся", async () => {
  const { user } = show(["bakery", "weather"], "bakery");
  await user.click(row());
  expect(focused()).toBe("bakery");
  await user.keyboard("{ArrowDown}{ArrowDown}");
  expect(focused()).toBe("weather");
  await user.keyboard("{ArrowUp}{ArrowUp}");
  expect(focused()).toBe("bakery");
});

test("Стрелки переходят между полем поиска и вариантами", async () => {
  const { user } = show(twelve);
  await user.click(row());
  expect(document.activeElement).toBe(search());
  await user.keyboard("{ArrowDown}");
  expect(focused()).toBe("shop-01");
  await user.keyboard("{ArrowUp}");
  expect(document.activeElement).toBe(search());
});

// Scenario: ui/choice-list / Программа чтения с экрана называет выбор
test("Программа чтения с экрана называет выбор", async () => {
  const { user } = show(["bakery", "weather"], "bakery");
  expect(screen.getByRole("button", { name: "Фабрика: bakery", expanded: false })).toBe(row());
  expect(row().getAttribute("aria-haspopup")).toBe("listbox");
  await user.click(row());
  expect(row().getAttribute("aria-expanded")).toBe("true");
  const opened = within(screen.getByRole("listbox", { name: "Фабрика" }));
  expect(opened.getAllByRole("option", { selected: true })).toEqual([
    opened.getByRole("option", { name: "bakery" }),
  ]);
});

// Scenario: ui/choice-list / Фабрика появилась при открытом списке
test("Фабрика появилась при открытом списке", async () => {
  const { user, change } = show(twelve);
  await user.click(row());
  await user.keyboard("wea");
  change([...twelve, "weaver"]);
  expect(search()).toHaveProperty("value", "wea");
  expect(shown()).toEqual(["weather", "weaver"]);
});

// Scenario: ui/choice-list / Фабрика под фокусом исчезла
test("Фабрика под фокусом исчезла", async () => {
  const { user, change } = show(["bakery", "weather"], "bakery");
  await user.click(row());
  await user.keyboard("{ArrowDown}");
  change(["bakery"]);
  expect(shown()).toEqual(["bakery"]);
  expect(document.activeElement).toBe(row());
});
