import type { Vector } from "../../build/model-description.ts";

// Кадр движения. Мерки даны в единицах лепки: X идёт влево от гнома, Y вверх, Z вперёд.

/** Наклон вперёд, поворот влево и крен вправо в градусах. */
export type Turn = Vector;

type ArmBase = {
  /** Кость, вместе с которой движется рука. Без неё точки заданы в мире. */
  on?: "hips" | "spine" | "chest" | "hold";
  /** Куда смотрит локоть. */
  elbow?: Vector;
};

/** Раскрытая ладонь или кулак: известно, где запястье, куда смотрят пальцы и тыльная сторона. */
export type PalmArm = ArmBase & { wrist: Vector; fingers: Vector; back: Vector };
/** То же, но вместо тыльной стороны известно, куда смотрит большой палец. */
export type ThumbArm = ArmBase & { wrist: Vector; fingers: Vector; thumb: Vector };
/** Кулак на рукояти: известно, где рукоять и куда она смотрит. */
export type GripArm = ArmBase & { grip: Vector; thumb: Vector };
/**
 * Предмет лежит в ладони на своей кости: известно, где эта кость, куда смотрит рабочий конец и с какой
 * стороны большой палец.
 */
export type HeldArm = ArmBase & {
  held: "pen" | "driver";
  grip: Vector;
  point: Vector;
  thumb: Vector;
};
export type Arm = PalmArm | ThumbArm | GripArm | HeldArm;

/** Где стоит стопа, как она повёрнута и куда смотрит колено. */
export type Foot = { place: Vector; rotation: Turn; knee?: Vector };
export type Feet = { l: Foot; r: Foot };

export type Shot = {
  /** На какую долю корпус, руки и ноги стоят так, как у гнома, который просто стоит. */
  stand?: { body?: number; arms?: number; feet?: number };
  /** На сколько таз сдвинут. */
  hips?: Vector;
  body: Turn;
  head: Turn;
  /** Предмет, который держат двумя руками. */
  hold?: { place: Vector; rotation?: Turn };
  left: Arm;
  right: Arm;
  /** Без этого поля таз и ноги движутся, как в исходном движении. */
  feet?: Feet;
};

/** Описание движения: `shot` говорит, как гном стоит в этот момент. */
export type Script = {
  name: string;
  seconds: number;
  shot: (share: number) => Shot;
  /** Исходное движение, из которого берутся ноги и таз. */
  base?: string;
  /** Разовое движение не начинается заново само. */
  isOnce?: boolean;
};
