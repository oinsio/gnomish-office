import { existsSync, readFileSync } from "node:fs";
import { z } from "zod";
import type { ModelDescription } from "../model-description.ts";
import { type Fingerprint, takeFingerprint } from "./fingerprint.ts";
import type { ModelData, NamedData } from "./model-document.ts";

const formatVersion = 1;

const fingerprint = z.string().regex(/^[0-9a-f]{64}$/);
const named = z.record(z.string(), fingerprint);

const modelRecord = z.strictObject({
  title: z.string(),
  license: z.string(),
  origin: z.strictObject({ name: z.string(), license: z.string() }).optional(),
  file: fingerprint,
  descriptions: fingerprint,
  parts: named,
  motions: named,
  pictures: named,
});

const inventory = z.strictObject({
  format: z.literal(formatVersion),
  models: z.record(z.string(), modelRecord),
});

/** Запись описи об одной готовой модели. */
export type ModelRecord = z.infer<typeof modelRecord>;

/** Записи всех готовых моделей по их именам. */
export type ModelInventory = Record<string, ModelRecord>;

/** Почему описи нет под рукой. */
export const InventoryProblem = { missing: "missing", unreadable: "unreadable" } as const;
export type InventoryProblem = (typeof InventoryProblem)[keyof typeof InventoryProblem];

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    // Непонятный текст не пройдёт и проверку схемой, поэтому причина отказа одна.
    return undefined;
  }
}

export function readInventory(path: string): ModelInventory | InventoryProblem {
  if (!existsSync(path)) return InventoryProblem.missing;
  const parsed = inventory.safeParse(parseJson(readFileSync(path, "utf8")));
  return parsed.success ? parsed.data.models : InventoryProblem.unreadable;
}

const byName = ([a]: [string, unknown], [b]: [string, unknown]) => (a < b ? -1 : 1);

/** Модели идут по алфавиту, поэтому порядок сборки не виден в запросе на слияние. */
export function printInventory(models: ModelInventory): string {
  const sorted = Object.fromEntries(Object.entries(models).sort(byName));
  return `${JSON.stringify({ format: formatVersion, models: sorted }, null, 2)}\n`;
}

const fingerprintOf = (data: NamedData[]): Fingerprint =>
  takeFingerprint(...data.flatMap((each) => [each.name, each.data]));

const fingerprintsOf = <T extends { name: string }>(
  items: T[],
  takeFrom: (item: T) => Fingerprint,
) => Object.fromEntries(items.map((item) => [item.name, takeFrom(item)]));

/** Составляет запись о собранной модели. */
export function describeModel(
  { title, license, origin }: Pick<ModelDescription, "title" | "license" | "origin">,
  data: ModelData,
  files: { file: Fingerprint; descriptions: Fingerprint },
): ModelRecord {
  return {
    title,
    license,
    ...(origin && { origin }),
    ...files,
    parts: fingerprintsOf(data.parts, ({ vertices, triangles }) =>
      fingerprintOf([...vertices, { name: "треугольники", data: triangles }]),
    ),
    motions: fingerprintsOf(data.motions, ({ tracks }) => fingerprintOf(tracks)),
    pictures: fingerprintsOf(data.pictures, ({ image }) => takeFingerprint(image)),
  };
}
