import { useState } from "react";

// Requirement: ui/task-card / Окно карточки
/** Задача, карточка которой открыта. Она одна, поэтому двух карточек сразу не бывает. */
export function useOpenedTask() {
  const [taskNumber, setTaskNumber] = useState<string>();
  return { taskNumber, open: setTaskNumber, close: () => setTaskNumber(undefined) };
}
