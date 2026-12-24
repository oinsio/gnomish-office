import { createStore, type StoreApi } from "zustand/vanilla";
import { type FactoryList, factoryListSchema } from "../../observation/contract.ts";
import { type Clock, systemClock, type Temporal } from "../../shared/clock.ts";
import { ApiAddress, StreamEvent } from "../office-address.ts";
import { Attempt, ConnectionStatus, firstLink, LinkEvent, nextLink } from "./link-transitions.ts";
import { createPageRefresh, type PageRefresh } from "./page-refresh.ts";

const silenceLimitMs = 5000;
const visibilityChange = "visibilitychange" satisfies keyof DocumentEventMap;
const visibleTab: DocumentVisibilityState = "visible";

export type LinkState = {
  status: ConnectionStatus;
  /** Последний понятный список и время, когда он пришёл. */
  received?: { list: FactoryList; receivedAt: Temporal.Instant };
  /** Приложение прислало список, которого страница не понимает, и обновить её не удалось. */
  isListUnclear: boolean;
};

type EventsSource = {
  addEventListener: (type: string, listener: (event: Event) => void) => void;
  close: () => void;
};

type LinkSurroundings = {
  openSource?: () => EventsSource;
  clock?: Clock;
  refresh?: PageRefresh;
};

// Requirement: app/connection / Страница старее приложения
/** Понятный список запоминается. Из-за непонятного страница обновляется, а если нельзя, говорит о нём. */
function readList(
  data: string,
  { clock, refresh }: { clock: Clock; refresh: PageRefresh },
): Partial<LinkState> {
  const { data: list } = factoryListSchema.safeParse(JSON.parse(data));
  if (!list) return { isListUnclear: !refresh.tryOnce() };
  refresh.allowAgain();
  return { received: { list, receivedAt: clock.now() }, isListUnclear: false };
}

// Requirement: app/connection / Восстановление связи
/**
 * Держит связь страницы с приложением. О потере связи говорит только тишина: зависшее приложение
 * подключения не закрывает, поэтому встроенного в браузер восстановления мало.
 */
export function openServerLink({
  openSource = () => new EventSource(ApiAddress.events),
  clock = systemClock,
  refresh = createPageRefresh(),
}: LinkSurroundings = {}): { store: StoreApi<LinkState>; close: () => void } {
  const store = createStore<LinkState>(() => ({ status: firstLink.status, isListUnclear: false }));
  let link = firstLink;
  let source: EventsSource;
  let lastHeardAt = clock.now();
  let silenceTimer: ReturnType<typeof setTimeout>;
  let pauseTimer: ReturnType<typeof setTimeout>;

  /** Переводит связь в следующее состояние и делает то, чего оно требует. */
  function happen(event: LinkEvent) {
    const before = link;
    link = nextLink(before, event);
    store.setState({ status: link.status });
    if (link.attempt === before.attempt) return;
    if (link.attempt === Attempt.paused) waitBeforeNextAttempt();
    else connect();
  }

  function waitBeforeNextAttempt() {
    source.close();
    pauseTimer = setTimeout(happen, link.pauseMs, LinkEvent.pauseEnded);
  }

  function connect() {
    clearTimeout(pauseTimer);
    // Новая попытка тоже может зависнуть, поэтому тишину для неё считаем с начала.
    if (link.status === ConnectionStatus.lost) waitForSilence();
    source = openSource();
    source.addEventListener(StreamEvent.alive, onHeard);
    source.addEventListener(StreamEvent.list, (event) => {
      store.setState(readList((event as MessageEvent<string>).data, { clock, refresh }));
      onHeard();
    });
    source.addEventListener("error", () => happen(LinkEvent.broken));
  }

  function waitForSilence() {
    clearTimeout(silenceTimer);
    silenceTimer = setTimeout(happen, silenceLimitMs, LinkEvent.silent);
  }

  function onHeard() {
    lastHeardAt = clock.now();
    happen(LinkEvent.heard);
    waitForSilence();
  }

  /** Браузер замедляет таймеры скрытой вкладки, поэтому при возврате к ней проверяем связь сами. */
  function onVisibilityChange() {
    const silenceMs = clock.now().since(lastHeardAt).total("milliseconds");
    if (document.visibilityState !== visibleTab || silenceMs < silenceLimitMs) return;
    happen(LinkEvent.silent);
    happen(LinkEvent.pauseEnded);
  }

  connect();
  waitForSilence();
  document.addEventListener(visibilityChange, onVisibilityChange);
  return {
    store,
    close: () => {
      source.close();
      clearTimeout(silenceTimer);
      clearTimeout(pauseTimer);
      document.removeEventListener(visibilityChange, onVisibilityChange);
    },
  };
}
