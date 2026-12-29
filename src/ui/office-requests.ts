import type {
  ExecutableChange,
  Factory,
  FolderView,
  HiddenRecord,
  PlaceChange,
  RefreshAnswer,
} from "../observation/contract.ts";
import type { OpenTask } from "../observation/documents-contract.ts";
import type { HidingAnswer } from "../observation/hiding-contract.ts";
import type {
  LawFile,
  LawFileWish,
  LawStage,
  LawStageWish,
  OpenStage,
  SharedInstructions,
  SharedInstructionsWish,
} from "../observation/law-contract.ts";
import type { IntervalAnswer } from "../observation/pipeline-contract.ts";
import type { OpenLawSwitch } from "../observation/task-law-contract.ts";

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
  /** Сообщает, карточка какой задачи открыта. Приложение читает её документы, пока она открыта. */
  showTask: (task: OpenTask | undefined) => void;
  /** Сообщает, окно какого этапа открыто. Приложение читает его тексты, пока окно открыто. */
  showStage: (stage: OpenStage | undefined) => void;
  /**
   * Сообщает, у какой фабрики открыто окно этапа с переключателем закона и из карточки какой
   * задачи оно открыто. Приложение узнаёт законы задач, пока такое окно открыто.
   */
  showLawSwitch: (open: OpenLawSwitch | undefined) => void;
  /** Просит файл, на который ссылается текст закона. */
  readLawFile: (wish: LawFileWish) => Promise<LawFile | NoAnswer>;
  /** Просит этап из коммита, по которому идёт задача. */
  readLawStage: (wish: LawStageWish) => Promise<LawStage | NoAnswer>;
  /** Просит общие инструкции агентов из коммита закона. Вкладка просит их, когда её открыли. */
  readSharedInstructions: (wish: SharedInstructionsWish) => Promise<SharedInstructions | NoAnswer>;
  chooseClone: (factory: Factory, clone: string) => Promise<ExecutableChange | NoAnswer>;
  choosePath: (factory: Factory, path: string) => Promise<ExecutableChange | NoAnswer>;
  hide: (record: HiddenRecord) => Promise<HidingAnswer | NoAnswer>;
  /** Возвращает скрытое. */
  reveal: (record: HiddenRecord) => Promise<HidingAnswer | NoAnswer>;
  /** Задаёт, как часто сверять конвейеры фабрик. Если человек набрал не число, уходит набранное. */
  setCheckInterval: (seconds: number | string) => Promise<IntervalAnswer | NoAnswer>;
  refreshAwaiting: (factory: Factory) => Promise<RefreshAnswer | NoAnswer>;
};
