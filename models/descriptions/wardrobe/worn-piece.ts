import type { Piece, Shape } from "../../build/model-description.ts";
import { fitting, type MovePoint } from "../gnomes/figure.ts";
import { FIGURES, type Figure, type GnomeName, KINDS } from "../gnomes/kinds.ts";

/** Часть модели, в которую кладут вещь. Без `map` вещь остаётся там, где её вылепили. */
export type WornPlace = { node: string; map?: MovePoint };

/** Кусок вещи, которую гномы надевают. Его лепят один раз, а кладут на каждую фигуру. */
export type WornPiece = Piece & {
  put: WornPlace[];
  /** Жёсткий кусок сдвигается целиком, а мягкий гнётся по фигуре. */
  rigid?: boolean;
};

/** Насколько изогнутым может быть лоскут картинки у вещей гардероба. */
export const wornLimit = 0.6;

const stay: MovePoint = (point) => point;

/** Вещи вылеплены на фигуре зелёного гнома, поэтому ему их переносить не нужно. */
export const unlessModelled =
  (moveTo: (figure: Figure) => MovePoint) =>
  (gnome: GnomeName): MovePoint =>
    gnome === "boy" ? stay : moveTo(KINDS[gnome]);

/** Переносит вещь на другого гнома. `shape` строит фигуру, на которой вещь лежит. */
export const fitFrom = (shape: (figure: Figure) => Shape) =>
  unlessModelled((figure) => fitting(shape, figure).on);

/** Вещь лежит в модели по разу для каждой фигуры, на которую шьют одежду. */
export const onEveryFigure = (
  thing: string,
  moveTo: (gnome: GnomeName) => MovePoint | undefined,
): WornPlace[] =>
  (Object.keys(FIGURES) as GnomeName[]).map((gnome) => {
    const map = moveTo(gnome);
    return { node: `${thing}-${gnome}`, ...(map && { map }) };
  });
