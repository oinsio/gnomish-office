import type { Piece, Shape } from "../../build/model-description.ts";
import type { EyeSocket } from "./eye-socket.ts";

/** Голова гнома для того, что на неё надевают: причёски, бороды и очков. */
export type Head = {
  /** Высота шеи. */
  O: number;
  /** Череп без носа, ушей и глаз. */
  skull: Shape;
  /** Подложка волос. Она уходит вместе с причёской, а у самого гнома только затеняет кожу. */
  cap: Piece;
  /** Лицо с закрытым ртом. */
  face: Shape;
  /** Насколько точка выше линии, с которой растут волосы. */
  hairline: Shape;
  eye: EyeSocket;
  /** Левое ухо. Для правого его спрашивают с тем же `x` без знака. */
  ear: Shape;
  /** Борода без прядей, если она есть. */
  beard?: Shape;
};
