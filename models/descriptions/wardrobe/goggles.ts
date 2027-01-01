// Очки. Оправа, ремень и пряжки вылеплены один раз, а посадка решает, где они сидят: на глазах или на лбу.
import { cut } from "../../build/geometry/blend.ts";
import { mix, step } from "../../build/geometry/numbers.ts";
import { box, disc, sphere, tube, withinShare } from "../../build/geometry/solids.ts";
import type { Paint, Piece, Shape, Spot, Surface } from "../../build/model-description.ts";
import type { MovePoint } from "../gnomes/figure.ts";
import type { GnomeName } from "../gnomes/kinds.ts";
import { brass, type Color, DARK_LEATHER, leather, over, stitch, THREAD } from "../paint.ts";
import type { GoggleSeat, GoggleSeats } from "./goggle-seats.ts";
import { strapLength } from "./head-strap.ts";
import { type WornPiece, type WornPlace, wornLimit } from "./worn-piece.ts";

const { abs, atan2, cos, hypot, min, PI, sin, sqrt } = Math;

type Mat = Piece["paintSpot"];

/** Темнота внутри оправы. */
const Darkness: Color = [0.022, 0.018, 0.02];

const paintMetal: Mat = (spot, paint) => brass(paint, spot);
const paintLeather: Mat = (spot, paint) => leather(paint, spot, DARK_LEATHER);

/** Внутри оправы темно: там, где от оси ближе `radius` и ниже `top`. */
const darkInside =
  (outside: Mat, radius: number, top: number): Mat =>
  (spot: Spot, paint: Paint) => {
    outside(spot, paint);
    const fromAxis = hypot(spot.x, spot.y);
    const share =
      step(radius + 0.004, radius - 0.002, fromAxis) * step(top + 0.006, top - 0.004, spot.z);
    over(paint, Darkness, share * 0.94);
    paint.metal *= 1 - share;
    paint.rough = mix(paint.rough, 0.9, share);
  };

/** Кладёт кусок на голову каждого гнома: на глаза и на лоб. */
const onEverySeat = (
  heads: Record<GnomeName, GoggleSeats>,
  placeOn: (seat: GoggleSeat) => MovePoint,
): WornPlace[] =>
  Object.entries(heads).flatMap(([gnome, { eyes, head }]) => [
    { node: `Goggles-eyes-${gnome}`, map: placeOn(eyes) },
    { node: `Goggles-head-${gnome}`, map: placeOn(head) },
  ]);

/**
 * То же для ремня. Когда очки на глазах, у гномки он бывает двух видов: под собранные волосы и под
 * распущенные.
 */
const strapOnEverySeat = (
  heads: Record<GnomeName, GoggleSeats>,
  placeOn: (seat: GoggleSeat) => MovePoint,
): WornPlace[] =>
  Object.entries(heads).flatMap(([gnome, { eyes, loose, head }]) => {
    const node = `Goggles-eyes-${gnome}`;
    const onEyes = loose
      ? [
          { node: `${node}-tied`, map: placeOn(eyes) },
          { node: `${node}-loose`, map: placeOn(loose) },
        ]
      : [{ node, map: placeOn(eyes) }];
    return [...onEyes, { node: `Goggles-head-${gnome}`, map: placeOn(head) }];
  });

/**
 * Прямая лента, согнутая потом вокруг головы. Обычная сборка упростила бы её до двух треугольников,
 * и она бы не согнулась.
 */
function ribbon(): Surface {
  const outline = [
    [0.034, 0],
    [0.031, 0.0085],
    [0, 0.0092],
    [-0.031, 0.0085],
    [-0.034, 0],
    [-0.031, -0.0085],
    [0.031, -0.0085],
  ] as const;
  const segments = 52;
  const around = outline.length;
  const points: number[] = [];
  const faces: number[] = [];
  for (let segment = 0; segment <= segments; segment++) {
    for (const [y, z] of outline) points.push((strapLength * segment) / segments, y, z);
  }
  for (let segment = 0; segment < segments; segment++) {
    for (let corner = 0; corner < around; corner++) {
      const a = segment * around + corner;
      const b = segment * around + ((corner + 1) % around);
      faces.push(a, b, b + around, a, b + around, a + around);
    }
  }
  return { points: Float64Array.from(points), triangles: Int32Array.from(faces) };
}

/** Оправа: труба с двумя кольцами, шестнадцатью заклёпками и восемью насечками по краю. */
function rim(): Shape {
  const wall = tube([0, 0, 0.058], 0.118, [0.016, 0.022], 0.004);
  const frontRing = tube([0, 0, 0.083], 0.116, [0.0215, 0.0125], 0.006);
  const backRing = tube([0, 0, 0.03], 0.12, [0.02, 0.008], 0.004);
  const glassPlace = disc([0, 0, 0.108], 0.106, 0.018, 0.002);
  const rivet = sphere([0.134, 0, 0.056], 0.0075);
  const notch = box([0.138, 0, 0.084], [0.006, 0.0045, 0.02], 0.001);
  return (x, y, z) => {
    const aside = sqrt(x * x + y * y);
    const angle = atan2(y, x);
    const toRivet = withinShare(angle, (PI * 2) / 16);
    const toNotch = withinShare(angle + 0.2, (PI * 2) / 8);
    const rings = min(wall(x, y, z), frontRing(x, y, z), backRing(x, y, z));
    const hollow = cut(rings, glassPlace(x, y, z), 0.008);
    const riveted = min(hollow, rivet(aside * cos(toRivet), aside * sin(toRivet), z));
    return cut(riveted, notch(aside * cos(toNotch), aside * sin(toNotch), z), 0.003);
  };
}

