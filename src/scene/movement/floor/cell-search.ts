import { cellIn, type FloorCells, placeOfCell } from "./floor-cells.ts";
import { createNearestFirst } from "./nearest-first.ts";

/** Неудачный поиск обошёл бы весь зал и задержал кадр, поэтому дальше этого числа клеток он не идёт. */
const mostCells = 40_000;

type Step = { cell: number; length: number };

const neighbours = [-1, 0, 1].flatMap((column) =>
  [-1, 0, 1]
    .filter((row) => row !== 0 || column !== 0)
    .map((row) => ({ column, row, length: Math.hypot(column, row) })),
);

/** Соседние клетки, в которые можно шагнуть. */
function findSteps(cells: FloorCells, isOpen: (cell: number) => boolean, cell: number): Step[] {
  const { column, row } = placeOfCell(cells, cell);
  const isOnFloor = (nextColumn: number, nextRow: number) =>
    nextColumn >= 0 && nextColumn < cells.columns && nextRow >= 0 && nextRow < cells.rows;
  const isPassable = (nextColumn: number, nextRow: number) =>
    isOnFloor(nextColumn, nextRow) &&
    isOpen(cellIn(cells, nextColumn, nextRow)) &&
    // Наискосок между двумя закрытыми клетками гном не протиснется.
    isOpen(cellIn(cells, nextColumn, row)) &&
    isOpen(cellIn(cells, column, nextRow));
  return neighbours
    .map((step) => ({ column: column + step.column, row: row + step.row, length: step.length }))
    .filter((next) => isPassable(next.column, next.row))
    .map((next) => ({ cell: cellIn(cells, next.column, next.row), length: next.length }));
}

/** Ищет по клеткам кратчайшую дорогу. Возвращает её клетки, кроме первой. */
export function searchCells(
  cells: FloorCells,
  isOpen: (cell: number) => boolean,
  { from, to }: { from: number; to: number },
): number[] | undefined {
  const lengths = new Map([[from, 0]]);
  const cameFrom = new Map<number, number>();
  const passed = new Set<number>();
  const waiting = createNearestFirst();
  const goal = placeOfCell(cells, to);

  /** Длина дороги, если бы на пути не было ни одной закрытой клетки. */
  function leastLeft(cell: number): number {
    const { column, row } = placeOfCell(cells, cell);
    const across = Math.abs(column - goal.column);
    const along = Math.abs(row - goal.row);
    return Math.max(across, along) + (Math.SQRT2 - 1) * Math.min(across, along);
  }

  function lookAround(cell: number) {
    passed.add(cell);
    for (const step of findSteps(cells, isOpen, cell)) {
      const length = (lengths.get(cell) ?? 0) + step.length;
      if (length >= (lengths.get(step.cell) ?? Number.POSITIVE_INFINITY)) continue;
      lengths.set(step.cell, length);
      cameFrom.set(step.cell, cell);
      waiting.add(step.cell, length + leastLeft(step.cell));
    }
  }

  let cell: number | undefined = from;
  while (cell !== undefined && cell !== to && passed.size < mostCells) {
    if (!passed.has(cell)) lookAround(cell);
    cell = waiting.take();
  }
  if (cell !== to) return undefined;
  const road: number[] = [];
  for (let back = to; back !== from; back = cameFrom.get(back) ?? from) road.unshift(back);
  return road;
}
