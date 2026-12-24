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

/** Попытка подключиться: подключение открыто, или страница ждёт перед следующим. */
export const Attempt = { open: "open", paused: "paused" } as const;

export type Link = {
  status: ConnectionStatus;
  attempt: ValueOf<typeof Attempt>;
  /** Сколько ждать перед следующей попыткой. */
  pauseMs: number;
};

export const LinkEvent = {
  /** От приложения пришло любое сообщение. */
  heard: "heard",
  /** Подключение оборвалось. */
  broken: "broken",
  /** Слишком долго ничего не приходит. */
  silent: "silent",
  /** Пора подключаться снова. */
  pauseEnded: "pauseEnded",
} as const;
export type LinkEvent = ValueOf<typeof LinkEvent>;

export const firstLink: Link = {
  status: ConnectionStatus.connecting,
  attempt: Attempt.open,
  pauseMs: firstPauseMs,
};

const pause = (link: Link): Link => ({ ...link, attempt: Attempt.paused });

/** Все переходы связи. Потеряна ли она, решает только тишина, а обрыв лишь начинает паузу. */
const transitions: Record<LinkEvent, (link: Link) => Link> = {
  [LinkEvent.heard]: () => ({ ...firstLink, status: ConnectionStatus.connected }),
  [LinkEvent.broken]: pause,
  [LinkEvent.silent]: (link) => ({ ...pause(link), status: ConnectionStatus.lost }),
  [LinkEvent.pauseEnded]: (link) => ({
    ...link,
    attempt: Attempt.open,
    pauseMs: Math.min(link.pauseMs * 2, longestPauseMs),
  }),
};

export const nextLink = (link: Link, event: LinkEvent): Link => transitions[event](link);
