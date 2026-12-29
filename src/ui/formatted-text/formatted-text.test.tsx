// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { FormattedTextView } from "./formatted-text-view.tsx";
import { createFormattedText } from "./formatted-text-view-model.ts";

afterEach(cleanup);

const fixture = (name: string) => readFileSync(`tests/fixtures/formatted-text/${name}`, "utf8");

function show(markdown: string, paths: string[] = []) {
  const open = vi.fn();
  const text = createFormattedText(markdown, { paths, open });
  const { container } = render(<FormattedTextView text={text} headingAbove={3} />);
  return { container, open, shown: () => container.textContent };
}
const addresses = () =>
  screen.queryAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")]);

describe("Что оформляется", () => {
  // Scenario: ui/formatted-text / Заголовки, списки и таблица
  test("Заголовки, списки и таблица", () => {
    const { shown } = show(fixture("elements.md"));
    expect(screen.getByRole("heading", { name: "Порядок работы" })).toBeDefined();
    const [numbered] = screen.getAllByRole("list");
    const items = within(numbered as HTMLElement).getAllByRole("listitem");
    expect(items.map(({ textContent }) => textContent)).toEqual([
      "Прочитай задачу",
      "Напиши тест",
      "Напиши код",
    ]);
    const columns = screen.getAllByRole("columnheader").map(({ textContent }) => textContent);
    expect(columns).toEqual(["Команда", "Что делает"]);
    expect(shown()).not.toContain("##");
  });

  test("Вложенный список, цитата, выделение и зачёркивание", () => {
    const { container } = show(fixture("elements.md"));
    const textOf = (selector: string) => container.querySelector(selector)?.textContent?.trim();
    expect(textOf("ul ul li")).toBe("быстрые");
    expect(textOf("blockquote")).toBe("Не меняй чужие тесты.");
    expect(textOf("strong")).toBe("по одному");
    expect(textOf("del")).toBe("не спеши");
    expect(textOf("p code")).toBe("docs/rules.md");
  });

  // Scenario: ui/formatted-text / Блок кода сохраняет строки
  test("Блок кода сохраняет строки", () => {
    const { container } = show(fixture("elements.md"));
    expect(container.querySelector("pre")?.textContent).toBe(fixture("code-block.txt"));
  });

  // Scenario: ui/formatted-text / Заголовок текста ниже заголовка раздела
  test("Заголовок текста ниже заголовка раздела", () => {
    show(fixture("elements.md"));
    expect(screen.getByRole("heading", { name: "Порядок работы", level: 4 })).toBeDefined();
    expect(screen.getByRole("heading", { name: "Команды", level: 5 })).toBeDefined();
  });

  test("Ниже шестого уровня заголовков нет", () => {
    show("##### Глубоко");
    expect(screen.getByRole("heading", { name: "Глубоко", level: 6 })).toBeDefined();
  });
});

describe("Текст не может навредить", () => {
  // Scenario: ui/formatted-text / Код и разметка HTML в тексте
  test("Код и разметка HTML в тексте", () => {
    const { container, shown } = show(fixture("hostile.md"));
    expect("isHostileCodeRun" in globalThis).toBe(false);
    expect(shown()).toContain("<script>alert(1)</script>");
    expect(shown()).toContain('<iframe src="https://example.com/frame"></iframe>');
    expect(shown()).toContain('<b onclick="globalThis.isHostileCodeRun = true">разметкой</b>');
    const dangerous = "script, iframe, style, form, input, button, img, b, [onclick], [onerror]";
    expect(container.querySelectorAll(dangerous)).toHaveLength(0);
    expect(shown()).toContain("☐ Пункт списка дел");
  });

  // Scenario: ui/formatted-text / Картинка с другого сервера
  test("Картинка с другого сервера", () => {
    const { shown } = show(fixture("hostile.md"));
    expect(screen.queryAllByRole("img")).toHaveLength(0);
    expect(shown()).toContain("Схема: https://example.com/scheme.png");
    expect(shown()).toContain("Сноска: https://example.com/reference.png");
  });

  // Scenario: ui/formatted-text / Картинка с другого сервера
  test("Картинка с другого сервера: у картинки нет подписи", () => {
    const { shown } = show("![](https://example.com/nameless.png)");
    expect(shown()).toBe("https://example.com/nameless.png");
  });
});

describe("Ссылки", () => {
  // Scenario: ui/formatted-text / Ссылка на сайт
  test("Ссылка на сайт", () => {
    show(fixture("links.md"));
    const link = screen.getByRole("link", { name: "Руководство" });
    expect(link.getAttribute("href")).toBe("https://example.com/guide");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  });

  // Scenario: ui/formatted-text / Ссылка с опасным началом адреса
  test("Ссылка с опасным началом адреса", () => {
    const { shown } = show(fixture("links.md"));
    expect(addresses()).toEqual([["Руководство", "https://example.com/guide"]]);
    expect(shown()).toContain("Нажми меня: javascript:alert(1)");
    expect(shown()).toContain("Локальный файл: file:///etc/passwd");
    expect(shown()).toContain("Данные: data:text/html;base64,PHNjcmlwdD4=");
  });

  // Scenario: ui/formatted-text / Ссылка с опасным началом адреса
  test.each([
    "[Нажми](JAVASCRIPT:alert)",
    "[Нажми](<  javascript:alert>)",
    "[Нажми](<\tjavascript:alert>)",
    "[Нажми](&#9;javascript:alert)",
    "[Почта](mailto:anna@example.com)",
    "[Без схемы](//example.com/guide)",
    "[Раздел](#code)",
    "[Файл](docs/no.md)",
  ])("Не ссылка: %s", (markdown) => {
    show(markdown, ["docs/rules.md"]);
    expect(addresses()).toEqual([]);
  });

  // Scenario: ui/formatted-text / Ссылка на сайт
  test("Ссылка на сайт без шифрования", () => {
    show("[Руководство](http://example.com/guide)");
    expect(addresses()).toEqual([["Руководство", "http://example.com/guide"]]);
  });

  // Scenario: ui/formatted-text / Ссылка на сайт
  test("Голый адрес в тексте открывается в новой вкладке", () => {
    show("Смотри https://example.com/guide здесь");
    const link = screen.getByRole("link", { name: "https://example.com/guide" });
    expect(link.getAttribute("target")).toBe("_blank");
  });

  // Scenario: ui/stage-window / Переход к файлу и назад
  test.each([
    ["Прочитай `docs/rules.md`", "docs/rules.md"],
    ["Прочитай `./docs/rules.md`", "docs/rules.md"],
    ["Прочитай [правила](docs/rules.md)", "docs/rules.md"],
    ["Прочитай [`docs/rules.md`](./docs/rules.md)", "docs/rules.md"],
    ["Прочитай [правила](docs/правила.md)", "docs/правила.md"],
    ["Прочитай `././docs/rules.md`", "docs/rules.md"],
    ["Прочитай [предел](docs/100%.md)", "docs/100%.md"],
  ])("Ссылка на файл: %s", async (markdown, path) => {
    const { open } = show(markdown, ["docs/rules.md", "docs/правила.md", "docs/100%.md"]);
    await userEvent.click(screen.getByRole("link"));
    expect(open).toHaveBeenCalledExactlyOnceWith(path);
  });

  // Scenario: observation/law-reading / Что считается путём
  test("Путь в блоке кода ссылкой не становится", () => {
    show("```\ndocs/rules.md\n```", ["docs/rules.md"]);
    expect(addresses()).toEqual([]);
  });
});
