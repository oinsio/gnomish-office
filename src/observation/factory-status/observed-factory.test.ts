import fc from "fast-check";
import { expect, test } from "vitest";
import { Temporal } from "../../shared/clock.ts";
import { reportStatus, type Snapshot } from "./observed-factory.ts";

const now = Temporal.Instant.from("2026-01-15T12:00:00Z");

function snapshot(changed: Partial<Snapshot> & { ageSeconds?: number } = {}): Snapshot {
  const { ageSeconds = 0, ...rest } = changed;
  return {
    recorded: "running",
    writtenAt: now.subtract({ seconds: ageSeconds }),
    intervalSeconds: 30,
    tasksInProgress: [],
    slotCount: 1,
    ...rest,
  };
}

const writtenAgo = (seconds: number) => now.subtract({ seconds }).toString();

// Scenario: observation/factory-status / Снимок перестал обновляться
test.each(["running", "draining", "stopping"] as const)(
  "Снимок перестал обновляться: «%s» ровно на границе и за ней",
  (recorded) => {
    const report = (ageSeconds: number) => reportStatus(snapshot({ recorded, ageSeconds }), now);
    expect(report(89)).toEqual({ status: recorded });
    expect(report(90)).toEqual({ status: recorded });
    expect(report(91)).toEqual({ status: "unresponsive", writtenAt: writtenAgo(91) });
  },
);

// Scenario: observation/factory-status / Промежуток назван в снимке
test.each([
  [360, { status: "running" }],
  [361, { status: "unresponsive", writtenAt: writtenAgo(361) }],
])("Промежуток назван в снимке: 120 секунд, возраст %i", (ageSeconds, report) => {
  expect(reportStatus(snapshot({ intervalSeconds: 120, ageSeconds }), now)).toEqual(report);
});

// Scenario: observation/factory-status / Время снимка в будущем
test.each([1, 86_400])("Время снимка в будущем: на %i секунд позже", (seconds) => {
  expect(reportStatus(snapshot({ ageSeconds: -seconds }), now)).toEqual({ status: "running" });
});

// Scenario: observation/factory-status / Фабрику остановили месяц назад
test("Фабрику остановили месяц назад: она остаётся остановленной в любом возрасте", () => {
  const tenYearsInSeconds = 315_360_000;
  fc.assert(
    fc.property(fc.integer({ min: 0, max: tenYearsInSeconds }), (ageSeconds) => {
      const report = reportStatus(snapshot({ recorded: "stopped", ageSeconds }), now);
      expect(report).toEqual({ status: "stopped", writtenAt: writtenAgo(ageSeconds) });
    }),
  );
});

// Scenario: observation/factory-status / Снимка нет
test("Снимка нет: причина остаётся такой, какой её назвало чтение", () => {
  const gap = { status: "unknown", reason: "noSnapshot" } as const;
  expect(reportStatus(gap, now)).toEqual(gap);
});
