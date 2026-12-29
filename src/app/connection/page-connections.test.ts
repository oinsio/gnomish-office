import { expect, test } from "vitest";
import type { OpenPage } from "../../observation/observation.ts";
import { createPageConnections } from "./page-connections.ts";

const openPage = (): OpenPage => ({
  showFactory: () => undefined,
  showTask: () => undefined,
  showStage: () => undefined,
  showLawSwitch: () => undefined,
  close: () => undefined,
});

// Scenario: observation/awaiting-tasks / Человек открыл другую фабрику
test("Человек открыл другую фабрику: по номеру подключения находится именно его страница", () => {
  const connections = createPageConnections();
  const [first, second] = [openPage(), openPage()];
  const firstConnection = connections.add(first);
  const secondConnection = connections.add(second);
  expect(connections.find(firstConnection)).toBe(first);
  expect(connections.find(secondConnection)).toBe(second);
});

test("Страница закрылась: по её номеру подключения больше ничего не находится", () => {
  const connections = createPageConnections();
  const closed = connections.add(openPage());
  const page = openPage();
  const remaining = connections.add(page);
  connections.remove(closed);
  expect(connections.find(closed)).toBeUndefined();
  expect(connections.find(remaining)).toBe(page);
});
