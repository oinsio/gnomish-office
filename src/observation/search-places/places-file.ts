import { z } from "zod";
import { createApplicationFile } from "../application-file/application-file.ts";

const formatVersion = 1;

const placesFileSchema = z.object({
  version: z.literal(formatVersion),
  places: z.array(z.string()),
});

/** Файл с местами поиска, которые добавил человек. */
export function createPlacesFile(path: string) {
  const file = createApplicationFile(path, placesFileSchema, {
    version: formatVersion,
    places: [],
  });
  return {
    /** Если файл испорчен или не читается, возвращает `undefined`. */
    read: async (): Promise<string[] | undefined> => (await file.read())?.places,
    write: (places: readonly string[]) =>
      file.write({ version: formatVersion, places: [...places] }),
  };
}
