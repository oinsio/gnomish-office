import { clamp } from "../../build/geometry/numbers.ts";
import { add, scale } from "../../build/geometry/vectors.ts";
import { boneNumber, type Place } from "../../build/skeleton/pose.ts";
import { combine, reverse } from "../../build/skeleton/rotations.ts";
import { moveArm, moveLeg, type Seats } from "./limbs.ts";
import { blendPlaces, type Puppet, rotationOf } from "./puppet.ts";
import type { Shot } from "./shot.ts";
import { type JointBone, SIDES } from "./skeleton-parts.ts";

/** Гном, которого ставят: его кости, две готовые позы и насколько низко он опускает голову. */
type Actor = {
  bones: JointBone[];
  seats: Seats;
  /** Поза, в которой гнома лепили, и обычная стойка. */
  rest: Place[];
  stand: Place[];
  lowestBow: number;
};

const torsoBones = ["spine", "chest", "head"];
const armBones = ["upperarm", "lowerarm", "hand"].flatMap((name) => [`${name}.l`, `${name}.r`]);

/** Ставит таз. Если ноги идут сами, он остаётся там, где был в исходном движении. */
function placeHips(puppet: Puppet, { body, hips = [0, 0, 0], stand, feet }: Shot, still: Place) {
  const own: Place = {
    rotation: rotationOf(scale(body, 0.2)),
    place: add(puppet.boneOf("hips").place, hips),
  };
  puppet.place("hips", feet ? blendPlaces(own, still, stand?.body ?? 0) : puppet.placeOf("hips"));
}

/** Ставит корпус. Наклон делят таз, поясница и грудь, а голова держит взгляд сама. */
function placeTorso(puppet: Puppet, { body, head, feet }: Shot, lowestBow: number) {
  const { rotation: hips } = puppet.placeOf("hips");
  const lean = (share: number) => {
    const own = rotationOf(scale(body, share));
    return feet ? own : combine(hips, own);
  };
  puppet.rotate("spine", lean(0.6));
  puppet.rotate("chest", lean(1));
  const [bow, aside, roll] = head;
  puppet.rotate("head", rotationOf([clamp(bow, body[0] - 30, body[0] + lowestBow), aside, roll]));
}

/**
 * Отдаёт функцию, которая ставит гнома так, как сказано в кадре, и говорит, сколько не хватило самой
 * короткой руке или ноге.
 */
export function createShotPlacer({ bones, seats, rest, stand, lowestBow }: Actor) {
  const restOf = (name: string) => rest[boneNumber(bones, name)] as Place;
  const standOf = (name: string) => stand[boneNumber(bones, name)] as Place;

  /**
   * Приближает готовые повороты к обычной стойке. Руки висят на груди, поэтому их не нужно
   * пересчитывать.
   */
  function bringToStand(puppet: Puppet, names: string[], share = 0) {
    if (share === 0) return;
    for (const name of names) {
      const support = stand[puppet.boneOf(name).parent] as Place;
      puppet.bringCloser(name, combine(reverse(support.rotation), standOf(name).rotation), share);
    }
  }

  return (puppet: Puppet, shot: Shot): number => {
    const { stand: still = {}, hold, left, right, feet } = shot;
    placeHips(puppet, shot, standOf("hips"));
    placeTorso(puppet, shot, lowestBow);
    if (hold)
      puppet.place("hold", { place: hold.place, rotation: rotationOf(hold.rotation ?? [0, 0, 0]) });
    const gaps = SIDES.map((side) =>
      moveArm(puppet, side, side.suffix === "l" ? left : right, { seats, restOf }),
    );
    bringToStand(puppet, torsoBones, still.body);
    bringToStand(puppet, armBones, still.arms);
    if (feet) {
      const standing = still.feet ?? 0;
      for (const side of SIDES) {
        gaps.push(moveLeg(puppet, side, feet[side.suffix], { standing, restOf, standOf }));
      }
    }
    return Math.max(...gaps);
  };
}
