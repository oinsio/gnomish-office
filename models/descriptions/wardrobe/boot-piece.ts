import type { Piece } from "../../build/model-description.ts";
import { sole } from "./foot.ts";
import type { WornPiece } from "./worn-piece.ts";

/** Кусок ботинка, пока не сказано, к какой паре он относится. */
export type BootPiece = Omit<WornPiece, "node" | "put">;

/** Подошва любого ботинка. Пары отличаются только краской. */
export const solePiece = (paintSpot: Piece["paintSpot"]): BootPiece => ({
  name: "подошва",
  shape: sole,
  min: [-0.02, -0.01, -0.19],
  max: [0.32, 0.075, 0.36],
  step: 0.0068,
  triangleCount: 792,
  detail: 0.6,
  paintSpot,
});
