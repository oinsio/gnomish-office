import { vectorAt } from "../../build/geometry/vectors.ts";
import type { ModelDescription, Part, Picture, Vector } from "../../build/model-description.ts";
import { createPartList } from "../../build/part-list.ts";
import { faceHair } from "../hairdos/face-hair.ts";
import { hairPaint } from "../hairdos/hair-paint.ts";
import type { HairMesh } from "../hairdos/strand-mesh.ts";
import { picture, sheetMaterial, shine } from "../materials.ts";
import { gnomeSkeleton, skeletonBones } from "../motions/rig.ts";
import { beardBones } from "../motions/soft-bones.ts";
import { kaykit } from "../origins.ts";
import { gnomePieces } from "../wardrobe/wardrobe.ts";
import { type GnomeName, KINDS } from "./kinds.ts";
import { balls } from "./round-meshes.ts";
import { sculpt } from "./sculpt.ts";
import { weigh, weighLong } from "./weigh.ts";

const hairPart = "Gnome_Hair";

/** Точки бороды, по которым движения отводят её от рук. Берём только белые пряди и не все. */
function beardPoints(parts: Part[]): Vector[] {
  const { points: P, uv } = parts.find(({ name }) => name === hairPart) as Part;
  const count = P.length / 3;
  // Белая половина краски лежит в нижней части картинки.
  const isPale = (vertex: number) => (uv[vertex * 2 + 1] as number) >= 0.5;
  const points = Array.from({ length: count }, (_, vertex) => vertex)
    .filter((vertex) => isPale(vertex) && vertex % 8 === 2)
    .map((vertex) => vectorAt(P, vertex));
  const step = Math.max(9, Math.round(points.length / 110));
  return points.filter((_, index) => index % step === 0);
}

/** Гном без сменных вещей: голова, брови, борода, руки, штаны и сумки. */
export function describeGnome(kind: GnomeName): ModelDescription {
  const gnome = KINDS[kind];
  const hasLongBeard = gnome.chin === "wide" || gnome.chin === "tied";
  const withBeard = (parts: Part[]) =>
    hasLongBeard ? { ...gnome, beard: beardPoints(parts) } : gnome;

  return {
    title: gnome.name,
    license: "own",
    origin: kaykit,
    sheets: { Gnome: { size: 2048, draftSize: 1024, pieces: () => gnomePieces(kind) } },
    parts: ({ Gnome: shaped = [] }) => {
      const { head } = sculpt(kind);
      const list = createPartList(gnome.neck ? weighLong : weigh);
      for (const each of shaped) list.add(each, { node: `Gnome_${each.piece.node}` });
      const { "": face } = faceHair(kind, head) as { "": HairMesh };
      list.put({ ...face, name: hairPart, material: 1 }, (vertex) =>
        gnome.chin ? beardBones(...vectorAt(face.points, vertex), gnome.chin) : [["head", 1]],
      );
      // Яблоко чуть шире разреза: дальше его закрывает кожа, а у виска оно торчало бы сквозь неё.
      const reach = Math.asin((1.08 * head.eye.w) / head.eye.r);
      list.put({ ...balls(head.eye, reach), name: "Gnome_Eyes", material: 2 }, () => [["head", 1]]);
      return list.list();
    },
    pictures: ({ Gnome }, isDraft) => {
      const hair = hairPaint(gnome.hair, isDraft ? 512 : 1024, gnome.beardHair);
      const hairPicture = (color: Uint8Array): Picture => ({
        color,
        width: hair.size,
        height: hair.size,
        channels: 3,
        quality: 0.9,
      });
      const { color, normal, surface } = Gnome as NonNullable<typeof Gnome>;
      return [color, normal, surface, hairPicture(hair.color), hairPicture(hair.normal)];
    },
    materials: [
      sheetMaterial("Gnome"),
      {
        name: "Hair",
        doubleSided: true,
        pbrMetallicRoughness: {
          baseColorTexture: picture(3),
          metallicFactor: 0,
          roughnessFactor: 0.62,
        },
        normalTexture: { index: 4, scale: 0.7 },
        ...shine(0.3),
      },
      { name: "Eye" },
    ],
    bones: (parts) =>
      // Длинная шея поднимает голову.
      skeletonBones(withBeard(parts)).map((bone) =>
        bone.name === "head" && gnome.neck ? { ...bone, lift: gnome.neck } : bone,
      ),
    motions: (parts) => gnomeSkeleton(withBeard(parts)).clips,
  };
}
