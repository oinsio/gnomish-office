import { directionAlong } from "../../build/geometry/curve.ts";
import { mix, step } from "../../build/geometry/numbers.ts";
import { acrossAxis, add, cross, scale, subtract, unit } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import { stripCount } from "./hair-paint.ts";
import { leaf, type WidthAlong } from "./widths.ts";

const { abs, cos, max, sin, sqrt } = Math;

/** Сетка волос. `colors` это цвет вершин, по четыре числа. */
export type HairMesh = {
  points: number[];
  normals: number[];
  uv: number[];
  colors: number[];
  triangles: number[];
  /** Место вершины на хвосте или косе, от 0 до 1. У остальных волос оно меньше нуля. */
  tailShares: number[];
};

export const emptyMesh = (): HairMesh => ({
  points: [],
  normals: [],
  uv: [],
  colors: [],
  triangles: [],
  tailShares: [],
});

/** Прядь: изогнутый лист, который растёт вдоль своей оси. */
export type Strand = {
  /** Ось пряди: 0 у корня, 1 на кончике. */
  path: (share: number) => Vector;
  /** Куда смотрит лицевая сторона в точке оси. */
  facing: (point: Vector, share: number) => Vector;
  /** Половина ширины и толщина в самом широком месте. */
  width: number;
  thickness: number;
  /** Из скольких отрезков сложена прядь. */
  segments?: number;
  shape?: WidthAlong;
  /** На какой угол прядь закручена к кончику. */
  twist?: number;
  /** Насколько прядь светлее или темнее обычной и насколько темнее её корень. */
  shade?: number;
  root?: number;
  /** Какую долю окраски от корня до кончика берёт прядь в этом месте. */
  grain?: (share: number) => number;
  /** Прядь белой бороды. Её краска лежит в нижней половине картинки. */
  white?: boolean;
  /** Где прядь на хвосте или косе. Без этого она держится за голову или висит сама. */
  tail?: (share: number) => number;
  /** Очки такой пряди не мешают. */
  fixed?: boolean;
};

/** Как выглядит прядь, если путь ей уже выбран. */
export type StrandLook = Omit<Strand, "path" | "facing">;

/** Случайные свойства пряди: одна из полос краски, зеркальна ли она и общий тон. */
export type StrandTint = { strip: number; isFlipped: boolean; tone: number };

/** Вершина поперёк пряди: сдвиг вбок и вверх в долях ширины и толщины. */
type CrossPoint = [aside: number, up: number];
// Верх пряди выпуклый, низ почти плоский и тёмный.
const topSide: CrossPoint[] = [
  [-1, 0],
  [-0.55, 0.78],
  [0, 1],
  [0.55, 0.78],
  [1, 0],
];
const underSide: CrossPoint[] = [
  [1, 0],
  [0, -0.4],
  [-1, 0],
];
const undersideShade = 0.55;
const pointsAround = topSide.length + underSide.length;
/** Номера вершин, от которых начинаются полоски между соседними поперечинами. */
const stripStarts = [0, 1, 2, 3, 5, 6];
const noTail = () => -1;
/** Тоньше этой доли прядь не бывает, иначе у треугольников не было бы площади. */
const thinnest = 0.012;

/** Поперечные оси пряди: вдоль ширины и наружу. */
function crossAxes({ path, facing, twist = 0 }: Strand, point: Vector, share: number) {
  const along = directionAlong(path, share, 0.02);
  const outward = acrossAxis(facing(point, share), along);
  const aside = unit(cross(along, outward));
  if (twist === 0) return { aside, outward };
  const [c, s] = [cos(twist * share), sin(twist * share)];
  return {
    aside: add(scale(aside, c), scale(outward, s)),
    outward: subtract(scale(outward, c), scale(aside, s)),
  };
}

/** Добавляет в сетку вершины одной поперечины. */
function addCrossSection(mesh: HairMesh, strand: Strand, tint: StrandTint, share: number) {
  const { width, thickness, shape = leaf, root = 0.5, grain, white, tail = noTail } = strand;
  const { strip, isFlipped, tone } = tint;
  const colorPlace = (white ? 0.5 : 0) + (0.004 + (grain ? grain(share) : share) * 0.492);
  const point = strand.path(share);
  const { aside, outward } = crossAxes(strand, point, share);
  const fullness = max(shape(share), thinnest);
  const halfWidth = width * fullness;
  const height = thickness * sqrt(fullness);
  const shade = tone * mix(root, 1, step(0, 0.42, share));
  const at = (u: number, y: number) =>
    add(point, add(scale(aside, u * halfWidth), scale(outward, y * height)));
  const addVertex = (place: Vector, normal: Vector, column: number, brightness: number) => {
    mesh.points.push(...place);
    mesh.normals.push(...normal);
    mesh.uv.push(column / stripCount, colorPlace);
    mesh.colors.push(brightness, brightness, brightness, 1);
    mesh.tailShares.push(tail(share));
  };
  for (const [u, y] of topSide) {
    const tilt = u * 1.05 * (height / halfWidth + 0.35);
    const normal = unit(add(scale(aside, tilt), scale(outward, 1 - 0.45 * abs(u))));
    const across = isFlipped ? 1 - (u * 0.5 + 0.5) : u * 0.5 + 0.5;
    addVertex(at(u, y), normal, strip + 0.03 + 0.94 * across, shade);
  }
  for (const [u, y] of underSide) {
    const normal = unit(add(scale(aside, u * 0.5), scale(outward, -1)));
    addVertex(at(u, y), normal, strip + 0.1 + 0.8 * (u * 0.5 + 0.5), shade * undersideShade);
  }
}

/** Добавляет прядь в сетку. */
export function addStrand(mesh: HairMesh, strand: Strand, tint: StrandTint) {
  const { segments = 11 } = strand;
  const base = mesh.points.length / 3;
  for (let index = 0; index <= segments; index++) {
    addCrossSection(mesh, strand, tint, index / segments);
  }
  for (let index = 0; index < segments; index++) {
    const near = base + index * pointsAround;
    const far = near + pointsAround;
    for (const start of stripStarts) {
      const [a, b, c, d] = [near + start, near + start + 1, far + start + 1, far + start];
      mesh.triangles.push(a, b, c, a, c, d);
    }
  }
}
