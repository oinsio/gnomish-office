import type {
  ExecutableChange,
  Factory,
  FolderView,
  PlaceChange,
  RefreshAnswer,
} from "../observation/contract.ts";

/** Приложение не ответило или ответило непонятно. */
export const noAnswer = "noAnswer";
export type NoAnswer = { outcome: typeof noAnswer };

/** О чём страница просит приложение. */
export type OfficeRequests = {
  addPlace: (path: string) => Promise<PlaceChange | NoAnswer>;
  removePlace: (path: string) => Promise<PlaceChange | NoAnswer>;
  /** Без пути открывает домашнюю папку. */
  openFolder: (path?: string) => Promise<FolderView | NoAnswer>;
  /** Сообщает, какая фабрика открыта на странице. О ней приложение узнаёт чаще. */
  showFactory: (factory: Factory | undefined) => void;
  chooseClone: (factory: Factory, clone: string) => Promise<ExecutableChange | NoAnswer>;
  choosePath: (factory: Factory, path: string) => Promise<ExecutableChange | NoAnswer>;
  refreshAwaiting: (factory: Factory) => Promise<RefreshAnswer | NoAnswer>;
};
