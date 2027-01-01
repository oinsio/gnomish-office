import { add, scale, subtract } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import { levelAt, wave } from "./keyframes.ts";
import type { Arm, Script, Shot } from "./shot.ts";
import { BESIDE_CUBE, type Room, STANDING } from "./stances.ts";
import { CUBE_AHEAD, CUBE_ON_TABLE, HALF, SET } from "./workplace.ts";

// Гном несёт куб, ставит его на стол и берёт со стола.

/** Один круг ходьбы. */
const stepSeconds = 1.0667;
const walking = "Walking_A";

/** Ноги идут, как при ходьбе, а корпус откинут назад из-за тяжести. */
const carry = ({ far }: Room): Script => ({
  name: "Carry",
  seconds: stepSeconds,
  base: walking,
  shot: (share) => {
    const bob = 0.012 * wave(share, 2, 0.1);
    const hold = (side: number): Arm => ({
      on: "hold",
      wrist: [side * BESIDE_CUBE, -0.06, -0.2 - far],
      fingers: [-side * 0.06, 0.12, 1],
      back: [side, 0, 0],
      elbow: [side * 0.8, -0.6, -0.4],
    });
    return {
      body: [-8, 2.5 * wave(share), 1.5 * wave(share, 1, 0.25)],
      head: [-2, -2 * wave(share), 0],
      hold: { place: [0, 0.97 + bob, 0.265 + far + HALF], rotation: [-5, 0, 2 * wave(share)] },
      left: hold(1),
      right: hold(-1),
    };
  },
});

/** Где куб поднят над краем стола и где он стоит на столе. */
const highCube = ({ far }: Room): Vector => [0, CUBE_ON_TABLE + 0.06, 0.3 + far + HALF];
const standingCube: Vector = [0, CUBE_ON_TABLE, CUBE_AHEAD];

/** Ладонь на боку куба. `free` говорит, насколько она его уже отпустила. */
const palmOnCube = ({ far }: Room, side: number, free = 0): Arm => ({
  on: "hold",
  wrist: [side * (BESIDE_CUBE + 0.12 * free), -0.14 - 0.2 * free, -0.25 - far * 0.4 - 0.35 * free],
  fingers: [-side * 0.06, 0.3 - 0.5 * free, 1],
  back: [side, 0, 0],
  elbow: [side * 0.8, -0.7, -0.3],
});

/**
 * Ставит куб на стол. Сначала несёт его выше края, потом тянется вперёд, опускает, отпускает и
 * выпрямляется.
 */
function setShot(room: Room, share: number): Shot {
  const release = SET.free / SET.long;
  const high = highCube(room);
  const aboveTable: Vector = [standingCube[0], high[1], standingCube[2]];
  const lean = levelAt(share, [0, 0], [release * 0.75, 1], [release + 0.06, 1], [1, 0]);
  const free = levelAt(share, [0, 0], [release, 0], [release + 0.25, 1], [1, 1]);
  const ahead = levelAt(share, [0, 0], [release * 0.75, 1], [1, 1]);
  const [, , z] = add(high, scale(subtract(aboveTable, high), ahead));
  const y = levelAt(
    share,
    [0, high[1]],
    [release * 0.55, high[1]],
    [release, standingCube[1]],
    [1, standingCube[1]],
  );
  return {
    stand: {
      body: levelAt(share, [0, 0], [release, 0], [1, 1]),
      arms: levelAt(share, [0, 0], [release + 0.12, 0], [1, 1]),
    },
    hips: [0, -0.03 - 0.03 * lean, 0.13 * lean],
    body: [-5 + 23 * lean, 0, 0],
    head: [-2 + 14 * lean, 0, 0],
    feet: STANDING,
    hold: { place: [0, y, z] },
    left: palmOnCube(room, 1, free),
    right: palmOnCube(room, -1, free),
  };
}

/** Идёт с кубом, поднятым над столом. */
const hoist = (room: Room): Script => ({
  name: "Hoist",
  seconds: stepSeconds,
  base: walking,
  shot: (share) => ({
    body: [-5, 2 * wave(share), 1.2 * wave(share, 1, 0.25)],
    head: [-2, -2 * wave(share), 0],
    hold: {
      place: add(highCube(room), [0, 0.01 * wave(share, 2, 0.1), 0]),
      rotation: [0, 0, 1.5 * wave(share)],
    },
    left: palmOnCube(room, 1),
    right: palmOnCube(room, -1),
  }),
});

export const cubeScripts = (room: Room): Script[] => [
  carry(room),
  { name: "Set", seconds: SET.long, isOnce: true, shot: (share) => setShot(room, share) },
  // Берёт куб тем же движением наоборот.
  { name: "Grab", seconds: SET.long, isOnce: true, shot: (share) => setShot(room, 1 - share) },
  hoist(room),
];
