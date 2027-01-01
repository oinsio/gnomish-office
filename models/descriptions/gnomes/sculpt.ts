import type { Piece } from "../../build/model-description.ts";
import { elderMouth, facePieces, laughPieces } from "./face-pieces.ts";
import { beardPieces, hairCap } from "./hair-pieces.ts";
import { type Forearm, forearm, gloves } from "./hands.ts";
import type { Head } from "./head.ts";
import { type HeadShape, headShape } from "./head-shape.ts";
import { jollyKit } from "./jolly-kit.ts";
import { type GnomeKind, type GnomeName, KINDS } from "./kinds.ts";
import { NECK } from "./knots.ts";
import { plainKit, plainKits } from "./plain-kit.ts";
import { sageKit } from "./sage-kit.ts";
import { beltPiece, type LegMeasures, trousers } from "./trousers.ts";

type FigureName = "boy" | "girl" | "elder";

const manLegs: LegMeasures = { hip: 0.12, knee: 0.112, cuff: [0.128, 0.085, 0.136] };

/** Чем фигуры отличаются там, где их не закрывает одежда. */
const limbs: Record<FigureName, { forearm: Forearm; legs: LegMeasures; hair: number }> = {
  boy: {
    forearm: [0.066, 0.058],
    legs: manLegs,
    hair: 0.024,
  },
  girl: {
    forearm: [0.058, 0.052],
    legs: { hip: 0.112, knee: 0.102, cuff: [0.115, 0.085, 0.12] },
    hair: 0.018,
  },
  elder: {
    forearm: [0.074, 0.058],
    legs: manLegs,
    hair: 0.024,
  },
};

/** Вещи на ремне. У седого гнома и у гнома с синей бородой они свои, а у остальных зависят от фигуры. */
function kitOf(name: GnomeName, gnome: GnomeKind, figure: FigureName): Piece[] {
  if (name === "sage") return sageKit(gnome);
  if (name === "jolly") return jollyKit(gnome);
  return plainKit(gnome, plainKits[figure]);
}

/** Дополняет кусок обычными мерками и делит треугольники между телом и головой. */
function withUsualMeasures(piece: Piece): Piece {
  const share = piece.node === "Body" ? 0.72 : 0.85;
  return {
    detail: 1,
    step: 0.01,
    bendLimit: 0.6,
    ...piece,
    triangleCount: Math.round((piece.triangleCount ?? 1000) * share),
  };
}

function headOf(shape: HeadShape, hairFullness: number): Head {
  return {
    O: NECK,
    skull: shape.skull,
    cap: hairCap(shape, hairFullness),
    face: shape.face({ hasFolds: false, isCalm: true }),
    hairline: shape.hairline,
    eye: shape.eye,
    ear: shape.ear.shape,
    ...(shape.beard && { beard: shape.beard.shape }),
  };
}

/** Куски гнома без сменных вещей и его голова, по которой сажают причёски, бороды и очки. */
type Sculpture = Piece[] & { head: Head };

/** Лепит гнома: голову, руки, штаны и сумки. Одежда, перчатки и обувь описаны в гардеробе. */
export function sculpt(name: GnomeName): Sculpture {
  const gnome = KINDS[name];
  const figure = (gnome.like ?? name) as FigureName;
  const shape = headShape(name);
  const { forearm: arm, legs, hair } = limbs[figure];
  const pieces = [
    ...facePieces(shape, name),
    ...beardPieces(shape, NECK + (name === "jolly" ? 0.42 : 0.3)),
    ...laughPieces(shape, name),
    ...(name === "elder" ? [elderMouth()] : []),
    forearm(arm, gnome.skin),
    ...gloves(gnome),
    trousers(gnome, legs, gnome.trousers),
    beltPiece(gnome),
    ...kitOf(name, gnome, figure),
  ].map(withUsualMeasures);
  return Object.assign(pieces, { head: headOf(shape, hair) });
}
