import type { Daytime, SceneTheme } from "../scene-order.ts";

/** Во сколько раз сделать ярче красный, зелёный и синий цвет модели. */
export type Tint = { red: number; green: number; blue: number };
/** Точка или направление: вправо, вверх и к ближней стене. */
type Direction = { x: number; y: number; z: number };

/** Цвет букв подписи и цвет того, на чём они написаны. */
export type StationLabelColors = { ink: string; paper: string };

/** Комната зависит от темы, а не от времени суток. */
export type RoomLook = {
  floorTint: Tint;
  wallTint: Tint;
  /** Цвет основания, на котором стоит зал. */
  base: string;
  /** Во сколько раз усилить свет солнца, воздуха и ламп. */
  sunlight: number;
  airlight: number;
  lamplight: number;
  stationLabel: StationLabelColors;
};

/** Небо, земля и свет за окнами зависят от времени суток, а не от темы. */
export type OutsideLook = {
  sky: { top: string; middle: string; horizon: string };
  hasStars: boolean;
  /** Светило стоит невысоко, иначе его не видно ни из окон, ни поверх стен. */
  luminary: { color: string; place: Direction };
  /** Цвета земли от дальнего к ближнему. */
  land: { mountains: string; hills: string; forest: string; meadow: string };
  sun: { color: string; intensity: number; from: Direction };
  air: { above: string; below: string; intensity: number };
  /** Сила ламп над зонами. */
  lamps: number;
};

const rooms: Record<SceneTheme, RoomLook> = {
  light: {
    floorTint: { red: 2.5, green: 2.15, blue: 1.75 },
    wallTint: { red: 1.75, green: 1.62, blue: 1.42 },
    base: "#b98f6a",
    sunlight: 1,
    airlight: 1,
    lamplight: 0.5,
    stationLabel: { ink: "#33211a", paper: "#fff1cf" },
  },
  dark: {
    floorTint: { red: 0.27, green: 0.31, blue: 0.46 },
    wallTint: { red: 0.27, green: 0.36, blue: 0.6 },
    base: "#4a3040",
    sunlight: 0.8,
    airlight: 0.65,
    lamplight: 1,
    stationLabel: { ink: "#ffe3b0", paper: "#2b2742" },
  },
};

const outsides: Record<Daytime, OutsideLook> = {
  morning: {
    sky: { top: "#4f8fd0", middle: "#a9cdea", horizon: "#ffd2a0" },
    hasStars: false,
    luminary: { color: "#ffe2a0", place: { x: -90, y: 34, z: -215 } },
    land: { mountains: "#8a90b4", hills: "#5c8c58", forest: "#3b7a50", meadow: "#6f9c56" },
    sun: { color: "#ffdcb0", intensity: 2.1, from: { x: -0.6, y: 1, z: 0.45 } },
    air: { above: "#fff0e0", below: "#6a5a78", intensity: 1.3 },
    lamps: 10,
  },
  day: {
    sky: { top: "#3f8fdc", middle: "#8cc7f2", horizon: "#d9efff" },
    hasStars: false,
    luminary: { color: "#fff6cf", place: { x: 25, y: 46, z: -225 } },
    land: { mountains: "#7d86a8", hills: "#4d7d4a", forest: "#2f6b45", meadow: "#5f8f4a" },
    sun: { color: "#fff0d8", intensity: 2.2, from: { x: 0.25, y: 1, z: 0.4 } },
    air: { above: "#fff1de", below: "#6a5a78", intensity: 1.45 },
    lamps: 8,
  },
  evening: {
    sky: { top: "#33406f", middle: "#b06a78", horizon: "#ff9a55" },
    hasStars: false,
    luminary: { color: "#ffb060", place: { x: 95, y: 30, z: -212 } },
    land: { mountains: "#6a5a80", hills: "#4d6448", forest: "#2c5040", meadow: "#5a7046" },
    sun: { color: "#ffb27c", intensity: 2, from: { x: 0.75, y: 0.9, z: 0.45 } },
    air: { above: "#ffd9c0", below: "#5a4a70", intensity: 1.25 },
    lamps: 16,
  },
  night: {
    sky: { top: "#070d22", middle: "#101b3d", horizon: "#24305c" },
    hasStars: true,
    luminary: { color: "#e8eeff", place: { x: -45, y: 44, z: -220 } },
    land: { mountains: "#2a3150", hills: "#1b3038", forest: "#12282c", meadow: "#1d3436" },
    sun: { color: "#a9b8ff", intensity: 1.6, from: { x: -0.3, y: 1, z: 0.4 } },
    air: { above: "#c4ccff", below: "#4a4468", intensity: 1.35 },
    lamps: 24,
  },
};

// Requirement: scene/daytime / Пейзаж за окнами
/** Оформление сцены: свет, цвета зала и пейзаж. Моделей и плана оно не знает. */
export const describeLook = (theme: SceneTheme, daytime: Daytime) => ({
  room: rooms[theme],
  outside: outsides[daytime],
});
export type SceneLook = ReturnType<typeof describeLook>;
