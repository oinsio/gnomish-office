import type { Surface } from "../model-description.ts";
import { type FlatChart, flattenPatch } from "./flat-chart.ts";
import { growPatches } from "./grow-patches.ts";
import { joinCrumbs } from "./join-crumbs.ts";
import { findCovered } from "./overlaps.ts";
import { createPatchwork, type Patchwork } from "./patchwork.ts";

const overlapRounds = 8;
const usualLimit = 0.6;

/** Закрытые места освобождает, чтобы они выросли в отдельные лоскуты. Отвечает, были ли такие. */
function releaseCovered(surface: Surface, { patches, release }: Patchwork): boolean {
  let isFound = false;
  for (const patch of patches.filter(({ faces }) => faces.length >= 3)) {
    const covered = findCovered(surface, patch);
    if (covered.size === 0) continue;
    isFound = true;
    release(patch, covered);
  }
  return isFound;
}

/** Режет сетку на почти плоские лоскуты и кладёт каждый на плоскость. */
export function unwrap(surface: Surface, limit = usualLimit): FlatChart[] {
  const patchwork = createPatchwork(surface);
  growPatches(patchwork, limit);
  joinCrumbs(patchwork);
  for (let round = 0; round < overlapRounds && releaseCovered(surface, patchwork); round++) {
    growPatches(patchwork, limit);
  }
  return patchwork.patches
    .filter(({ faces }) => faces.length > 0)
    .map((patch) => flattenPatch(surface, patch));
}
