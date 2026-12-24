// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import { createPageRefresh } from "./page-refresh.ts";

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

test("Страница обновляется один раз, пока ей не разрешат снова", () => {
  const reload = vi.fn();
  expect(createPageRefresh(reload).tryOnce()).toBe(true);
  // После обновления страница начинает с начала и помнит только то, что лежит в браузере.
  const refreshed = createPageRefresh(reload);
  expect(refreshed.tryOnce()).toBe(false);
  expect(reload).toHaveBeenCalledOnce();
  refreshed.allowAgain();
  expect(refreshed.tryOnce()).toBe(true);
});

// Scenario: app/connection / Обновление страницы не помогло
test("Обновление страницы не помогло: браузер запрещает хранить данные", () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Хранить нельзя", "SecurityError");
  });
  const reload = vi.fn();
  expect(createPageRefresh(reload).tryOnce()).toBe(false);
  expect(reload).not.toHaveBeenCalled();
});
