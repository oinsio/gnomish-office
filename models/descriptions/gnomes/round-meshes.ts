import type { Frame } from "../../build/geometry/frame.ts";
import { clamp, mix, step } from "../../build/geometry/numbers.ts";
import { unit } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import type { EyeSocket } from "./eye-socket.ts";

const { abs, cos, PI, sin, sqrt } = Math;

/** Готовая сетка: точки, направления, места на картинке и треугольники. `colors` это цвет вершин. */
type Mesh = {
  points: number[];
  normals: number[];
  uv: number[];
  triangles: number[];
  colors?: number[];
};

/** Сетка круга: сколько колец от середины к краю и сколько долей по кругу. */
type Rounds = { rings: number; slices: number };

/** Треугольники одного круга. `first` это номер его первой вершины. */
function facesOfDisc({ rings, slices }: Rounds, first: number, isMirrored: boolean): number[] {
  const faces: number[] = [];
  const width = slices + 1;
  for (let ring = 0; ring < rings; ring++) {
    for (let slice = 0; slice < slices; slice++) {
      const a = first + ring * width + slice;
      const b = a + width;
      // У отражённого треугольника порядок вершин обратный, иначе он смотрел бы внутрь.
      faces.push(...(isMirrored ? [a, b + 1, b, a, a + 1, b + 1] : [a, b, b + 1, a, b + 1, a + 1]));
    }
  }
  return faces;
}

/** Треугольники левого круга и отражённого правого. */
const facesOfPair = (rounds: Rounds): number[] => [
  ...facesOfDisc(rounds, 0, false),
  ...facesOfDisc(rounds, (rounds.rings + 1) * (rounds.slices + 1), true),
];

/** Обходит точки левого круга, а потом правого. `side` это 1 слева и -1 справа. */
function eachPoint(
  { rings, slices }: Rounds,
  visit: (side: number, ring: number, angle: number) => void,
) {
  for (const side of [1, -1]) {
    for (let ring = 0; ring <= rings; ring++) {
      for (let slice = 0; slice <= slices; slice++) visit(side, ring, (slice / slices) * PI * 2);
    }
  }
}

const mirrored = (side: number, [x, y, z]: Vector): Vector => [side * x, y, z];

/** Круглое стекло: насколько оно впереди оправы, его радиус и выпуклость. */
type LensMeasures = { forward: number; radius: number; bulge: number };

/** Выпуклый кружок внутри оправы, сразу для обоих глаз. `shade` даёт тень для точки кружка. */
export function lens(
  frame: Frame,
  { forward, radius, bulge }: LensMeasures,
  shade?: (u: number, v: number) => Vector,
): Mesh {
  const rounds = shade ? { rings: 16, slices: 48 } : { rings: 6, slices: 28 };
  const mesh: Mesh = { points: [], normals: [], uv: [], triangles: facesOfPair(rounds) };
  const colors: number[] = [];
  eachPoint(rounds, (side, ring, angle) => {
    const away = ring / rounds.rings;
    const u = cos(angle) * away;
    const v = sin(angle) * away;
    const height = forward + bulge * (1 - away * away);
    const normal = frame.direct((u * 2 * bulge) / radius, (v * 2 * bulge) / radius, 1);
    mesh.points.push(...mirrored(side, frame.out(u * radius, v * radius, height)));
    mesh.normals.push(...mirrored(side, unit(normal)));
    // Рисунок не отражаем, чтобы блики на обоих глазах были с одной стороны.
    mesh.uv.push(0.5 + side * u * 0.47, 0.5 - v * 0.47);
    if (shade) colors.push(...shade(side * u, v), 1);
  });
  return shade ? { ...mesh, colors } : mesh;
}

/**
 * Глубина очков: круглый глаз лежит на дне тёмной трубки, а оправа затеняет его сверху. Век за стеклом
 * не видно, как и на рисунках.
 */
export function depth(u: number, v: number): Vector {
  const away = sqrt(u * u + (v + 0.02) ** 2);
  const onBall = step(0.83, 0.75, away);
  const roundness = 1 - 0.72 * step(0.38, 0.84, away);
  const underRim = mix(1, 0.12, step(0.05, 0.66, v + 0.14 * u * u));
  const light = mix(0.004, underRim * roundness, onBall);
  return [light * 0.92, light * 0.98, light];
}

/**
 * Глазные яблоки за веками. Рисунок центрован по взгляду, а тень от верхнего века лежит в цвете вершин.
 * `reach` говорит, на какой угол от середины тянется видимая часть яблока.
 */
export function balls(eye: EyeSocket, reach = 1.25): Mesh {
  const { E: frame, r, w, yaw, top, bottom } = eye;
  const rounds = { rings: 16, slices: 40 };
  const mesh = {
    points: [],
    normals: [],
    uv: [],
    colors: [],
    triangles: facesOfPair(rounds),
  } as Required<Mesh>;
  // Глаза смотрят прямо, хотя сами повёрнуты наружу.
  const gazeU = -r * sin(yaw) * 0.8;
  const gazeV = -0.003;
  const pictureSize = 1.66 * r;

  function shadeAt(u: number, v: number): [...Vector, number] {
    const underLid = mix(0.2, 1, step(-0.004, 0.034, top(u) - v));
    const overLowerLid = mix(0.55, 1, step(-0.004, 0.016, v - bottom(u)));
    const fromCorner = mix(0.6, 1, step(w * 1.02, w * 0.6, abs(u)));
    const light = underLid * overLowerLid * fromCorner;
    // Тень тёплая, потому что свет проходит сквозь кожу.
    return [mix(light, 1, 0.06), light * mix(0.9, 1, light), light * mix(0.86, 1, light), 1];
  }

  eachPoint(rounds, (side, ring, angle) => {
    const tilt = (reach * ring) / rounds.rings;
    const u = r * sin(tilt) * cos(angle);
    const v = r * sin(tilt) * sin(angle);
    const forward = r * cos(tilt);
    mesh.points.push(...mirrored(side, frame.out(u, v, forward)));
    mesh.normals.push(...mirrored(side, unit(frame.direct(u, v, forward))));
    mesh.uv.push(
      clamp(0.5 + (side * (u - gazeU)) / pictureSize),
      clamp(0.5 - (v - gazeV) / pictureSize),
    );
    mesh.colors.push(...shadeAt(u, v));
  });
  return mesh;
}
