import type { Shape } from "../../build/model-description.ts";
import { type BeardShape, type GnomeName, KINDS } from "../gnomes/kinds.ts";
import type { BeardTools } from "./beard-locks.ts";
import { layEyebrows } from "./eyebrows.ts";
import { createMoustache } from "./moustache.ts";
import { combShort } from "./short-beard.ts";
import { createStrandLayer } from "./strand-layer.ts";
import type { HairMesh } from "./strand-mesh.ts";
import { combTied } from "./tied-beard.ts";
import { combWide } from "./wide-beard.ts";

/** То, что бровям и бороде нужно знать о голове гнома. */
type BeardedHead = { face: Shape; skull: Shape; beard?: Shape };

/** Как причёсывают бороду каждого вида. */
const comb: Record<BeardShape, (tools: BeardTools) => void> = {
  wide: combWide,
  tied: combTied,
  short: combShort,
};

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
  comb[chin]({ strands, layMoustache: createMoustache(strands), beard, skull });
  return strands.meshes;
}
