import { z } from "zod";

/** Фабрику отличают от других папка фабрик, проект и имя экземпляра вместе. */
export const factorySchema = z.object({
  home: z.string(),
  project: z.string(),
  instanceName: z.string(),
});
export type Factory = z.infer<typeof factorySchema>;

const neverStartedProjectSchema = z.object({ home: z.string(), project: z.string() });
export type NeverStartedProject = z.infer<typeof neverStartedProjectSchema>;

const availabilitySchema = z.enum([
  "available",
  "notFound",
  "noAccess",
  "notResponding",
  "unreadable",
]);
export type Availability = z.infer<typeof availabilitySchema>;

const searchPlaceSchema = z.object({
  home: z.string(),
  isDefault: z.boolean(),
  availability: availabilitySchema,
  /** Папки внутри доступного места, которые не удалось прочитать. */
  unreadableFolders: z.array(z.string()),
});
export type SearchPlace = z.infer<typeof searchPlaceSchema>;

/** Всё, что «Наблюдение» нашло на компьютере. */
export const factoryListSchema = z.object({
  factories: z.array(factorySchema),
  neverStartedProjects: z.array(neverStartedProjectSchema),
  searchPlaces: z.array(searchPlaceSchema),
  /** Путь к испорченному файлу с местами поиска. */
  brokenPlacesFile: z.string().nullable(),
});
export type FactoryList = z.infer<typeof factoryListSchema>;

const placeRefusalSchema = z.enum([
  "incompletePath",
  "notFound",
  "notAFolder",
  "noAccess",
  "noProjects",
  "alreadyAdded",
  "defaultPlace",
]);
export type PlaceRefusal = z.infer<typeof placeRefusalSchema>;

/** Чем кончилась просьба добавить или убрать место поиска. */
export const placeChangeSchema = z.discriminatedUnion("outcome", [
  z.object({ outcome: z.literal("changed") }),
  z.object({ outcome: z.literal("refused"), reason: placeRefusalSchema }),
  z.object({ outcome: z.literal("notSaved"), file: z.string() }),
  z.object({ outcome: z.literal("fileBroken"), file: z.string() }),
]);
export type PlaceChange = z.infer<typeof placeChangeSchema>;

const folderRefusalSchema = z.enum(["notFound", "notAFolder", "noAccess", "secrets"]);
export type FolderRefusal = z.infer<typeof folderRefusalSchema>;

/** Содержимое папки, которую человек открыл в выборе папки. */
export const folderViewSchema = z.discriminatedUnion("outcome", [
  z.object({
    outcome: z.literal("opened"),
    path: z.string(),
    parent: z.string().nullable(),
    folders: z.array(z.object({ name: z.string(), path: z.string() })),
  }),
  z.object({ outcome: z.literal("refused"), reason: folderRefusalSchema }),
]);
export type FolderView = z.infer<typeof folderViewSchema>;
