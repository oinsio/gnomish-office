import { z } from "zod";
import type { ValueOf } from "../shared/named-values.ts";

export const factorySchema = z.object({
  home: z.string(),
  project: z.string(),
  instanceName: z.string(),
});
export type Factory = z.infer<typeof factorySchema>;

/** Имя экземпляра, которое фабрика получает, если человек не выбрал другое. */
export const defaultInstanceName = "default";

/** Фабрику отличают от других папка фабрик, проект и имя экземпляра вместе. */
export const factoryKey = ({ home, project, instanceName }: Factory) =>
  JSON.stringify([home, project, instanceName]);

const neverStartedProjectSchema = z.object({ home: z.string(), project: z.string() });
export type NeverStartedProject = z.infer<typeof neverStartedProjectSchema>;

/** Можно ли прочитать место поиска, а если нельзя, то почему. */
export const Availability = {
  available: "available",
  notFound: "notFound",
  noAccess: "noAccess",
  notResponding: "notResponding",
  unreadable: "unreadable",
} as const;
export type Availability = ValueOf<typeof Availability>;

const searchPlaceSchema = z.object({
  home: z.string(),
  isDefault: z.boolean(),
  availability: z.enum(Availability),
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

/** Почему место нельзя добавить или убрать. */
export const PlaceRefusal = {
  incompletePath: "incompletePath",
  notFound: "notFound",
  notAFolder: "notAFolder",
  noAccess: "noAccess",
  notResponding: "notResponding",
  noProjects: "noProjects",
  alreadyAdded: "alreadyAdded",
  defaultPlace: "defaultPlace",
} as const;
export type PlaceRefusal = ValueOf<typeof PlaceRefusal>;

/** Чем кончилась просьба добавить или убрать место поиска. */
export const PlaceOutcome = {
  changed: "changed",
  refused: "refused",
  notSaved: "notSaved",
  fileBroken: "fileBroken",
} as const;

export const placeChangeSchema = z.discriminatedUnion("outcome", [
  z.object({ outcome: z.literal(PlaceOutcome.changed) }),
  z.object({ outcome: z.literal(PlaceOutcome.refused), reason: z.enum(PlaceRefusal) }),
  z.object({ outcome: z.literal(PlaceOutcome.notSaved), file: z.string() }),
  z.object({ outcome: z.literal(PlaceOutcome.fileBroken), file: z.string() }),
]);
export type PlaceChange = z.infer<typeof placeChangeSchema>;

/** Почему папку нельзя открыть в выборе папки. */
export const FolderRefusal = {
  notFound: "notFound",
  notAFolder: "notAFolder",
  noAccess: "noAccess",
  notResponding: "notResponding",
  secrets: "secrets",
} as const;
export type FolderRefusal = ValueOf<typeof FolderRefusal>;

export const FolderOutcome = { opened: "opened", refused: "refused" } as const;

const openedFolderSchema = z.object({
  outcome: z.literal(FolderOutcome.opened),
  path: z.string(),
  parent: z.string().nullable(),
  folders: z.array(z.object({ name: z.string(), path: z.string() })),
});
export type OpenedFolder = z.infer<typeof openedFolderSchema>;

/** Содержимое папки, которую человек открыл в выборе папки. */
export const folderViewSchema = z.discriminatedUnion("outcome", [
  openedFolderSchema,
  z.object({ outcome: z.literal(FolderOutcome.refused), reason: z.enum(FolderRefusal) }),
]);
export type FolderView = z.infer<typeof folderViewSchema>;
