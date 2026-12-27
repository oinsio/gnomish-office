import type { ValueOf } from "../shared/named-values.ts";
import type { WorkLimit } from "./work-limit.ts";

/** Кто работает в цехе. */
export const Role = {
  worker: "worker",
  kitten: "kitten",
  judge: "judge",
  arbiter: "arbiter",
} as const;
export type Role = ValueOf<typeof Role>;

/** Штат тех, кто проверяет и решает. */
export type CheckersStaff = Record<Exclude<Role, typeof Role.worker>, number>;

/** Сколько персонажей каждой роли занято. */
export type Headcount = Record<Role, number>;

/** По персонажу на каждые `share` задач, но не меньше одного и не больше `most`. */
const perTasks = (workLimit: WorkLimit, share: number, most: number) =>
  Math.min(most, Math.ceil(workLimit / share));

const tasksPerChecker = 7;
const mostCheckers = 5;
const tasksPerArbiter = 15;
const mostArbiters = 3;

// Requirement: workshop/staff / Штат роли
/** Штат по пределу задач в работе. Штат работников равен числу мест для задач. */
export const countCheckersStaff = (workLimit: WorkLimit): CheckersStaff => ({
  kitten: perTasks(workLimit, tasksPerChecker, mostCheckers),
  judge: perTasks(workLimit, tasksPerChecker, mostCheckers),
  arbiter: perTasks(workLimit, tasksPerArbiter, mostArbiters),
});

/** Сколько персонажей роли отдыхает. Занятых бывает и больше штата. */
const countIdle = (staff: number, busy: number) => Math.max(0, staff - busy);

/** Сколько персонажей каждой роли отдыхает. Работников `null`, если число мест для задач неизвестно. */
export type Resting = CheckersStaff & { worker: number | null };

// Requirement: workshop/staff / Число отдыхающих роли
// Requirement: workshop/worker-activities / Число отдыхающих работников
export function countResting(
  workLimit: WorkLimit,
  slotCount: number | null,
  busy: Headcount,
): Resting {
  const staff = countCheckersStaff(workLimit);
  return {
    worker: slotCount === null ? null : countIdle(slotCount, busy.worker),
    kitten: countIdle(staff.kitten, busy.kitten),
    judge: countIdle(staff.judge, busy.judge),
    arbiter: countIdle(staff.arbiter, busy.arbiter),
  };
}
