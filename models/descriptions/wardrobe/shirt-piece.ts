import type { Piece } from "../../build/model-description.ts";

/** Кусок рубашки, пока не сказано, к какой рубашке он относится. */
export type ShirtPiece = Omit<Piece, "node">;
