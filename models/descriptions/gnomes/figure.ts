import { smin } from "../../build/geometry/blend.ts";
import { facingOf } from "../../build/geometry/frame.ts";
import { noise } from "../../build/geometry/noise.ts";
import { clamp, mix, step } from "../../build/geometry/numbers.ts";
import { capsule, ellipsoid, strip } from "../../build/geometry/solids.ts";
import { add, scale, subtract } from "../../build/geometry/vectors.ts";
import type { Shape, Vector } from "../../build/model-description.ts";
import { type Figure, KINDS } from "./kinds.ts";
import { NECK } from "./knots.ts";

// Оси: X идёт влево от гнома, Y вверх, Z вперёд. Кости стоят там же, где в `motions/rig`.

const { abs, max, min, sqrt } = Math;

/** Высота середины пояса. */
export const BELT = 0.935;
/** Высота, на которой вытянута рука. */
export const ARM_HEIGHT = 1.286;
/** Локтевой сустав. */
export const ELBOW: Vector = [0.454, ARM_HEIGHT, -0.014];
/** Как далеко от середины стоит нога. */
export const LEG_ASIDE = 0.155;

/** Переносит точку с одного места на другое. */
export type MovePoint = (point: Vector) => Vector;

/** Одна сторона груди: 1 в середине и 0 за краем. */
function dome(side: 1 | -1, x: number, y: number): number {
  const aside = (x - side * 0.1) / 0.152;
  // Низ груди заметно выше пояса, иначе она сливается с животом.
  const height = (y - 1.155) / (y > 1.155 ? 0.11 : 0.092);
  const share = max(0, 1 - aside ** 2 - height ** 2);
  return share * share * (2 - share);
}

/**
 * Куда грудь выдвинула точку. Бока уходят ещё и в стороны, иначе спереди грудь не видна. Ближе к
 * середине сдвиг в сторону почти пропадает, поэтому лямки и карманы остаются ровными. Ложбинка
 * мелкая, потому что ткань натянута и в неё не проваливается. Спина не меняется.
 */
function push({ bust = 0, spread = 0, waist }: Figure, [x, y, z]: Vector): Vector {
  const swell = bust * (1 - (1 - dome(1, x, y)) * (1 - dome(-1, x, y)));
  const forward = swell * step(-0.06, 0.1, z);
  return [forward * spread * (x / waist) ** 3, 0, forward];
}

/** Добавляет фигуре грудь. */
const withBust = (figure: Figure, shape: Shape): Shape =>
  figure.bust ? (x, y, z) => shape(...subtract([x, y, z], push(figure, [x, y, z]))) : shape;

/** Туловище в рубашке без складок и без груди. */
function plainTorso({ waist, belly, shoulder }: Figure): Shape {
  const trunkShape = capsule([0, 0.86, 0], [0, 1.16, 0], waist, waist * 0.95);
  const bellyShape = ellipsoid([0, 1.0, 0.045], [0.262, 0.2, 0.235]);
  const shoulders = capsule([0, 1.235, -0.015], [shoulder, 1.232, -0.015], 0.094);
  const neck = capsule([0, 1.2, -0.02], [0, NECK - 0.07, -0.02], 0.105, 0.1);
  return (x, y, z) => {
    let distance = trunkShape(x, y, z * 1.2);
    if (belly) distance = smin(distance, bellyShape(x, y, z), 0.1);
    distance = smin(distance, shoulders(abs(x), y, z), 0.11);
    return smin(distance, neck(x, y, z), 0.07);
  };
}

/** Туловище в рубашке без складок. */
export const torso = (figure: Figure): Shape => withBust(figure, plainTorso(figure));

