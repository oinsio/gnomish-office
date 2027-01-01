// Рубашки. Каждая вылеплена один раз на фигуре зелёного гнома, а потом подогнана по остальным.
import { inFrame, landOn } from "../../build/geometry/frame.ts";
import { ellipsoid, ring } from "../../build/geometry/solids.ts";
import type { Piece } from "../../build/model-description.ts";
import { fitting, type MovePoint, trunk } from "../gnomes/figure.ts";
import { type Figure, KINDS } from "../gnomes/kinds.ts";
import { brass } from "../paint.ts";
import { join } from "./repeated-shapes.ts";
import { collarPieces } from "./shirt-collars.ts";
import { cuffPiece } from "./shirt-cuffs.ts";
import { cutShirt, type ShirtCut } from "./shirt-cut.ts";
import { fabricPieces } from "./shirt-fabric.ts";
import { flapX } from "./shirt-front.ts";
import type { ShirtPiece } from "./shirt-piece.ts";
import { SHIRTS, type ShirtName } from "./shirt-styles.ts";
import { sleeveHeight } from "./shirt-weave.ts";
import { vestPieces } from "./vest.ts";
import { onEveryFigure, unlessModelled, type WornPiece, wornLimit } from "./worn-piece.ts";

const { max, min } = Math;

const stud = join([
  ellipsoid([0, 0, 0.003], [0.0115, 0.0115, 0.0065]),
  ring([0, 0, 0.004], 0.0115, 0.0026),
]);

/** Заклёпки вдоль края запаха. */
function studsPiece({ top }: ShirtCut): ShirtPiece {
  const studs = [1.165, 1.105, 1.045, 0.985].map((y) =>
    inFrame(landOn(top, [flapX(y) - 0.024, y, 0.8], [0, 0, -1]), stud),
  );
  return {
    name: "заклёпки рубашки",
    keep: true,
    shape: join(studs),
    min: [-0.05, 0.95, 0.1],
    max: [0.11, 1.2, 0.36],
    step: 0.0036,
    triangleCount: 302,
    detail: 1.2,
    probe: 0.0008,
    paintSpot: (spot, paint) => brass(paint, spot),
  };
}

/** Куски одной рубашки на фигуре одного гнома. */
export function sew(id: ShirtName, figure: Figure): Piece[] {
  const shirt = cutShirt(SHIRTS[id], figure);
  const pieces = [
    ...fabricPieces(shirt),
    ...(shirt.style.hasStuds ? [studsPiece(shirt)] : []),
    ...collarPieces(shirt),
    cuffPiece(shirt),
    ...vestPieces(shirt),
  ];
  return pieces.map((piece) => ({ ...piece, node: `Shirt-${id}`, bendLimit: wornLimit }));
}

/** Рукав тянется дальше локтя, чтобы было на что надеть его край. */
const figureInShirt = (figure: Figure) => trunk(figure, [0.62, sleeveHeight, 0]);

/** Низ рубашки не опускается ниже, чем был, иначе у деда он вылезает из-под ремня. */
const keepTucked =
  (move: MovePoint): MovePoint =>
  (point) => {
    const [x, y, z] = move(point);
    return [x, max(y, min(point[1], 0.94)), z];
  };

const fitShirt = unlessModelled((figure) => keepTucked(fitting(figureInShirt, figure).on));

/** На груди гномки эти куски изогнуты сильнее всего, поэтому прореживать их нужно на ней. */
const bentPieces = ["рубашка", "жилет"];

/** Все рубашки для гардероба, подогнанные по каждому гному. */
export function shirts(): WornPiece[] {
  const curvy = fitting(figureInShirt, KINDS.girl);
  return (Object.keys(SHIRTS) as ShirtName[]).flatMap((id) =>
    sew(id, KINDS.boy).map((piece) => ({
      ...piece,
      ...(bentPieces.includes(piece.name) && { curvy }),
      set: `shirt-${id}`,
      put: onEveryFigure(piece.node, fitShirt),
    })),
  );
}
