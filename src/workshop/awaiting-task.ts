import type { ValueOf } from "../shared/named-values.ts";

/** Почему задача ждёт человека. */
export const StopReason = {
  escalation: "escalation",
  checkpoint: "checkpoint",
  infra: "infra",
} as const;
export type StopReason = ValueOf<typeof StopReason>;

/** Задача проекта, которая ждёт человека. */
export type AwaitingTask = {
  /** Идентификатор задачи в трекере, как его называет фабрика. */
  taskId: string;
  taskNumber: string;
  title: string;
  /** `null`, если причина неизвестна. */
  stopReason: StopReason | null;
};
