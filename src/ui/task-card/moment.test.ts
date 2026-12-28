import { expect, test } from "vitest";
import { Temporal } from "../../shared/clock.ts";
import { describeExactMoment } from "./moment.ts";

// Scenario: ui/task-card / Время в поясе устройства
test.each([
  ["Время в поясе устройства", "2026-12-26T16:34:05Z", "Asia/Almaty", "2026-12-26 21:34"],
  ["Новый год уже наступил", "2026-12-31T22:30:00Z", "Asia/Almaty", "2027-01-01 03:30"],
  ["Секунды отброшены, а не округлены", "2026-12-26T16:34:59Z", "UTC", "2026-12-26 16:34"],
])("%s", (_case, moment, timeZone, shown) => {
  expect(describeExactMoment(Temporal.Instant.from(moment), timeZone)).toBe(shown);
});
