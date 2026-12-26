import { z } from "zod";
import type { Hall } from "./workshop-plan.ts";

const pointSchema = z.object({ x: z.number(), y: z.number(), z: z.number() });
type Point = z.infer<typeof pointSchema>;

/** Вид на цех вместе с размерами зала, для которого он сохранён. */
export const cameraViewSchema = z.object({
  hall: z.object({ width: z.number(), depth: z.number() }),
  /** Где стоит камера. Она всегда над полом. */
  position: pointSchema.extend({ y: z.number().positive() }),
  /** Точка, на которую она смотрит. */
  target: pointSchema,
});
export type SavedView = z.infer<typeof cameraViewSchema>;

/** Откуда и куда человек смотрит на цех. */
export type CameraView = Pick<SavedView, "position" | "target">;

// Requirement: scene/camera / Вид после перестройки зала
/** Сохранённый вид, если он подходит к этому залу. */
export function applySavedView(saved: SavedView | undefined, hall: Hall): CameraView | undefined {
  if (saved?.hall.width !== hall.width || saved.hall.depth !== hall.depth) return undefined;
  return { position: saved.position, target: saved.target };
}

const within = (value: number, limit: number) => Math.min(limit, Math.max(-limit, value));

/** Держит точку, на которую смотрит камера, внутри стен. Камера сдвигается вместе с ней. */
export function keepInside({ position, target }: CameraView, hall: Hall): CameraView {
  const x = within(target.x, hall.width / 2);
  const z = within(target.z, hall.depth / 2);
  return {
    target: { ...target, x, z },
    position: { ...position, x: position.x + x - target.x, z: position.z + z - target.z },
  };
}

/** Угол зрения камеры по вертикали в градусах. */
export const lensAngle = 32;
const halfTurn = 180;
const wallHeight = 4;
/** Зал занимает чуть меньше кадра, чтобы его края не прятались за кнопками. */
const usedFrame = 0.92;

/** Направление от середины зала к камере в обзоре: сверху и спереди. */
const toCamera = { y: Math.SQRT1_2, z: Math.SQRT1_2 };

// Requirement: scene/camera / Обзор при первом входе
/** Вид, при котором весь зал помещается в кадр. `aspect` это ширина кадра, делённая на высоту. */
export function overviewOf({ width, depth }: Hall, aspect: number): CameraView {
  const halfHeight = Math.tan((lensAngle / 2 / halfTurn) * Math.PI) * usedFrame;
  const halfWidth = halfHeight * aspect;
  // Для каждого верхнего и нижнего угла зала считаем, с какого расстояния он попадёт в кадр.
  const distances = [depth / 2, -depth / 2].flatMap((z) =>
    [0, wallHeight].flatMap((y) => {
      const towardCamera = y * toCamera.y + z * toCamera.z;
      const upInFrame = Math.abs(y * toCamera.z - z * toCamera.y);
      return [towardCamera + width / 2 / halfWidth, towardCamera + upInFrame / halfHeight];
    }),
  );
  const distance = Math.max(...distances);
  return {
    target: { x: 0, y: 0, z: 0 },
    position: { x: 0, y: toCamera.y * distance, z: toCamera.z * distance },
  };
}

/** Насколько вид может отличаться от обзора из-за округления, в метрах. */
const roundingError = 0.05;

const isNear = (first: Point, second: Point) =>
  Math.hypot(first.x - second.x, first.y - second.y, first.z - second.z) < roundingError;

export function isOverview({ position, target }: CameraView, hall: Hall, aspect: number): boolean {
  const overview = overviewOf(hall, aspect);
  return isNear(position, overview.position) && isNear(target, overview.target);
}
