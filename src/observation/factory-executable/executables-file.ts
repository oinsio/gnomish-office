import { z } from "zod";
import { createApplicationFile } from "../application-file/application-file.ts";
import { factorySchema } from "../contract.ts";
import type { ExecutableChoice } from "./factory-executable.ts";

const formatVersion = 1;

const executablesFileSchema = z.object({
  version: z.literal(formatVersion),
  factories: z.array(
    z.object({
      factory: factorySchema,
      clone: z.string().optional(),
      path: z.string().optional(),
    }),
  ),
});

/** Файл с клонами и путями к исполняемым файлам, которые выбрал человек. */
export function createExecutablesFile(path: string) {
  const file = createApplicationFile(path, executablesFileSchema, {
    version: formatVersion,
    factories: [],
  });
  return {
    /** Если файл испорчен или не читается, возвращает `undefined`. */
    read: async (): Promise<ExecutableChoice[] | undefined> => (await file.read())?.factories,
    write: (choices: readonly ExecutableChoice[]) =>
      file.write({ version: formatVersion, factories: [...choices] }),
  };
}
