import { createStore, type StoreApi } from "zustand/vanilla";
import { type FactoryList, factoryListSchema } from "../../observation/contract.ts";
import { type Clock, systemClock, type Temporal } from "../../shared/clock.ts";
import { ApiAddress, StreamEvent } from "../office-address.ts";
import {
  ConnectionEvent,
  ConnectionStatus,
  firstConnection,
  nextConnection,
} from "./connection-transitions.ts";
import { createPageRefresh, type PageRefresh } from "./page-refresh.ts";

const silenceLimitMs = 5000;
const visibilityChange = "visibilitychange" satisfies keyof DocumentEventMap;
const visibleTab: DocumentVisibilityState = "visible";

const isTabVisible = () => document.visibilityState === visibleTab;

export type ConnectionState = {
  status: ConnectionStatus;
  /** Последний понятный список и время, когда он пришёл. */
  received?: { list: FactoryList; receivedAt: Temporal.Instant };
  /** Приложение прислало список, которого страница не понимает, и обновить её не удалось. */
  isListUnclear: boolean;
};

const firstState: ConnectionState = { status: firstConnection.status, isListUnclear: false };

type EventsSource = {
  addEventListener: (type: string, listener: (event: Event) => void) => void;
  close: () => void;
};

type ConnectionSurroundings = {
  openSource?: () => EventsSource;
  clock?: Clock;
  refresh?: PageRefresh;
};

// Requirement: app/connection / Страница старее приложения
/** Принимает списки. Понятный запоминает, а из-за непонятного обновляет страницу. */
function createListReceiver(store: StoreApi<ConnectionState>, clock: Clock, refresh: PageRefresh) {
  function remember(list: FactoryList) {
    refresh.allowAgain();
    store.setState({ received: { list, receivedAt: clock.now() }, isListUnclear: false });
  }

  /** Если обновить страницу нельзя, она говорит, что не понимает список. */
  function refreshOutdatedPage() {
    const isRefreshing = refresh.tryOnce();
    store.setState({ isListUnclear: !isRefreshing });
  }

  return (data: string) => {
    const { data: list } = factoryListSchema.safeParse(JSON.parse(data));
    if (list) remember(list);
    else refreshOutdatedPage();
  };
}

// Requirement: app/connection / Восстановление связи
/**
 * Держит связь страницы с приложением. О потере связи говорит только тишина: зависшее приложение
 * подключения не закрывает, поэтому встроенного в браузер восстановления мало.
 */
export function openConnection({
  openSource = () => new EventSource(ApiAddress.events),
  clock = systemClock,
  refresh = createPageRefresh(),
}: ConnectionSurroundings = {}): { store: StoreApi<ConnectionState>; close: () => void } {
  const store = createStore<ConnectionState>(() => firstState);
  const receiveList = createListReceiver(store, clock, refresh);
  let connection = firstConnection;
  let source: EventsSource;
  let lastHeardAt = clock.now();
  let silenceTimer: ReturnType<typeof setTimeout>;
  let pauseTimer: ReturnType<typeof setTimeout>;

  /** Переводит связь в следующее состояние и делает то, чего оно требует. */
  function happen(event: ConnectionEvent) {
    const previous = connection;
    connection = nextConnection(previous, event);
    store.setState({ status: connection.status });
    if (connection.isWaiting === previous.isWaiting) return;
    if (connection.isWaiting) waitBeforeNextAttempt();
    else connect();
  }

  function waitBeforeNextAttempt() {
    source.close();
    pauseTimer = setTimeout(() => happen(ConnectionEvent.pauseEnded), connection.pauseMs);
  }

  function connect() {
    clearTimeout(pauseTimer);
    // Новая попытка тоже может зависнуть, поэтому тишину для неё считаем с начала.
    if (connection.status === ConnectionStatus.lost) waitForSilence();
    source = openSource();
    source.addEventListener(StreamEvent.alive, onHeard);
    source.addEventListener(StreamEvent.list, (event) => {
      receiveList((event as MessageEvent<string>).data);
      onHeard();
    });
    source.addEventListener("error", () => happen(ConnectionEvent.broken));
  }

  function waitForSilence() {
    clearTimeout(silenceTimer);
    silenceTimer = setTimeout(() => happen(ConnectionEvent.silent), silenceLimitMs);
  }

  function onHeard() {
    lastHeardAt = clock.now();
    happen(ConnectionEvent.heard);
    waitForSilence();
  }

  function isSilentTooLong() {
    return clock.now().since(lastHeardAt).total("milliseconds") >= silenceLimitMs;
  }

  function reconnectNow() {
    happen(ConnectionEvent.silent);
    happen(ConnectionEvent.pauseEnded);
  }

  /** Браузер замедляет таймеры скрытой вкладки, поэтому при возврате к ней проверяем связь сами. */
  function onVisibilityChange() {
    if (isTabVisible() && isSilentTooLong()) reconnectNow();
  }

  function close() {
    source.close();
    clearTimeout(silenceTimer);
    clearTimeout(pauseTimer);
    document.removeEventListener(visibilityChange, onVisibilityChange);
  }

  connect();
  waitForSilence();
  document.addEventListener(visibilityChange, onVisibilityChange);
  return { store, close };
}
