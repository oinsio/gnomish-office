import { inFrame, landOn } from "../../build/geometry/frame.ts";
import { step } from "../../build/geometry/numbers.ts";
import { disc, ellipsoid, sphere } from "../../build/geometry/solids.ts";
import { scale } from "../../build/geometry/vectors.ts";
import type { Piece, Shape } from "../../build/model-description.ts";
import { brass, over, put, rgb } from "../paint.ts";
import { besideLobe, earOutward } from "./ear.ts";
import type { Strokes } from "./eyelashes.ts";
import { lookOf } from "./head-measures.ts";
import type { HeadShape } from "./head-shape.ts";
import { type GnomeName, KINDS } from "./kinds.ts";
import { NECK } from "./knots.ts";
import { ladySkin } from "./lady-skin.ts";
import { manSkin } from "./man-skin.ts";
import { nearest } from "./nearest.ts";

const { abs, exp, max, sin } = Math;

/** Имена кусков, которые упоминают друг друга. */
const faceName = "лицо";
const lidsName = "закрытые веки";
const shutLashesName = "ресницы закрытых век";

/** Насколько подробно лепят лицо и ресницы. У гномки черты мельче. */
type Detail = Pick<Piece, "step" | "triangleCount" | "detail" | "probe">;
const ladyDetail = { step: 0.0054, triangleCount: 9500, detail: 1.75, probe: 0.0014 };
const manDetail = { step: 0.0066, triangleCount: 6400, detail: 1.5, probe: 0.002 };

/** Морщины на лбу: три волнистые складки. */
const wrinkles: Shape = (x, y, z) => {
  if (y <= NECK + 0.36 || z <= 0.15) return 0;
  let depth = 0;
  for (const height of [0.42, 0.452, 0.482]) {
    const away = y - NECK - height - 0.012 * sin(x * 16) - 0.03 * x * x * 8;
    depth += exp(-(away ** 2) / 0.00001) * step(0.17, 0.08, abs(x));
  }
  return 0.0028 * depth;
};

function facePiece(
  head: HeadShape,
  detail: Detail,
  hasWrinkles: boolean,
): Omit<Piece, "paintSpot"> {
  const withFolds = head.face({ hasFolds: true, isCalm: false });
  return {
    name: faceName,
    node: "Head",
    keep: true,
    apart: [lidsName, shutLashesName],
    shape: head.face({ hasFolds: false, isCalm: false }),
    relief: hasWrinkles ? (x, y, z) => withFolds(x, y, z) + wrinkles(x, y, z) : withFolds,
    min: [-0.8, NECK - 0.32, -0.42],
    max: [0.8, NECK + 0.75, 0.48],
    ...detail,
    soft: true,
  };
}

/** Ресницы из отдельных чёрточек. */
function lashesPiece({ shape, min, max }: Strokes, color: string, tris: number) {
  const dark = rgb(color);
  return {
    mirror: true,
    keep: true,
    shape,
    min,
    max,
    step: 0.0026,
    triangleCount: tris,
    detail: 0.5,
    paintSpot: (_, paint) => {
      put(paint, dark);
      paint.rough = 0.6;
      paint.metal = 0;
    },
  } satisfies Omit<Piece, "name" | "node">;
}

/**
 * Закрытые веки спящего. Кожа под ними та же, поэтому тени от лица на них не нужны: они легли бы
 * ободком.
 */
function shutLids({ eye }: HeadShape): Omit<Piece, "paintSpot"> {
  const { shape: cover, lo, hi } = eye.cover;
  return {
    name: lidsName,
    node: "Lids",
    mirror: true,
    keep: true,
    set: "shut",
    apart: [faceName],
    shape: cover,
    relief: (x, y, z) => {
      const { X: u, Y } = eye.E.at(x, y, z);
      const seam = exp(-(((Y - eye.seam(u)) / 0.0035) ** 2));
      return cover(x, y, z) + 0.004 * seam * step(1.1, 0.9, abs(u) / eye.w);
    },
    min: lo,
    max: hi,
    step: 0.0045,
    triangleCount: 700,
    detail: 1.5,
    soft: true,
  };
}

