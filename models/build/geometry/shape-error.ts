import type { Vector } from "../model-description.ts";

const perVertex = 10;

/** Меньшему изменению формы это число не верит, потому что плоскости почти параллельны. */
const flatness = 1e-4;

/**
 * Насколько форма испортится, если сдвинуть вершину. Для каждой вершины хранится сумма квадратов
 * расстояний до плоскостей её треугольников. Это десять чисел симметричной таблицы четыре на четыре:
 * aa, ab, ac, ad, bb, bc, bd, cc, cd, dd.
 */
export function createShapeError(vertexCount: number) {
  const sums = new Float64Array(vertexCount * perVertex);
  const sumOf = (a: number, b: number, index: number) =>
    (sums[a * perVertex + index] as number) + (sums[b * perVertex + index] as number);

  /** Учитывает у вершины плоскость `ax + by + cz + d = 0` треугольника площадью `weight`. */
  function addPlane(vertex: number, [a, b, c]: Vector, d: number, weight: number) {
    const products = [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d];
    products.forEach((product, index) => {
      const at = vertex * perVertex + index;
      sums[at] = (sums[at] as number) + product * weight;
    });
  }

  /** Отдаёт вершине `kept` то, что накопила `removed`. */
  function join(kept: number, removed: number) {
    for (let index = 0; index < perVertex; index++) {
      sums[kept * perVertex + index] = sumOf(kept, removed, index);
    }
  }

  /** Ошибка, если вершины `a` и `b` сойдутся в точке. */
  function measure(a: number, b: number, [x, y, z]: Vector): number {
    const q = (index: number) => sumOf(a, b, index);
    return (
      q(0) * x * x +
      2 * q(1) * x * y +
      2 * q(2) * x * z +
      2 * q(3) * x +
      q(4) * y * y +
      2 * q(5) * y * z +
      2 * q(6) * y +
      q(7) * z * z +
      2 * q(8) * z +
      q(9)
    );
  }

  /** Точка, где ошибка наименьшая. На плоском месте такой точки нет. */
  function findBestPoint(a: number, b: number): Vector | undefined {
    const q = (index: number) => sumOf(a, b, index);
    const [aa, ab, ac, bb, bc, cc] = [q(0), q(1), q(2), q(4), q(5), q(7)] as const;
    const [r0, r1, r2] = [-q(3), -q(6), -q(8)] as const;
    const c0 = bb * cc - bc * bc;
    const c1 = ac * bc - ab * cc;
    const c2 = ab * bc - ac * bb;
    const determinant = aa * c0 + ab * c1 + ac * c2;
    const trace = aa + bb + cc;
    if (!(Math.abs(determinant) > (flatness * trace * trace * trace) / 27)) return undefined;
    return [
      (r0 * c0 + r1 * c1 + r2 * c2) / determinant,
      (r0 * c1 + r1 * (aa * cc - ac * ac) + r2 * (ab * ac - aa * bc)) / determinant,
      (r0 * c2 + r1 * (ab * ac - aa * bc) + r2 * (aa * bb - ab * ab)) / determinant,
    ];
  }

  return { addPlane, join, measure, findBestPoint };
}
