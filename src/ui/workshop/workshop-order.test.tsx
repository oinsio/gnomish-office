// @vitest-environment jsdom
import { act, cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { annaHome, factory, factoryList } from "../../../tests/fixtures/factory-lists.ts";
import { createFakeScene } from "../../../tests/fixtures/fake-scene.ts";
import {
  factoryDetails,
  knownPipeline,
  pipelinesOf,
  showOffice,
} from "../../../tests/fixtures/show-office.tsx";
import { factoryKey } from "../../observation/contract.ts";
import { Temporal } from "../../shared/clock.ts";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  history.replaceState(null, "", "/");
});

const bakery = factory("bakery");
const save = (name: string, value: unknown) =>
  localStorage.setItem(`gnomish-office.${name}`, JSON.stringify(value));
const saved = (name: string) =>
  JSON.parse(localStorage.getItem(`gnomish-office.${name}`) ?? "null");
const facts = () => screen.getAllByRole("listitem").map(({ textContent }) => textContent);
const phrase = () => document.querySelector(".sign-phrase")?.textContent;

/** На устройстве 21 декабря, по московскому времени. */
function clockAt(time: string) {
  const shown = { time };
  return {
    shown,
    clock: {
      now: () =>
        Temporal.PlainDateTime.from(`2026-12-21T${shown.time}`)
          .toZonedDateTime("Europe/Moscow")
          .toInstant(),
      timeZone: () => "Europe/Moscow",
    },
  };
}

type Shown = Parameters<typeof showOffice>[0];

/** Открывает цех фабрики bakery, если тест не назвал другого. */
async function openWorkshop(shown: Shown = {}, workLimit = 10) {
  const query = new URLSearchParams({ home: annaHome, project: "bakery", instance: "default" });
  history.replaceState(null, "", `/workshop?${query}`);
  const scene = createFakeScene();
  const pipelineOf = (names: string[], limit = workLimit) =>
    pipelinesOf([bakery, knownPipeline(names, limit)]);
  const page = showOffice({
    list: factoryList([bakery]),
    pipelines: pipelineOf(["specify", "deliver"]),
    scene: scene.access,
    ...shown,
  });
  await act(async () => undefined);
  return { ...page, scene, pipelineOf };
}

describe("Вывеска", () => {
  const stopped = { status: "stopped", writtenAt: "2026-01-15T09:00:00Z" } as const;
  const withStatus = (report: NonNullable<Parameters<typeof factoryDetails>[0][0]["report"]>) => ({
    details: factoryDetails([{ report }]),
  });

  // Scenario: scene/status-sign / Другая фраза того же состояния
  test("Человек вышел и вошёл снова: фраза выбрана заново", async () => {
    const numbers = [0, 0.3];
    const chance = vi.fn(() => numbers.shift() ?? 0.99);
    const { user } = await openWorkshop({ ...withStatus(stopped), chance });
    expect(phrase()).toBe("Котята спят, гномы ушли домой");
    await user.click(screen.getByRole("button", { name: "Выйти из цеха" }));
    await user.click(screen.getByRole("button", { name: "Войти в цех" }));
    expect(phrase()).toBe("Смена окончена. Горн остыл");
  });

  // Scenario: scene/status-sign / Пришло то же состояние
  test("Пришло то же состояние: случай больше не спрашивают", async () => {
    const numbers = [0.99];
    const chance = vi.fn(() => numbers.shift() ?? 0.5);
    const { update } = await openWorkshop({ ...withStatus(stopped), chance });
    const asked = chance.mock.calls.length;
    update(withStatus({ ...stopped, writtenAt: "2026-01-15T09:04:00Z" }));
    expect(chance).toHaveBeenCalledTimes(asked);
    update(withStatus({ status: "draining" }));
    expect(phrase()).toBe("Последние удары молотка");
  });

  // Scenario: scene/status-sign / Фабрика работает
  test("Состояние фабрики ещё не пришло: вывески нет", async () => {
    const { scene } = await openWorkshop({ details: undefined });
    expect(scene.orders.at(-1)?.sign).toBeUndefined();
  });
});

