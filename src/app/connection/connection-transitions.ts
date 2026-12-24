import type { ValueOf } from "../../shared/named-values.ts";

const firstPauseMs = 500;
const longestPauseMs = 3000;

/** Что видит человек. */
export const ConnectionStatus = {
  connecting: "connecting",
  connected: "connected",
  lost: "lost",
} as const;
export type ConnectionStatus = ValueOf<typeof ConnectionStatus>;

export type Connection = {
  status: ConnectionStatus;
  /** Подключение закрыто, и страница ждёт, прежде чем открыть новое. */
  isWaiting: boolean;
  /** Сколько ждать перед следующей попыткой. */
  pauseMs: number;
};

export const ConnectionEvent = {
  /** От приложения пришло любое сообщение. */
  heard: "heard",
  /** Подключение оборвалось. */
  broken: "broken",
  /** Слишком долго ничего не приходит. */
  silent: "silent",
  /** Пора подключаться снова. */
  pauseEnded: "pauseEnded",
} as const;
export type ConnectionEvent = ValueOf<typeof ConnectionEvent>;

export const firstConnection: Connection = {
  status: ConnectionStatus.connecting,
  isWaiting: false,
  pauseMs: firstPauseMs,
};

const startWaiting = (connection: Connection): Connection => ({ ...connection, isWaiting: true });

/** Все переходы связи. Потеряна ли она, решает только тишина, а обрыв лишь начинает паузу. */
const transitions: Record<ConnectionEvent, (connection: Connection) => Connection> = {
  [ConnectionEvent.heard]: () => ({ ...firstConnection, status: ConnectionStatus.connected }),
  [ConnectionEvent.broken]: startWaiting,
  [ConnectionEvent.silent]: (connection) => ({
    ...startWaiting(connection),
    status: ConnectionStatus.lost,
  }),
  [ConnectionEvent.pauseEnded]: (connection) => ({
    ...connection,
    isWaiting: false,
    pauseMs: Math.min(connection.pauseMs * 2, longestPauseMs),
  }),
};

export const nextConnection = (connection: Connection, event: ConnectionEvent): Connection =>
  transitions[event](connection);
