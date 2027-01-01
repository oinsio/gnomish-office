import { sphere } from "../../models/build/geometry/solids.ts";
import type {
  ModelDescription,
  Motion,
  Origin,
  PaintedSheet,
  Piece,
} from "../../models/build/model-description.ts";
import { createPartList } from "../../models/build/part-list.ts";

/** Что различает пробные модели. Остальное у них общее. */
export type TrialModel = {
  title: string;
  license?: string | undefined;
  origin?: Partial<Origin>;
  /** Имя материала. По нему названа картинка. */
  material: string;
  /** Части модели и их цвета. */
  parts: Record<string, [number, number, number]>;
  motions: string[];
  /** Кость, за которой идут все вершины. */
  bone: string;
  /** Кость, которую двигают движения. */
  movedBone: string;
};

/** Шарик. Каждый следующий лежит правее прежнего и не касается его. */
function describePiece(name: string, color: [number, number, number], index: number): Piece {
  const middle = index * 0.3;
  const ball = sphere([middle, 0, 0], 0.1);
  return {
    name,
    node: name,
    shape: ball,
    min: [middle - 0.12, -0.12, -0.12],
    max: [middle + 0.12, 0.12, 0.12],
    step: 0.012,
    triangleCount: 1500,
    paintSpot: (_spot, paint) => {
      [paint.r, paint.g, paint.b] = color;
    },
  };
}

/** Полный оборот вокруг оси. Ось у каждого движения своя, поэтому и отпечатки у них разные. */
function describeMotion(name: string, bone: string, index: number): Motion {
  const half = [0, 0, 0, 0];
  half[index % 3] = 1;
  const v = [[0, 0, 0, 1], half, [0, 0, 0, -1]].flat();
  return {
    name,
    tracks: [{ name: bone, path: "rotation", times: [0, 0.5, 1], values: v, mode: "LINEAR" }],
  };
}

/** Крошечная модель, которая собирается за доли секунды. */
export function describeTrial(model: TrialModel): ModelDescription {
  const list = Object.entries(model.parts).map(([name, color], index) =>
    describePiece(name, color, index),
  );
  return {
    title: model.title,
    license: model.license as string,
    ...(model.origin && { origin: model.origin as Origin }),
    sheets: { Trial: { size: 64, draftSize: 32, pieces: () => ({ list, around: [] }) } },
    parts: ({ Trial: shaped = [] }) => {
      const parts = createPartList(() => [[model.bone, 1]]);
      for (const each of shaped) parts.add(each, { node: each.piece.node });
      return parts.list();
    },
    pictures: ({ Trial }) => [(Trial as PaintedSheet).color],
    materials: [{ name: model.material, pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }],
    bones: () => [{ name: "root", parent: -1, place: [0, 0, 0], rotation: [0, 0, 0, 1] }],
    motions: () => model.motions.map((name, index) => describeMotion(name, model.movedBone, index)),
  };
}
