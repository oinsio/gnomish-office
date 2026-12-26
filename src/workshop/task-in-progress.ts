/** Задача, которую фабрика ведёт сейчас. */
export type TaskInProgress = {
  taskNumber: string;
  /** Название этапа, на котором фабрика её ведёт. */
  stage: string;
};
