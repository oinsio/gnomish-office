import { type Clock, Temporal } from "../../src/shared/clock.ts";

/** Идёт вместе с таймерами, которыми управляет тест. */
export const testClock: Clock = {
  now: () => Temporal.Instant.fromEpochMilliseconds(Date.now()),
  timeZone: () => "UTC",
};
