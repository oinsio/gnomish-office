import { LOOSE } from "../gnomes/choices.ts";
import type { GnomeName } from "../gnomes/kinds.ts";
import { KNOTS, type Knot } from "../gnomes/knots.ts";
import { press } from "../wardrobe/goggle-press.ts";
import type { GoggleSeats } from "../wardrobe/goggle-seats.ts";
import { growBob } from "./bob.ts";
import { growBraids } from "./braids.ts";
import { growBristle } from "./bristle.ts";
import { layBun } from "./bun.ts";
import { growCombedBack, messy } from "./combed-back.ts";
import { layFaceStrands } from "./face-strands.ts";
import { layFluffyTail } from "./fluffy-tail.ts";
import { createHeadMap, type HairyHead, type HeadMap } from "./head-map.ts";
import { growMane } from "./mane.ts";
import { ladyDip, noDip, pullBackLoosely, pullBackSmoothly } from "./pulled-back.ts";
import { growSleekTail } from "./sleek-tail.ts";
import { createStrandLayer, type StrandLayer } from "./strand-layer.ts";
import type { HairMesh } from "./strand-mesh.ts";
import { fewStrays, layStrayHairs, manyStrays } from "./stray-hairs.ts";

/** Высокий пышный хвост. */
function growHighTail(strands: StrandLayer, head: HeadMap) {
  const knot: Knot = KNOTS.high;
  pullBackLoosely(strands, head, knot);
  layFluffyTail(strands, knot, 1);
  layFaceStrands(strands);
  layStrayHairs(strands, head, knot, manyStrays);
}

/** Пучок на макушке. */
function growBun(strands: StrandLayer, head: HeadMap) {
  const knot: Knot = KNOTS.bun;
  pullBackSmoothly(strands, head, knot, ladyDip);
  layBun(strands, knot);
  layFaceStrands(strands);
  layStrayHairs(strands, head, knot, fewStrays);
}

/** Хвостик гнома на макушке. Прядей у лица при нём нет. */
function growTopknot(strands: StrandLayer, head: HeadMap) {
  const knot: Knot = KNOTS.topknot;
  pullBackSmoothly(strands, head, knot, noDip);
  layFluffyTail(strands, knot, 0.52);
  layStrayHairs(strands, head, knot, fewStrays);
}

type Hairdo = {
  /**
   * На чьей голове сделана причёска. Её можно надеть на любого гнома того же пола, потому что головы у
   * них наверху одинаковые.
   */
  kind: GnomeName;
  /** Откуда берутся случайные числа. */
  seed: number;
  /** Насколько светлая подложка видна между прядями. */
  glow?: number;
  grow: (strands: StrandLayer, head: HeadMap) => void;
};

export type HairdoName =
  | "high"
  | "loose"
  | "low"
  | "braids"
  | "bun"
  | "bob"
  | "flame"
  | "tousled"
  | "swept"
  | "wave"
  | "crop"
  | "topknot";

/** Причёски. */
export const HAIRDO: Record<HairdoName, Hairdo> = {
  high: { kind: "girl", seed: 23, glow: 0.84, grow: growHighTail },
  loose: { kind: "blonde", seed: 97, glow: 0.42, grow: growMane },
  low: { kind: "brunette", seed: 43, glow: 0.6, grow: growSleekTail(KNOTS.low) },
  braids: { kind: "girl", seed: 61, glow: 0.6, grow: growBraids(KNOTS.braids) },
  bun: { kind: "girl", seed: 29, glow: 0.84, grow: growBun },
  bob: { kind: "blonde", seed: 83, glow: 0.42, grow: growBob },
  flame: { kind: "boy", seed: 11, grow: growCombedBack({}) },
  tousled: { kind: "elder", seed: 37, grow: growCombedBack({ mess: messy }) },
  swept: {
    kind: "sage",
    seed: 53,
    grow: growCombedBack({
      mess: messy,
      long: 1.1,
      puff: 0.95,
      flick: 0.55,
      root: 0.34,
      nape: 0.1,
    }),
  },
  wave: {
    kind: "jolly",
    seed: 71,
    grow: growCombedBack({
      long: 0.84,
      puff: 1.15,
      flick: 0.9,
      rise: 0.8,
      lift: 0.02,
      side: 0.27,
      wide: 1.3,
      curl: 1.6,
      root: 0.42,
      wisps: 0.22,
      tip: 2.5,
    }),
  },
  crop: { kind: "boy", seed: 19, grow: growBristle },
  topknot: { kind: "boy", seed: 47, grow: growTopknot },
};

/**
 * Делает причёску на голове `head`. Пряди, которым мешают очки, лежат в отдельных сетках, а имя сетки
 * говорит, при какой посадке очков её показывать.
 */
export function hairdo(
  id: HairdoName,
  head: HairyHead,
  seats: GoggleSeats,
): Record<string, HairMesh> {
  const { seed, grow } = HAIRDO[id];
  const onEyes = LOOSE.includes(id) ? seats.loose : seats.eyes;
  if (!onEyes) throw new Error(`для причёски ${id} нет посадки очков поверх волос`);
  const strands = createStrandLayer(seed, {
    eyes: press(onEyes, head.skull),
    head: press(seats.head, head.skull),
  });
  grow(strands, createHeadMap(head));
  return strands.meshes;
}
