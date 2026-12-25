// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import { createPageRefresh } from "./page-refresh.ts";

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

test("Страница обновляется один раз, пока ей не разрешат снова", () => {
  const reload = vi.fn();
  expect(createPageRefresh(reload).tryOnce("list")).toBe(true);
  // После обновления страница начинает с начала и помнит только то, что лежит в браузере.
  const refreshed = createPageRefresh(reload);
  expect(refreshed.tryOnce("list")).toBe(false);
  expect(reload).toHaveBeenCalledOnce();
  refreshed.allowAgain("list");
  expect(refreshed.tryOnce("list")).toBe(true);
});

test("Одно сообщение снова понятно, а другое ещё нет: страница не обновляется без конца", () => {
  const reload = vi.fn();
  createPageRefresh(reload).tryOnce("awaiting");
  const refreshed = createPageRefresh(reload);
  refreshed.allowAgain("list");
  expect(refreshed.tryOnce("awaiting")).toBe(false);
  expect(reload).toHaveBeenCalledOnce();
});

// Scenario: app/connection / Обновление страницы не помогло
test("Обновление страницы не помогло: браузер запрещает хранить данные", () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Хранить нельзя", "SecurityError");
  });
  const reload = vi.fn();
  expect(createPageRefresh(reload).tryOnce("list")).toBe(false);
  expect(reload).not.toHaveBeenCalled();
});
