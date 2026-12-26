import type { Temporal } from "../../shared/clock.ts";
import { Daytime } from "../scene-order.ts";
import { findSunPosition, type Place, type SunPosition } from "./sun.ts";

/** С какого часа начинается каждое время суток. До первого из них стоит ночь. */
const startHours = [
  { hour: 6, daytime: Daytime.morning },
  { hour: 11, daytime: Daytime.day },
  { hour: 17, daytime: Daytime.evening },
  { hour: 22, daytime: Daytime.night },
];

/** Граница гражданских сумерек и конец «золотого часа» в градусах над горизонтом. */
const twilight = 6;

const daytimeByClock = (hour: number): Daytime =>
  startHours.findLast((start) => hour >= start.hour)?.daytime ?? Daytime.night;

export function daytimeBySun({ altitude, isRising }: SunPosition): Daytime {
  if (altitude < -twilight) return Daytime.night;
  if (altitude > twilight) return Daytime.day;
  return isRising ? Daytime.morning : Daytime.evening;
}

const mostLatitude = 90;
const mostLongitude = 180;
const isOnEarth = ({ latitude, longitude }: Place) =>
  Math.abs(latitude) <= mostLatitude && Math.abs(longitude) <= mostLongitude;

type Circumstances = {
  now: Temporal.Instant;
  timeZone: string;
  /** Место устройства, если человек разрешил его учитывать и браузер его назвал. */
  place?: Place | undefined;
  /** Время суток, которое закрепил человек. */
  fixed?: Daytime | undefined;
};

// Requirement: scene/daytime / Время суток по выбору человека
// Requirement: scene/daytime / Время суток по часам устройства
// Requirement: scene/daytime / Время суток по высоте солнца
/** Какое время суток стоит в цехе. */
export function decideDaytime({ now, timeZone, place, fixed }: Circumstances): Daytime {
  if (fixed) return fixed;
  if (place && isOnEarth(place)) return daytimeBySun(findSunPosition(now, place));
  return daytimeByClock(now.toZonedDateTimeISO(timeZone).hour);
}
