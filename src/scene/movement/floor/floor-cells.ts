import type { Area, FloorPlan, Point } from "../../plan/floor-plan.ts";

/** Сторона клетки пола в метрах. */
const cellSize = 0.2;
/** Столько метров от середины гнома до предмета, если гном к нему не прижимается. */
export const bodyRadius = 0.35;
/** Насколько за местом входа кончается пол снаружи. */
const outside = 1;

/** То, что нужно знать о плане, чтобы ходить по залу. */
export type WalkedPlan = Pick<FloorPlan, "hall" | "door" | "occupied">;

export type FloorCells = {
  columns: number;
  rows: number;
  left: number;
  far: number;
  /** Сколько метров от середины клетки до предмета. Если предметов ближе `bodyRadius` нет, бесконечность. */
  clearance: Float32Array;
};

const distanceTo = ({ x, z, width, depth }: Area, point: Point) =>
  Math.hypot(
    Math.max(Math.abs(point.x - x) - width / 2, 0),
    Math.max(Math.abs(point.z - z) - depth / 2, 0),
  );

/** Клетки пронумерованы рядами от дальнего левого угла. */
export const cellIn = ({ columns }: FloorCells, column: number, row: number) =>
  row * columns + column;
export const placeOfCell = ({ columns }: FloorCells, cell: number) => ({
  column: cell % columns,
  row: Math.floor(cell / columns),
});

export function centerOf(cells: FloorCells, cell: number): Point {
  const { column, row } = placeOfCell(cells, cell);
  return {
    x: cells.left + (column + 1 / 2) * cellSize,
    z: cells.far + (row + 1 / 2) * cellSize,
  };
}

const within = (index: number, count: number) => Math.min(Math.max(index, 0), count - 1);
const columnOf = ({ left, columns }: FloorCells, x: number) =>
  within(Math.floor((x - left) / cellSize), columns);
const rowOf = ({ far, rows }: FloorCells, z: number) =>
  within(Math.floor((z - far) / cellSize), rows);

/** Клетка, в которой лежит точка. */
export const cellAt = (cells: FloorCells, { x, z }: Point) =>
  cellIn(cells, columnOf(cells, x), rowOf(cells, z));

/** Клетки, середина которых ближе `reach` метров к прямоугольнику. */
export function cellsNear(cells: FloorCells, area: Area, reach: number): number[] {
  const { x, z, width, depth } = area;
  const lastColumn = columnOf(cells, x + width / 2 + reach);
  const lastRow = rowOf(cells, z + depth / 2 + reach);
  const near: number[] = [];
  for (let row = rowOf(cells, z - depth / 2 - reach); row <= lastRow; row += 1) {
    for (let column = columnOf(cells, x - width / 2 - reach); column <= lastColumn; column += 1) {
      const cell = cellIn(cells, column, row);
      if (distanceTo(area, centerOf(cells, cell)) < reach) near.push(cell);
    }
  }
  return near;
}

/** Делит на клетки пол зала и немного пола за дверью. */
export function divideFloor({ hall, door, occupied }: WalkedPlan): FloorCells {
  const left = door.entry.x - outside;
  const far = -hall.depth / 2;
  const columns = Math.ceil((hall.width / 2 - left) / cellSize);
  const rows = Math.ceil(hall.depth / cellSize);
  const clearance = new Float32Array(columns * rows).fill(Number.POSITIVE_INFINITY);
  const cells: FloorCells = { columns, rows, left, far, clearance };
  for (const area of occupied) {
    for (const cell of cellsNear(cells, area, bodyRadius)) {
      const distance = distanceTo(area, centerOf(cells, cell));
      clearance[cell] = Math.min(clearance[cell] ?? 0, distance);
    }
  }
  return cells;
}
