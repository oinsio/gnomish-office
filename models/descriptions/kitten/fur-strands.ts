import { clamp, mix, step } from "../../build/geometry/numbers.ts";
import { add, cross, dot, scale, subtract, unit } from "../../build/geometry/vectors.ts";
import type { Shape, Vector } from "../../build/model-description.ts";
import { bodyPiece } from "./fur-flow.ts";
import type { KittenHead } from "./kitten.ts";
import { marks } from "./marks.ts";

const { max, min, PI, sin, sqrt } = Math;

/** Линия пряди: место по доле длины от корня до кончика. */
export type StrandPath = (share: number) => Vector;

export type Strand = {
  /** Имя куска, на котором растёт прядь. */
  piece: string;
  path: StrandPath;
  /** Куда смотрит верх пряди. */
  normal: Vector;
  /** Половина ширины и высота горба посередине. */
  width: number;
  height: number;
  /** На сколько отрезков поделена прядь. */
  steps?: number;
  /** Насколько прядь светлая и во сколько раз темнее у корня. */
  tone?: number;
  root?: number;
  /** Насколько прядь узкая у корня. */
  stem?: number;
  /** Чем больше число, тем дольше прядь остаётся широкой. */
  fullness?: number;
  /** Насколько края пряди отвёрнуты в стороны. */
  lean?: number;
  /** Приметы окраса, если прядь красится не так, как кожа под ней. */
  ownMarks?: number[];
  /** Место на коже под пряддью. Без него прядь держится там, где лежит. */
  skin?: StrandPath;
};

/** Три точки поперёк пряди: сторона и подъём над её краями. */
const ACROSS = [
  [-1, 0],
  [0, 1],
  [1, 0],
] as const;

/** Сколько рисунков прядей лежит рядом на картинке волос. */
const stripCount = 4;
/** Первые приметы у пряди одни на всю длину, а рисунок живых кошек начинается с этой. */
const firstPortraitMark = 6;

/** Насколько прядь широка в этом месте: у корня узкая, потом полная, а к кончику сходит на нет. */
function widthAt(share: number, stem: number, fullness: number): number {
  const width =
    share < 0.3
      ? mix(stem, 1, sin(((share / 0.3) * PI) / 2))
      : 1 - ((share - 0.3) / 0.7) ** fullness;
  return max(width, 0.02);
}

/** Насколько точка открыта свету рядом с телом `near`. */
function lightAt(point: Vector, normal: Vector, near: Shape): number {
  let shade = 0;
  for (const reach of [0.03, 0.07, 0.14]) {
    const free = near(...add(point, scale(normal, reach)));
    shade += clamp((reach - free) / reach);
  }
  return 1 - (shade / 3) * 0.62;
}

/**
 * Приметы вдоль пряди. Прядь одноцветная, поэтому край пятна рваный. Только рисунок живых кошек на
 * туловище идёт поперёк прядей: пятно меньше пряди и иначе рассыпалось бы.
 */
function marksAlong({ piece, path, ownMarks }: Strand): (share: number) => number[] {
  const atRoot = ownMarks ?? marks(piece, path(0.12));
  if (ownMarks || piece !== bodyPiece) return () => atRoot;
  return (share) => [
    ...atRoot.slice(0, firstPortraitMark),
    ...marks(piece, path(max(0, share - 0.12))).slice(firstPortraitMark),
  ];
}

/** Место на пряди и её оси: куда смотрит верх и куда бок. */
function sectionAt({ path, normal }: Strand, share: number) {
  const along = unit(subtract(path(min(1, share + 0.05)), path(max(0, share - 0.05))));
  const up = unit(subtract(normal, scale(along, dot(normal, along))));
  return { point: path(share), up, aside: unit(cross(along, up)) };
}

const emptyFur = () => ({
  points: [] as number[],
  normals: [] as number[],
  uv: [] as number[],
  colors: [] as number[],
  triangles: [] as number[],
  marks: [] as number[],
  /** Имя куска, на котором растёт точка. */
  who: [] as string[],
  /**
   * Место на коже под точкой. По нему прядь держится за кости, и пышный кончик не отстаёт от тела.
   */
  on: [] as number[],
});

/** Копит пряди в одной сетке. */
export function createFur(random: () => number, head: KittenHead, body: Shape) {
  const mesh = emptyFur();
  const whole: Shape = (x, y, z) => min(head.shape(x, y, z), body(x, y, z));

  /** Тело, которое затеняет прядь. Загривок растёт под головой, но у спящего котёнка он открыт. */
  function shadingBody({ piece, path, ownMarks }: Strand): Shape {
    const isUnderHead = !ownMarks && piece === bodyPiece && head.shape(...path(0)) < -0.004;
    return isUnderHead ? body : whole;
  }

  /** Добавляет точки пряди. `placeOnStrip` говорит, где на картинке волос лежит точка поперёк пряди. */
  function addPoints(strand: Strand, steps: number, placeOnStrip: (across: number) => number) {
    const { piece, path, width, height, tone = 1, root = 0.66 } = strand;
    const { stem = 0.55, fullness = 1.7, lean = 0.75, skin = path } = strand;
    const shadedBy = shadingBody(strand);
    const marksAt = marksAlong(strand);
    for (let index = 0; index <= steps; index++) {
      const share = index / steps;
      const { point, up, aside } = sectionAt(strand, share);
      const size = widthAt(share, stem, fullness);
      const light = tone * mix(root, 1, step(0, 0.75, share)) * lightAt(point, up, shadedBy);
      const localMarks = marksAt(share);
      for (const [side, lift] of ACROSS) {
        const across = scale(aside, side * width * size);
        mesh.points.push(...add(point, add(across, scale(up, lift * height * sqrt(size)))));
        mesh.normals.push(...unit(add(scale(aside, side * lean), up)));
        mesh.uv.push(placeOnStrip(side * 0.5 + 0.5), 0.01 + share * 0.48);
        mesh.colors.push(light, light, light, 1);
        mesh.marks.push(...localMarks);
        mesh.who.push(piece);
        mesh.on.push(...skin(share));
      }
    }
  }

  function addFaces(first: number, steps: number) {
    for (let index = 0; index < steps; index++) {
      const near = first + index * ACROSS.length;
      const next = near + ACROSS.length;
      for (const j of [0, 1]) {
        mesh.triangles.push(near + j, near + j + 1, next + j + 1, near + j, next + j + 1, next + j);
      }
    }
  }

  function addStrand(strand: Strand) {
    const { steps = 4 } = strand;
    const strip = Math.floor(random() * stripCount);
    const isFlipped = random() < 0.5;
    const first = mesh.points.length / 3;
    addPoints(
      strand,
      steps,
      (across) => (strip + 0.04 + 0.92 * (isFlipped ? 1 - across : across)) / stripCount,
    );
    addFaces(first, steps);
  }

  return { mesh, addStrand };
}

/** Случайное число между двумя. */
export const createSpread =
  (random: () => number) =>
  (from: number, to: number): number =>
    from + (to - from) * random();
