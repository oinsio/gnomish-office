import { useEffect, useState } from "react";
import { decideDaytime } from "../../scene/daytime.ts";
import type { Daytime } from "../../scene/scene-order.ts";
import type { Clock } from "../../shared/clock.ts";
import { PlaceState, useDevicePlace } from "../device-place.ts";
import type { Look } from "../look-settings/look-choice.ts";
import { DaytimeChoice } from "../preferences/preferences.ts";

/** Время суток должно смениться за минуту после границы, поэтому часы сверяются чаще. */
const checkEveryMs = 20_000;

/** Время суток в открытом цехе. */
export function useShownDaytime(look: Look, clock: Clock): Daytime {
  const [now, setNow] = useState(clock.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(clock.now()), checkEveryMs);
    return () => clearInterval(timer);
  }, [clock]);

  const fixed = look.daytime === DaytimeChoice.clock ? undefined : look.daytime;
  const located = useDevicePlace(look["use-location"] && !fixed);
  const place = located.state === PlaceState.known ? located.place : undefined;
  return decideDaytime({ now, timeZone: clock.timeZone(), place, fixed });
}
