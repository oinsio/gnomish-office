// Гардероб: всё, что гномы надевают, снимают и меняют друг с другом. Причёски тоже сменные.
import type { Piece } from "../../build/model-description.ts";
import { type GnomeName, KINDS } from "../gnomes/kinds.ts";
import { sculpt } from "../gnomes/sculpt.ts";
import { HAIRDO } from "../hairdos/hair.ts";
import { ties } from "../hairdos/ties.ts";
import { aprons } from "./aprons.ts";
import { boots } from "./boots.ts";
import { glove, gloves } from "./gloves.ts";
import { type GoggleSeats, seats } from "./goggle-seats.ts";
import { goggles } from "./goggles.ts";
import { sew, shirts } from "./shirts.ts";
import { tubes } from "./tubes.ts";
import type { WornPiece } from "./worn-piece.ts";

/** Куски одной сборки. `around` стоит рядом и даёт тень, но в этот файл не попадает. */
export type PieceSet<Each extends Piece = Piece> = { list: Each[]; around: Piece[] };

/** Кусок причёски. Волосы у корней помнят, на чьей голове они вылеплены. */
export type HairdoPiece = Piece & { of?: GnomeName };

const gnomeNames = Object.keys(KINDS) as GnomeName[];

/** Посадки очков на голове каждого гнома. */
export const fittings = (): Record<GnomeName, GoggleSeats> =>
  Object.fromEntries(
    gnomeNames.map((gnome) => [gnome, seats(gnome, sculpt(gnome).head)]),
  ) as Record<GnomeName, GoggleSeats>;

/** Вещи, у которых одна общая картинка. Рубашек много, поэтому у них своя. */
export const wardrobePieces = (): PieceSet<WornPiece> => ({
  list: [...goggles(fittings()), ...boots(), ...aprons(), ...gloves(), ...tubes()],
  around: [...sculpt("boy"), ...sew("linen", KINDS.boy)],
});

export const shirtPieces = (): PieceSet<WornPiece> => ({
  list: shirts(),
  around: [...sculpt("boy"), ...glove("strap", KINDS.boy.wrist)],
});

/** Чем держатся причёски и волосы у корней на каждой голове, под которую причёски сделаны. */
export function hairdoPieces(): PieceSet<HairdoPiece> {
  const kinds = new Set(Object.values(HAIRDO).map(({ kind }) => kind));
  const caps = [...kinds].map((kind) => ({
    ...sculpt(kind).head.cap,
    set: `cap-${kind}`,
    of: kind,
  }));
  return { list: [...ties(), ...caps], around: [] };
}

/**
 * Рубашка, перчатки и волосы, которые затеняют гнома, пока он лепится. Лоб у гномов открыт
 * настолько, насколько его открывает зачёс седого: иначе с другой причёской на лбу была бы видна
 * тень.
 */
function usualClothes(gnome: GnomeName): Piece[] {
  const figure = KINDS[gnome];
  return [
    sculpt(figure.bust ? gnome : "sage").head.cap,
    ...sew("linen", figure),
    ...glove("strap", figure.wrist),
  ];
}

/** Сам гном без сменных вещей. У списка есть поле `head` с мерками головы. */
export const gnomePieces = (gnome: GnomeName) => ({
  list: sculpt(gnome),
  around: usualClothes(gnome),
});
