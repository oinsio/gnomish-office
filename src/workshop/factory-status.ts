import type { ValueOf } from "../shared/named-values.ts";

/** Состояние фабрики. Первые четыре сообщает она сама, пятое определяет приложение. */
export const FactoryStatus = {
  running: "running",
  draining: "draining",
  stopping: "stopping",
  stopped: "stopped",
  unresponsive: "unresponsive",
} as const;
export type FactoryStatus = ValueOf<typeof FactoryStatus>;
