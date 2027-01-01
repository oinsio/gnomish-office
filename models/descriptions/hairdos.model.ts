import { compact, normals } from "../build/geometry/surface.ts";
import { vectorAt } from "../build/geometry/vectors.ts";
import type { ModelDescription, ShapedPiece, Surface } from "../build/model-description.ts";
import { createPartList } from "../build/part-list.ts";
import { pose } from "../build/skeleton/pose.ts";
import { type GnomeName, KINDS } from "./gnomes/kinds.ts";
import { KNOTS } from "./gnomes/knots.ts";
import { sculpt } from "./gnomes/sculpt.ts";
import { HAIRDO, type HairdoName, hairdo } from "./hairdos/hair.ts";
import type { HairMesh } from "./hairdos/strand-mesh.ts";
import { LED, type LeadPoint, strung } from "./hairdos/strands.ts";
import { under } from "./hairdos/under-hair.ts";
import { sheetMaterial } from "./materials.ts";
import { skeletonBones } from "./motions/rig.ts";
import { kaykit } from "./origins.ts";
import { seats } from "./wardrobe/goggle-seats.ts";
import { type HairdoPiece, hairdoPieces } from "./wardrobe/wardrobe.ts";

/** Вершина подложки глубже этого спрятана под кожей. */
const underSkin = -0.014;

type Cap = Surface & { normals: Float64Array };

/** Подложка без той части, которая ушла под кожу: её никто не увидит. */
function visibleCap({ points, triangles }: Surface, gnome: GnomeName): Cap {
  const { skull } = sculpt(gnome).head;
  const isHidden = (vertex: number) => skull(...vectorAt(points, vertex)) < underSkin;
  const kept: number[] = [];
  for (let face = 0; face < triangles.length / 3; face++) {
    const corners = vectorAt(triangles, face);
    if (!corners.every(isHidden)) kept.push(...corners);
  }
  const bare = compact({ points, triangles: Int32Array.from(kept) });
  return { ...bare, normals: normals(bare) };
}

/** Подложка волос на голове каждого гнома, под которого сделаны причёски. */
const capsOf = (shaped: ShapedPiece[]) =>
  new Map(
    shaped.flatMap(({ piece, surface }) => {
      const { of: gnome } = piece as HairdoPiece;
      return gnome ? [[gnome, visibleCap(surface, gnome)]] : [];
    }),
  );

/** Какие кости ведут точку причёски. У причёски без живых прядей всё держится за голову. */
const bonesOf = (hair: string): LeadPoint => LED[hair] ?? (() => [["head", 1]]);

/**
 * Причёски. Своей краски у них нет: цвет волос даёт гном, на которого причёску надели. К костям
 * гномки добавлены цепочки, на которых висят косы, хвосты и распущенные волосы, а остальным
 * причёскам нужна только голова.
 */
const description: ModelDescription = {
  title: "Причёски",
  license: "own",
  origin: kaykit,
  sheets: { Tie: { size: 512, draftSize: 512, pieces: hairdoPieces } },
  parts: ({ Tie: shaped = [] }) => {
    const list = createPartList((_piece, node, point) =>
      bonesOf(node.replace("Tie-", ""))(point, node === "Tie-braids" ? KNOTS.braids.tie : -1),
    );
    for (const each of shaped.filter(({ piece }) => !piece.under)) {
      list.add(each, { node: each.piece.node });
    }
    const caps = capsOf(shaped);
    for (const id of Object.keys(HAIRDO) as HairdoName[]) {
      const { kind, glow } = HAIRDO[id];
      const { head } = sculpt(kind);
      const meshes = hairdo(id, head, seats(kind, head));
      under(meshes[""] as HairMesh, caps.get(kind) as Cap, glow, id !== "high");
      for (const [when, { tailShares: tail, ...mesh }] of Object.entries(meshes)) {
        const name = `Hair-${id}${when && `-${when}`}`;
        list.put({ ...mesh, name, material: 1 }, (vertex) =>
          bonesOf(id)(vectorAt(mesh.points, vertex), tail[vertex] as number),
        );
      }
    }
    return list.list();
  },
  pictures: ({ Tie }) => {
    const { color, normal, surface } = Tie as NonNullable<typeof Tie>;
    return [color, normal, surface];
  },
  materials: [sheetMaterial("Tie"), { name: "Hair", doubleSided: true }],
  bones: () => {
    const bones = skeletonBones(KINDS.girl);
    return strung({ bones }, pose(bones)).bones;
  },
  motions: () => [],
};

export default description;
