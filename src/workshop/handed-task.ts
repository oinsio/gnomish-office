import type { Temporal } from "../shared/clock.ts";
import type { StopReason } from "./awaiting-task.ts";

/** Задача, которую фабрика этого цеха остановила и передала человеку. */
export type HandedTask = {
  /** Идентификатор задачи в трекере, как его называет фабрика. */
  taskId: string;
  taskNumber: string;
  /** Этап, на котором задача остановлена. `null`, если журнал его не назвал. */
  stage: string | null;
  /** `null`, если причина неизвестна. */
  stopReason: StopReason | null;
  handedAt: Temporal.Instant;
};
