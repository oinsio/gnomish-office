import type { FlatChart } from "../geometry/flat-chart.ts";
import type { Chart, Piece, Surface } from "../model-description.ts";

/** Общая картинка, на которой одновременно красят все работники сборки. Память у них одна. */
export type SharedSheet = {
  size: number;
  color: Uint8Array;
  normal: Uint8Array;
  surface: Uint8Array;
  /** Какие точки уже закрашены. */
  mask: Uint8Array;
  /** Приметы окраса, по три на картинку. */
  marks: Uint8Array[];
};

/** Сетка куска, разрезанная на лоскуты. */
export type PieceShape = { surface: Surface; normals: Float64Array; charts: FlatChart[] };

/** То же, но лоскуты уже знают своё место на картинке. */
export type PlacedShape = PieceShape & { charts: Chart[] };

/** С чем работник начинает: где описание модели и какую картинку он красит. */
export type WorkerStart = { descriptionUrl: string; sheet: string };

/** Работа одного работника: вылепить кусок или закрасить часть его лоскутов. */
export type SheetJob =
  | { kind: "shape"; piece: number }
  | { kind: "paint"; piece: number; shape: PlacedShape; canvas: SharedSheet };

export type JobRequest = { id: number; job: SheetJob };
export type JobAnswer =
  { id: number; shape: PieceShape | undefined } | { id: number; problem: string };

/** Кусок общей картинки по номеру из задания. */
export const pieceAt = (list: Piece[], index: number): Piece => list[index] as Piece;
