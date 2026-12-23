import { Temporal } from "temporal-polyfill";

export { Temporal };

/** Часы. Код получает их снаружи, поэтому тест сам задаёт время. */
export type Clock = {
  now: () => Temporal.Instant;
  /** Часовой пояс устройства, например `Europe/Moscow`. */
  timeZone: () => string;
};

export const systemClock: Clock = {
  now: () => Temporal.Now.instant(),
  timeZone: () => Temporal.Now.timeZoneId(),
};
