/** Предел задач в работе: сколько задач фабрика ведёт одновременно вместе с ждущими человека. */
export type WorkLimit = number;

/** Предел, если настройки фабрики его не называют. */
export const usualWorkLimit: WorkLimit = 10;

export const isWorkLimit = (value: unknown): value is WorkLimit =>
  Number.isInteger(value) && Number(value) >= 1;
