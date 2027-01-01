import { normals } from "../build/geometry/surface.ts";
import type { ModelDescription, PaintedSheet, ShapedPiece } from "../build/model-description.ts";
import { createPartList, type Placement } from "../build/part-list.ts";
import { EYE_SHEET, GLASS_SHEET } from "./gnomes/choices.ts";
import { eyeSheet } from "./gnomes/eye-pictures.ts";
import { glassSheet } from "./gnomes/glass-pictures.ts";
import { depth, lens } from "./gnomes/round-meshes.ts";
import { weigh } from "./gnomes/weigh.ts";
import { picture, picturesInSheet, sheetMaterial, shine } from "./materials.ts";
import { skeletonBones } from "./motions/rig.ts";
import { kaykit } from "./origins.ts";
import { moveSurface } from "./wardrobe/move-surface.ts";
import { fittings, shirtPieces, wardrobePieces } from "./wardrobe/wardrobe.ts";
import type { WornPiece } from "./wardrobe/worn-piece.ts";

/** Номера материалов по порядку списка `materials`. */
const Dressed = { outfit: 0, shirt: 1, eye: 2, glass: 3 } as const;

/** Картинки глаз и стёкол идут после двух общих картинок. */
const eyePicture = 2 * picturesInSheet;
const glassPicture = eyePicture + 1;

/** Одна вещь подходит нескольким фигурам, поэтому её кладут по разу на каждую. */
function placeOnFigures({ piece, surface }: ShapedPiece, material: number): Placement[] {
  const { put, rigid = false } = piece as WornPiece;
  return put.map(({ node, map }) => {
    if (!map) return { node, material };
    const P = moveSurface(surface, map, rigid);
    return {
      node,
      material,
      points: P,
      ...(!rigid && { normals: normals({ points: P, triangles: surface.triangles }) }),
    };
  });
}

const glowing = (index: number, strength: number) => ({
  emissiveTexture: picture(index),
  emissiveFactor: [strength, strength, strength],
});

/** Гардероб: всё, что гномы надевают, снимают и меняют друг с другом. */
const description: ModelDescription = {
  title: "Гардероб гномов",
  license: "own",
  origin: kaykit,
  sheets: {
    Outfit: { size: 2048, draftSize: 1024, pieces: wardrobePieces },
    Shirt: { size: 2048, draftSize: 1024, pieces: shirtPieces },
  },
  parts: ({ Outfit = [], Shirt = [] }) => {
    const list = createPartList(weigh);
    const dress = (shaped: ShapedPiece[], material: number) => {
      for (const each of shaped) {
        for (const placement of placeOnFigures(each, material)) list.add(each, placement);
      }
    };
    dress(Outfit, Dressed.outfit);
    dress(Shirt, Dressed.shirt);
    // На глазах за стеклом виден крупный глаз гнома, а за поднятым стеклом темно.
    for (const [gnome, seat] of Object.entries(fittings())) {
      for (const place of ["eyes", "head"] as const) {
        const { frame, size } = seat[place];
        const name = `Goggles-${place}-${gnome}`;
        if (place === "eyes") {
          const eye = lens(
            frame,
            { forward: 0.038 * size, radius: 0.104 * size, bulge: 0.028 },
            depth,
          );
          list.put({ ...eye, name: `${name}-eye`, material: Dressed.eye }, () => [["head", 1]]);
        }
        const glass = lens(frame, { forward: 0.066 * size, radius: 0.104 * size, bulge: 0.016 });
        list.put({ ...glass, name: `${name}-glass`, material: Dressed.glass }, () => [["head", 1]]);
      }
    }
    return list.list();
  },
  pictures: ({ Outfit, Shirt }, isDraft) => {
    const eyes = eyeSheet(EYE_SHEET, isDraft ? 256 : 384);
    const glass = glassSheet(GLASS_SHEET, 256);
    const sheets = [Outfit, Shirt] as PaintedSheet[];
    return [
      ...sheets.flatMap(({ color, normal, surface }) => [color, normal, surface]),
      { color: eyes.color, width: eyes.width, height: eyes.height, channels: 3, quality: 0.92 },
      { color: glass.color, width: glass.width, height: glass.height, channels: 4, quality: 0.95 },
    ];
  },
  materials: [
    sheetMaterial("Outfit"),
    sheetMaterial("Shirt", picturesInSheet),
    {
      name: "Eye",
      pbrMetallicRoughness: {
        baseColorTexture: picture(eyePicture),
        metallicFactor: 0,
        roughnessFactor: 0.16,
      },
      ...glowing(eyePicture, 0.16),
    },
    {
      name: "Glass",
      alphaMode: "BLEND",
      pbrMetallicRoughness: {
        baseColorTexture: picture(glassPicture),
        metallicFactor: 0,
        roughnessFactor: 0.06,
      },
      ...glowing(glassPicture, 0.22),
      ...shine(0),
    },
  ],
  bones: () => skeletonBones(),
  motions: () => [],
};

export default description;
