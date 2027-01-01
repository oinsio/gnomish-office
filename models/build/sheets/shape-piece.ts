import { sculptSurface } from "../geometry/sculpt-surface.ts";
import { simplify } from "../geometry/simplify.ts";
import { compact, normals } from "../geometry/surface.ts";
import { unwrap } from "../geometry/unwrap.ts";
import { vectorAt } from "../geometry/vectors.ts";
import type { Piece, Shape, Surface, Vector } from "../model-description.ts";
import type { PieceShape } from "./sheet-jobs.ts";

/** Дальше соседи не затеняют друг друга. */
const farthestShadow = 0.3;
const nothingAround = 1;
/** Вершина спрятана, если ушла внутрь соседнего куска глубже этого. */
const hiddenDepth = -0.014;
/** Часть треугольников спрячется внутри соседей, поэтому сначала их берём с запасом. */
const spareTriangles = 1.15;
/** Во сколько раз больше треугольников оставить до переноса на изогнутую фигуру. */
const beforeBending = 7;

/** Сколько от точки до коробки, в которой лежит кусок. */
function distanceToBox({ min, max }: Piece, x: number, y: number, z: number): number {
  const a = Math.max(min[0] - x, x - max[0], 0);
  const b = Math.max(min[1] - y, y - max[1], 0);
  const c = Math.max(min[2] - z, z - max[2], 0);
  return Math.sqrt(a * a + b * b + c * c);
}

/** Всё, что бывает на персонаже вместе с куском и может его затенить. */
function findCompany(piece: Piece, list: Piece[], around: Piece[]): Piece[] {
  if (piece.local) return [piece];
  const isWornTogether = (other: Piece) => !other.set || !piece.set || other.set === piece.set;
  return [...around, ...list.filter(isWornTogether)].filter(
    ({ name }) => !piece.apart?.includes(name),
  );
}

/** Расстояние от точки до ближайшего из кусков. Далёких кусков не считает. */
function measureDistance(pieces: Piece[]): Shape {
  const neighbours = pieces
    .filter(({ mesh }) => !mesh)
    .flatMap((piece) => {
      const isPaired = piece.mirror && !piece.local;
      return isPaired
        ? [
            { piece, side: 1 },
            { piece, side: -1 },
          ]
        : [{ piece, side: 1 }];
    });
  return (x, y, z) => {
    let nearest = nothingAround;
    for (const { piece, side } of neighbours) {
      const toBox = distanceToBox(piece, side * x, y, z);
      if (toBox < nearest && toBox <= farthestShadow) {
        nearest = Math.min(nearest, piece.shape(side * x, y, z));
      }
    }
    return nearest;
  };
}

function moveVertices({ points, triangles }: Surface, move: (point: Vector) => Vector): Surface {
  const moved = new Float64Array(points.length);
  for (let vertex = 0; vertex < points.length / 3; vertex++) {
    moved.set(move(vectorAt(points, vertex)), vertex * 3);
  }
  return { points: moved, triangles };
}

/**
 * Прореживает сетку. Вещь вылеплена на плоской фигуре, и там осталось бы несколько больших
 * треугольников, которые на изогнутой фигуре выглядели бы угловато. Поэтому вещь с полем `curvy`
 * прореживают на изогнутой фигуре и возвращают обратно.
 */
function thin(shaped: Surface, triangles: number, curvy: Piece["curvy"]): Surface {
  if (!curvy) return simplify(shaped, triangles);
  const bent = moveVertices(simplify(shaped, triangles * beforeBending), curvy.on);
  return moveVertices(simplify(bent, triangles), curvy.back);
}

/** Убирает треугольники, которые целиком спрятаны внутри соседей: их никто не увидит. */
function dropHidden(shaped: Surface, distanceToOthers: Shape): Surface {
  const { points, triangles } = shaped;
  const isHidden = Array.from(
    { length: points.length / 3 },
    (_, vertex) => distanceToOthers(...vectorAt(points, vertex)) < hiddenDepth,
  );
  const kept: number[] = [];
  for (let at = 0; at < triangles.length; at += 3) {
    const corners = vectorAt(triangles, at / 3);
    if (!corners.every((vertex) => isHidden[vertex])) kept.push(...corners);
  }
  return compact({ points, triangles: Int32Array.from(kept) });
}

/** Лепит куски одной общей картинки. */
export function createPieceShaper(list: Piece[], around: Piece[]) {
  const companies = new Map(list.map((piece) => [piece, findCompany(piece, list, around)]));
  const companyOf = (piece: Piece) => companies.get(piece) as Piece[];

  /** Расстояние до всего, что затеняет кусок. Его собственные выступы тоже дают тень. */
  const distanceAround = (piece: Piece) => measureDistance(companyOf(piece));

  const distanceToOthers = (piece: Piece) =>
    measureDistance(companyOf(piece).filter((each) => each !== piece));

  function sculpt(piece: Piece): Surface {
    const { name, shape, min, max, step, triangleCount, curvy, keep } = piece;
    if (step === undefined || triangleCount === undefined) {
      throw new Error(`у куска ${name} нет шага лепки или числа треугольников`);
    }
    const shaped = sculptSurface(shape, [min, max], step);
    if (shaped.triangles.length === 0) throw new Error(`кусок ${name} пустой`);
    const thinned = thin(shaped, triangleCount * spareTriangles, curvy);
    return keep ? thinned : dropHidden(thinned, distanceToOthers(piece));
  }

  function shape(piece: Piece): PieceShape {
    const shaped = piece.mesh ?? sculpt(piece);
    return { surface: shaped, normals: normals(shaped), charts: unwrap(shaped, piece.bendLimit) };
  }

  return { shape, distanceAround };
}
