import type { Vector } from "../../build/model-description.ts";
import { flare, type MovePoint, moveBetween, torso } from "../gnomes/figure.ts";
import { type GnomeName, KINDS } from "../gnomes/kinds.ts";
import { fitFrom, unlessModelled, type WornPiece } from "./worn-piece.ts";

/** На чём лежит точка фартука: на туловище или на подоле, который висит свободно. */
export type FitApron = (gnome: GnomeName) => MovePoint;

/** Кусок фартука. `fit` говорит, как перенести его на другую фигуру. */
export type ApronPiece = Omit<WornPiece, "node" | "put"> & { fit: FitApron };

/** Ниже этой высоты фартук отходит от тела. */
const hemTop = 0.885;

// Точка остаётся на той же высоте над телом или над подолом.
export const fitBody: FitApron = fitFrom(torso);
export const fitHem: FitApron = unlessModelled((figure) =>
  moveBetween(flare(KINDS.boy), flare(figure)),
);

/** Кусок лежит и на туловище, и на подоле. */
export const fitByHeight: FitApron = (gnome) => {
  const [onBody, onHem] = [fitBody(gnome), fitHem(gnome)];
  return (point: Vector) => (point[1] < hemTop ? onHem(point) : onBody(point));
};
