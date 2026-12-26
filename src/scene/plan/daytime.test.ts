import { describe, expect, test } from "vitest";
import { Temporal } from "../../shared/clock.ts";
import { daytimeBySun, decideDaytime } from "./daytime.ts";
import { findSunPosition } from "./sun.ts";

const moscow = { latitude: 55.75, longitude: 37.62 };
const murmansk = { latitude: 68.97, longitude: 33.08 };

const momentOf = (day: string, time: string, timeZone = "Europe/Moscow") => ({
  now: Temporal.PlainDateTime.from(`${day}T${time}`).toZonedDateTime(timeZone).toInstant(),
  timeZone,
});
const byClock = (time: string) => decideDaytime(momentOf("2026-12-21", time));

// Scenario: scene/daytime / Границы по часам
test.each([
  ["00:00", "night"],
  ["05:59", "night"],
  ["06:00", "morning"],
  ["10:59", "morning"],
  ["11:00", "day"],
  ["16:59", "day"],
  ["17:00", "evening"],
  ["21:59", "evening"],
  ["22:00", "night"],
  ["23:59", "night"],
])("Границы по часам: %s", (time, daytime) => {
  expect(byClock(time)).toBe(daytime);
});

// Scenario: scene/daytime / Солнце в средней полосе
test.each([
  ["2027-06-21", "04:30", "morning"],
  ["2027-06-21", "07:30", "day"],
  ["2027-06-21", "19:00", "day"],
  ["2027-06-21", "21:00", "evening"],
  ["2027-06-21", "23:30", "night"],
  ["2026-12-21", "07:30", "night"],
  ["2026-12-21", "09:00", "morning"],
  ["2026-12-21", "12:00", "day"],
  ["2026-12-21", "15:30", "evening"],
  ["2026-12-21", "18:30", "night"],
])("Солнце в средней полосе: %s, %s", (day, time, daytime) => {
  expect(decideDaytime({ ...momentOf(day, time), place: moscow })).toBe(daytime);
});

// Scenario: scene/daytime / Полярный день и полярная ночь
test.each([
  ["2027-06-21", "23:30", "evening"],
  ["2027-06-21", "01:30", "morning"],
  ["2027-06-21", "12:00", "day"],
  ["2026-12-21", "09:00", "night"],
  ["2026-12-21", "11:30", "morning"],
  ["2026-12-21", "13:00", "evening"],
])("Полярный день и полярная ночь: %s, %s", (day, time, daytime) => {
  expect(decideDaytime({ ...momentOf(day, time), place: murmansk })).toBe(daytime);
});

// Scenario: scene/daytime / Полярный день и полярная ночь
test.each([
  ["2026-06-21", "00:00", "day"],
  ["2026-06-21", "12:00", "day"],
  ["2026-12-21", "00:00", "night"],
  ["2026-12-21", "12:00", "night"],
])("На полюсе время суток весь день одно: %s, %s", (day, time, daytime) => {
  const place = { latitude: 90, longitude: 0 };
  expect(decideDaytime({ ...momentOf(day, time), place })).toBe(daytime);
});

// Scenario: scene/daytime / Солнце в средней полосе
test("Южное полушарие: летний полдень в Сиднее", () => {
  const sydney = { latitude: -33.87, longitude: 151.21 };
  const noon = momentOf("2026-12-21", "12:00", "Australia/Sydney");
  expect(decideDaytime({ ...noon, place: sydney })).toBe("day");
});

// Scenario: scene/daytime / Полярный день и полярная ночь
test.each([
  { latitude: 91, longitude: 0 },
  { latitude: -91, longitude: 0 },
  { latitude: Number.NaN, longitude: 37 },
  { latitude: 55, longitude: Number.NaN },
])("Негодное место: время суток по часам, случай %#", (place) => {
  expect(decideDaytime({ ...momentOf("2026-12-21", "07:30"), place })).toBe("morning");
});

// Scenario: scene/daytime / Время суток закреплено
test("Закреплённое время суток важнее часов и солнца", () => {
  const noon = momentOf("2026-12-21", "12:00");
  expect(decideDaytime({ ...noon, place: moscow, fixed: "night" })).toBe("night");
});

describe("Границы по высоте солнца", () => {
  // Scenario: scene/daytime / Солнце в средней полосе
  test.each([
    [-6.01, true, "night"],
    [-6, true, "morning"],
    [-6, false, "evening"],
    [6, true, "morning"],
    [6, false, "evening"],
    [6.01, false, "day"],
  ])("Высота %d градусов, солнце поднимается: %s", (altitude, isRising, daytime) => {
    expect(daytimeBySun({ altitude, isRising })).toBe(daytime);
  });

  /*
   * Высота в полдень солнцестояния равна 90° минус широта плюс или минус наклон земной оси. Наклон
   * 23,44° опубликован, поэтому для Москвы получается 57,69° и 10,81°. Полдень там около 12:31 и 12:28.
   */
  // Scenario: scene/daytime / Солнце в средней полосе
  test.each([
    ["2026-06-21", "12:31", 57.69],
    ["2026-12-21", "12:28", 10.81],
  ])("Высота солнца в полдень солнцестояния: %s", (day, time, published) => {
    const { altitude } = findSunPosition(momentOf(day, time).now, moscow);
    expect(Math.abs(altitude - published)).toBeLessThan(0.5);
  });

  /*
   * По уравнению времени солнце стоит в Гринвиче выше всего 11 февраля в 12:14:13, а 3 ноября
   * в 11:43:35. Минутой раньше оно ещё поднимается, минутой позже уже опускается.
   */
  // Scenario: scene/daytime / Солнце в средней полосе
  test.each([
    ["2026-02-11", "12:13", true],
    ["2026-02-11", "12:16", false],
    ["2026-11-03", "11:42", true],
    ["2026-11-03", "11:45", false],
  ])("Солнце в Гринвиче поднимается: %s, %s, %s", (day, time, isRising) => {
    const greenwich = { latitude: 51.48, longitude: 0 };
    expect(findSunPosition(momentOf(day, time, "UTC").now, greenwich).isRising).toBe(isRising);
  });
});
