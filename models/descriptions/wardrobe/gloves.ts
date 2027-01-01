// Перчатки. Кисть у всех одинаковая и лежит вместе с гномом, а вид перчатке даёт крага на запястье: её и меняют.
import { mix, step } from "../../build/geometry/numbers.ts";
import { sphere, strip, withinShare } from "../../build/geometry/solids.ts";
import type { Piece, Shape } from "../../build/model-description.ts";
import type { MovePoint } from "../gnomes/figure.ts";
import { type GnomeName, KINDS } from "../gnomes/kinds.ts";
import {
  BRASS,
  brass,
  DARK_LEATHER,
  LEATHER,
  leather,
  over,
  type Palette,
  stitch,
  THREAD,
} from "../paint.ts";
import { join } from "./repeated-shapes.ts";
import { onEveryFigure, type WornPiece, wornLimit } from "./worn-piece.ts";

const { abs, atan2, cos, exp, max, min, PI, sin, sqrt } = Math;

/** Высота, на которой вытянута рука. */
const armHeight = 1.286;
/** Где крага начинается у локтя и где кончается у кисти. */
const cuff = 0.604;
const end = 0.752;

type GloveStyle = {
  /** Где на краге кольца и чему равна половина их ширины. */
  bands: number[];
  wide: number;
  /** Кожаный ли ремешок между заклёпками. */
  hasLeatherStrap: boolean;
  /** Сколько латуни в цвете кожи. */
  shine: number;
};

const GLOVES = {
  strap: { bands: [0.714], wide: 0.017, hasLeatherStrap: true, shine: 0 },
  bands: { bands: [0.638, 0.684, 0.73], wide: 0.011, hasLeatherStrap: false, shine: 0.3 },
} satisfies Record<string, GloveStyle>;

export type GloveName = keyof typeof GLOVES;

const fromArm = (y: number, z: number) => sqrt((y - armHeight) ** 2 + z * z);
const aroundArm = (y: number, z: number) => atan2(z, y - armHeight);

/** Заклёпки по кругу: где на руке, как далеко от её оси, сколько их и на какой угол повёрнут круг. */
function studs(at: number, radius: number, count: number, { size = 0.0088, turn = 0 } = {}): Shape {
  const stud = sphere([at, radius, 0], size);
  const share = (PI * 2) / count;
  return (x, y, z) => {
    const aside = fromArm(y, z);
    const angle = withinShare(aroundArm(y, z) + turn, share);
    return stud(x, aside * cos(angle), aside * sin(angle));
  };
}

/** Кольца и заклёпки краги. `radiusAt` говорит, какой она толщины в этом месте. */
function gloveMetal(style: GloveStyle, radiusAt: (x: number) => number): Shape {
  const band = strip(0, 0.007, 0.004);
  const rings = style.bands.flatMap((at): Shape[] => {
    const radius = radiusAt(at);
    return [
      (x, y, z) => band(fromArm(y, z) - radius - 0.011, abs(x - at) - style.wide),
      studs(at, radius + 0.017, 8),
    ];
  });
  if (!style.hasLeatherStrap) return join(rings);
  const edge = cuff + 0.034;
  return join([...rings, studs(edge, radiusAt(edge) + 0.009, 6, { size: 0.0095, turn: 0.3 })]);
}

/** Одна пара перчаток на запястье толщиной `wrist`. */
export function glove(id: GloveName, wrist: number): Piece[] {
  const style: GloveStyle = GLOVES[id];
  const node = `Gloves-${id}`;
  const hide = LEATHER.map((color, tone) =>
    color.map((value, channel) =>
      mix(value, (BRASS[tone] as number[])[channel] as number, style.shine),
    ),
  ) as Palette;
  const radiusAt = (x: number) =>
    wrist + 0.026 * step(cuff + 0.09, cuff, x) + 0.006 * step(0.71, 0.745, x);
  const wall = strip(0, 0.009, 0.006);
  const gauntlet: Shape = (x, y, z) => wall(fromArm(y, z) - radiusAt(x), max(cuff - x, x - end));

  return [
    {
      name: "краги",
      node,
      mirror: true,
      keep: true,
      shape: gauntlet,
      relief: (x, y, z) => {
        const edge = min(x - cuff, end - x);
        return (
          gauntlet(x, y, z) -
          0.004 * step(0.016, 0.011, edge) +
          0.0035 * exp(-((edge - 0.0175) ** 2) / 0.000004)
        );
      },
      min: [0.57, 1.14, -0.13],
      max: [0.77, 1.43, 0.13],
      step: 0.0068,
      triangleCount: 650,
      detail: 1.1,
      paintSpot: (spot, paint) => {
        const { x, y, z } = spot;
        leather(paint, spot, hide);
        over(paint, THREAD, stitch(-(x - cuff) - 0.008, aroundArm(y, z) * 0.09) * 0.8);
        if (x < cuff + 0.013) over(paint, BRASS[0], 0.55);
      },
    },
    {
      name: "ремешки краг",
      node,
      mirror: true,
      keep: true,
      shape: gloveMetal(style, radiusAt),
      min: [0.58, 1.16, -0.13],
      max: [0.76, 1.41, 0.13],
      step: 0.0055,
      triangleCount: style.hasLeatherStrap ? 720 : 1220,
      detail: 1.1,
      paintSpot: (spot, paint) => {
        const isStrap = style.hasLeatherStrap && spot.ridge < 0.35 && spot.x > 0.66;
        if (isStrap) leather(paint, spot, DARK_LEATHER);
        else brass(paint, spot);
      },
    },
  ];
}

/** Делает крагу толще или тоньше, чтобы она подошла запястью гнома. */
function fitWrist(gnome: GnomeName): MovePoint | undefined {
  const share = KINDS[gnome].wrist / KINDS.boy.wrist;
  if (share === 1) return undefined;
  return ([x, y, z]) => [x, armHeight + (y - armHeight) * share, z * share];
}

/** Все перчатки для гардероба, подогнанные по запястью каждого гнома. */
export const gloves = (): WornPiece[] =>
  (Object.keys(GLOVES) as GloveName[]).flatMap((id) =>
    glove(id, KINDS.boy.wrist).map((piece) => ({
      ...piece,
      bendLimit: wornLimit,
      set: `gloves-${id}`,
      put: onEveryFigure(piece.node, fitWrist),
    })),
  );
