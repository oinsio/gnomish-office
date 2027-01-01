import { smax, smin } from "../../build/geometry/blend.ts";
import { landOn } from "../../build/geometry/frame.ts";
import { mix, step } from "../../build/geometry/numbers.ts";
import { capsule, ellipsoid, sphere } from "../../build/geometry/solids.ts";
import type { Shape, Spot, Vector } from "../../build/model-description.ts";
import { beard } from "./beard-shapes.ts";
import { createEar } from "./ear.ts";
import { socket } from "./eye-socket.ts";
import { type HeadMeasures, headMeasures } from "./head-measures.ts";
import { type GnomeName, KINDS } from "./kinds.ts";
import { NECK } from "./knots.ts";
import { laughing } from "./laugh.ts";
import { createLips } from "./lips.ts";

const { abs, max } = Math;

const aboveNeck = ([x, y, z]: Vector): Vector => [x, NECK + y, z];

/** Череп с челюстью и щеками, без носа и ушей. */
function skullShape(measures: HeadMeasures): Shape {
  const { jaw, chin, cheek, jowl } = measures;
  const ballAt = ([x, y, radius]: HeadMeasures["cheek"], z: number) =>
    sphere([x, NECK + y, z], radius);
  const cranium = ellipsoid([0, NECK + 0.375, -0.03], measures.cranium);
  const jawShape = ellipsoid([0, NECK + jaw.height, 0.05], jaw.size);
  const chinShape = sphere([0, NECK + chin[0], chin[1]], chin[2]);
  const cheekShape = ballAt(cheek, 0.185);
  const jowlShape = jowl && ballAt(jowl, 0.15);
  return (x, y, z) => {
    const aside = abs(x);
    let distance = smin(cranium(x, y, z), jawShape(x, y, z), 0.17);
    distance = smin(distance, chinShape(x, y, z), measures.chinSoftness);
    distance = smin(distance, cheekShape(aside, y, z), 0.1);
    return jowlShape ? smin(distance, jowlShape(aside, y, z), 0.1) : distance;
  };
}

function noseShape({ radius, bridge, wings }: HeadMeasures["nose"]): Shape {
  const [aside, height, size] = wings;
  const tip = sphere([0, NECK + 0.148, 0.318 + radius * 0.45], radius);
  const back = capsule(
    aboveNeck(bridge.from),
    aboveNeck(bridge.to),
    bridge.radius,
    bridge.endRadius,
  );
  const wing = sphere([aside, NECK + height, 0.31 + radius * 0.2], size);
  return (x, y, z) => smin(smin(tip(x, y, z), back(x, y, z), 0.045), wing(abs(x), y, z), 0.022);
}

function neckShape(radius: number): Shape {
  const column = capsule([0, NECK - 0.17, -0.03], [0, NECK + 0.05, -0.015], radius);
  const collar = ellipsoid([0, NECK - 0.17, 0.02], [0.115, 0.1, 0.112]);
  return (x, y, z) => smin(column(x, y, z), collar(x, y, z), 0.06);
}

/** Насколько точка выше линии, с которой растут волосы: лоб, виски и затылок. */
const hairlineOf =
  (hairStart: HeadMeasures["hairStart"]): Shape =>
  (x, y, z) => {
    const aside = abs(x);
    const front = hairStart(aside) - 1.6 * max(0, aside - 0.17) ** 1.35 * 2.4;
    return y - mix(max(front, NECK + 0.2), NECK + 0.02, step(0.06, -0.1, z));
  };

/** Каким нужно лицо. */
export type FaceState = {
  /** Добавить складку рта и ямку на подбородке. */
  hasFolds: boolean;
  /** Закрыть рот тому, кто умеет смеяться. */
  isCalm: boolean;
};

/** Голова гнома: её формы и места, по которым её красят. */
export function headShape(name: GnomeName) {
  const gnome = KINDS[name];
  const measures = headMeasures(name);
  const [lipHeight, bend, half] = measures.mouth;
  const skull = skullShape(measures);
  const neck = neckShape(measures.neckRadius);
  const nose = noseShape(measures.nose);
  const ear = createEar(measures.ear);
  const eye = socket(skull, measures.eye);
  const lipZ = landOn(skull, [0, NECK + measures.lipLevel, 0.9], [0, 0, -1]).origin[2];
  const lips = createLips(measures.lips, half, lipZ);
  const laugh = gnome.laugh && laughing(gnome.laugh, skull, lipZ);

  /** Голова без глаз и губ. */
  const bare: Shape = (x, y, z) => {
    const withNose = smin(smin(skull(x, y, z), neck(x, y, z), 0.045), nose(x, y, z), 0.028);
    return smin(withNose, ear.shape(abs(x), y, z), 0.03);
  };

  /** Насколько точка выше линии рта. */
  const aboveMouth = (x: number, y: number) => y - NECK - (lipHeight + bend * x * x);

  function withClosedMouth(toFace: number, x: number, y: number, z: number): number {
    return z > 0.1 && y < NECK + lips.reach ? lips.join(toFace, x, aboveMouth(x, y), z) : toFace;
  }

  const foldsAt: Shape = (x, y, z) =>
    z > 0.1 && y < NECK + lips.reach ? lips.folds(x, aboveMouth(x, y)) : 0;

  function face({ hasFolds, isCalm }: FaceState): Shape {
    const withEyes: Shape = (x, y, z) => {
      const distance = bare(x, y, z);
      return z > 0.05 ? eye.lids(distance, abs(x), y, z) : distance;
    };
    // У смеющегося гнома рот вырезан в лице.
    if (laugh && !isCalm) {
      return (x, y, z) => {
        const distance = withEyes(x, y, z);
        return z > 0.08 && y < NECK + 0.2 ? laugh.carve(distance, x, y, z) : distance;
      };
    }
    const smooth: Shape = (x, y, z) => withClosedMouth(withEyes(x, y, z), x, y, z);
    return hasFolds ? (x, y, z) => smooth(x, y, z) + foldsAt(x, y, z) : smooth;
  }

  const hairline = hairlineOf(measures.hairStart);
  /** Растут ли в точке волосы. `height` говорит, насколько она выше их линии. */
  const hasHairRoots = ({ x, y, z }: Spot, height: number) =>
    hairline(x, y, z) > height && abs(x) < 0.32 && (y > NECK + 0.34 || z < -0.12);

  const beardBase = gnome.chin && beard[gnome.chin](gnome, skull);
  /** Борода без прядей. У смеющегося гнома она расступается вокруг рта. */
  const beardShape: Shape | undefined =
    beardBase && laugh
      ? (x, y, z) => smax(beardBase.shape(x, y, z), 0.022 - laugh.mouth(x, y), 0.01)
      : beardBase?.shape;

  return {
    skull,
    bare,
    face,
    eye,
    ear,
    hairline,
    hasHairRoots,
    aboveMouth,
    mouthHalf: half,
    ...(laugh && { laugh }),
    ...(beardBase && beardShape && { beard: { ...beardBase, shape: beardShape } }),
  };
}

export type HeadShape = ReturnType<typeof headShape>;
