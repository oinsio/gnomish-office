import { FIGURE } from "./choices.ts";

/** Туловище, руки и рост. Числа даны в метрах сцены, а `hand` говорит, во сколько раз больше кисть. */
export type Figure = {
  hand: number;
  /** Толщина рукава, плеч, запястья и пояса. */
  arm: number;
  shoulder: number;
  wrist: number;
  waist: number;
  /** Насколько выдаётся живот. */
  belly: number;
  /** Насколько грудь выдвигает ткань вперёд и во сколько раз дальше она отводит бок в сторону. */
  bust?: number;
  spread?: number;
};

/** Лицо гномки. */
export type Look = {
  /** Высота, вынос вперёд и радиус подбородка. */
  chin: [height: number, forward: number, radius: number];
  /** Место и радиус щеки, а если заметен угол челюсти, то и его. */
  cheek: [x: number, y: number, radius: number];
  jowl?: [x: number, y: number, radius: number];
  /** Толщина переносицы. */
  bridge: number;
  /** Как далеко от середины крылья носа и какого они размера. */
  wings: [aside: number, size: number];
  /** Разрез глаз. */
  eye: { w: number; up: number; low: number; tilt: number; lashes: number };
  /** Размеры губ, их цвет и ширина на краске, глубина ложбинки над верхней губой. */
  lips: {
    up: [number, number, number];
    low: [number, number, number];
    w: number;
    h: [number, number];
    bow: number;
    tone: [color: string, number, number];
    shine: string;
  };
  /** Тени на веках. */
  shade?: [color: string, strength: number];
  /** Насколько румяны нос и щёки. */
  glow: { nose: number; cheek: number };
  freckles: boolean;
  /** Есть ли в ушах гвоздики. */
  studs?: boolean;
  brow: {
    w: number;
    y: number;
    from: number;
    to: number;
    arch: number;
    fall: number;
    shade: number;
  };
};

/** Борода: широкая, собранная в кольцо или короткая. */
export type BeardShape = "wide" | "tied" | "short";

/** Гномы, на чьи фигуры шьют одежду. */
export type FigureName = "boy" | "girl" | "elder";

export type GnomeKind = Figure & {
  name: string;
  /** На чью фигуру он похож. Одежду ему отдельно не шьют. */
  like?: FigureName;
  trousers: string;
  /** Краски волос от корня до кончика. */
  hair: string[];
  /** Краски бороды. Без них она красится вместе с волосами. */
  beardHair?: string[];
  jaw: number;
  nose: number;
  skin: string;
  /** На сколько шея длиннее обычной. */
  neck?: number;
  chin?: BeardShape;
  /** Высота губ, изгиб улыбки и половина её ширины. */
  mouth?: [height: number, bend: number, half: number];
  /** Приоткрытый в улыбке рот: половина ширины, высота уголков, высота верхней губы, насколько открыт. */
  laugh?: [half: number, corners: number, upperLip: number, open: number];
  /** Высота бровей, если она не такая, как у других гномов. */
  brow?: number;
  /** Чем лицо гномки отличается от лица розовой. */
  look?: Look;
};

/** Лицо розовой гномки. */
export const LOOK: Look = {
  chin: [0.026, 0.2, 0.06],
  cheek: [0.138, 0.155, 0.094],
  bridge: 0.55,
  wings: [0.72, 0.4],
  eye: { w: 0.087, up: 0.041, low: 0.057, tilt: 0.008, lashes: 1 },
  lips: {
    up: [0.042, 0.0085, 0.022],
    low: [0.034, 0.012, 0.026],
    w: 0.049,
    h: [0.0155, 0.026],
    bow: 0.28,
    tone: ["#b8322c", 0.72, 0.6],
    shine: "#ff9f88",
  },
  glow: { nose: 0.92, cheek: 0.62 },
  freckles: true,
  brow: { w: 0.0185, y: 0.386, from: 0.05, to: 0.25, arch: 0.036, fall: 0.022, shade: 0.5 },
};

const blondeLook: Look = {
  chin: [0.012, 0.19, 0.076],
  cheek: [0.144, 0.15, 0.096],
  jowl: [0.079, 0.056, 0.076],
  bridge: 0.78,
  wings: [0.92, 0.5],
  eye: { w: 0.084, up: 0.05, low: 0.055, tilt: 0.004, lashes: 0.62 },
  lips: {
    up: [0.055, 0.0125, 0.026],
    low: [0.047, 0.0185, 0.031],
    w: 0.071,
    h: [0.023, 0.037],
    bow: 0.34,
    tone: ["#d9443a", 0.86, 0.82],
    shine: "#ffae98",
  },
  shade: ["#6f5a96", 0.78],
  glow: { nose: 0.34, cheek: 0.42 },
  freckles: false,
  brow: { w: 0.0225, y: 0.378, from: 0.048, to: 0.236, arch: 0.021, fall: 0.013, shade: 0.36 },
};

