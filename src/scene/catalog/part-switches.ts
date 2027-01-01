import { z } from "zod";
import type { Motion } from "./model-passport.ts";

/** Группы сменных частей: из каждой группы в каждый момент видна одна часть. */
export const switchesSchema = z.record(z.string(), z.array(z.string()).min(1));
export type PartSwitches = z.infer<typeof switchesSchema>;

const repeatedIn = (names: readonly string[]) => [
  ...new Set(names.filter((name, index) => names.indexOf(name) !== index)),
];

// Requirement: scene/model-actions / Проверка сменных частей
/** Что не так с группами и с тем, что из них называют движения. */
export function findSwitchGaps(switches: PartSwitches, motions: readonly Motion[]): string[] {
  const named = motions.flatMap(({ motion, parts = {} }) =>
    Object.entries(parts).flatMap(([group, part]) => {
      const known = switches[group];
      if (!known) return [`в движении ${motion} называет группу ${group}, а её в паспорте нет`];
      return known.includes(part)
        ? []
        : [`в движении ${motion} называет часть ${part}, а её нет в группе ${group}`];
    }),
  );
  const repeated = repeatedIn(Object.values(switches).flat());
  return [...named, ...repeated.map((part) => `называет часть ${part} в группах дважды`)];
}

// Requirement: scene/model-actions / Сменные части
/** Части групп, которых сейчас не видно. Без названной движением части видна первая в группе. */
export const hiddenParts = (switches: PartSwitches, motion: Motion | undefined): string[] =>
  Object.entries(switches).flatMap(([group, parts]) => {
    const shown = motion?.parts?.[group] ?? parts[0];
    return parts.filter((part) => part !== shown);
  });
