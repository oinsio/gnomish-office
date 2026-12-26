import type { Page } from "@playwright/test";
import { Temporal } from "../../src/shared/clock.ts";

type Refusal = { refusal: number };

/** Что браузер отвечает странице, когда она спрашивает место устройства. */
type PlaceAnswer = { latitude: number; longitude: number } | Refusal;

/** Что человек решил, когда браузер спросил его о месте. */
type Decision = { isAllowed: true } | Refusal;

/** Отказы по стандарту: человек запретил, место не определилось. */
export const PlaceRefusal = { denied: 1, unavailable: 2 };

const minuteMs = 60_000;

/** Место устройства. Пока человек не ответил браузеру, страница ждёт. */
async function createPlace(page: Page) {
  let decision = Promise.withResolvers<Decision>();
  let point: PlaceAnswer = { refusal: PlaceRefusal.unavailable };
  let questions = 0;

  /** Отвечает странице вместо браузера. Включается до открытия страницы, потому что потом поздно. */
  async function listen() {
    await page.exposeFunction("askDevicePlace", () => {
      questions += 1;
      // Где стоит устройство, сценарий мог сказать уже после того, как человек разрешил спросить.
      return decision.promise.then((made) => ("refusal" in made ? made : point));
    });
    await page.addInitScript(() => {
      const ask = (window as unknown as { askDevicePlace: () => Promise<PlaceAnswer> })
        .askDevicePlace;
      const getCurrentPosition = (
        onPlace: (place: unknown) => void,
        onRefusal?: (refusal: { code: number }) => void,
      ) =>
        void ask().then((given) => {
          if ("refusal" in given) onRefusal?.({ code: given.refusal });
          else onPlace({ coords: given });
        });
      Object.defineProperty(navigator, "geolocation", { value: { getCurrentPosition } });
    });
  }

  function standAt(latitude: number, longitude: number) {
    point = { latitude, longitude };
  }

  await listen();
  const refuse = (refusal: number) => decision.resolve({ refusal });

  return {
    standAt,
    allow: () => decision.resolve({ isAllowed: true }),
    refuse,
    /** Человек ещё не ответил браузеру. */
    forgetAnswer: () => {
      decision = Promise.withResolvers();
    },
    questions: () => questions,
    coordinates: () => ("latitude" in point ? [point.latitude, point.longitude] : []),
  };
}

/** Часы и часовой пояс, которые видит страница. Часы приложения они не меняют. */
function createDeviceClock(page: Page) {
  let timeZone = Temporal.Now.timeZoneId();

  async function setTimeZone(name: string) {
    timeZone = name;
    const session = await page.context().newCDPSession(page);
    await session.send("Emulation.setTimezoneOverride", { timezoneId: name });
  }

  const instantOf = (day: string, time: string) =>
    Temporal.PlainDateTime.from(`${day}T${time}`).toZonedDateTime(timeZone).epochMilliseconds;

  const today = () => Temporal.Now.plainDateISO(timeZone).toString();

  async function setTime(time: string, day = today()) {
    await page.clock.install({ time: instantOf(day, time) });
  }

  /** Проходит столько времени, чтобы часы устройства показали `time` того же дня. */
  async function waitUntil(time: string) {
    const now = await page.evaluate(() => Date.now());
    const day = Temporal.Instant.fromEpochMilliseconds(now)
      .toZonedDateTimeISO(timeZone)
      .toPlainDate()
      .toString();
    await page.clock.fastForward(Math.max(0, instantOf(day, time) - now));
  }

  return { setTimeZone, setTime, waitUntil, passMinute: () => page.clock.fastForward(minuteMs) };
}

/** Устройство человека: часы, место, режим, случай и видеокарта. Всё это задаётся до открытия страницы. */
export async function createDevice(page: Page) {
  /** Все случайные числа на странице становятся равны этому. */
  const fixChance = (value: number) =>
    page.addInitScript((given) => {
      Math.random = () => given;
    }, value);

  const setDarkMode = (isDark: boolean) =>
    page.emulateMedia({ colorScheme: isDark ? "dark" : "light" });

  const disableGraphics = () =>
    page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function getContext(
        this: HTMLCanvasElement,
        kind: string,
        ...rest: unknown[]
      ) {
        if (kind.startsWith("webgl")) return null;
        return Reflect.apply(original, this, [kind, ...rest]);
      } as typeof original;
    });

  return {
    ...createDeviceClock(page),
    place: await createPlace(page),
    fixChance,
    setDarkMode,
    disableGraphics,
  };
}

export type Device = Awaited<ReturnType<typeof createDevice>>;
