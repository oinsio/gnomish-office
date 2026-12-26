import { z } from "zod";

/** Лицензии, с которыми модель можно брать. `own` помечает модель, сделанную в самом проекте. */
const allowedLicenses = ["CC0-1.0", "own"] as const;

const passportSchema = z.strictObject({
  /** Имя файла в папке `models` набора. */
  file: z.string(),
  license: z.enum(allowedLicenses),
  /** Во сколько раз увеличить модель из файла. */
  scale: z.number().positive().default(1),
  /** Имена материалов модели, которые красятся в цвет акцента. */
  accentParts: z.array(z.string()).default([]),
  /** Имя материала, на месте которого появляется текст вывески. */
  textPart: z.string().optional(),
});

/** Запись о модели. Её поле `file` хранит уже адрес, по которому браузер загружает файл. */
export type ModelPassport = z.infer<typeof passportSchema>;

/** Паспорт с адресом файла или слова о том, чем он не годится. */
export function readPassport(
  written: unknown,
  models: Record<string, string>,
): { passport: ModelPassport } | { gap: string } {
  const { success, data, error } = passportSchema.safeParse(written);
  if (!success) return { gap: `не годится. ${describeIssues(error)}` };
  const address = models[data.file];
  if (address === undefined) {
    return { gap: `называет файл ${data.file}, а его нет в папке models` };
  }
  return { passport: { ...data, file: address } };
}

/** Все замечания одной строкой, чтобы рядом с ними остались набор и роль. */
const describeIssues = ({ issues }: z.ZodError) =>
  issues.map(({ path, message }) => `${path.join(".")}: ${message}`).join("; ");
