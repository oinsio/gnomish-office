import type { TaskLaws } from "../../src/observation/task-law-contract.ts";
import { factory } from "./factory-lists.ts";

/** Коммиты закона фабрики `bakery` от нового к старому. По первому идут новые задачи. */
export const current = "3bb10ebb00000000000000000000000000000000";
export const previous = "b1a2c3d400000000000000000000000000000000";
export const oldest = "c9d8e7f600000000000000000000000000000000";

export type ToldLaw = TaskLaws[number]["tasks"][number]["law"];

export const goesBy = (commit: string): ToldLaw => ({ state: "known", commit });

/** Что приложение узнало о законах задач фабрики `bakery`: закон каждой задачи по её номеру. */
export const lawsOf = (laws: Record<string, ToldLaw>): TaskLaws => [
  {
    factory: factory("bakery"),
    tasks: Object.entries(laws).map(([taskNumber, law]) => ({
      taskId: `github:anna/bakery#${taskNumber}`,
      law,
    })),
    commits: [
      { commit: current, committedAt: "2026-01-14T21:30:00Z" },
      { commit: previous, committedAt: "2026-01-10T10:00:00Z" },
      { commit: oldest, committedAt: "2026-01-05T10:00:00Z" },
    ],
  },
];
