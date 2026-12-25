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
  return {
    /** Если файл испорчен или не читается, возвращает `undefined`. */
    async read(): Promise<HiddenFactories | undefined> {
      const saved = await file.read();
      return (
        saved && [
          ...saved.factories.map((record) => ({ kind: factory, ...record })),
          ...saved.projects.map((record) => ({ kind: project, ...record })),
        ]
      );
    },
    write: (hidden: HiddenFactories) =>
      file.write({
        version: formatVersion,
        // Схема оставляет только поля фабрики и проекта, вид записи виден по списку.
        factories: hidden
          .filter((record) => record.kind === factory)
          .map((record) => factorySchema.parse(record)),
        projects: hidden
          .filter((record) => record.kind === project)
          .map((record) => neverStartedProjectSchema.parse(record)),
      }),
  };
}
