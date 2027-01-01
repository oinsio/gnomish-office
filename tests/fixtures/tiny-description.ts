import type {
  Bone,
  ModelDescription,
  Motion,
  Part,
  Picture,
  Track,
} from "../../models/build/model-description.ts";

/** Квадрат из двух треугольников, который весь держится на одной кости. */
export const squarePart = (name: string, changes: Partial<Part> = {}): Part => ({
  name,
  material: 0,
  points: [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0],
  normals: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1],
  uv: [0, 0, 1, 0, 1, 1, 0, 1],
  triangles: [0, 1, 2, 0, 2, 3],
  bones: [[["root", 1]], [["root", 1]], [["root", 1]], [["root", 1]]],
  ...changes,
});

export const turnMotion = (name: string, changes: Partial<Track> = {}): Motion => ({
  name,
  tracks: [
    {
      name: "root",
      path: "rotation",
      times: [0, 0.5],
      values: [0, 0, 0, 1, 1, 0, 0, 0],
      mode: "LINEAR",
      ...changes,
    },
  ],
});

const rootBone: Bone = { name: "root", parent: -1, place: [0, 0, 0], rotation: [0, 0, 0, 1] };
const picture: Picture = {
  color: new Uint8Array([10, 20, 30]),
  width: 1,
  height: 1,
  channels: 3,
  quality: 1,
};

/**
 * Модель, которую не надо ни лепить, ни красить: её части уже готовы. Поэтому она собирается без
 * потоков и без браузера.
 */
export const tinyDescription = (changes: Partial<ModelDescription> = {}): ModelDescription => ({
  title: "Камешек",
  license: "own",
  sheets: {},
  parts: () => [squarePart("Stone"), squarePart("Chip", { triangles: [0, 1, 2] })],
  pictures: () => [picture],
  materials: [{ name: "Stone", pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }],
  bones: () => [rootBone],
  motions: () => [turnMotion("Roll"), turnMotion("Spin", { times: [0, 0.25] })],
  ...changes,
});
