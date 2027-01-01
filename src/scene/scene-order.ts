import type { ValueOf } from "../shared/named-values.ts";
import type { GnomeCrew } from "./catalog/gnome-crew.ts";
import type { Passports } from "./catalog/model-set.ts";
import type { FloorPlan } from "./plan/floor-plan.ts";

/** Состояния фабрики, при которых в цехе висит вывеска. */
export const signStatuses = ["draining", "stopping", "stopped", "unresponsive", "unknown"] as const;
export type SignStatus = (typeof signStatuses)[number];

/** Время суток в цехе. От него зависят пейзаж и свет из окон. */
export const Daytime = {
  morning: "morning",
  day: "day",
  evening: "evening",
  night: "night",
} as const;
export type Daytime = ValueOf<typeof Daytime>;

/** Какой тёмной или светлой выглядит сцена. */
export const SceneTheme = { light: "light", dark: "dark" } as const;
export type SceneTheme = ValueOf<typeof SceneTheme>;

/** Вид подписей участков: краской прямо на полу или на табличке. Его называет набор моделей. */
export const stationLabelStyles = ["painted", "plate"] as const;
export type StationLabelStyle = (typeof stationLabelStyles)[number];

/** Подпись участка: номер с точкой и название этапа. Как их расположить, решает вид подписи. */
export type StationLabel = { number: string; name: string };

/** Две строки вывески на языке интерфейса. */
export type SignTexts = { phrase: string; status: string };

/** Всё, что нужно знать, чтобы показать цех. Собирает заказ «Интерфейс». */
export type SceneOrder = {
  plan: FloorPlan;
  /** Подписи участков в порядке этапов. */
  stationLabels: readonly StationLabel[];
  stationLabelStyle: StationLabelStyle;
  passports: Passports;
  /** Модели гномов и черты их облика. Их нет, если у каждой роли одна модель. */
  gnomes: GnomeCrew | undefined;
  /** Окрасы котят, которые приходят в цех первыми. */
  coatOrder: readonly string[];
  theme: SceneTheme;
  /** Цвет акцента, например `#ff7a2f`. */
  accent: string;
  daytime: Daytime;
  /** Вывески нет, пока фабрика работает. */
  sign: SignTexts | undefined;
};