/** Гвоздик: латунный шарик в мочке уха. */
function earStud({ ear }: HeadShape): Piece {
  const place = landOn(ear.shape, besideLobe, scale(earOutward, -1));
  const [x, y, z] = place.origin;
  return {
    name: "гвоздики",
    node: "Head",
    mirror: true,
    keep: true,
    shape: inFrame(
      place,
      nearest(sphere([0, 0, 0.007], 0.0115), disc([0, 0, 0.002], 0.0145, 0.003, 0.002)),
    ),
    min: [x - 0.03, y - 0.03, z - 0.03],
    max: [x + 0.03, y + 0.03, z + 0.03],
    step: 0.0032,
    triangleCount: 220,
    detail: 1.4,
    probe: 0.0008,
    paintSpot: (spot, paint) => brass(paint, spot),
  };
}

/** Лицо, ресницы и веки. У гномки с гвоздиками в ушах ещё и они. */
export function facePieces(head: HeadShape, name: GnomeName): Piece[] {
  const gnome = KINDS[name];
  const look = lookOf(gnome, name);
  const isOld = (gnome.like ?? name) === "elder";
  const skin = (isShut: boolean) =>
    look ? ladySkin(head, gnome, look, isShut) : manSkin(head, name, { isShut, isCalm: false });
  const lashColor = isOld ? "#2a1a1c" : "#170a0e";
  const { lashes, shutLashes } = head.eye;
  return [
    { ...facePiece(head, look ? ladyDetail : manDetail, isOld), paintSpot: skin(false) },
    {
      ...lashesPiece(lashes, lashColor, look ? 1300 : 420),
      name: "ресницы",
      node: "Lashes",
      set: "open",
    },
    { ...shutLids(head), paintSpot: skin(true) },
    {
      ...lashesPiece(shutLashes, lashColor, look ? 1100 : 360),
      name: shutLashesName,
      node: "Lids",
      set: "shut",
    },
    ...(look?.studs ? [earStud(head)] : []),
  ];
}

/**
 * Рот смеющегося гнома: зубы, язык и сомкнутый рот. Сомкнутый рот лежит на лице накладкой и по краю
 * полого уходит под кожу. Краска и складки взяты с самого лица, а не с накладки, поэтому шва не видно.
 */
export function laughPieces(head: HeadShape, name: GnomeName): Piece[] {
  const { laugh } = head;
  if (!laugh) return [];
  const face = head.face({ hasFolds: false, isCalm: true });
  return [
    laugh.part,
    {
      name: "закрытый рот",
      node: "Mouth",
      keep: true,
      set: "calm",
      apart: [faceName, laugh.part.name],
      shape: (x, y, z) => {
        const toMouth = laugh.mouth(x, y);
        const toFace = face(x, y, z);
        return max(
          toFace - 0.0042 + 0.0065 * step(0.012, 0.05, toMouth),
          toMouth - 0.054,
          -toFace - 0.009,
          0.12 - z,
        );
      },
      relief: head.face({ hasFolds: true, isCalm: true }),
      min: [-0.18, NECK - 0.11, 0.12],
      max: [0.18, NECK + 0.15, 0.36],
      step: 0.0052,
      triangleCount: 900,
      detail: 1.5,
      soft: true,
      paintSpot: manSkin(head, name, { isShut: false, isCalm: true }),
    },
  ];
}

const mouthRed = rgb("#4a1512");
const lipRed = rgb("#d8715c");
const teeth = rgb("#f3e6d2");

/** Рот деда виден между усами и бородой. */
export const elderMouth = (): Piece => ({
  name: "рот",
  node: "Head",
  shape: ellipsoid([0, NECK + 0.052, 0.268], [0.062, 0.03, 0.04]),
  min: [-0.1, NECK, 0.18],
  max: [0.1, NECK + 0.11, 0.34],
  step: 0.006,
  triangleCount: 160,
  detail: 1,
  soft: true,
  paintSpot: ({ y }, paint) => {
    put(paint, mouthRed);
    over(paint, lipRed, step(NECK + 0.045, NECK + 0.033, y));
    over(paint, teeth, step(NECK + 0.062, NECK + 0.066, y) * 0.9);
    paint.rough = 0.35;
  },
});
