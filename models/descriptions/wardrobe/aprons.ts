// Фартуки. Каждый вылеплен один раз на фигуре зелёного гнома, а потом подогнан по остальным.
import { metalPiece } from "./apron-metal.ts";
import type { ApronPiece } from "./apron-piece.ts";
import { apronSkirt, skirtPiece, trimPiece } from "./apron-skirt.ts";
import { APRONS, type ApronStyle, apronCloth } from "./apron-styles.ts";
import { toolPieces } from "./apron-tools.ts";
import { apronStraps, bibPiece, strapsPiece } from "./apron-top.ts";
import { onEveryFigure, type WornPiece, wornLimit } from "./worn-piece.ts";

/** Куски одного фартука. */
function sewApron(style: ApronStyle): ApronPiece[] {
  const cloth = apronCloth(style);
  const straps = apronStraps(style);
  const skirt = apronSkirt(style);
  return [
    strapsPiece(straps),
    ...(style.hasBib ? [bibPiece(style, cloth)] : []),
    skirtPiece(style, cloth, skirt),
    ...(style.hasTrim ? [trimPiece(style, skirt)] : []),
    metalPiece(style, cloth.metal, { straps, skirt }),
    ...(style.hasTools ? toolPieces(skirt.shape) : []),
  ];
}

/** Все фартуки для гардероба, подогнанные по каждой фигуре. */
export const aprons = (): WornPiece[] =>
  Object.entries(APRONS).flatMap(([id, style]) =>
    sewApron(style).map(({ fit, ...piece }) => {
      const node = `Apron-${id}`;
      return {
        ...piece,
        node,
        set: `apron-${id}`,
        bendLimit: wornLimit,
        put: onEveryFigure(node, fit),
      };
    }),
  );
