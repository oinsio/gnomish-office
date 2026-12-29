import { addressOfIssue } from "./github/task-link.ts";

export const LinkOutcome = { linked: "linked", unfamiliarId: "unfamiliarId" } as const;

/** Ссылка на страницу задачи в трекере или причина, почему её нет. */
export type TaskLink =
  | { outcome: typeof LinkOutcome.linked; address: string }
  | { outcome: typeof LinkOutcome.unfamiliarId };

// Requirement: tracker/task-link / Ссылка по идентификатору задачи
// Requirement: tracker/task-link / Идентификатор незнакомого вида
/** Строит ссылку по идентификатору задачи и не обращается к трекеру. */
export function linkToTask(taskId: string): TaskLink {
  const address = addressOfIssue(taskId);
  return address === undefined
    ? { outcome: LinkOutcome.unfamiliarId }
    : { outcome: LinkOutcome.linked, address };
}
