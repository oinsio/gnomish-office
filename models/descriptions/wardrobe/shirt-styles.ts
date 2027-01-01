/** Что у рубашки спереди: планка с пуговицами, запах или жилет поверх. */
export const ShirtFront = { placket: "placket", wrap: "wrap", vest: "vest" } as const;
export type ShirtFront = (typeof ShirtFront)[keyof typeof ShirtFront];

/** Латунная пуговица вместо цветной. */
export const brassButton = "brass";

/** Пятен на рубашках нет, потому что гномы работают в чистоте. */
export type ShirtStyle = {
  color: string;
  /** Цвет закатанных рукавов. */
  trim: string;
  /** Вырез: разрез на планке, глубокий или никакого. */
  neck: "slit" | "deep" | "none";
  /** Кайма глубокого выреза. */
  edge?: string;
  collar: "folded" | "turtle" | "crew" | "none";
  /** Край рукава: закатан или связан резинкой. */
  cuff: "rolled" | "ribbed";
  front?: ShirtFront;
  /** Цвет пуговиц. */
  button?: string;
  /** Заклёпки вдоль запаха. */
  hasStuds?: boolean;
  /** Один карман на груди или два. */
  hasTwoPockets?: boolean;
  /** Цвет нитки, если швы заметные. */
  seam?: string;
  /** Кожа на плечах. */
  hasPatches?: boolean;
  /** Цвет жилета спереди и на спине. */
  vest?: [front: string, back: string];
  /** Узор ткани. */
  print?: "plaid" | "pinstripe";
  /** Вязка вместо ткани. */
  knit?: "braids" | "ribs";
};

const buttoned = { neck: "slit", cuff: "rolled", collar: "folded" } as const;
const knitted = { neck: "none", cuff: "ribbed" } as const;

const withVest = (vest: [string, string]): ShirtStyle => ({
  ...buttoned,
  color: "#cfd6da",
  trim: "#d9dedf",
  front: ShirtFront.vest,
  vest,
  print: "pinstripe",
});

export const SHIRTS = {
  linen: {
    ...buttoned,
    color: "#d6cab4",
    trim: "#ddd2bd",
    front: ShirtFront.placket,
    button: "#6b4327",
  },
  wrap: {
    color: "#2a7787",
    trim: "#ddd3c0",
    edge: "#174a58",
    neck: "deep",
    collar: "none",
    cuff: "rolled",
    front: ShirtFront.wrap,
    hasStuds: true,
  },
  plaid: {
    ...buttoned,
    color: "#b3322a",
    trim: "#b3322a",
    front: ShirtFront.placket,
    button: "#e8d9b8",
    print: "plaid",
  },
  work: {
    ...buttoned,
    color: "#56707f",
    trim: "#56707f",
    front: ShirtFront.placket,
    button: brassButton,
    hasTwoPockets: true,
    seam: "#d79a4c",
    hasPatches: true,
  },
  knit: {
    ...knitted,
    color: "#b57a24",
    trim: "#b57a24",
    collar: "crew",
    knit: "braids",
    hasPatches: true,
  },
  rib: { ...knitted, color: "#8f6f6c", trim: "#8f6f6c", collar: "turtle", knit: "ribs" },
  vest: withVest(["#6e2331", "#571d2b"]),
  navy: withVest(["#23497c", "#1c3b66"]),
} satisfies Record<string, ShirtStyle>;

export type ShirtName = keyof typeof SHIRTS;