const brunetteLook: Look = {
  chin: [-0.008, 0.187, 0.067],
  cheek: [0.132, 0.166, 0.085],
  jowl: [0.084, 0.05, 0.069],
  bridge: 0.92,
  wings: [0.86, 0.46],
  eye: { w: 0.088, up: 0.046, low: 0.046, tilt: 0.012, lashes: 1 },
  lips: {
    up: [0.054, 0.0095, 0.024],
    low: [0.049, 0.0145, 0.029],
    w: 0.075,
    h: [0.017, 0.029],
    bow: 0.3,
    tone: ["#b9473f", 0.84, 0.78],
    shine: "#f6ab98",
  },
  shade: ["#5d4038", 0.55],
  glow: { nose: 0.3, cheek: 0.4 },
  freckles: false,
  studs: true,
  brow: { w: 0.0145, y: 0.38, from: 0.05, to: 0.246, arch: 0.036, fall: 0.028, shade: 0.8 },
};

const slim: Figure = { hand: 1.2, arm: 0.1, belly: 0, shoulder: 0.15, wrist: 0.07, waist: 0.222 };
const stout: Figure = {
  hand: 1.2,
  arm: 0.108,
  belly: 0.06,
  shoulder: 0.165,
  wrist: 0.076,
  waist: 0.24,
};
const lady: Figure = {
  hand: 1.08,
  arm: 0.088,
  belly: 0,
  shoulder: 0.135,
  wrist: 0.062,
  waist: 0.2,
  bust: 0.06,
  spread: 1,
};

/** Имена гномов. Так же называются их описания и файлы моделей. */
export type GnomeName = "boy" | "girl" | "blonde" | "brunette" | "elder" | "sage" | "jolly";

export const KINDS: Record<GnomeName, GnomeKind> = {
  boy: {
    name: "Зелёный гном",
    ...slim,
    trousers: "#3d4766",
    hair: ["#183a02", "#4f8c02", "#b2dc12", "#2fc48c"],
    jaw: 0.24,
    nose: 0.051,
    skin: "#d98a5e",
  },
  girl: {
    name: "Розовая гномиха",
    ...lady,
    trousers: "#5f5742",
    hair: ["#46052c", "#bb1160", "#f24fa0", "#b43ae6"],
    jaw: 0.222,
    nose: 0.041,
    skin: "#dc875b",
  },
  blonde: {
    name: "Золотистая гномка",
    like: FIGURE.blonde,
    ...lady,
    trousers: "#3f4c66",
    hair: ["#70380f", "#cd8a38", "#ffe6ae", "#c07c36"],
    jaw: 0.23,
    nose: 0.0355,
    skin: "#e59c74",
    mouth: [0.04, 3.5, 0.076],
    look: blondeLook,
  },
  brunette: {
    name: "Темноволосая гномка",
    like: FIGURE.brunette,
    ...lady,
    trousers: "#2f333d",
    hair: ["#100a09", "#33201a", "#80594a", "#4d2d22"],
    jaw: 0.196,
    nose: 0.0345,
    neck: 0.075,
    skin: "#e0966c",
    mouth: [0.034, 3.6, 0.076],
    look: brunetteLook,
  },
  elder: {
    name: "Синий гном с бородой",
    ...stout,
    trousers: "#38405a",
    hair: ["#031250", "#0640d6", "#3a92ff", "#30bcff"],
    jaw: 0.272,
    nose: 0.072,
    skin: "#cf7e55",
    chin: "wide",
  },
  sage: {
    name: "Седой гном",
    like: FIGURE.sage,
    ...stout,
    trousers: "#4b3127",
    hair: ["#625d66", "#cac5c6", "#fffdfa", "#e4e3ec"],
    beardHair: ["#77727a", "#cfcaca", "#fffdf9"],
    jaw: 0.262,
    nose: 0.061,
    skin: "#d2825a",
    chin: "tied",
    mouth: [0.008, 3.6, 0.088],
  },
  jolly: {
    name: "Гном с синей бородой",
    like: FIGURE.jolly,
    ...slim,
    trousers: "#3a3d46",
    hair: ["#0a2070", "#2059da", "#64a4ff", "#6cb2ff"],
    jaw: 0.256,
    nose: 0.061,
    skin: "#dc8a60",
    chin: "short",
    mouth: [0.026, 4.2, 0.1],
    laugh: [0.1, 0.068, 0.034, 0.076],
    brow: 0.41,
  },
};

/** Фигуры, на которые шьют одежду. */
export const FIGURES = Object.fromEntries(
  Object.entries(KINDS).filter(([, { like }]) => !like),
) as Partial<Record<GnomeName, GnomeKind>>;

/** На чью фигуру похож гном. У тех, на кого шьют одежду, она своя. */
export const figureOf = (name: GnomeName): FigureName => KINDS[name].like ?? (name as FigureName);
