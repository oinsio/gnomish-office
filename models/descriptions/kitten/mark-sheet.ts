import type { Picture } from "../../build/model-description.ts";

const marks = 12;
/** Приметы лежат в три ряда по четыре. */
const columns = 4;
const rows = marks / columns;

/**
 * Складывает двенадцать примет окраса рядом на одну серую картинку. Отдельными каналами цвета сжатие
 * бы их размыло. Каждая примета вдвое меньше исходной картинки.
 */
export function drawMarkSheet(maps: Uint8Array[], size: number): Picture {
  const half = size / 2;
  const width = half * columns;
  const height = half * rows;
  const color = new Uint8Array(width * height * 3);
  /** Средняя примета в квадрате из четырёх точек. */
  function average(mark: number, x: number, y: number): number {
    const map = maps[Math.floor(mark / 3)] as Uint8Array;
    const corner = y * 2 * size + x * 2;
    const four = [corner, corner + 1, corner + size, corner + size + 1];
    return four.reduce((sum, at) => sum + (map[at * 3 + (mark % 3)] as number), 0) / four.length;
  }
  for (let mark = 0; mark < marks; mark++) {
    const left = (mark % columns) * half;
    const top = Math.floor(mark / columns) * half;
    for (let y = 0; y < half; y++) {
      for (let x = 0; x < half; x++) {
        const at = ((top + y) * width + left + x) * 3;
        color.fill(average(mark, x, y), at, at + 3);
      }
    }
  }
  return { color, width, height, channels: 3, quality: 0.92 };
}