describe("Время суток", () => {
  // Scenario: scene/daytime / Время суток сменилось при открытом цехе
  test("Переход через полночь: по-прежнему ночь, сцена ничего не меняет", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { shown, clock } = clockAt("23:59");
    const { scene } = await openWorkshop({ clock });
    const before = scene.orders.length;
    shown.time = "00:00";
    act(() => void vi.advanceTimersByTime(60_000));
    expect(facts()).toContain("Время суток: ночь");
    expect(scene.orders).toHaveLength(before);
    shown.time = "06:00";
    act(() => void vi.advanceTimersByTime(60_000));
    expect(facts()).toContain("Время суток: утро");
    expect(scene.orders.at(-1)?.daytime).toBe("morning");
  });

  type Answer = (place: { coords: { latitude: number; longitude: number } }) => void;

  /**
   * Открывает цех в 07:30, а браузер называет Москву через столько времени. По часам это утро, а
   * солнце ещё далеко под горизонтом.
   */
  async function openAndLocateAfter(delayMs: number) {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const asked: Answer[] = [];
    vi.stubGlobal("navigator", {
      ...navigator,
      geolocation: { getCurrentPosition: (answer: Answer) => asked.push(answer) },
    });
    save("use-location", true);
    await openWorkshop({ clock: clockAt("07:30").clock });
    act(() => void vi.advanceTimersByTime(delayMs));
    act(() => asked.at(-1)?.({ coords: { latitude: 55.75, longitude: 37.62 } }));
  }

  // Scenario: scene/daytime / Места нет
  test("Браузер назвал место через 11 секунд: время суток по часам", async () => {
    await openAndLocateAfter(11_000);
    expect(facts()).toContain("Время суток: утро");
  });

  // Scenario: scene/daytime / Солнце в средней полосе
  test("Браузер назвал место через 9 секунд: время суток по солнцу", async () => {
    await openAndLocateAfter(9000);
    expect(facts()).toContain("Время суток: ночь");
  });

  // Scenario: scene/daytime / Места нет
  test("Страница открыта по незащищённому адресу: время суток по часам", async () => {
    save("use-location", true);
    expect("geolocation" in navigator).toBe(false);
    await openWorkshop({ clock: clockAt("07:30").clock });
    expect(facts()).toContain("Время суток: утро");
  });
});

// Scenario: ui/look-settings / Первым приходит котёнок из очереди
test("Сцена получает очередь окрасов выбранного набора", async () => {
  save("model-set", "blocks");
  save("coat-orders", { blocks: ["black"], gnomes: ["usual"] });
  const { scene } = await openWorkshop();
  expect(scene.orders.at(-1)?.coatOrder).toEqual(["black"]);
});

describe("Вид на цех", () => {
  const view = { position: { x: 3, y: 9, z: 12 }, target: { x: 1, y: 0, z: 2 } };
  const key = factoryKey(bakery);
  const isOverview = () =>
    screen.getByRole("button", { name: "Обзор" }).getAttribute("aria-pressed");
  const hallOf = ({ scene }: Awaited<ReturnType<typeof openWorkshop>>) =>
    scene.orders.at(-1)?.plan.hall;

  // Scenario: scene/camera / Вид после выхода и входа
  test("Вид хранится вместе с размерами зала, а обзор не хранится", async () => {
    const page = await openWorkshop();
    expect(isOverview()).toBe("true");
    act(() => page.scene.move(view));
    expect(isOverview()).toBe("false");
    expect(saved("camera-views")).toEqual({ [key]: { hall: hallOf(page), ...view } });
    await page.user.click(screen.getByRole("button", { name: "Обзор" }));
    expect(isOverview()).toBe("true");
    expect(saved("camera-views")).toEqual({});
  });

  // Scenario: scene/camera / Зал стал больше
  test("Человек вошёл после того, как конвейер изменился при закрытой странице: обзор", async () => {
    const small = await openWorkshop();
    act(() => small.scene.move(view));
    cleanup();
    const names = Array.from({ length: 8 }, (_, index) => `stage-${index}`);
    const { scene } = await openWorkshop({
      pipelines: pipelinesOf([bakery, knownPipeline(names)]),
    });
    expect(scene.views).toEqual([undefined]);
    cleanup();
    const again = await openWorkshop();
    expect(again.scene.views).toEqual([view]);
  });

  // Scenario: scene/camera / Сохранённый вид испорчен
  test("Испорчен вид одной фабрики: вид другой фабрики остаётся в хранилище", async () => {
    save("camera-views", { [key]: { hall: "?" }, other: { hall: "!" } });
    const { scene } = await openWorkshop();
    expect(scene.views).toEqual([undefined]);
    act(() => scene.move(view));
    expect(Object.keys(saved("camera-views"))).toEqual(expect.arrayContaining(["other", key]));
  });

  // Scenario: scene/camera / Сохранённый вид испорчен
  test("Хранилище браузера недоступно для записи: цех работает", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    const { scene } = await openWorkshop();
    act(() => scene.move(view));
    expect(isOverview()).toBe("false");
  });
});
