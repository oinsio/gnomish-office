import type { Temporal } from "../../shared/clock.ts";

// Requirement: ui/task-card / Время в карточке
/** Время в карточке одинаково на всех языках: `2026-12-26 21:34`. */
export function describeExactMoment(moment: Temporal.Instant, timeZone: string): string {
  const time = moment.toZonedDateTimeISO(timeZone);
  const minute = time.toPlainTime().toString({ smallestUnit: "minute", roundingMode: "trunc" });
  return `${time.toPlainDate()} ${minute}`;
}
