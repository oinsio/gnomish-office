/** Сколько работников отдыхает: по одному на каждое место для задачи, которое сейчас свободно. */
export const countRestingWorkers = (slotCount: number, tasksInProgress: number): number =>
  Math.max(0, slotCount - tasksInProgress);
