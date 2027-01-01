import { add, vectorAt } from "../../build/geometry/vectors.ts";
import type { Surface, Vector } from "../../build/model-description.ts";
import type { MovePoint } from "../gnomes/figure.ts";

/** Находит отдельные детали сетки. Отдаёт для каждой вершины номер главной вершины её детали. */
function findDetails({ points, triangles }: Surface): (vertex: number) => number {
  const up = Int32Array.from({ length: points.length / 3 }, (_, vertex) => vertex);
  function rootOf(vertex: number): number {
    let at = vertex;
    while (up[at] !== at) {
      // Заодно сокращаем путь к главной вершине, чтобы в следующий раз дойти быстрее.
      up[at] = up[up[at] as number] as number;
      at = up[at] as number;
    }
    return at;
  }
  for (let at = 0; at < triangles.length; at += 3) {
    const [a, b, c] = [triangles[at], triangles[at + 1], triangles[at + 2]] as Vector;
    up[rootOf(b)] = rootOf(a);
    up[rootOf(c)] = rootOf(b);
  }
  return rootOf;
}

/** Сдвигает каждую деталь целиком, поэтому пряжка на большом животе не гнётся. */
function moveDetails(surface: Surface, move: MovePoint): Float64Array {
  const { points } = surface;
  const rootOf = findDetails(surface);
  const sums = new Map<number, { sum: Vector; count: number }>();
  for (let vertex = 0; vertex < points.length / 3; vertex++) {
    const root = rootOf(vertex);
    const { sum, count } = sums.get(root) ?? { sum: [0, 0, 0] as Vector, count: 0 };
    sums.set(root, { sum: add(sum, vectorAt(points, vertex)), count: count + 1 });
  }
  const shifts = new Map(
    [...sums].map(([root, { sum, count }]) => {
      const middle = sum.map((value) => value / count) as Vector;
      const moved = move(middle);
      return [root, moved.map((value, axis) => value - (middle[axis] as number))];
    }),
  );
  return points.map(
    (value, i) => value + (shifts.get(rootOf(Math.floor(i / 3)))?.[i % 3] as number),
  );
}

/** Переносит вещь на другую фигуру. Мягкая гнётся по ней, а жёсткая сдвигается целиком. */
export function moveSurface(surface: Surface, move: MovePoint, isRigid: boolean): Float64Array {
  if (isRigid) return moveDetails(surface, move);
  const { points } = surface;
  const moved = new Float64Array(points.length);
  for (let vertex = 0; vertex < points.length / 3; vertex++) {
    moved.set(move(vectorAt(points, vertex)), vertex * 3);
  }
  return moved;
}
