import { createRandom, createSpread } from "../../build/geometry/noise.ts";
import { mix, step } from "../../build/geometry/numbers.ts";
import { add, cross, scale, unit } from "../../build/geometry/vectors.ts";
import type { Shape, Vector } from "../../build/model-description.ts";
import { earFrame, inShell } from "./ear.ts";
import { onSide } from "./ear-tufts.ts";
import { bodyPiece, headPiece } from "./fur-flow.ts";
import { createFur, type Strand } from "./fur-strands.ts";
import type { KittenHead } from "./kitten.ts";
import { marks } from "./marks.ts";
import { along } from "./pelt.ts";
import { TAIL, tailDirection } from "./tail.ts";

const { abs, cos, min, PI, sin } = Math;

const tailLength = 0.755;
const tailStrandCount = 230;
const earHairCount = 24;
/** Из стольких отрезков сложена линия листа. */
const leafSteps = 8;
/** Кисточки в ушах окрашены светлой приметой узора кёрла. */
const lightMarks = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0];
const leftward: Vector = [1, 0, 0];

/** Место на линии хвоста. За кончиком линия идёт дальше по прямой. */
const onTailLine = (share: number): Vector =>
  share < 1 ? TAIL(share) : add(TAIL(1), scale(tailDirection(1), (share - 1) * tailLength));

/** Прядь поднятого хвоста: она отгибается вбок и свисает, как лист пальмы. */
function leafLine(root: Vector, way: Vector, aside: Vector, long: number): Vector[] {
  let point = root;
  const line = [point];
  for (let index = 1; index <= leafSteps; index++) {
    const share = index / leafSteps;
    const spreading = add(scale(way, 1.05 - share * 0.9), scale(aside, 0.45 + share * 0.8));
    const falling = unit(add(spreading, [0, -1.25 * share ** 1.6, 0]));
    point = add(point, scale(falling, long / leafSteps));
    line.push(point);
  }
  return line;
}

type Spread = ReturnType<typeof createSpread>;

/** Одна и та же прядь лежащего и поднятого хвоста. `place` это её место в долях длины хвоста. */
function tailStrand(place: number, spread: Spread): { lying: Strand; raised: Strand } {
  const way = tailDirection(place);
  const up = cross(way, leftward);
  const angle = spread(0, 2 * PI);
  const outward = add(scale(leftward, cos(angle)), scale(up, sin(angle)));
  const toSide = (cos(angle) < 0 ? -1 : 1) * (0.45 + 0.55 * abs(cos(angle)));
  const aside = unit(add(scale(leftward, toSide), scale(up, sin(angle) * 0.7)));
  const long = mix(0.15, 0.3, step(0.1, 0.7, place)) * spread(0.85, 1.15);
  const lyingLength = min(long * 0.75, (1.12 - place) * tailLength);
  const width = spread(0.012, 0.019);
  const common = {
    piece: bodyPiece,
    height: width * 0.4,
    steps: 5,
    tone: spread(0.86, 1.06),
    ownMarks: marks(bodyPiece, add(TAIL(place), scale(outward, 0.04))),
    root: 0.74,
    stem: 0.4,
    fullness: 2.2,
  };
  const onSkin = (share: number) => onTailLine(place + (share * lyingLength) / tailLength);
  const alongTail = (share: number) => {
    const height = 0.02 + 0.03 * sin(PI * min(1, share * 0.75 + 0.1));
    return add(onSkin(share), scale(outward, height));
  };
  const leaf = along(leafLine(add(TAIL(place), scale(aside, 0.018)), way, aside, long));
  return {
    lying: { ...common, path: alongTail, normal: outward, width, skin: onSkin },
    raised: {
      ...common,
      path: leaf,
      normal: unit(add(scale(up, 0.75), [0, 0.6, 0])),
      width: width * 1.15,
    },
  };
}

/** Волосок кисточки в ухе. */
function earHair(side: number, spread: Spread): Strand {
  const root = inShell(spread(-0.05, 0.055), spread(-0.01, 0.05), 0.01);
  const way = unit(earFrame.direct(spread(0.65, 1), spread(0.05, 0.6), spread(0.05, 0.35)));
  const long = spread(0.13, 0.23);
  return {
    piece: headPiece,
    path: (share) => {
      const sag: Vector = [0, -0.05 * share * share, -0.03 * share * share];
      return onSide(side, add(root, add(scale(way, long * share), sag)));
    },
    normal: onSide(side, earFrame.direct(0, 0.4, 1)),
    width: spread(0.0035, 0.006),
    height: 0.002,
    tone: spread(0.95, 1.1),
    root: 0.85,
    ownMarks: lightMarks,
    skin: () => onSide(side, root),
  };
}

/**
 * Шерсть, которая растёт только у кошечки породы кёрл: пушистый хвост и длинные светлые кисточки в
 * ушах.
 *
 * У пряди хвоста две формы. На лежащем хвосте она идёт вдоль него, а на поднятом отгибается вбок, как
 * лист пальмы. Разница между формами лежит в полях `pointShifts` и `normalShifts`, а хвост раскрывает сцена.
 */
export function plume(head: KittenHead, body: Shape) {
  const random = createRandom(23);
  const spread = createSpread(random);
  const lying = createFur(random, head, body);
  const raised = createFur(createRandom(5), head, body);
  for (let index = 0; index < tailStrandCount; index++) {
    const place = 0.1 + 0.9 * ((index + random()) / tailStrandCount) ** 0.8;
    const strand = tailStrand(place, spread);
    lying.addStrand(strand.lying);
    raised.addStrand(strand.raised);
  }
  for (const side of [1, -1]) {
    for (let index = 0; index < earHairCount; index++) lying.addStrand(earHair(side, spread));
  }
  // У кисточек в ушах второй формы нет, поэтому их точки не сдвигаются.
  const shiftTo = (other: number[], own: number[]) =>
    own.map((value, index) => (other[index] ?? value) - value);
  return {
    ...lying.mesh,
    pointShifts: shiftTo(raised.mesh.points, lying.mesh.points),
    normalShifts: shiftTo(raised.mesh.normals, lying.mesh.normals),
  };
}
