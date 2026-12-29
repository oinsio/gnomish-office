import { z } from "zod";
import { createStore, type StoreApi } from "zustand/vanilla";
import {
  type AwaitingTasks,
  awaitingTasksSchema,
  type FactoryDetails,
  type FactoryList,
  factoryDetailsSchema,
  factoryListSchema,
} from "../../observation/contract.ts";
import { type TaskDocuments, taskDocumentsSchema } from "../../observation/documents-contract.ts";
import { type StageLaws, stageLawsSchema } from "../../observation/law-contract.ts";
import { type Pipelines, pipelinesSchema } from "../../observation/pipeline-contract.ts";
import { type TaskLaws, taskLawsSchema } from "../../observation/task-law-contract.ts";
import { type Clock, systemClock, type Temporal } from "../../shared/clock.ts";
import { ApiAddress, StreamEvent } from "../office-address.ts";
import {
  ConnectionEvent,
  ConnectionStatus,
  firstConnection,
  nextConnection,
} from "./connection-transitions.ts";
import { createPageRefresh, type PageRefresh } from "./page-refresh.ts";

const connectedSchema = z.object({ connection: z.string() });
const silenceLimitMs = 5000;
const visibilityChange = "visibilitychange" satisfies keyof DocumentEventMap;
const visibleTab: DocumentVisibilityState = "visible";

const isTabVisible = () => document.visibilityState === visibleTab;

export type ConnectionState = {
  status: ConnectionStatus;
  /** Последний понятный список и время, когда он пришёл. */
  received?: { list: FactoryList; receivedAt: Temporal.Instant };
  details?: FactoryDetails;
  awaiting?: AwaitingTasks;
  pipelines?: Pipelines;
  documents?: TaskDocuments;
  laws?: StageLaws;
  taskLaws?: TaskLaws;
  /** Номер подключения. Новое подключение получает новый номер. */
  connectionId?: string;
  /** Приложение прислало сведения, которых страница не понимает, и обновить её не удалось. */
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
/** Принимает сообщения. Понятное запоминает, а из-за непонятного обновляет страницу. */
function createReceiver(store: StoreApi<ConnectionState>, refresh: PageRefresh) {
  const unclear = new Set<string>();

  return function receive<Message>(
    kind: string,
    schema: z.ZodType<Message>,
    remember: (message: Message) => Partial<ConnectionState>,
  ) {
    return (data: string) => {
      const { success, data: message } = schema.safeParse(JSON.parse(data));
      if (success) {
        refresh.allowAgain(kind);
        unclear.delete(kind);
      } else if (!refresh.tryOnce(kind)) {
        // Обновить страницу нельзя, поэтому она говорит, что не понимает приложение.
        unclear.add(kind);
      }
      const isListUnclear = unclear.size > 0;
      store.setState({ ...(success && remember(message)), isListUnclear });
    };
  };
}

/** Что страница делает с каждым видом сообщений. */
function createReceivers(
  store: StoreApi<ConnectionState>,
  clock: Clock,
  refresh: PageRefresh,
): [string, (data: string) => void][] {
  const receive = createReceiver(store, refresh);
  const { list, details, awaiting, pipelines, documents, laws, taskLaws, connected } = StreamEvent;
  return [
    [
      list,
      receive(list, factoryListSchema, (message) => ({
        received: { list: message, receivedAt: clock.now() },
      })),
    ],
    [details, receive(details, factoryDetailsSchema, (message) => ({ details: message }))],
    [awaiting, receive(awaiting, awaitingTasksSchema, (message) => ({ awaiting: message }))],
    [pipelines, receive(pipelines, pipelinesSchema, (message) => ({ pipelines: message }))],
    [documents, receive(documents, taskDocumentsSchema, (message) => ({ documents: message }))],
    [laws, receive(laws, stageLawsSchema, (message) => ({ laws: message }))],
    [taskLaws, receive(taskLaws, taskLawsSchema, (message) => ({ taskLaws: message }))],
    [
      connected,
      receive(connected, connectedSchema, ({ connection }) => ({ connectionId: connection })),
    ],
  ];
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
  const receivers = createReceivers(store, clock, refresh);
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
    for (const [kind, receive] of receivers) {
      source.addEventListener(kind, (event) => {
        receive((event as MessageEvent<string>).data);
        onHeard();
      });
    }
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