/** Туловище с рукавами. `end` говорит, где рукав кончается: у локтя или дальше, на предплечье. */
export function trunk(figure: Figure, end = ELBOW): Shape {
  const body = plainTorso(figure);
  const { arm } = figure;
  const shoulder: Vector = [0.27, 1.287, 0];
  const upper = capsule([0.16, 1.262, -0.005], shoulder, arm * 0.92, arm * 1.08);
  const lower = capsule(shoulder, end, arm * 1.08, arm * 0.98);
  return withBust(figure, (x, y, z) => {
    const aside = abs(x);
    const sleeve = smin(upper(aside, y, z), lower(aside, y, z), 0.04);
    return smin(body(x, y, z), sleeve, 0.07);
  });
}

/** Складки ткани. `density` говорит, сколько их поперёк. */
export function crease(u: number, v: number, w: number, density: number): number {
  const broad = noise(u * density, v * 3.2, w * 3.2);
  const fine = noise(u * density * 1.9 + 7, v * 5, w * 5);
  return 1 - abs(broad + 0.5 * fine) * 1.7;
}

/** Переносит точку с одной фигуры на другую. Высота над поверхностью не меняется. */
export const moveBetween =
  (from: Shape, to: Shape): MovePoint =>
  (point) => {
    const height = from(...point);
    let moved = point;
    for (let attempt = 0; attempt < 14; attempt++) {
      const extra = to(...moved) - height;
      if (abs(extra) < 0.0002) break;
      moved = subtract(moved, scale(facingOf(to, moved, 0.004), extra));
    }
    return moved;
  };

/** Переносит вещь с зелёного гнома на другого и обратно. `shape` строит фигуру по меркам. */
export function fitting(
  shape: (figure: Figure) => Shape,
  figure: Figure,
): { on: MovePoint; back: MovePoint } {
  const body = shape(KINDS.boy);
  const flat = shape({ ...figure, bust: 0 });
  const on = moveBetween(body, flat);
  const back = moveBetween(flat, body);
  if (!figure.bust) return { on, back };
  return {
    // Сдвиг груди зависит от места, куда точка придёт, поэтому подбираем его по шагам.
    on: (point) => {
      const onFlat = on(point);
      let moved = onFlat;
      for (let attempt = 0; attempt < 24; attempt++) moved = add(onFlat, push(figure, moved));
      return moved;
    },
    back: (point) => back(subtract(point, push(figure, point))),
  };
}

/** Таз: на нём держатся ремень и штаны. */
export const hips = (waist: number): Shape =>
  ellipsoid([0, 0.86, 0], [waist * 0.98, 0.13, waist * 0.84]);

/** Насколько точка выше середины ремня. Спереди ремень сидит чуть выше, чем сзади. */
export const aboveBelt = (y: number, z: number): number => y - BELT - z * 0.05;

/** Пояс: полоса вокруг таза. */
export function belt(figure: Figure): Shape {
  const body = torso(figure);
  const pelvis = hips(figure.waist);
  const band = strip(0.034, 0.011, 0.006);
  return (x, y, z) => {
    const level = mix(BELT, y, 0.25);
    return band(min(body(x, level, z), pelvis(x, level, z)), abs(aboveBelt(y, z)) - 0.037);
  };
}

/** Какая доля подола выше этой точки: 0 у ремня и 1 у нижнего края. */
export const shareDownHem = (y: number): number => (0.94 - y) / 0.38;

/** Как далеко подол отстоит от оси тела в стороны и вперёд. Книзу он расширяется и обходит живот. */
export const hemRadii = ({ waist, belly }: Figure, down: number) => ({
  aside: waist + 0.026 + 0.075 * down,
  ahead: waist * 0.84 + 0.05 + (belly ? 0.03 : 0.018) + 0.06 * down,
});

/** Форма подола. */
export const flare =
  (figure: Figure): Shape =>
  (x, y, z) => {
    const { aside, ahead } = hemRadii(figure, clamp(shareDownHem(y), -0.2, 1.2));
    return (sqrt((x / aside) ** 2 + (z / ahead) ** 2) - 1) * min(aside, ahead) * 0.96;
  };
