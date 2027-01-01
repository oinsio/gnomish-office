import type { BootPiece } from "./boot-piece.ts";
import { BOOTS } from "./boot-styles.ts";
import { leatherBoots } from "./leather-boots.ts";
import { rubberBoots } from "./rubber-boots.ts";
import { type WornPiece, wornLimit } from "./worn-piece.ts";

/** Кладёт куски одной пары в свою часть модели. Пара подходит всем гномам. */
const pairOf = (pair: string, pieces: BootPiece[]): WornPiece[] =>
  pieces.map((piece) => {
    const node = `Boots-${pair}`;
    const set = `boots-${pair}`;
    return { ...piece, node, set, mirror: true, bendLimit: wornLimit, put: [{ node }] };
  });

/** Все ботинки для гардероба. */
export const boots = (): WornPiece[] => [
  ...Object.entries(BOOTS).flatMap(([pair, style]) => pairOf(pair, leatherBoots(style))),
  ...pairOf("rubber", rubberBoots()),
];
