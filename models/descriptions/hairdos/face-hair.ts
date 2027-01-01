import type { Shape } from "../../build/model-description.ts";
import type { LockLook } from "../gnomes/beard-locks.ts";
import { comb } from "../gnomes/beards.ts";
import { type GnomeName, KINDS } from "../gnomes/kinds.ts";
import { layEyebrows } from "./eyebrows.ts";
import { createMoustache } from "./moustache.ts";
import { createStrandLayer } from "./strand-layer.ts";
import type { HairMesh } from "./strand-mesh.ts";
import { growWideBeard } from "./wide-beard.ts";

/** То, что бровям и бороде нужно знать о голове гнома. */
type BeardedHead = { face: Shape; skull: Shape; beard?: Shape };

type Measures = [width: number, thickness: number, look?: LockLook];

const lookOf = (...[width, thickness, { n, ...look } = {}]: Measures) => ({
  width,
  thickness,
  ...look,
  ...(n !== undefined && { segments: n }),
});

/** Откуда берутся случайные числа у каждого гнома. */
const seeds: Record<GnomeName, number> = {
  boy: 11,
  girl: 23,
  blonde: 97,
  brunette: 43,
  elder: 37,
  sage: 53,
  jolly: 71,
};

/** Брови, борода и усы. Они у каждого гнома свои и от причёски не зависят. */
export function faceHair(
  kind: GnomeName,
  { face, skull, beard }: BeardedHead,
): Record<string, HairMesh> {
  const strands = createStrandLayer(seeds[kind]);
  layEyebrows(strands, kind, face);
  const { chin } = KINDS[kind];
  if (!chin) return strands.meshes;
  if (!beard) throw new Error(`у гнома ${kind} нет основы бороды`);
  const layMoustache = createMoustache(strands);
  if (chin === "wide") {
    growWideBeard(strands, beard, layMoustache);
    return strands.meshes;
  }
  comb[chin]?.({
    lock: (path, facing, ...measures) => strands.lay({ path, facing, ...lookOf(...measures) }),
    r: strands.pick,
    shape: beard,
    skull,
    tache: (side, way, ...measures) => layMoustache(side, way, lookOf(...measures)),
  });
  return strands.meshes;
}
