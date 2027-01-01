import { levelAt, pointAt } from "./keyframes.ts";
import type { Arm, Foot, Script, Shot } from "./shot.ts";
import { ANKLE_ON_FLOOR, onSide } from "./stances.ts";
import { JUMP } from "./workplace.ts";

// Прыжок. Высоту полёта добавляет цех, здесь только само тело: присел, распрямился, поджал ноги,
// приземлился.
//
// Прыжок начинается с обычной стойки и ею заканчивается. Руки отходят назад в приседе, взмахивают
// вперёд при толчке, а к касанию пола уже висят расслабленно. В цехе следующее движение начинается
// сразу после касания, поэтому позже опускать их нельзя.

const seconds = JUMP.ready + JUMP.fly + JUMP.land;
/** Когда гном оторвался от пола, когда коснулся его и когда глубже всего присел после касания. */
const takeOff = JUMP.ready / seconds;
const landing = (JUMP.ready + JUMP.fly) / seconds;
const deepest = landing + (1 - landing) * 0.35;
/** Момент полёта: 0 это отрыв от пола, 1 касание. */
const inFlight = (share: number) => takeOff + (landing - takeOff) * share;

function feetAt(share: number): { l: Foot; r: Foot } {
  const place = pointAt(
    share,
    [0, [0.2, ANKLE_ON_FLOOR, -0.07]],
    [takeOff, [0.2, ANKLE_ON_FLOOR, -0.07]],
    [inFlight(0.15), [0.17, 0.255, -0.1]],
    [inFlight(0.5), [0.2, 0.42, 0.06]],
    [inFlight(0.9), [0.2, 0.27, 0.02]],
    [landing, [0.2, ANKLE_ON_FLOOR, -0.04]],
    [1, [0.2, ANKLE_ON_FLOOR, -0.07]],
  );
  const tilt = levelAt(
    share,
    [0, 0],
    [takeOff, 0],
    [inFlight(0.15), 34],
    [inFlight(0.5), 18],
    [inFlight(0.9), 8],
    [landing, 0],
    [1, 0],
  );
  const foot = (side: number): Foot => ({
    place: onSide(side, place),
    rotation: [tilt, side * 8, 0],
  });
  return { l: foot(1), r: foot(-1) };
}

function armsAt(share: number): { left: Arm; right: Arm } {
  const wrist = pointAt(
    share,
    [0, [0.46, 0.95, -0.1]],
    [takeOff * 0.7, [0.45, 0.95, -0.27]],
    [takeOff, [0.44, 0.97, 0.1]],
    [inFlight(0.25), [0.42, 1.36, 0.38]],
    [inFlight(0.45), [0.48, 1.3, 0.32]],
    [inFlight(0.8), [0.56, 1.0, 0.12]],
    [1, [0.56, 1.0, 0.12]],
  );
  const fingers = pointAt(
    share,
    [0, [0.1, -0.9, -0.2]],
    [takeOff * 0.7, [0.1, -0.75, -0.6]],
    [takeOff, [0.1, -0.7, 0.6]],
    [inFlight(0.25), [0, 0.35, 1]],
    [inFlight(0.45), [0.25, 0.1, 1]],
    [inFlight(0.8), [0.4, -0.8, 0.3]],
    [1, [0.4, -0.8, 0.3]],
  );
  const back = pointAt(
    share,
    [0, [0.95, 0.2, 0]],
    [takeOff, [0.95, 0.2, 0]],
    [inFlight(0.25), [0.55, 0.8, -0.3]],
    [inFlight(0.45), [0.5, 0.8, -0.3]],
    [inFlight(0.8), [0.9, 0.5, 0]],
    [1, [0.9, 0.5, 0]],
  );
  const arm = (side: number): Arm => ({
    wrist: onSide(side, wrist),
    fingers: onSide(side, fingers),
    back: onSide(side, back),
    elbow: [side, -0.4, -0.5],
  });
  return { left: arm(1), right: arm(-1) };
}

/** Насколько гном в этот момент просто стоит. */
const standAt = (share: number) => ({
  body: levelAt(share, [0, 1], [takeOff * 0.7, 0], [deepest, 0], [1, 1]),
  arms: levelAt(share, [0, 1], [takeOff * 0.6, 0], [inFlight(0.45), 0], [landing, 1], [1, 1]),
  feet: levelAt(
    share,
    [0, 1],
    [takeOff, 1],
    [inFlight(0.3), 0],
    [inFlight(0.6), 0],
    [landing, 1],
    [1, 1],
  ),
});

function jumpShot(share: number): Shot {
  const height = levelAt(
    share,
    [0, 0],
    [takeOff, -0.2],
    [inFlight(0.15), 0.0],
    [inFlight(0.5), 0.0],
    [landing, -0.03],
    [deepest, -0.17],
    [1, 0],
  );
  return {
    stand: standAt(share),
    hips: [0, height, 0],
    body: pointAt(
      share,
      [0, [4, 0, 0]],
      [takeOff, [24, 0, 0]],
      [inFlight(0.2), [-2, 0, 0]],
      [inFlight(0.6), [8, 0, 0]],
      [landing, [6, 0, 0]],
      [deepest, [14, 0, 0]],
      [1, [2, 0, 0]],
    ),
    head: pointAt(
      share,
      [0, [0, 0, 0]],
      [takeOff, [4, 0, 0]],
      [inFlight(0.2), [-10, 0, 0]],
      [inFlight(0.7), [6, 0, 0]],
      [deepest, [6, 0, 0]],
      [1, [0, 0, 0]],
    ),
    feet: feetAt(share),
    ...armsAt(share),
  };
}

export const jumpScript: Script = { name: "Jump", seconds, isOnce: true, shot: jumpShot };
