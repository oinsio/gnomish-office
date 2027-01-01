import { facingOf } from "../../build/geometry/frame.ts";
import { clamp, mix } from "../../build/geometry/numbers.ts";
import {
  add,
  cross,
  dot,
  mixVectors,
  scale,
  subtract,
  unit,
} from "../../build/geometry/vectors.ts";
import type { Shape, Vector } from "../../build/model-description.ts";
import type { MovePoint } from "../gnomes/figure.ts";

const { abs, cos, hypot, max, min, PI, sin } = Math;

/** Длина прямого ремня, пока его не согнули вокруг головы. */
export const strapLength = 0.95;

/** На сколько отрезков разбита линия ремня. */
const segments = 80;

/** Высота ремня в зависимости от того, как далеко вперёд он вышел. */
export type StrapLevel = (z: number) => number;
/** На сколько ремень отступает от черепа. */
export type StrapHeight = (point: Vector) => number;

/** Место на ремне: точка, направление вдоль, вверх по ширине и прочь от головы. */
type StrapPoint = { point: Vector; along: Vector; up: Vector; outward: Vector };

/** Ремень, который огибает голову от виска до затылка. */
export type HeadStrap = {
  points: Vector[];
  at: (share: number) => StrapPoint;
  /** Сгибает прямой ремень вокруг головы. */
  bend: MovePoint;
  /** Сажает на ремень маленькую жёсткую деталь. */
  pin: (share: number) => MovePoint;
};

/** Путь ремня. `from` говорит, под каким углом к направлению взгляда он начинается. */
export type StrapPath = { level: StrapLevel; height: StrapHeight; from: number };

/** Точки ремня на голове. К каждой идём по лучу, пока до черепа не останется нужный отступ. */
function findPoints(skull: Shape, { level, height, from }: StrapPath): Vector[] {
  return Array.from({ length: segments + 1 }, (_, index) => {
    const angle = mix(from, PI + 0.02, index / segments);
    const onRay = (reach: number): Vector => {
      const z = -0.03 + cos(angle) * reach;
      return [sin(angle) * reach, level(z), z];
    };
    let reach = 0.9;
    let point = onRay(reach);
    for (let attempt = 1; attempt < 80; attempt++) {
      const extra = skull(...point) - height(point);
      if (abs(extra) < 0.0004) break;
      reach -= extra * 0.8;
      point = onRay(reach);
    }
    return point;
  });
}

/** Какой длины ремень от начала до каждой точки. */
function measureLengths(points: Vector[]): number[] {
  const lengths = [0];
  for (let index = 1; index < points.length; index++) {
    const step = subtract(points[index] as Vector, points[index - 1] as Vector);
    lengths.push((lengths[index - 1] as number) + hypot(...step));
  }
  return lengths;
}

export function wrapStrap(skull: Shape, path: StrapPath): HeadStrap {
  const points = findPoints(skull, path);
  const lengths = measureLengths(points);
  const pointAt = (index: number) => points[clamp(index, 0, segments)] as Vector;
  const lengthAt = (index: number) => lengths[index] as number;

  function at(share: number): StrapPoint {
    const length = clamp(share) * lengthAt(segments);
    let index = 0;
    while (index < segments - 1 && lengthAt(index + 1) < length) index++;
    const passed = (length - lengthAt(index)) / (lengthAt(index + 1) - lengthAt(index));
    const point = mixVectors(pointAt(index), pointAt(index + 1), passed);
    const along = unit(subtract(pointAt(min(segments, index + 2)), pointAt(max(0, index - 1))));
    const facing = facingOf(skull, point, 0.004);
    const outward = unit(subtract(facing, scale(along, dot(facing, along))));
    return { point, along, up: cross(outward, along), outward };
  }

  function bend([x, y, z]: Vector): Vector {
    const { point, up, outward } = at(clamp(x / strapLength));
    return add(point, add(scale(up, y), scale(outward, z)));
  }

  function pin(share: number): MovePoint {
    const { point, along, up, outward } = at(share);
    return ([x, y, z]) =>
      add(point, add(scale(along, x), add(scale(up, y), scale(outward, z + 0.0085))));
  }

  return { points, at, bend, pin };
}
