import { layeredNoise } from "../../build/geometry/noise.ts";
import { clamp } from "../../build/geometry/numbers.ts";
import type { Piece } from "../../build/model-description.ts";
import { brass, DARK_LEATHER, leather, over, put, rgb, steel } from "../paint.ts";

type Mat = Piece["paintSpot"];

/** Чем застёгнут ботинок. */
export const BootClasp = {
  round: "round",
  square: "square",
  /** Латунные шишки вместо пряжек. */
  bosses: "bosses",
} as const;
export type BootClasp = (typeof BootClasp)[keyof typeof BootClasp];

/** Ботинок из кожи. Резиновые сапоги устроены иначе и описаны отдельно. */
export type BootStyle = {
  hide: string;
  clasp: BootClasp;
  /** Есть ли латунный носок. */
  hasCap: boolean;
  /** Меховая опушка закрывает верх голенища, поэтому верхнего ремня и пряжек под ней нет. */
  isFurred: boolean;
  /** Ремни из латуни, а не из кожи. */
  isPlated: boolean;
  paintSole: Mat;
};

const leatherSole: Mat = (spot, paint) => leather(paint, spot, DARK_LEATHER);

const steelSole: Mat = (spot, paint) => {
  steel(paint, spot);
  over(paint, rgb("#4c4f59"), 0.5);
};

const paleSole: Mat = ({ x, y, z, ridge }, paint) => {
  put(paint, rgb("#d9c7a0"));
  const blotch = layeredNoise(x * 20, y * 20, z * 20, 2);
  over(paint, rgb("#6d5636"), clamp(-ridge * 1.4) * 0.7 + clamp(-blotch) * 0.5);
  paint.rough = 0.85;
};

const plain = { hasCap: false, isFurred: false, isPlated: false, paintSole: leatherSole };

export const BOOTS: Record<"brass" | "leather" | "plated" | "fur", BootStyle> = {
  brass: { ...plain, hide: "#5b372b", clasp: BootClasp.round, hasCap: true },
  leather: { ...plain, hide: "#6e4430", clasp: BootClasp.square },
  plated: {
    hide: "#4a2d24",
    clasp: BootClasp.bosses,
    hasCap: true,
    isFurred: false,
    isPlated: true,
    paintSole: steelSole,
  },
  fur: { ...plain, hide: "#7d4a35", clasp: BootClasp.round, isFurred: true, paintSole: paleSole },
};

export const paintBrass: Mat = (spot, paint) => brass(paint, spot);
