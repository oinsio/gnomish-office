import { durationOf, pose } from "../../build/skeleton/pose.ts";
import type { GnomeKind } from "../gnomes/kinds.ts";
import type { Seats } from "./limbs.ts";
import { createShotPlacer } from "./place-shot.ts";
import { createPuppet, tracksOf, type WrittenFrame } from "./puppet.ts";
import type { Script } from "./shot.ts";
import type { GnomeMotion, JointBone } from "./skeleton-parts.ts";

const framesPerSecond = 24;
/** На столько рука или нога может не дотянуться: этого не видно. */
const invisibleGap = 0.03;

/** Скелет, исходные движения и кости, на которых в ладони лежат инструменты. */
export type Rig = { bones: JointBone[]; clips: GnomeMotion[]; seats: Seats };

export function motionNamed(clips: GnomeMotion[], name: string): GnomeMotion {
  const motion = clips.find((clip) => clip.name === name);
  if (!motion) throw new Error(`среди исходных движений нет движения ${name}`);
  return motion;
}

/**
 * Отдаёт функцию, которая снимает движение по описанию. Повороты рук и ног она считает по точкам из
 * описания, поэтому инструмент попадает точно в куб.
 */
export function createFilm({ bones, clips, seats }: Rig, gnome: GnomeKind) {
  const rest = pose(bones);
  const placeShot = createShotPlacer({
    bones,
    seats,
    rest,
    stand: pose(bones, motionNamed(clips, "Idle"), 0),
    // Бороде нужно место, поэтому дед опускает голову меньше.
    lowestBow: gnome.belly ? 18 : 26,
  });

  return ({ name, seconds, shot, base, isOnce = false }: Script): GnomeMotion => {
    const count = Math.ceil(seconds * framesPerSecond);
    const time = Float32Array.from({ length: count + 1 }, (_, frame) => (seconds * frame) / count);
    const from = base === undefined ? undefined : motionNamed(clips, base);
    const frames = Array.from(time, (_, frame): WrittenFrame => {
      const share = frame / count;
      // Последний кадр движения по кругу совпадает с первым.
      const inCircle = share % 1;
      const start = from ? pose(bones, from, durationOf(from) * inCircle) : [...rest];
      const puppet = createPuppet(bones, start);
      const gap = placeShot(puppet, shot(isOnce ? share : inCircle));
      if (gap > invisibleGap) {
        throw new Error(
          `${gnome.name}, движение ${name}: рука или нога не дотягивается на ${gap.toFixed(2)}`,
        );
      }
      return puppet.written;
    });
    const walking = (from?.tracks ?? []).filter((track) => /leg|foot|toes|root/.test(track.name));
    return { name, isOnce, tracks: [...tracksOf(frames, time), ...walking] };
  };
}
