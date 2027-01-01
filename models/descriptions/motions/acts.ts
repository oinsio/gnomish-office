import type { GnomeKind } from "../gnomes/kinds.ts";
import { cubeScripts } from "./cube-motions.ts";
import { createFilm, motionNamed, type Rig } from "./film.ts";
import { gestureScripts } from "./gesture-motions.ts";
import { jumpScript } from "./jump-motion.ts";
import { paperScripts } from "./paper-motions.ts";
import { restScript, sleepMotion, waitScript } from "./rest-motions.ts";
import type { GnomeMotion } from "./skeleton-parts.ts";
import { roomOf } from "./stances.ts";
import { workScripts } from "./work-motions.ts";

/** Исходное движение, из которого сделан сон гнома. */
export const LYING = "Lie_Idle";

/**
 * Движения, которых у KayKit нет или которые гномам не подошли: работа за верстаком и на полу, жесты и
 * отдых. Порядок движений виден в файле модели.
 */
export function acts(rig: Rig, gnome: GnomeKind): GnomeMotion[] {
  const room = roomOf(gnome);
  const scripts = [
    ...workScripts(room),
    waitScript,
    ...cubeScripts(room),
    jumpScript,
    ...paperScripts(room),
    ...gestureScripts(room),
    restScript(room),
  ];
  return [...scripts.map(createFilm(rig, gnome)), sleepMotion(motionNamed(rig.clips, LYING))];
}
