import type { Bone } from "../model-description.ts";

/** Таблица поворота и сдвига, 16 чисел по столбцам. */
export type Matrix = number[];

/** Номера чисел в таблице вида 4 на 4. */
const side = 4;

function multiply(a: Matrix, b: Matrix): Matrix {
  const product: Matrix = Array(side * side).fill(0);
  for (let column = 0; column < side; column++) {
    for (let row = 0; row < side; row++) {
      for (let k = 0; k < side; k++) {
        const term = (a[k * side + row] as number) * (b[column * side + k] as number);
        product[column * side + row] = (product[column * side + row] as number) + term;
      }
    }
  }
  return product;
}

function ownMatrix({ rotation, place }: Pick<Bone, "rotation" | "place">): Matrix {
  const [x, y, z, w] = rotation as [number, number, number, number];
  return [
    ...[1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0],
    ...[2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0],
    ...[2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0],
    ...[...place, 1],
  ];
}

/** Где стоит и как повёрнута каждая кость в покое. Кость стоит в списке после своей опоры. */
export function restMatrices(bones: Pick<Bone, "parent" | "rotation" | "place">[]): Matrix[] {
  const placed: Matrix[] = [];
  for (const bone of bones) {
    const support = placed[bone.parent];
    placed.push(support ? multiply(support, ownMatrix(bone)) : ownMatrix(bone));
  }
  return placed;
}

/** Обратная таблица. Годится для поворота со сдвигом, а растяжения у костей не бывает. */
export function invert(m: Matrix): Matrix {
  const turned = [m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0] as number[];
  const [x, y, z] = [m[12], m[13], m[14]] as [number, number, number];
  const back = (row: number) =>
    -(
      (turned[row] as number) * x +
      (turned[row + 4] as number) * y +
      (turned[row + 8] as number) * z
    );
  return [...turned, back(0), back(1), back(2), 1];
}
