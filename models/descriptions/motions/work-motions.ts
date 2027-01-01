import { add, scale, subtract } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import { around, degree, toUnit, turn } from "../../build/skeleton/rotations.ts";
import { levelAt, pointAt, wave } from "./keyframes.ts";
import type { Arm, Foot, Script, Shot } from "./shot.ts";
import { BESIDE_CUBE, ON_FLOOR, onBelt, type Room, STANDING } from "./stances.ts";
import { CUBE_ON_FLOOR, CUBE_ON_TABLE, FRONT, SEAT } from "./workplace.ts";

// Работа над кубом. Одно описание даёт два движения: стоя у верстака и сидя на полу.

/** Сколько от пальцев до жала паяльника и от ладони до острия отвёртки. */
const IRON = 0.23;
const SCREWDRIVER = 0.36;
/**
 * На каком расстоянии от себя гном держит лупу и чертёж. От куба он для этого отступает, поэтому между
 * ними и кубом остаётся просвет.
 */
const LENS = 0.6;
const SHEET = 0.5;

/** Где работает гном. */
type Place = {
  isOnFloor: boolean;
  /** Высота середины куба. */
  middle: number;
  /** Переводит высоту у верстака в высоту на этом месте. */
  high: (y: number) => number;
};

type WorkShot = (share: number, place: Place) => Shot;

function atBothPlaces(name: string, seconds: number, shot: WorkShot): Script[] {
  return [false, true].map((isOnFloor) => {
    const shift = isOnFloor ? -SEAT : 0;
    const place: Place = {
      isOnFloor,
      middle: isOnFloor ? CUBE_ON_FLOOR : CUBE_ON_TABLE,
      high: (y) => y + shift,
    };
    return {
      name: isOnFloor ? `${name}_Floor` : name,
      seconds,
      shot: (share) => {
        const own = shot(share, place);
        return {
          ...own,
          hips: add(own.hips ?? [0, -0.03, 0], [0, shift, 0]),
          feet: isOnFloor ? ON_FLOOR : (own.feet ?? STANDING),
        };
      },
    };
  });
}

/** Левая ладонь придерживает куб сбоку. */
const steady = ({ isOnFloor, middle }: Place): Arm => ({
  wrist: [BESIDE_CUBE, middle + (isOnFloor ? 0.14 : -0.03), FRONT - 0.15],
  fingers: [-0.04, 0.1, 1],
  back: [1, 0, 0],
  elbow: [0.7, -0.8, 0],
});

/** Бьёт молотком два раза: сначала вполсилы, потом с большим замахом. */
const hammer = ({ far }: Room): Script[] =>
  atBothPlaces("Hammer", 1.7, (share, place) => {
    const { high } = place;
    const up: Vector = [-0.53 - far * 0.5, high(1.45), 0.2];
    const onWay: Vector = [-0.44 - far * 0.5, high(1.2), 0.42];
    const hit: Vector = [-0.15 - far * 0.6, high(1.1), FRONT - 0.29];
    // Куда смотрит рукоять при замахе, ударе и отскоке.
    const back: Vector = [-0.5, 0.74, -0.45];
    const down: Vector = [0.06, 0.88, 0.47];
    const bounce: Vector = [-0.02, 0.97, 0.2];
    return {
      body: pointAt(
        share,
        [0, [13, 5, 0]],
        [0.12, [10, 2, 0]],
        [0.34, [3, -13, -2]],
        [0.5, [14, 5, 0], 2.2],
        [0.6, [10, 1, 0]],
        [0.86, [0, -17, -3]],
        [1, [13, 5, 0], 2.2],
      ),
      head: [17 + 2 * wave(share, 2, 0.1), 3, -3],
      right: {
        grip: pointAt(
          share,
          [0, hit],
          [0.17, onWay, 0.8],
          [0.34, up],
          [0.5, hit, 2.4],
          [0.68, onWay, 0.8],
          [0.86, add(up, [-0.02, 0.05, -0.02])],
          [1, hit, 2.4],
        ),
        thumb: pointAt(
          share,
          [0, down],
          [0.1, bounce],
          [0.34, back],
          [0.5, down, 2.6],
          [0.6, bounce],
          [0.86, [-0.52, 0.6, -0.6]],
          [1, down, 2.6],
        ),
        elbow: [-0.9, -0.5, -0.3],
      },
      left: steady(place),
    };
  });

/**
 * Отвёртку крутит не кисть, а предплечье: большой палец лежит вдоль рукояти сверху и вместе с ней
 * уходит вправо, по часовой стрелке.
 */
