import type { Shape, Surface, Vector } from "../model-description.ts";
import { facingOf } from "./frame.ts";

/** Сторона блока ячеек. Блок, который далеко от поверхности, подробно не считаем. */
const blockSide = 6;
/** От середины блока до его угла чуть меньше такой доли стороны. */
const cornerReach = 0.9;
/** Запас для форм, которые называют не точное расстояние, а близкое к нему. */
const spareReach = 1.35;
/** Значение, которое заведомо снаружи. */
const farAway = 9;
/** Концы двенадцати рёбер ячейки. Бит номера угла говорит, сдвинут ли он по оси. */
const cellEdges = [
  [0, 1],
  [2, 3],
  [4, 5],
  [6, 7],
  [0, 2],
  [1, 3],
  [4, 6],
  [5, 7],
  [0, 4],
  [1, 5],
  [2, 6],
  [3, 7],
] as const;
const noVertex = -1;

/** Решётка ячеек, которая накрывает тело: сколько узлов по осям и расстояние в каждом. */
type Grid = { from: Vector; step: number; counts: Vector; distances: Float32Array };

const indexIn = ([columns, rows]: Vector, i: number, j: number, k: number) =>
  i + columns * (j + rows * k);

/** Вызывает `visit` для каждого узла от `from` до `to`. Последняя ось меняется медленнее всех. */
function forEachNode(from: Vector, to: Vector, visit: (i: number, j: number, k: number) => void) {
  for (let k = from[2]; k < to[2]; k++) {
    for (let j = from[1]; j < to[1]; j++) {
      for (let i = from[0]; i < to[0]; i++) visit(i, j, k);
    }
  }
}

/** Считает расстояния. Пустые блоки пропускает, поэтому мелкий шаг стоит недорого. */
function measureGrid(shape: Shape, from: Vector, to: Vector, step: number): Grid {
  const counts = to.map((end, axis) => Math.ceil((end - (from[axis] as number)) / step) + 2);
  const size = counts as Vector;
  const distances = new Float32Array(size[0] * size[1] * size[2]).fill(farAway);
  const valueAt = (i: number, j: number, k: number) =>
    shape(from[0] + i * step, from[1] + j * step, from[2] + k * step);
  const nearSurface = blockSide * step * cornerReach * spareReach;

  function measureBlock(block: Vector) {
    const middle = valueAt(...(block.map((each) => each + blockSide / 2) as Vector));
    const isFar = Math.abs(middle) > nearSurface;
    const end = block.map((each, axis) => Math.min(size[axis] as number, each + blockSide));
    forEachNode(block, end as Vector, (i, j, k) => {
      distances[indexIn(size, i, j, k)] = isFar ? middle : valueAt(i, j, k);
    });
  }
  forEachNode([0, 0, 0], size.map((each) => Math.ceil(each / blockSide)) as Vector, (i, j, k) =>
    measureBlock([i * blockSide, j * blockSide, k * blockSide]),
  );
  return { from, step, counts: size, distances };
}

/** Где внутри ячейки проходит поверхность: среднее место, в котором она пересекает рёбра. */
function crossingOf(corners: number[]): Vector {
  const sum: Vector = [0, 0, 0];
  let count = 0;
  for (const [a, b] of cellEdges) {
    const [from, to] = [corners[a] as number, corners[b] as number];
    if (from < 0 === to < 0) continue;
    const share = from / (from - to);
    for (let axis = 0; axis < 3; axis++) {
      const [start, end] = [(a >> axis) & 1, (b >> axis) & 1];
      sum[axis] = (sum[axis] as number) + start + (end - start) * share;
    }
    count++;
  }
  return sum.map((each) => each / count) as Vector;
}

/** Придвигает вершину к поверхности. За один шаг она уходит не дальше половины ячейки. */
function settle(shape: Shape, start: Vector, step: number): Vector {
  let [x, y, z] = start;
  for (let attempt = 0; attempt < 3; attempt++) {
    const distance = shape(x, y, z);
    if (Math.abs(distance) < step * 0.01) break;
    const facing = facingOf(shape, [x, y, z], step * 0.2);
    const shift = Math.max(-step * 0.5, Math.min(step * 0.5, distance));
    x -= facing[0] * shift;
    y -= facing[1] * shift;
    z -= facing[2] * shift;
  }
  return [x, y, z];
}

/** Расстояния в восьми углах ячейки. Бит номера угла говорит, сдвинут ли он по оси. */
const cornersOf = ({ counts, distances }: Grid, i: number, j: number, k: number): number[] =>
  Array.from({ length: 8 }, (_, corner) => {
    const at = indexIn(counts, i + (corner & 1), j + ((corner >> 1) & 1), k + (corner >> 2));
    return distances[at] as number;
  });

/** Ставит по вершине в каждую ячейку, через которую проходит поверхность. */
function placeVertices(shape: Shape, grid: Grid) {
  const { from, step, counts, distances } = grid;
  const numbers = new Int32Array(distances.length).fill(noVertex);
  const points: number[] = [];
  const lastCells = counts.map((each) => each - 1) as Vector;
  forEachNode([0, 0, 0], lastCells, (i, j, k) => {
    const corners = cornersOf(grid, i, j, k);
    const inside = corners.filter((distance) => distance < 0).length;
    if (inside === 0 || inside === corners.length) return;
    const [x, y, z] = crossingOf(corners);
    numbers[indexIn(counts, i, j, k)] = points.length / 3;
    const start: Vector = [
      from[0] + (i + x) * step,
      from[1] + (j + y) * step,
      from[2] + (k + z) * step,
    ];
    points.push(...settle(shape, start, step));
  });
  return { points, numbers };
}

/** Два треугольника четырёхугольника. Они смотрят от тела, поэтому обход зависит от того, где тело. */
const splitQuad = ([a, b, c, d]: number[], isInside: boolean) =>
  (isInside ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) as number[];

/** Затягивает четырёхугольником каждое ребро решётки, которое проходит сквозь поверхность. */
function spanFaces({ counts, distances }: Grid, numbers: Int32Array): number[] {
  const faces: number[] = [];
  const [columns, rows] = counts;
  const row = columns;
  const layer = columns * rows;
  /** Ячейки вокруг ребра, которое идёт от узла в сторону `along`, по кругу. */
  const edges = [
    { along: 1, cells: [-row - layer, -layer, 0, -row] },
    { along: row, cells: [-1 - layer, -1, 0, -layer] },
    { along: layer, cells: [-1 - row, -row, 0, -1] },
  ];
  const lastNodes = counts.map((each) => each - 1) as Vector;
  forEachNode([1, 1, 1], lastNodes, (i, j, k) => {
    const node = indexIn(counts, i, j, k);
    const isInside = (distances[node] as number) < 0;
    for (const { along, cells } of edges) {
      if (isInside === (distances[node + along] as number) < 0) continue;
      const corners = cells.map((cell) => numbers[node + cell] as number);
      if (corners.includes(noVertex)) continue;
      faces.push(...splitQuad(corners, isInside));
    }
  });
  return faces;
}

/** Строит сетку тела, которое лежит в коробке от `min` до `max`. */
export function sculptSurface(shape: Shape, [min, max]: [Vector, Vector], step: number): Surface {
  const grid = measureGrid(shape, min, max, step);
  const { points, numbers } = placeVertices(shape, grid);
  return {
    points: Float64Array.from(points),
    triangles: Int32Array.from(spanFaces(grid, numbers)),
  };
}
