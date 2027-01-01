import { z } from "zod";
import { type PictureSheet, sheetSchema } from "./picture-sheet.ts";

/** Например: #ee9a48 */
export const colorSchema = z.string().regex(/^#[0-9a-f]{6}$/);

/** Цвета, по которым сцена красит общую модель котёнка. */
const coatPaintSchema = z.strictObject({
  fur: colorSchema,
  stripes: colorSchema.optional(),
  /** Первые и вторые пятна. */
  patches: z.array(colorSchema).max(2).default([]),
  /** Мордочка, уши, лапы и хвост. */
  points: colorSchema.optional(),
  /** Сколько белого, от нуля до единицы. */
  white: z.number().min(0).max(1).default(0),
  /** Чёрные маска, пятна на боках и хвост пегой кошки. */
  pied: colorSchema.optional(),
  /** Серое и рыжее у светлой трёхцветной кошки. */
  paleCalico: z.tuple([colorSchema, colorSchema]).optional(),
  /** Тёмное, светлое и тёплое в узоре кёрла. Если они названы, котёнок и есть кёрл. */
  curl: z.tuple([colorSchema, colorSchema, colorSchema]).optional(),
  /** Кожа: нос, подушечки и уши внутри. */
  skin: colorSchema.optional(),
  /** Нос и подушечки, если они темнее остальной кожи. */
  nose: colorSchema.optional(),
  /** Рисунок глаз с общей картинки. */
  eyes: z.string().optional(),
});
export type CoatPaint = z.infer<typeof coatPaintSchema>;

const point = z.tuple([z.number(), z.number(), z.number()]);

/** Что и где красить у общей модели котёнка. */
export const paintingSchema = z.strictObject({
  materials: z.strictObject({ pelt: z.string(), strands: z.string(), eyes: z.string() }),
  eyeSheet: sheetSchema,
  /** Часть, которая видна только у кёрла, и часть, которую у него прячут. */
  curlTail: z.string(),
  plainTail: z.string(),
  /** Кости у начала и у конца хвоста. По ним видно, поднят ли хвост. */
  tailBones: z.tuple([z.string(), z.string()]),
  /** Левое ухо: где растёт, куда смотрит раковина, куда тянется кончик, длина и ширина. */
  ear: z.strictObject({
    at: point,
    face: point,
    up: point,
    length: z.number(),
    width: z.number(),
  }),
});
export type CoatPainting = z.infer<typeof paintingSchema>;

export const firstEyes = (sheet: PictureSheet) => sheet[0]?.[0] ?? "";

/** Читает краску окраса. Цвет глаз должен быть на картинке глаз модели котёнка. */
export function readCoatPaint(written: unknown, { eyeSheet }: CoatPainting) {
  const eyes = eyeSheet.flat();
  return coatPaintSchema
    .refine((paint) => paint.eyes === undefined || eyes.includes(paint.eyes), {
      path: ["eyes"],
      error: ({ input }) => `цвета глаз ${(input as CoatPaint).eyes} нет в модели котёнка`,
    })
    .safeParse(written);
}
