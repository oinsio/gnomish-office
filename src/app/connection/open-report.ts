import type { StoreApi } from "zustand/vanilla";
import type { ConnectionState } from "./connection.ts";

/**
 * Сообщает приложению, что сейчас открыто на странице: фабрика, карточка задачи или окно этапа. Новое
 * подключение об этом ещё не знает, поэтому после него страница называет открытое снова.
 */
export function createOpenReport<Opened>(
  store: StoreApi<ConnectionState>,
  send: (connectionId: string, opened: Opened | undefined) => unknown,
) {
  let shown: Opened | undefined;
  let told: { connectionId: string; opened: Opened | undefined } | undefined;

  function report() {
    const { connectionId } = store.getState();
    if (!connectionId) return;
    if (told?.connectionId === connectionId && told.opened === shown) return;
    told = { connectionId, opened: shown };
    send(connectionId, shown);
  }

  store.subscribe(report);
  return (opened: Opened | undefined) => {
    shown = opened;
    report();
  };
}
