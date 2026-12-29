// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, test } from "vitest";
import { supportDialogs } from "../../../tests/fixtures/dialog-window.ts";
import { factory } from "../../../tests/fixtures/factory-lists.ts";
import { openStage } from "../../../tests/fixtures/open-stage.tsx";
import { plainArbiter, plainCheck } from "../../../tests/fixtures/plain-stage.ts";
import { knownPipeline, pipelinesOf } from "../../../tests/fixtures/show-office.tsx";
import type { Stage } from "../../workshop/pipeline.ts";

beforeAll(supportDialogs);
afterEach(() => {
  cleanup();
  history.replaceState(null, "", "/");
});

const claude = { kind: "agent", name: "claude", model: "opus" } as const;
const judgement = { executor: claude, votes: null, criteriaPath: null };
const judge = { kind: "judgement", kindWord: "judge", judgement } as const;

const dialog = () => screen.queryByRole("dialog");
const inWindow = () => within(screen.getByRole("dialog"));
const fold = (name: string) => inWindow().getByRole("button", { name });
const isUnfolded = (name: string) => fold(name).getAttribute("aria-expanded") === "true";
const lineOf = (section: string) =>
  inWindow().getByRole("region", { name: section }).querySelector(".fold-line")?.textContent;
const sections = () =>
  inWindow()
    .getAllByRole("heading", { level: 3 })
    .map(({ textContent }) => textContent);

describe("Окно этапа", () => {
  // Scenario: ui/stage-window / Три способа закрыть окно этапа
  test("Клавиша Esc: окна нет, а цех открыт", async () => {
    const { user } = await openStage();
    await user.keyboard("{Escape}");
    expect(dialog()).toBeNull();
    expect(location.pathname).toBe("/workshop");
  });

  // Scenario: ui/stage-window / Новое открытие окна
  test("Окно открыли снова сразу после Esc: запоздалое сообщение браузера его не закрывает", async () => {
    await openStage();
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "1. specify" }));
    await act(() => new Promise((resolve) => setTimeout(resolve, 5)));
    expect(dialog()).not.toBeNull();
  });

  // Scenario: ui/stage-window / Окно этапа открывается поверх зала
  test("Конвейер стал неизвестен при открытом окне: в окне последний известный закон", async () => {
    const page = await openStage({ purpose: "Собрать" });
    page.update({
      pipelines: pipelinesOf([
        factory("bakery"),
        { state: "unknown", trouble: { reason: "noPipeline" } },
      ]),
    });
    await act(async () => undefined);
    expect(dialog()?.getAttribute("aria-label")).toBe("Этап 1. specify");
    expect(sections()).toEqual(["Цель", "Гном-работник", "Контроль качества"]);
  });

  // Scenario: ui/stage-window / После выхода из цеха окна этапа нет
  test("Человек открыл другую фабрику: окна нет", async () => {
    const page = await openStage();
    const weather = factory("weather");
    const search = new URLSearchParams({
      home: weather.home,
      project: "weather",
      instance: weather.instanceName,
    });
    page.update({
      pipelines: pipelinesOf([weather, knownPipeline(["specify"])]),
    });
    act(() => {
      history.pushState(null, "", `/workshop?${search}`);
      dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(dialog()).toBeNull();
  });
});

describe("Строка об исполнителе", () => {
  const sonnet = { kind: "agent", name: "claude", model: "sonnet" } as const;

  // Scenario: ui/stage-window / Строка о работнике
  test.each([
    [1, "ru", "агент claude, модель sonnet, до 1 попытки"],
    [2, "ru", "агент claude, модель sonnet, до 2 попыток"],
    [12, "ru", "агент claude, модель sonnet, до 12 попыток"],
    [21, "ru", "агент claude, модель sonnet, до 21 попытки"],
    [1, "en", "agent claude, model sonnet, up to 1 attempt"],
    [12, "en", "agent claude, model sonnet, up to 12 attempts"],
  ])("Предел %i на языке %s", async (attemptLimit, language, line) => {
    await openStage({ executor: sonnet, attemptLimit }, language);
    expect(lineOf(language === "ru" ? "Гном-работник" : "Worker gnome")).toBe(line);
  });

  // Scenario: ui/stage-window / Строка о работнике
  test("У программы записана модель: она видна среди настроек, а не в строке", async () => {
    const { user } = await openStage({
      executor: { kind: "program", name: "aider" },
      executorSettings: [{ name: "model", values: ["opus"], comment: null }],
    });
    expect(lineOf("Гном-работник")).toBe("программа aider");
    await user.click(fold("Гном-работник"));
    await user.click(fold("Настройки"));
    expect(inWindow().getByRole("listitem").textContent).toBe("model opus");
  });

  // Scenario: ui/stage-window / Строка об арбитре
  test.each([
    ["предел не назван", { executor: sonnet }, "агент claude, модель sonnet"],
    [
      "выбирает программа",
      { executor: { kind: "program", name: "decider" } as const },
      "программа decider",
    ],
    ["исполнитель не назван", { decisionLimit: 5 }, "до 5 решений"],
  ])("Арбитр: %s", async (_case, arbiter, line) => {
    await openStage({ arbiter: plainArbiter(arbiter) });
    expect(lineOf("Гном-арбитр")).toBe(line);
  });

  test("Об арбитре не сказано ничего: строки нет", async () => {
    await openStage({ arbiter: plainArbiter() });
    expect(lineOf("Гном-арбитр")).toBeUndefined();
  });
});

