import { expect, test, vi } from "vitest";
import { factory } from "../../../tests/fixtures/factory-lists.ts";
import { factoryDetails } from "../../../tests/fixtures/show-office.tsx";
import { createPages, type Page } from "./open-pages.ts";

const createPage = (changed: Partial<Page> = {}) => {
  const listener = { acceptList: vi.fn(), acceptDetails: vi.fn(), acceptAwaiting: vi.fn() };
  return { listener, openFactory: undefined, ...changed };
};

const bakery = factory("bakery");
const running = factoryDetails([{ factory: bakery }]);
const stopped = factoryDetails([
  { factory: bakery, report: { status: "stopped", writtenAt: "2026-01-15T12:00:00Z" } },
]);

// Scenario: observation/factory-status / Фабрику остановили при открытой странице
test("Фабрику остановили при открытой странице: прежнее состояние второй раз не приходит", () => {
  const pages = createPages();
  const page = createPage();
  pages.add(page);
  pages.details.publish(running);
  pages.details.publish(structuredClone(running));
  expect(page.listener.acceptDetails).toHaveBeenCalledTimes(1);
  pages.details.publish(stopped);
  expect(page.listener.acceptDetails).toHaveBeenLastCalledWith(stopped);
});

test("Закрыли последнюю страницу: новая не получает того, что могло устареть", () => {
  const pages = createPages();
  const [first, second, late] = [createPage(), createPage(), createPage()];
  pages.add(first);
  pages.details.publish(running);
  pages.awaiting.publish([]);
  pages.remove(first);
  expect(pages.hasNone()).toBe(true);
  pages.add(second);
  expect(second.listener.acceptDetails).not.toHaveBeenCalled();
  expect(second.listener.acceptAwaiting).not.toHaveBeenCalled();
  pages.details.publish(running);
  pages.add(createPage());
  pages.remove(second);
  pages.add(late);
  expect(late.listener.acceptDetails).toHaveBeenCalledWith(running);
});

// Scenario: observation/awaiting-tasks / Человек открыл другую фабрику
test("Человек открыл другую фабрику: она открыта, пока её показывает хотя бы одна страница", () => {
  const pages = createPages();
  const [first, second] = [
    createPage({ openFactory: bakery }),
    createPage({ openFactory: bakery }),
  ];
  pages.add(first);
  pages.add(second);
  pages.remove(first);
  expect(pages.isOpenSomewhere(bakery)).toBe(true);
  expect(pages.isOpenSomewhere(factory("weather"))).toBe(false);
  pages.remove(second);
  expect(pages.isOpenSomewhere(bakery)).toBe(false);
});
