import { useEffect, useState } from "react";
import type { Place } from "../scene/daytime.ts";
import type { ValueOf } from "../shared/named-values.ts";

/** Что известно о месте устройства. */
export const PlaceState = {
  /** Человек не разрешил учитывать место. */
  unused: "unused",
  asking: "asking",
  known: "known",
  unknown: "unknown",
} as const;
export type PlaceState = ValueOf<typeof PlaceState>;

export type DevicePlace =
  | { state: Exclude<PlaceState, typeof PlaceState.known> }
  | { state: typeof PlaceState.known; place: Place };

/** Сколько ждать ответа. Браузер молчит, пока человек не ответит на его вопрос. */
const patienceMs = 10_000;

const geolocationName = "geolocation" satisfies keyof Navigator;

/** Спрашивает браузер один раз. Возвращает отмену, после которой ответ никому не нужен. */
function askBrowser(answer: (place: DevicePlace) => void): () => void {
  let isWaiting = true;
  function finish(place: DevicePlace) {
    if (isWaiting) answer(place);
    stop();
  }
  const refuse = () => finish({ state: PlaceState.unknown });
  const timer = setTimeout(refuse, patienceMs);
  function stop() {
    isWaiting = false;
    clearTimeout(timer);
  }
  // На незащищённом адресе браузер о месте не говорит.
  if (!(geolocationName in navigator)) refuse();
  else {
    navigator.geolocation.getCurrentPosition(({ coords: { latitude, longitude } }) => {
      finish({ state: PlaceState.known, place: { latitude, longitude } });
    }, refuse);
  }
  return stop;
}

// Requirement: scene/daytime / Место остаётся в браузере
// Requirement: scene/daytime / Место узнать не удалось
/** Место устройства. Страница спрашивает его при каждом открытии и нигде не хранит. */
export function useDevicePlace(isUsed: boolean): DevicePlace {
  const [place, setPlace] = useState<DevicePlace>({ state: PlaceState.asking });
  useEffect(() => {
    if (!isUsed) return;
    setPlace({ state: PlaceState.asking });
    return askBrowser(setPlace);
  }, [isUsed]);
  return isUsed ? place : { state: PlaceState.unused };
}