describe("Разделы и блоки", () => {
  const settings = [{ name: "maxTurns", values: ["5"], comment: null }];

  // Scenario: ui/stage-window / Вложенные блоки остаются свёрнутыми
  test("Блок развернули, раздел свернули и развернули: блок остаётся развёрнутым", async () => {
    const { user } = await openStage({ executorSettings: settings });
    await user.click(fold("Гном-работник"));
    expect(isUnfolded("Настройки")).toBe(false);
    await user.click(fold("Настройки"));
    await user.click(fold("Гном-работник"));
    await user.click(fold("Гном-работник"));
    expect(isUnfolded("Настройки")).toBe(true);
  });

  // Scenario: ui/stage-window / Один свёрнутый раздел меняет кнопку
  test("Человек развернул всё по одному: кнопка предлагает свернуть всё", async () => {
    const { user } = await openStage({ executorSettings: settings });
    await user.click(fold("Гном-работник"));
    await user.click(fold("Контроль качества"));
    expect(inWindow().queryByRole("button", { name: "Свернуть всё" })).toBeNull();
    await user.click(fold("Настройки"));
    expect(inWindow().getByRole("button", { name: "Свернуть всё" })).toBeTruthy();
  });

  // Scenario: ui/stage-window / Развернуть всё и свернуть всё
  test("У этапа 30 проверок: развёрнуты все", async () => {
    const checks = Array.from({ length: 30 }, (_, index) =>
      plainCheck({ command: `make ${index}` }),
    );
    const { user } = await openStage({ checks });
    await user.click(inWindow().getByRole("button", { name: "Развернуть всё" }));
    const names = inWindow().getAllByRole("button", { expanded: true });
    // Тридцать проверок и два раздела.
    expect(names).toHaveLength(32);
    expect(inWindow().queryAllByRole("button", { expanded: false })).toEqual([]);
  });
});

describe("Развёрнутая проверка", () => {
  const openCheck = async (checks: Stage["checks"], name: string) => {
    const page = await openStage({ checks });
    await page.user.click(fold("Контроль качества"));
    await page.user.click(fold(name));
    return inWindow().getByRole("group", { name });
  };
  const textsOf = (element: HTMLElement) =>
    [...element.querySelectorAll("p, pre, h5")].map((line) => line.textContent);

  // Scenario: ui/stage-window / Команда в несколько строк
  test("Комментария нет: показана только команда", async () => {
    const check = await openCheck([plainCheck({ command: "make\n  all\n" })], "1. котёнок: make");
    expect(textsOf(check)).toEqual(["make\n  all\n"]);
  });

  // Scenario: ui/stage-window / Команда в несколько строк
  test("Встроенная проверка: показаны вид и имя фабрики, а команды нет", async () => {
    const check = plainCheck({
      kind: "builtIn",
      kindWord: "builtin",
      givenName: "files-exist",
      comment: "Файлы на месте. Все",
    });
    const shown = await openCheck([check], "1. котёнок: Файлы на месте");
    expect(textsOf(shown)).toEqual(["Файлы на месте. Все", "встроенная проверка files-exist"]);
    expect(within(shown).queryByRole("group", { name: "Команда" })).toBeNull();
  });

  // Scenario: ui/stage-window / Проверка судьи
  test("Критерии и число голосов не названы: есть только строка об исполнителе", async () => {
    const shown = await openCheck([plainCheck(judge)], "1. судья: проверка судьи");
    expect(textsOf(shown)).toEqual(["агент claude, модель opus"]);
  });

  // Scenario: ui/stage-window / Проверка без названия и проверка незнакомого вида в окне
  test("У проверки незнакомого вида нет ни комментария, ни имени", async () => {
    const oracle = plainCheck({ kind: null, kindWord: "oracle" });
    const shown = await openCheck([oracle], "1. вид неизвестен, oracle");
    expect(textsOf(shown)).toEqual(["вид неизвестен: oracle"]);
  });
});
