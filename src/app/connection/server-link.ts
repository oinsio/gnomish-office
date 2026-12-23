import { createStore, type StoreApi } from "zustand/vanilla";
import { type FactoryList, factoryListSchema } from "../../observation/contract.ts";

const silenceLimit = 5000;
const firstPause = 500;
const longestPause = 3000;

export type ConnectionStatus = "connecting" | "connected" | "lost";

export type LinkState = {
  status: ConnectionStatus;
  list?: FactoryList;
  /** Когда пришёл этот список. */
  receivedAt?: Date;
};

type EventsSource = {
  addEventListener: (type: string, listener: (event: Event) => void) => void;
  close: () => void;
};

// Requirement: app/connection / Восстановление связи
/**
 * Держит связь страницы с приложением. О потере связи говорит только тишина: зависшее приложение
 * подключения не закрывает, поэтому встроенного в браузер восстановления мало.
 */
export function openServerLink(
  openSource: () => EventsSource = () => new EventSource("/api/events"),
): { store: StoreApi<LinkState>; close: () => void } {
  const store = createStore<LinkState>(() => ({ status: "connecting" }));
  let source: EventsSource;
  let lastHeardAt = Date.now();
  let pause = firstPause;
  let silenceTimer: ReturnType<typeof setTimeout>;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;

  function waitForSilence() {
    clearTimeout(silenceTimer);
    silenceTimer = setTimeout(onSilence, silenceLimit);
  }

  function connect() {
    clearTimeout(retryTimer);
    retryTimer = undefined;
    // Новая попытка тоже может зависнуть, поэтому тишину для неё считаем с начала.
    if (store.getState().status === "lost") waitForSilence();
    source = openSource();
    source.addEventListener("alive", onHeard);
    source.addEventListener("list", (event) => {
      const list = factoryListSchema.parse(JSON.parse((event as MessageEvent<string>).data));
      store.setState({ list, receivedAt: new Date() });
      onHeard();
    });
    source.addEventListener("error", reconnectLater);
  }

  function reconnectLater() {
    source.close();
    retryTimer = setTimeout(connect, pause);
    pause = Math.min(pause * 2, longestPause);
  }

  function onHeard() {
    lastHeardAt = Date.now();
    pause = firstPause;
    store.setState({ status: "connected" });
    waitForSilence();
  }

  function onSilence() {
    store.setState({ status: "lost" });
    if (!retryTimer) reconnectLater();
  }

  /** Браузер замедляет таймеры скрытой вкладки, поэтому при возврате к ней проверяем связь сами. */
  function onVisibilityChange() {
    if (document.visibilityState !== "visible" || Date.now() - lastHeardAt < silenceLimit) return;
    store.setState({ status: "lost" });
    source.close();
    connect();
  }

  connect();
  waitForSilence();
  document.addEventListener("visibilitychange", onVisibilityChange);
  return {
    store,
    close: () => {
      source.close();
      clearTimeout(silenceTimer);
      clearTimeout(retryTimer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    },
  };
}
