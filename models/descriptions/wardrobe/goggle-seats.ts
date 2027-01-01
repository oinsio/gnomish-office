import { Frame, landOn } from "../../build/geometry/frame.ts";
import { mix, step } from "../../build/geometry/numbers.ts";
import { add, cross, scale, unit } from "../../build/geometry/vectors.ts";
import type { Shape, Vector } from "../../build/model-description.ts";
import type { MovePoint } from "../gnomes/figure.ts";
import { type GnomeName, KINDS } from "../gnomes/kinds.ts";
import { NECK } from "../gnomes/knots.ts";
import { type HeadStrap, type StrapHeight, type StrapLevel, wrapStrap } from "./head-strap.ts";

const { atan2 } = Math;

/** Что очкам нужно знать о голове гнома. */
export type GoggleHead = {
  skull: Shape;
  /** Лицо вместе с носом и бровями: его обходит перемычка. */
  face: Shape;
  /** Плюс там, где растут волосы. */
  hairline: Shape;
  ear: Shape;
};

/** Посадка очков: где они сидят на голове. */
export type GoggleSeat = {
  /** Оси левой оправы и её размер. */
  frame: Frame;
  size: number;
  strap: HeadStrap;
  /** Ставят на место перемычку и оправу. */
  bridge: MovePoint;
  eye: MovePoint;
};

/** У гномки есть посадка `loose`: очки на глазах, а ремень идёт поверх распущенных волос. */
export type GoggleSeats = { eyes: GoggleSeat; head: GoggleSeat; loose?: GoggleSeat };

type SeatMeasures = {
  /** Размер очков. */
  size: number;
  /** Очки на глазах: середина левой оправы над шеей и куда она смотрит. */
  eyes: { at: Vector; toward: Vector };
  /** Очки на лбу: то же самое, высота над черепом, а для ремня его высота, наклон и отступ. */
  head: {
    at: [x: number, y: number];
    toward: Vector;
    height: number;
    strap: { level: number; slope: number; flatAt: number; height: number };
  };
};

const ladySeat: SeatMeasures = {
  size: 0.89,
  eyes: { at: [0.146, 0.247, 0.262], toward: [0.25, -0.02, 1] },
  head: {
    at: [0.143, 0.555],
    toward: [0.27, 0.44, 0.86],
    height: 0.062,
    strap: { level: 0.55, slope: 0.42, flatAt: 0.2, height: 0.058 },
  },
};

const gnomeSeat: SeatMeasures = {
  size: 1,
  eyes: { at: [0.158, 0.25, 0.27], toward: [0.24, -0.03, 1] },
  head: {
    at: [0.158, 0.585],
    toward: [0.25, 0.42, 0.88],
    height: 0.066,
    strap: { level: 0.575, slope: 0.5, flatAt: 0.17, height: 0.05 },
  },
};

/** Ремень лежит на коже или поверх волос: собранных или распущенных. */
const onSkin: StrapHeight = () => 0.016;
const onLooseHair: StrapHeight = ([, , z]) => mix(0.015, 0.058, step(0.24, 0.17, z));
const onTiedHair =
  (hairline: Shape): StrapHeight =>
  (point) =>
    mix(0.015, 0.058, step(-0.05, 0.06, hairline(...point)));

/** Оправа на лбу стоит над черепом. */
function placeOnForehead(skull: Shape, { at, toward, height }: SeatMeasures["head"]): Frame {
  const way = unit(toward);
  const start = add([at[0], NECK + at[1], 0.15], scale(way, 0.6));
  const { origin } = landOn(skull, start, scale(way, -1));
  return new Frame(add(origin, scale(way, height)), way);
}

/** Насколько ремень может подняться к виску. Выше он уже не держал бы очки. */
const highestRise = 0.2;

/**
 * Ремень поднимается от оправы к виску ровно настолько, чтобы пройти над ухом, и дальше идёт на той
 * же высоте.
 */
function levelOverEar({ skull, ear }: GoggleHead, height: StrapHeight): StrapLevel {
  for (let rise = 0.05; ; rise += 0.005) {
    const level: StrapLevel = (z) => NECK + 0.262 + rise * step(0.23, 0.02, z);
    if (rise > highestRise) return level;
    const strap = wrapStrap(skull, { level, height, from: 0.9 });
    if (isOverEar(strap, ear)) return level;
  }
}

/** Не задевает ли ремень ухо. Смотрим его края и середину через одну точку, и только сбоку. */
function isOverEar({ points, at }: HeadStrap, ear: Shape): boolean {
  return points.every((point, index) => {
    const isBesideEar = index % 2 === 0 && point[2] <= 0.16 && point[2] >= -0.3;
    if (!isBesideEar) return true;
    const place = at(index / (points.length - 1));
    return [-0.036, 0, 0.036].every((y) =>
      [0, 0.02].every((z) => {
        const shift = add(scale(place.up, y), scale(place.outward, z));
        return ear(...add(place.point, shift)) > 0.006;
      }),
    );
  });
}

/** Перемычка: короткая дуга между оправами, которая обходит переносицу. */
function bendBridge(frame: Frame, k: number, face: Shape): MovePoint {
  const [endX, y, z] = frame.out(-0.124 * k, 0, 0.034);
  const [, up, ahead] = frame.direct(0, 0, 1);
  const forward = unit([0, up, ahead]);
  let bulge = 0.006;
  while (face(...add([0, y, z], scale(forward, bulge))) < 0.013) bulge += 0.002;
  return (point) => {
    const share = point[0] / 0.045;
    const ahead = bulge * (1 - share * share) + point[2];
    const middle = add([endX * share, y, z], scale(forward, ahead));
    return add(middle, scale(cross(forward, [1, 0, 0]), point[1] * k));
  };
}

/** Посадки очков на голову гнома: на глазах и на лбу. */
export function seats(gnome: GnomeName, head: GoggleHead): GoggleSeats {
  const isLady = (KINDS[gnome].like ?? gnome) === "girl";
  const measures = isLady ? ladySeat : gnomeSeat;
  const { size, eyes } = measures;
  const onEyes = new Frame([eyes.at[0], NECK + eyes.at[1], eyes.at[2]], eyes.toward);

  function seat(frame: Frame, level: StrapLevel, height: StrapHeight): GoggleSeat {
    const rim = frame.out(0.1 * size, 0, 0.004);
    return {
      frame,
      size,
      strap: wrapStrap(head.skull, { level, height, from: atan2(rim[0], rim[2] + 0.03) }),
      bridge: bendBridge(frame, size, head.face),
      eye: ([x, y, z]) => frame.out(x * size, y * size, z * size),
    };
  }
  const seatOnEyes = (height: StrapHeight) => seat(onEyes, levelOverEar(head, height), height);

  const { level, slope, flatAt, height } = measures.head.strap;
  return {
    eyes: seatOnEyes(isLady ? onTiedHair(head.hairline) : onSkin),
    ...(isLady && { loose: seatOnEyes(onLooseHair) }),
    head: seat(
      placeOnForehead(head.skull, measures.head),
      (z) => NECK + level + slope * (z - flatAt),
      () => height,
    ),
  };
}
