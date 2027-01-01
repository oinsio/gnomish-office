import { z } from "zod";

const point = z.tuple([z.number(), z.number(), z.number()]);

/** Как ведёт себя прядь причёски. Доли длины считаются от корня. */
const strandSchema = z.strictObject({
  /** Кость, с которой прядь начинается. */
  root: z.string(),
  /** Насколько крепко прядь держит свою форму у корня и у кончика. */
  hold: z.tuple([z.number(), z.number()]),
  /** Насколько быстро прядь успокаивается. При единице она не качается ни разу. */
  calm: z.number(),
  /** С какой до какой доли длины прядь перестаёт идти за головой и ложится на тело. */
  lies: z.tuple([z.number(), z.number()]),
  /** Половина толщины. */
  thickness: z.number(),
  /** Прядь лежит на спине, а не на груди. */
  onBack: z.boolean().default(false),
});
export type StrandManner = z.infer<typeof strandSchema>;

export const ArmSegment = { upper: "upper", lower: "lower", hand: "hand" } as const;

/** Округлая часть тела между двумя точками. Мерки сняты с гнома, который раскинул руки. */
const limbSchema = z.strictObject({
  from: z.strictObject({ bone: z.string(), at: point }),
  to: z.strictObject({ bone: z.string(), at: point }),
  radius: z.number(),
  /** Какая это часть руки. Рука прядь отодвигает, а остальное тело её держит. */
  arm: z
    .strictObject({
      segment: z.enum(ArmSegment),
      /** Единица у левой руки, минус единица у правой. */
      side: z.union([z.literal(1), z.literal(-1)]),
    })
    .optional(),
});
export type Limb = z.infer<typeof limbSchema>;

/** Пряди причёсок и тело, об которое они не проходят. */
export const hairSchema = z.strictObject({
  head: z.string(),
  chest: z.string(),
  body: z.array(limbSchema),
  hairdos: z.record(z.string(), z.array(strandSchema)),
});
export type HairStrands = z.infer<typeof hairSchema>;
