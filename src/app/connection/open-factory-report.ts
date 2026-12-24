import type { StoreApi } from "zustand/vanilla";
import type { Factory } from "../../observation/contract.ts";
import type { ConnectionState } from "./connection.ts";

type Send = (connectionId: string, factory: Factory | undefined) => unknown;

/**
 * Сообщает приложению, какая фабрика открыта на странице. Новое подключение о ней ещё не знает,
 * поэтому после него страница называет фабрику снова.
 */
export function createOpenFactoryReport(store: StoreApi<ConnectionState>, send: Send) {
  let shown: Factory | undefined;
  let told: { connectionId: string; factory: Factory | undefined } | undefined;

  function report() {
    const { connectionId } = store.getState();
    if (!connectionId) return;
    if (told?.connectionId === connectionId && told.factory === shown) return;
    told = { connectionId, factory: shown };
    send(connectionId, shown);
  }

  store.subscribe(report);
  return (factory: Factory | undefined) => {
    shown = factory;
    report();
  };
}
