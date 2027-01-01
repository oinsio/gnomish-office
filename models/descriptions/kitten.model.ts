import { vectorAt } from "../build/geometry/vectors.ts";
import type {
  ModelDescription,
  PaintedSheet,
  Picture,
  ShapedPiece,
} from "../build/model-description.ts";
import { createPartList } from "../build/part-list.ts";
import { KITTEN_EYES } from "./gnomes/choices.ts";
import { kittenEyes } from "./gnomes/kitten-eye-pictures.ts";
import { balls } from "./gnomes/round-meshes.ts";
import { hairPaint } from "./hairdos/hair-paint.ts";
import { bodyShape } from "./kitten/body-shape.ts";
import { tufts } from "./kitten/ear-tufts.ts";
import { eye, rims } from "./kitten/eye.ts";
import { kittenHead, kittenPieces, lidPiece } from "./kitten/kitten.ts";
import { kittenRig } from "./kitten/kitten-rig.ts";
import { drawMarkSheet } from "./kitten/mark-sheet.ts";
import { type FurryPiece, pelt } from "./kitten/pelt.ts";
import { plume } from "./kitten/plume.ts";
import { weighKitten } from "./kitten/weigh-kitten.ts";
import { whiskers } from "./kitten/whiskers.ts";
import { picture, sheetMaterial, shine } from "./materials.ts";
import { vuena } from "./origins.ts";

/** Котёнок маленький, поэтому ему хватает картинки вдвое меньше, чем гному. */
const sheetSize = 1024;
/** Серый от тёмного до белого. Цвет шерсти даёт окрас. */
const greyHair = ["#8c8c8c", "#d6d6d6", "#ffffff"];

const plainMaterial = (name: string, baseColorFactor: number[], roughnessFactor: number) => ({
  name,
  pbrMetallicRoughness: { baseColorFactor, metallicFactor: 0, roughnessFactor },
  ...shine(0.1),
});

/** Вылепленные куски, на которых растёт шерсть. */
const findFurry = (shaped: ShapedPiece[]): FurryPiece[] =>
  shaped
    .filter(({ piece }) => piece.name !== lidPiece)
    .map(({ piece, surface }) => [piece.name, surface, piece.shape]);

/** Котёнок. Шерсть у него серая, а на картинке лежат приметы, по которым сцена считает окрас. */
const description: ModelDescription = {
  title: "Котёнок",
  license: "own",
  origin: vuena,
  sheets: {
    Pelt: {
      size: sheetSize,
      draftSize: sheetSize,
      pieces: () => ({ list: kittenPieces(), around: [] }),
    },
  },
  parts: ({ Pelt: shaped = [] }) => {
    const list = createPartList((piece, _node, point, side) => weighKitten(piece, point, side));
    for (const each of shaped) list.add(each, { node: `Kitten_${each.piece.node}` });
    const fur = pelt(findFurry(shaped), kittenHead, bodyShape);
    const hairy = {
      Fur: fur,
      Tufts: tufts(kittenHead, bodyShape),
      Curl: plume(kittenHead, bodyShape),
    };
    for (const [name, mesh] of Object.entries(hairy)) {
      list.put({ ...mesh, name: `Kitten_${name}`, material: 1 }, (vertex) =>
        weighKitten(mesh.who[vertex] as string, vectorAt(mesh.on, vertex), undefined),
      );
    }
    const onHead = { Eyes: balls(eye), Whiskers: whiskers(), Rims: rims() };
    Object.entries(onHead).forEach(([name, mesh], index) => {
      list.put({ ...mesh, name: `Kitten_${name}`, material: index + 2 }, () => [["Head", 1]]);
    });
    return list.list();
  },
  pictures: ({ Pelt }, isDraft) => {
    const { color, normal, surface, marks } = Pelt as PaintedSheet;
    const hair = hairPaint(greyHair, isDraft ? 256 : 512);
    const eyes = kittenEyes(KITTEN_EYES, isDraft ? 192 : 256);
    const hairPicture = (map: Uint8Array): Picture => ({
      color: map,
      width: hair.size,
      height: hair.size,
      channels: 3,
      quality: 0.9,
    });
    return [
      color,
      normal,
      surface,
      drawMarkSheet(marks, sheetSize),
      hairPicture(hair.color),
      hairPicture(hair.normal),
      { color: eyes.color, width: eyes.width, height: eyes.height, channels: 3, quality: 0.92 },
    ];
  },
  materials: [
    // Приметы лежат на месте свечения, но светить не должны, поэтому его сила равна нулю.
    { ...sheetMaterial("Pelt"), emissiveTexture: picture(3), emissiveFactor: [0, 0, 0] },
    {
      name: "Fur",
      doubleSided: true,
      pbrMetallicRoughness: {
        baseColorTexture: picture(4),
        metallicFactor: 0,
        roughnessFactor: 0.78,
      },
      normalTexture: { index: 5, scale: 0.55 },
      ...shine(0.35),
    },
    {
      name: "Eye",
      pbrMetallicRoughness: {
        baseColorTexture: picture(6),
        metallicFactor: 0,
        roughnessFactor: 0.12,
      },
      emissiveTexture: picture(6),
      emissiveFactor: [0.14, 0.14, 0.14],
    },
    plainMaterial("Whisker", [0.92, 0.9, 0.86, 1], 0.5),
    plainMaterial("Rim", [0.009, 0.005, 0.007, 1], 0.85),
  ],
  bones: () => kittenRig().bones,
  motions: () => kittenRig().clips,
};

export default description;
