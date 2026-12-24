import { createStore, type StoreApi } from "zustand/vanilla";
import { type FactoryList, factoryListSchema } from "../../observation/contract.ts";
import { type Clock, systemClock, type Temporal } from "../../shared/clock.ts";
import type { ValueOf } from "../../shared/named-values.ts";
import { ApiAddress, StreamEvent } from "../office-address.ts";

const silenceLimitMs = 5000;
const firstPauseMs = 500;
const longestPauseMs = 3000;
const visibleTab: DocumentVisibilityState = "visible";

export const ConnectionStatus = {
  connecting: "connecting",
  connected: "connected",
  lost: "lost",
} as const;
export type ConnectionStatus = ValueOf<typeof ConnectionStatus>;

export type LinkState = {
  status: ConnectionStatus;
  /** Последний список и время, когда он пришёл. */
  received?: { list: FactoryList; receivedAt: Temporal.Instant };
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
  openSource: () => EventsSource = () => new EventSource(ApiAddress.events),
  clock: Clock = systemClock,
): { store: StoreApi<LinkState>; close: () => void } {
  const store = createStore<LinkState>(() => ({ status: ConnectionStatus.connecting }));
  let source: EventsSource;
  let lastHeardAt = clock.now();
  let pause = firstPauseMs;
  let silenceTimer: ReturnType<typeof setTimeout>;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;

  function waitForSilence() {
    clearTimeout(silenceTimer);
    silenceTimer = setTimeout(onSilence, silenceLimitMs);
  }

  function connect() {
    clearTimeout(retryTimer);
    retryTimer = undefined;
    // Новая попытка тоже может зависнуть, поэтому тишину для неё считаем с начала.
    if (store.getState().status === ConnectionStatus.lost) waitForSilence();
    source = openSource();
    source.addEventListener(StreamEvent.alive, onHeard);
    source.addEventListener(StreamEvent.list, (event) => {
      const list = factoryListSchema.parse(JSON.parse((event as MessageEvent<string>).data));
      store.setState({ received: { list, receivedAt: clock.now() } });
      onHeard();
    });
    source.addEventListener("error", reconnectLater);
  }

  function reconnectLater() {
    source.close();
    retryTimer = setTimeout(connect, pause);
    pause = Math.min(pause * 2, longestPauseMs);
  }

  function onHeard() {
    lastHeardAt = clock.now();
    pause = firstPauseMs;
    store.setState({ status: ConnectionStatus.connected });
    waitForSilence();
  }

  function onSilence() {
    store.setState({ status: ConnectionStatus.lost });
    if (!retryTimer) reconnectLater();
  }

  /** Браузер замедляет таймеры скрытой вкладки, поэтому при возврате к ней проверяем связь сами. */
  function onVisibilityChange() {
    const silenceMs = clock.now().since(lastHeardAt).total("milliseconds");
    if (document.visibilityState !== visibleTab || silenceMs < silenceLimitMs) return;
    store.setState({ status: ConnectionStatus.lost });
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
