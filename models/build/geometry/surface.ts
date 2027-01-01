import type { Surface, Vector } from "../model-description.ts";
import { cross, subtract, vectorAt } from "./vectors.ts";

/** Выбрасывает вершины, на которые не ссылается ни один треугольник, и нумерует остальные заново. */
export function compact({ points: P, triangles }: Surface): Surface {
  const numbers = new Map<number, number>();
  const points: number[] = [];
  const faces = Int32Array.from(triangles, (vertex) => {
    const known = numbers.get(vertex);
    if (known !== undefined) return known;
    const number = points.length / 3;
    numbers.set(vertex, number);
    points.push(...vectorAt(P, vertex));
    return number;
  });
  return { points: Float64Array.from(points), triangles: faces };
}

const sizeOf = (vector: Vector) => Math.hypot(...vector);

/** Угол треугольника при вершине `corner`. */
function angleAt(points: [Vector, Vector, Vector], corner: number): number {
  const here = points[corner] as Vector;
  const toNext = subtract(points[(corner + 1) % 3] as Vector, here);
  const toPrevious = subtract(points[(corner + 2) % 3] as Vector, here);
  const [a, b] = [toNext, toPrevious];
  const cosine =
    (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (sizeOf(toNext) * sizeOf(toPrevious) || 1);
  return Math.acos(Math.max(-1, Math.min(1, cosine)));
}

/** Делает каждое направление длиной в единицу. */
function makeUnit(directions: Float64Array) {
  for (let i = 0; i < directions.length; i += 3) {
    const size = sizeOf(vectorAt(directions, i / 3)) || 1;
    for (let axis = 0; axis < 3; axis++) {
      directions[i + axis] = (directions[i + axis] as number) / size;
    }
  }
}

/** Куда смотрит поверхность в каждой вершине. Чем шире угол треугольника, тем больше он значит. */
export function normals({ points: P, triangles }: Surface): Float64Array {
  const directions = new Float64Array(P.length);
  for (let face = 0; face < triangles.length; face += 3) {
    const vertices = vectorAt(triangles, face / 3);
    const points = vertices.map((vertex) => vectorAt(P, vertex)) as [Vector, Vector, Vector];
    const facing = cross(subtract(points[1], points[0]), subtract(points[2], points[0]));
    const size = sizeOf(facing) || 1;
    vertices.forEach((vertex, corner) => {
      const angle = angleAt(points, corner);
      facing.forEach((value, axis) => {
        const at = vertex * 3 + axis;
        directions[at] = (directions[at] as number) + (value / size) * angle;
      });
    });
  }
  makeUnit(directions);
  return directions;
}