const screw = ({ far }: Room): Script[] =>
  atBothPlaces("Screw", 1.8, (share, place) => {
    const point = toUnit([0.42 + far * 0.5, 0.3, 0.85]);
    const tip: Vector = [-0.05 - far * 0.8, place.high(1.32 - far * 0.4), FRONT - 0.004];
    const turned = levelAt(share, [0, -6], [0.32, 52], [0.5, -6], [0.82, 52], [1, -6]);
    const push = levelAt(
      share,
      [0, 0],
      [0.08, 0.012],
      [0.32, 0.012],
      [0.42, 0],
      [0.5, 0],
      [0.58, 0.012],
      [0.82, 0.012],
      [0.92, 0],
    );
    return {
      body: [11 + push * 220, -4 - turned * 0.05, -turned * 0.03],
      head: [17, 3, -7],
      right: {
        held: "driver",
        grip: subtract(tip, scale(point, SCREWDRIVER - push)),
        point,
        thumb: turn(around(point, (turned - far * 300) * degree), [0, 1, 0]),
        elbow: [-1, -0.35, -0.1],
      },
      left: steady(place),
    };
  });

/**
 * Паяльник держит, как ручку: жало смотрит вниз и от себя, как на рисунках, и идёт вдоль нижней рамки
 * куба.
 */
const solder = ({ far }: Room): Script[] =>
  atBothPlaces("Solder", 4.2, (share, place) => {
    const x = levelAt(share, [0.04, -0.17], [0.42, 0.01, 1], [0.54, 0.01], [0.94, -0.17, 1]);
    const off = levelAt(share, [0.04, 0], [0.42, 0], [0.48, 0.06], [0.54, 0], [0.94, 0], [1, 0.05]);
    const point = toUnit([0.62, -0.42, 0.66]);
    const tip: Vector = [
      x - far * 1.2,
      place.high(1.2) + 0.012 * wave(share, 3),
      FRONT - 0.006 - off,
    ];
    return {
      body: [14, -6 + x * 22, -3],
      head: [17, 5 + x * 50, -6],
      right: {
        held: "pen",
        grip: subtract(tip, scale(point, IRON)),
        point,
        thumb: [0.6, 0.75, 0],
        elbow: [-0.9, -0.7, -0.1],
      },
      left: steady(place),
    };
  });

/**
 * Чертёж держит на вытянутых руках у пояса: гном не близорукий, а очки у него защитные. Читает три
 * строки, потом подносит чертёж ближе.
 */
const read = ({ far }: Room): Script[] =>
  atBothPlaces("Read", 5, (share, { high, isOnFloor }) => {
    const lift = isOnFloor ? 0.13 : 0;
    const back = isOnFloor ? 0 : far * 0.5;
    const scan = levelAt(
      share,
      [0, 8],
      [0.27, -8, 1],
      [0.34, 8],
      [0.6, -8, 1],
      [0.67, 8],
      [0.93, -8, 1],
      [1, 8],
    );
    const near = levelAt(share, [0, 0], [0.6, 0], [0.74, 1], [0.9, 1], [1, 0]);
    const grip = (side: number): Arm => ({
      on: "hold",
      grip: [side * 0.3, -0.07, 0],
      thumb: [0, 1, 0],
      elbow: [side * 0.9, -0.7, -0.2],
    });
    const stepBack = (foot: Foot): Foot => ({ ...foot, place: add(foot.place, [0, 0, -back]) });
    return {
      body: [(isOnFloor ? -11 : -3) + near * 3, scan * 0.12, 0],
      head: [(isOnFloor ? 15 : 23) + share * 2, scan, 0],
      hips: [0, -0.03, -back],
      feet: { l: stepBack(STANDING.l), r: stepBack(STANDING.r) },
      hold: {
        place: [0, high(1) + lift + near * 0.03 + 0.006 * wave(share, 2), SHEET],
        rotation: [48 - near * 4, scan * 0.1, 0],
      },
      left: grip(1),
      right: grip(-1),
    };
  });

/** Водит лупой перед кубом и ведёт за ней взгляд. */
const inspect = ({ far }: Room): Script[] =>
  atBothPlaces("Inspect", 4.6, (share, { high, isOnFloor }) => {
    const x = levelAt(share, [0, -0.13], [0.3, 0.1], [0.5, 0.12], [0.75, -0.05], [1, -0.13]);
    const y = levelAt(share, [0, 0.03], [0.3, 0.05], [0.5, -0.08], [0.75, -0.06], [1, 0.03]);
    const onKnee: Arm = {
      wrist: [0.34, high(1.17), 0.28],
      fingers: [0.1, -0.45, 0.9],
      back: [0.1, 0.9, 0.4],
    };
    return {
      body: [3 - y * 30, x * 50, x * 18],
      head: [13 - y * 80, x * 70, 6],
      hips: [x * 0.12, -0.04, 0],
      right: {
        grip: [x * (1 - far * 4) - 0.04 - far * 1.6, high(1.24) + y, LENS],
        thumb: [0.12, 0.97, 0.18],
        elbow: [-0.8, -0.8, -0.1],
      },
      left: isOnFloor ? onKnee : onBelt(1),
    };
  });

export const workScripts = (room: Room): Script[] =>
  [hammer, screw, solder, read, inspect].flatMap((work) => work(room));
