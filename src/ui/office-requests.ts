import type { FolderView, PlaceChange } from "../observation/contract.ts";

/** Приложение не ответило или ответило непонятно. */
export type NoAnswer = { outcome: "noAnswer" };

/** О чём страница просит приложение. */
export type OfficeRequests = {
  addPlace: (path: string) => Promise<PlaceChange | NoAnswer>;
  removePlace: (path: string) => Promise<PlaceChange | NoAnswer>;
  /** Без пути открывает домашнюю папку. */
  openFolder: (path?: string) => Promise<FolderView | NoAnswer>;
};
