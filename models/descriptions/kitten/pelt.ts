import { facingOf } from "../../build/geometry/frame.ts";
import { createRandom } from "../../build/geometry/noise.ts";
import { clamp, mix } from "../../build/geometry/numbers.ts";
import {
  add,
  cross,
  dot,
  mixVectors,
  scale,
  subtract,
  unit,
} from "../../build/geometry/vectors.ts";
import type { Shape, Surface, Vector } from "../../build/model-description.ts";
import { flow } from "./fur-flow.ts";
import { createFur, createSpread, type StrandPath } from "./fur-strands.ts";
import type { KittenHead } from "./kitten.ts";
import { createPointPicker, createSpacing } from "./root-places.ts";
import { type Tuft, tuftAt } from "./tuft-kinds.ts";

// Шерсть котёнка. Как и волосы гномов, она сложена из острых прядей: каждая растёт из кожи и ложится
// на соседние, как черепица. На мордочке, лапах и ушах шерсть короткая, там её заменяет краска.

const { floor, min } = Math;

/** Сколько раз пробуем посадить прядь на кусок. */
const attempts = 60000;
/** Из стольких отрезков сложена линия пряди. */
const lineSteps = 6;

/** Кусок, на котором растёт шерсть: его имя, сетка и форма. */
export type FurryPiece = [name: string, surface: Surface, shape: Shape];

/** Корень пряди. */
type Root = { point: Vector; normal: Vector; tuft: Tuft };

/** Растущая прядь: какая она, насколько длинная, как изогнута и насколько отстаёт кончик. */
type Growth = Root & { long: number; bend: number; lift: number };

/** Находит на куске места, где пряди растут не слишком близко друг к другу. */
function plantRoots(
  [piece, surface, shape]: FurryPiece,
  random: () => number,
  head: KittenHead,
): Root[] {
  const pickPoint = createPointPicker(surface, random);
  const spacing = createSpacing();
  const roots: Root[] = [];
  for (let attempt = 0; attempt < attempts; attempt++) {
    const point = pickPoint();
    const normal = facingOf(shape, point, 0.004);
    const tuft = tuftAt(piece, point, normal, head);
    if (!tuft || !spacing.isFree(point, tuft.gap)) continue;
    spacing.take(point);
    roots.push({ point, normal, tuft });
  }
  return roots;
}

/** Насколько высоко над кожей прядь должна лежать в этом месте. */
function heightOver({ tuft, lift }: Growth, share: number): number {
  const { soft = 0, flat } = tuft;
  if (flat) return -0.002 + 0.0035 * min(1, share * 4);
  return (
    mix(-0.004, -0.009, soft) +
    mix(0.01, 0.013, soft) * min(1, share * mix(2.2, 1.5, soft)) +
    lift * share * share
  );
}

/** Кончик растущей пряди: где он и куда смотрит верх пряди. */
type Tip = { point: Vector; up: Vector };

/** Куда прядь растёт дальше. */
function nextWay(piece: string, growth: Growth, share: number, { point, up }: Tip): Vector {
  const { drop } = growth.tuft;
  let way = flow(piece, point);
  if (drop) way = unit(add(way, [0, -drop, 0]));
  way = add(way, scale(cross(up, way), growth.bend * share));
  return unit(subtract(way, scale(up, dot(way, up) * (1 - share * 0.6))));
}

/** Ведёт прядь по телу. Отдаёт её линию и линию на коже под ней. */
function growLine(piece: string, shape: Shape, growth: Growth) {
  const { soft = 0, flat } = growth.tuft;
  const depth = flat ? 0.002 : mix(0.006, 0.011, soft);
  let point = subtract(growth.point, scale(growth.normal, depth));
  let up = growth.normal;
  const line = [point];
  const onSkin = [point];
  for (let index = 1; index <= lineSteps; index++) {
    const share = index / lineSteps;
    const way = nextWay(piece, growth, share, { point, up });
    point = add(point, scale(way, growth.long / lineSteps));
    const facing = facingOf(shape, point, 0.004);
    const height = shape(...point);
    const wanted = heightOver(growth, share);
    onSkin.push(subtract(point, scale(facing, height)));
    if (height < wanted) point = add(point, scale(facing, wanted - height));
    up = unit(mixVectors(up, facing, 0.6));
    line.push(point);
  }
  return { line, onSkin };
}

/** Место на ломаной линии по доле её длины. */
export function along(line: Vector[]): StrandPath {
  const last = line.length - 1;
  return (share) => {
    const place = clamp(share) * last;
    const index = min(last - 1, floor(place));
    return mixVectors(line[index] as Vector, line[index + 1] as Vector, place - index);
  };
}

/** Выращивает пряди на готовых сетках. */
export function pelt(pieces: FurryPiece[], head: KittenHead, body: Shape) {
  const random = createRandom(71);
  const spread = createSpread(random);
  const { mesh, addStrand } = createFur(random, head, body);

  function growStrand(piece: string, shape: Shape, root: Root) {
    const { tuft, normal } = root;
    const { soft = 0 } = tuft;
    const long = tuft.long * spread(0.82, 1.18);
    const bend = spread(-0.55, 0.55);
    const lift = tuft.lift * spread(0.6, 1.5);
    const { line, onSkin } = growLine(piece, shape, { ...root, long, bend, lift });
    const width = tuft.width * spread(0.7, 1.3);
    const strand = { piece, path: along(line), skin: along(onSkin), normal, width };
    if (tuft.flat) {
      const tone = spread(0.93, 1.03);
      addStrand({ ...strand, height: 0.001, steps: 3, tone, root: 1, stem: 0.2, lean: 0.2 });
    } else {
      addStrand({
        ...strand,
        height: width * mix(0.5, 0.25, soft),
        tone: spread(0.88, 1.04),
        root: mix(0.66, 0.96, soft),
        stem: mix(0.55, 0.25, soft),
      });
    }
  }

  for (const furry of pieces) {
    const [piece, , shape] = furry;
    for (const root of plantRoots(furry, random, head)) growStrand(piece, shape, root);
  }
  return mesh;
}
