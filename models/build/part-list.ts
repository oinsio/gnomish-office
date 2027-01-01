import { vectorAt } from "./geometry/vectors.ts";
import type { BoneShare, Part, Piece, ShapedPiece, Vector } from "./model-description.ts";

type GrowingPart = Part & {
  points: number[];
  normals: number[];
  uv: number[];
  triangles: number[];
};

/** Какие кости ведут точку куска. `side` называет сторону у куска, который отражён: 1 слева, -1 справа. */
export type WeighPiece = (
  piece: string,
  node: string,
  point: Vector,
  side: number | undefined,
) => BoneShare[];

/** Куда и как положить кусок. Без `points` и `normals` берутся точки и направления самого куска. */
export type Placement = {
  node: string;
  material?: number;
  points?: ArrayLike<number>;
  normals?: ArrayLike<number>;
};

const partName = (piece: Piece, node: string, side: number) =>
  piece.sided ? `${node}-${side > 0 ? "l" : "r"}` : node;

/** Вершина своей или, если `side` равен -1, отражённой стороны. */
function onSide(side: number, list: ArrayLike<number>, vertex: number): Vector {
  const [x, y, z] = vectorAt(list, vertex);
  return [side * x, y, z];
}

/** Собирает части модели: куски с одним именем складывает в одну часть и привязывает к костям. */
export function createPartList(weigh: WeighPiece) {
  const parts = new Map<string, Part>();
  const growing = new Map<string, GrowingPart>();

  function partFor(name: string, material: number): GrowingPart {
    const known = growing.get(name);
    if (known) return known;
    const part: GrowingPart = {
      name,
      material,
      points: [],
      normals: [],
      uv: [],
      triangles: [],
      bones: [],
    };
    growing.set(name, part);
    parts.set(name, part);
    return part;
  }

  function addSide(shaped: ShapedPiece, placement: Placement, side: number) {
    const { piece, surface, sheetSize } = shaped;
    const { node, material = 0, points = surface.points, normals = shaped.normals } = placement;
    const part = partFor(partName(piece, node, side), material);
    for (const chart of shaped.charts) {
      const placed = new Map<number, number>();
      const base = part.points.length / 3;
      chart.verts.forEach((vertex, index) => {
        placed.set(vertex, base + index);
        const point = onSide(side, points, vertex);
        const [u, v] = chart.uv[index] as [number, number];
        part.points.push(...point);
        part.normals.push(...onSide(side, normals, vertex));
        part.uv.push(
          (chart.x + u * chart.scale) / sheetSize,
          (chart.y + v * chart.scale) / sheetSize,
        );
        part.bones.push(weigh(piece.name, node, point, piece.mirror ? side : undefined));
      });
      for (const face of chart.faces) {
        const [a, b, c] = vectorAt(surface.triangles, face).map((vertex) => placed.get(vertex)) as [
          number,
          number,
          number,
        ];
        // У отражённого треугольника порядок вершин обратный, иначе он смотрел бы внутрь.
        part.triangles.push(...(side > 0 ? [a, b, c] : [a, c, b]));
      }
    }
  }

  /** Добавляет вылепленный кусок, а если он парный, то и его отражение. */
  function add(shaped: ShapedPiece, placement: Placement) {
    for (const side of shaped.piece.mirror ? [1, -1] : [1]) addSide(shaped, placement, side);
  }

  /** Добавляет готовую часть и заменяет прежнюю с тем же именем. */
  function put(part: Omit<Part, "bones">, bonesOf: (vertex: number) => BoneShare[]) {
    const bones = Array.from({ length: part.points.length / 3 }, (_, vertex) => bonesOf(vertex));
    parts.set(part.name, { ...part, bones });
  }

  return { add, put, list: () => [...parts.values()] };
}
