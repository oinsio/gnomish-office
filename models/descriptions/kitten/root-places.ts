import { add, cross, length, scale, subtract, vectorAt } from "../../build/geometry/vectors.ts";
import type { Surface, Vector } from "../../build/model-description.ts";

type Triangle = [Vector, Vector, Vector];

/** Выбирает на сетке случайные точки. Чем больше треугольник, тем чаще точка попадает в него. */
export function createPointPicker(
  { points, triangles: F }: Surface,
  random: () => number,
): () => Vector {
  const triangles: Triangle[] = [];
  /** Площадь всех треугольников до этого включительно. */
  const areas: number[] = [];
  let total = 0;
  for (let face = 0; face < F.length / 3; face++) {
    const [a, b, c] = vectorAt(F, face).map((vertex) => vectorAt(points, vertex)) as Triangle;
    total += length(cross(subtract(b, a), subtract(c, a)));
    areas.push(total);
    triangles.push([a, b, c]);
  }

  function findTriangle(area: number): Triangle {
    let first = 0;
    let last = areas.length - 1;
    while (first < last) {
      const middle = (first + last) >> 1;
      if ((areas[middle] as number) < area) first = middle + 1;
      else last = middle;
    }
    return triangles[first] as Triangle;
  }

  return () => {
    const [a, b, c] = findTriangle(random() * total);
    let u = random();
    let v = random();
    // Точка попала во вторую половину параллелограмма, поэтому отражаем её обратно в треугольник.
    if (u + v > 1) {
      u = 1 - u;
      v = 1 - v;
    }
    return add(a, add(scale(subtract(b, a), u), scale(subtract(c, a), v)));
  };
}

/** Сторона клетки. Она больше любого промежутка между прядями, поэтому хватает соседних клеток. */
const cellSize = 0.035;
const around = [-1, 0, 1];
const neighbourCells = around.flatMap((i) =>
  around.flatMap((j) => around.map((k): Vector => [i, j, k])),
);

/** Помнит занятые места и следит, чтобы пряди не росли слишком близко. */
export function createSpacing() {
  const cells = new Map<string, Vector[]>();
  const cellOf = (point: Vector) => point.map((value) => Math.floor(value / cellSize)) as Vector;

  function isFree(point: Vector, gap: number): boolean {
    const cell = cellOf(point);
    return neighbourCells.every((shift) =>
      (cells.get(add(cell, shift).join()) ?? []).every(
        (taken) => length(subtract(taken, point)) >= gap,
      ),
    );
  }

  function take(point: Vector) {
    const key = cellOf(point).join();
    const known = cells.get(key);
    if (known) known.push(point);
    else cells.set(key, [point]);
  }

  return { isFree, take };
}
