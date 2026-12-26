import { Temporal } from "../../shared/clock.ts";

/** Место на Земле в градусах. */
export type Place = { latitude: number; longitude: number };

/** Где солнце: его высота над горизонтом в градусах и куда оно движется. */
export type SunPosition = { altitude: number; isRising: boolean };

const fullTurn = 360;
const halfTurn = 180;
const hoursInDay = 24;

const toRadians = (degrees: number) => (degrees / halfTurn) * Math.PI;
const toDegrees = (radians: number) => (radians / Math.PI) * halfTurn;
const sin = (degrees: number) => Math.sin(toRadians(degrees));
const cos = (degrees: number) => Math.cos(toRadians(degrees));

/** Полдень 1 января 2000 года. От него астрономы считают дни в этих формулах. */
const countedFrom = Temporal.Instant.from("2000-01-01T12:00:00Z");

/** Угол, который растёт равномерно: его начало и прирост за день в градусах. */
type SteadyAngle = { start: number; perDay: number };
const meanAnomaly: SteadyAngle = { start: 357.529, perDay: 0.98560028 };
const meanLongitude: SteadyAngle = { start: 280.459, perDay: 0.98564736 };
/** Поворот Земли относительно звёзд на нулевом меридиане. */
const earthTurn: SteadyAngle = { start: 280.46061837, perDay: 360.98564736629 };

/** Поправка на то, что орбита Земли вытянута. */
const orbitStretch = { first: 1.915, second: 0.02 };
/** Наклон земной оси. За век он меняется на сотые доли градуса, здесь это неважно. */
const axisTilt = 23.439;

const angleOn = (day: number, { start, perDay }: SteadyAngle) => (start + perDay * day) % fullTurn;

/** Где солнце, по приближённым формулам Астрономического альманаха. Ошибка меньше десятой градуса. */
export function findSunPosition(
  now: Temporal.Instant,
  { latitude, longitude }: Place,
): SunPosition {
  const day = now.since(countedFrom).total("hours") / hoursInDay;
  const anomaly = angleOn(day, meanAnomaly);
  const sunLongitude =
    angleOn(day, meanLongitude) +
    orbitStretch.first * sin(anomaly) +
    orbitStretch.second * sin(2 * anomaly);
  const ascension = toDegrees(Math.atan2(cos(axisTilt) * sin(sunLongitude), cos(sunLongitude)));
  const declination = toDegrees(Math.asin(sin(axisTilt) * sin(sunLongitude)));
  /** Сколько Земля повернулась с тех пор, как солнце стояло здесь выше всего. */
  const hourAngle = angleOn(day, earthTurn) + longitude - ascension;
  const altitude = Math.asin(
    sin(latitude) * sin(declination) + cos(latitude) * cos(declination) * cos(hourAngle),
  );
  return { altitude: toDegrees(altitude), isRising: sin(hourAngle) < 0 };
}
