import { clamp, step } from "../../build/geometry/numbers.ts";
import type { PictureLayout } from "./choices.ts";

const { cos, floor, sin, sqrt } = Math;

/** Цвет, где каждая доля идёт от 0 до 255. */
export type Tint = [red: number, green: number, blue: number];

/** Три краски одного глаза или стекла. */
export type Tints = [Tint, Tint, Tint];

/** Цвет из записи вроде `#a36c42`. */
const hexTint = (code: string): Tint =>
  [1, 3, 5].map((at) => Number.parseInt(code.slice(at, at + 2), 16)) as Tint;

export const tints = (...codes: [string, string, string]): Tints => codes.map(hexTint) as Tints;

/** Кладёт краску поверх прежней. `share` говорит, насколько она плотная. */
export function glaze(color: Tint, tint: Tint, share: number) {
  const dense = clamp(share);
  for (const axis of [0, 1, 2] as const) color[axis] += (tint[axis] - color[axis]) * dense;
}

/** Та же краска, разбавленная белой. */
export const paler = (tint: Tint, share: number): Tint =>
  tint.map((value) => value + (255 - value) * share) as Tint;

/** Овальное пятно: середина, половины сторон и на какой угол оно повёрнуто. */
export type Blot = { at: [x: number, y: number]; size: [x: number, y: number]; turn?: number };

/** Расстояние до середины пятна. На его краю оно равно единице. */
export function toBlot(u: number, v: number, { at, size, turn = 0 }: Blot): number {
  const x = u - at[0];
  const y = v - at[1];
  const c = cos(turn);
  const s = sin(turn);
  return sqrt(((x * c + y * s) / size[0]) ** 2 + ((y * c - x * s) / size[1]) ** 2);
}

/** Пятно с размытым краем: плотное до доли `core` от середины и прозрачное на краю. */
export const softBlot = (u: number, v: number, blot: Blot, core: number): number =>
  step(1, core, toBlot(u, v, blot));

/** Рисует квадратную картинку. Цвет точки спрашивают по её месту: доля слева направо и сверху вниз. */
export function drawCell(
  size: number,
  channels: 3 | 4,
  colorAt: (across: number, down: number) => number[],
): Uint8Array {
  const cell = new Uint8Array(size * size * channels);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      cell.set(colorAt((x + 0.5) / size, (y + 0.5) / size), (y * size + x) * channels);
    }
  }
  return cell;
}

/** Общая картинка из нескольких рисунков. */
export type CellSheet = { color: Uint8Array; width: number; height: number };

/** Складывает рисунки на одну картинку. `size` это сторона рисунка. */
export function layOut(
  { cols, rows, cells }: PictureLayout,
  size: number,
  channels: 3 | 4,
  draw: (name: string) => Uint8Array,
): CellSheet {
  const color = new Uint8Array(size * size * cols * rows * channels);
  const rowLength = size * channels;
  cells.forEach((name, index) => {
    const cell = draw(name);
    const left = (index % cols) * size;
    const top = floor(index / cols) * size;
    for (let y = 0; y < size; y++) {
      const row = cell.subarray(y * rowLength, (y + 1) * rowLength);
      color.set(row, ((top + y) * size * cols + left) * channels);
    }
  });
  return { color, width: size * cols, height: size * rows };
}

/** Берёт запись по имени рисунка. */
export function named<Value>(values: Record<string, Value>, name: string): Value {
  const value = values[name];
  if (value === undefined) throw new Error(`для рисунка «${name}» нет красок`);
  return value;
}
