import { z } from "zod";
import { createApplicationFile } from "../application-file/application-file.ts";
import { factorySchema, HiddenKind, neverStartedProjectSchema } from "../contract.ts";
import type { HiddenFactories } from "./hidden-list.ts";

const formatVersion = 1;

const hiddenFileSchema = z.object({
  version: z.literal(formatVersion),
  factories: z.array(factorySchema),
  projects: z.array(neverStartedProjectSchema),
});

const { factory, project } = HiddenKind;

/** Файл, в котором приложение помнит скрытое. */
export function createHiddenFile(path: string) {
  const file = createApplicationFile(path, hiddenFileSchema, {
    version: formatVersion,
    factories: [],
    projects: [],
  });

  /** Если файл испорчен или не читается, возвращает `undefined`. */
  async function read(): Promise<HiddenFactories | undefined> {
    const saved = await file.read();
    if (!saved) return undefined;
    return [
      ...saved.factories.map((record) => ({ kind: factory, ...record })),
      ...saved.projects.map((record) => ({ kind: project, ...record })),
    ];
  }

  /** Схемы оставляют только поля фабрики и проекта, а вид записи виден по списку, где она лежит. */
  function write(hidden: HiddenFactories): Promise<void> {
    const factories = hidden
      .filter((record) => record.kind === factory)
      .map((record) => factorySchema.parse(record));
    const projects = hidden
      .filter((record) => record.kind === project)
      .map((record) => neverStartedProjectSchema.parse(record));
    return file.write({ version: formatVersion, factories, projects });
  }

  return { read, write };
}
