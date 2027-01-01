import type { Surface, Vector } from "../model-description.ts";
import { cornersAt, dot, perpendicularTo, subtract, type Triangle, vectorAt } from "./vectors.ts";

/** Выбрасывает вершины, на которые не ссылается ни один треугольник, и нумерует остальные заново. */
export function compact({ points: source, triangles }: Surface): Surface {
  const numbers = new Map<number, number>();
  const points: number[] = [];
  const faces = Int32Array.from(triangles, (vertex) => {
    const known = numbers.get(vertex);
    if (known !== undefined) return known;
    const number = points.length / 3;
    numbers.set(vertex, number);
    points.push(...vectorAt(source, vertex));
    return number;
  });
  return { points: Float64Array.from(points), triangles: faces };
}

const sizeOf = (vector: Vector) => Math.hypot(...vector);

/** Угол треугольника при вершине `corner`. */
function angleAt(points: Triangle, corner: number): number {
  const here = points[corner] as Vector;
  const toNext = subtract(points[(corner + 1) % 3] as Vector, here);
  const toPrevious = subtract(points[(corner + 2) % 3] as Vector, here);
  const cosine = dot(toNext, toPrevious) / (sizeOf(toNext) * sizeOf(toPrevious) || 1);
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
export function normals({ points, triangles }: Surface): Float64Array {
  const directions = new Float64Array(points.length);
  for (let face = 0; face < triangles.length; face += 3) {
    const vertices = vectorAt(triangles, face / 3);
    const corners = cornersAt(points, vertices);
    const facing = perpendicularTo(corners);
    const size = sizeOf(facing) || 1;
    vertices.forEach((vertex, corner) => {
      const angle = angleAt(corners, corner);
      facing.forEach((value, axis) => {
        const at = vertex * 3 + axis;
        directions[at] = (directions[at] as number) + (value / size) * angle;
      });
    });
  }
  makeUnit(directions);
  return directions;
}
