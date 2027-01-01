import type { BeardTools } from "./beard-locks.ts";
import type { BeardShape } from "./kinds.ts";
import { combShort } from "./short-beard.ts";
import { combTied } from "./tied-beard.ts";

/** Пряди бород. Широкая борода деда описана вместе с бровями. */
export const comb: Partial<Record<BeardShape, (tools: BeardTools) => void>> = {
  tied: combTied,
  short: combShort,
};
