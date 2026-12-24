import type { FolderView, PlaceChange } from "../observation/contract.ts";

/** Приложение не ответило или ответило непонятно. */
export const noAnswer = "noAnswer";
export type NoAnswer = { outcome: typeof noAnswer };

/** О чём страница просит приложение. */
export type OfficeRequests = {
  addPlace: (path: string) => Promise<PlaceChange | NoAnswer>;
  removePlace: (path: string) => Promise<PlaceChange | NoAnswer>;
  /** Без пути открывает домашнюю папку. */
  openFolder: (path?: string) => Promise<FolderView | NoAnswer>;
};
