import { expect, test, vi } from "vitest";
import { createStore } from "zustand/vanilla";
import { factory } from "../../../tests/fixtures/factory-lists.ts";
import type { ConnectionState } from "./connection.ts";
import { createOpenFactoryReport } from "./open-factory-report.ts";

function createReport() {
  const store = createStore<ConnectionState>(() => ({
    status: "connecting",
    isListUnclear: false,
  }));
  const send = vi.fn();
  return { store, send, show: createOpenFactoryReport(store, send) };
}

const bakery = factory("bakery");

test("Фабрику выбрали до подключения: о ней сказано, когда появился номер", () => {
  const { store, send, show } = createReport();
  show(bakery);
  expect(send).not.toHaveBeenCalled();
  store.setState({ connectionId: "first" });
  expect(send.mock.calls).toEqual([["first", bakery]]);
});

test("Связь восстановилась: новое подключение узнаёт о той же фабрике", () => {
  const { store, send, show } = createReport();
  store.setState({ connectionId: "first" });
  show(bakery);
  store.setState({ status: "lost" });
  store.setState({ connectionId: "second" });
  expect(send.mock.calls).toEqual([
    ["first", undefined],
    ["first", bakery],
    ["second", bakery],
  ]);
});
