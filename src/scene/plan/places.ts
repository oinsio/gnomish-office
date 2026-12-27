import type { CheckersStaff } from "../../workshop/staff.ts";
import type { WorkLimit } from "../../workshop/work-limit.ts";

/** Сколько чего нужно цеху. Чтобы изменить одно число, достаточно поправить одну функцию. */
export type Places = {
  workbenchesPerStation: number;
  restCorners: number;
  /** Мест отдыха работников во всех уголках. */
  restSpots: number;
  judgeSeats: number;
  catBeds: number;
  arbiterSeats: number;
  waitingSpots: number;
};

/** По месту на каждые `share` задач, но не меньше одного и не больше `most`. */
const perTasks = (workLimit: WorkLimit, share: number, most: number) =>
  Math.min(most, Math.ceil(workLimit / share));

function countWorkbenches(stageCount: number, workLimit: WorkLimit): number {
  const spare = 1.25;
  return Math.ceil((workLimit * spare) / stageCount);
}

function countRestCorners(workLimit: WorkLimit): number {
  const tasksPerCorner = 8;
  const most = 3;
  return perTasks(workLimit, tasksPerCorner, most);
}

/** Диван на двоих и два кресла. */
const spotsInCorner = 4;

/** Ждать человека могут все задачи сразу и ещё две, которые взяли соседние фабрики. */
function countWaitingSpots(workLimit: WorkLimit): number {
  const spare = 2;
  const most = 12;
  return Math.min(most, workLimit + spare);
}

// Requirement: scene/floor-plan / Число верстаков на участке
// Requirement: scene/floor-plan / Места в зонах
/** Места проверяющих и арбитров берутся из штата, поэтому сидеть есть где каждому. */
export const countPlaces = (
  stageCount: number,
  workLimit: WorkLimit,
  staff: CheckersStaff,
): Places => ({
  workbenchesPerStation: countWorkbenches(stageCount, workLimit),
  restCorners: countRestCorners(workLimit),
  restSpots: countRestCorners(workLimit) * spotsInCorner,
  judgeSeats: staff.judge,
  catBeds: staff.kitten,
  arbiterSeats: staff.arbiter,
  waitingSpots: countWaitingSpots(workLimit),
});