/** Зажимы, которыми перемычка держится за оправы, и по две заклёпки на каждом. */
function clamps(): Shape {
  const plate = box([0.025, 0, 0.001], [0.0085, 0.027, 0.014], 0.004);
  const rivet = sphere([0.025, 0.013, 0.015], 0.005);
  return (x, y, z) => min(plate(abs(x), y, z), rivet(abs(x), abs(y), z));
}

function strapLoop(): Shape {
  const loop = box([0, 0, 0.002], [0.03, 0.037, 0.011], 0.004);
  const bar = box([0, 0, 0.014], [0.012, 0.02, 0.008], 0.003);
  return (x, y, z) => min(loop(x, y, z), bar(x, y, z));
}

function strapBuckle(): Shape {
  const plate = box([0, 0, 0.003], [0.031, 0.044, 0.009], 0.004);
  const hole = box([0, 0, 0.01], [0.018, 0.029, 0.014], 0.002);
  const tongue = box([-0.004, 0, 0.009], [0.021, 0.005, 0.005], 0.002);
  return (x, y, z) => min(cut(plate(x, y, z), hole(x, y, z), 0.003), tongue(x, y, z));
}

type GogglePiece = Omit<WornPiece, "node" | "put">;

/** Чашка и оправа. Они вылеплены в осях левой оправы. */
const eyePieces = (): GogglePiece[] => [
  {
    name: "чашка очков",
    mirror: true,
    shape: tube([0, 0, -0.005], 0.112, [0.017, 0.062], 0.008),
    min: [-0.15, -0.15, -0.08],
    max: [0.15, 0.15, 0.07],
    step: 0.0075,
    triangleCount: 420,
    detail: 1.1,
    paintSpot: darkInside(paintLeather, 0.106, 0.09),
  },
  {
    name: "оправа",
    mirror: true,
    shape: rim(),
    min: [-0.16, -0.16, 0.01],
    max: [0.16, 0.16, 0.12],
    step: 0.0046,
    triangleCount: 1900,
    detail: 1.9,
    probe: 0.0008,
    paintSpot: darkInside(paintMetal, 0.1045, 0.072),
  },
];

const bridgePieces = (): GogglePiece[] => [
  {
    name: "перемычка",
    shape: box([0, 0, 0], [0.05, 0.021, 0.0095], 0.006),
    min: [-0.06, -0.04, -0.03],
    max: [0.06, 0.04, 0.03],
    step: 0.0045,
    triangleCount: 260,
    detail: 1.4,
    paintSpot: paintLeather,
  },
  {
    name: "зажимы",
    shape: clamps(),
    min: [-0.05, -0.04, -0.03],
    max: [0.05, 0.04, 0.035],
    step: 0.004,
    triangleCount: 380,
    detail: 1.6,
    paintSpot: paintMetal,
  },
];

/** Прямой ремень. Он начинается на виске и тянется вдоль X. */
const strap = (): GogglePiece => ({
  name: "ремень очков",
  mirror: true,
  mesh: ribbon(),
  shape: box([strapLength / 2, 0, 0], [strapLength / 2 + 0.03, 0.034, 0.0088], 0.004),
  min: [-0.03, -0.034, -0.0092],
  max: [strapLength + 0.03, 0.034, 0.0092],
  detail: 0.8,
  paintSpot: (spot, paint) => {
    paintLeather(spot, paint);
    if (spot.z > 0) over(paint, THREAD, stitch(abs(spot.y) - 0.0385, spot.x) * 0.5);
  },
});

const loopPiece = (): GogglePiece => ({
  name: "шлёвка очков",
  mirror: true,
  shape: strapLoop(),
  min: [-0.04, -0.05, -0.02],
  max: [0.04, 0.05, 0.035],
  step: 0.0045,
  triangleCount: 300,
  detail: 1.4,
  paintSpot: paintMetal,
});

const bucklePiece = (): GogglePiece => ({
  name: "пряжка очков",
  mirror: true,
  shape: strapBuckle(),
  min: [-0.04, -0.055, -0.02],
  max: [0.04, 0.055, 0.03],
  step: 0.0045,
  triangleCount: 420,
  detail: 1.4,
  paintSpot: paintMetal,
});

/** Куски очков. Для головы каждого гнома нужны свои изгиб ремня и наклон. */
export function goggles(heads: Record<GnomeName, GoggleSeats>): WornPiece[] {
  const wear = (put: WornPlace[], pieces: GogglePiece[]): WornPiece[] =>
    pieces.map((piece) => ({
      ...piece,
      node: "Goggles",
      set: "goggles",
      local: true,
      bendLimit: wornLimit,
      put,
    }));
  return [
    ...wear(
      onEverySeat(heads, ({ eye }) => eye),
      eyePieces(),
    ),
    ...wear(
      onEverySeat(heads, ({ bridge }) => bridge),
      bridgePieces(),
    ),
    ...wear(
      strapOnEverySeat(heads, ({ strap: { bend } }) => bend),
      [strap()],
    ),
    ...wear(
      strapOnEverySeat(heads, ({ strap: { pin } }) => pin(0.115)),
      [loopPiece()],
    ),
    ...wear(
      strapOnEverySeat(heads, ({ strap: { pin } }) => pin(0.255)),
      [bucklePiece()],
    ),
  ];
}
