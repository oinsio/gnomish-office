import { z } from "zod";

/** Общая картинка, на которой рисунки лежат по клеткам. Записана рядами, сверху вниз. */
export const sheetSchema = z.array(z.array(z.string()).min(1)).min(1);
export type PictureSheet = z.infer<typeof sheetSchema>;

/** Один рисунок с общей картинки. */
export type SheetCell = { sheet: PictureSheet; name: string };

/** Рисунок с общей картинки и цвет, в который он окрашен. */
export type TintedCell = SheetCell & { tint?: string };
