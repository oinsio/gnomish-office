import { expect } from "@playwright/test";
import type { TaskLaw } from "../../src/observation/task-law-contract.ts";
import type { Application } from "./application.ts";
import { numberOfTask } from "./task-number.ts";
import { usualWaitMs } from "./usual-wait.ts";

/** То, что приложение присылает странице о законах задач в работе. */
export function createTaskLawFacts(application: Application) {
  /** Последнее, что приложение прислало о законе задачи с этим номером. */
  async function readLaw(taskNumber: string): Promise<() => TaskLaw | undefined> {
    const events = await application.readFound();
    return () =>
      events
        .taskLaws()
        ?.flatMap(({ tasks }) => tasks)
        .find(({ taskId }) => numberOfTask(taskId) === taskNumber)?.law;
  }

  /** Ждёт, пока приложение узнает закон задачи или назовёт причину, по которой он неизвестен. */
  async function lawOf(taskNumber: string): Promise<TaskLaw> {
    const read = await readLaw(taskNumber);
    await expect.poll(() => read()?.state, { timeout: usualWaitMs }).toMatch(/^(known|unknown)$/);
    const law = read();
    if (!law) throw new Error(`О законе задачи ${taskNumber} ничего не известно`);
    return law;
  }

  /** Коммит закона задачи. Если он неизвестен, вместо него стоит причина. */
  const commitOf = async (taskNumber: string) => {
    const law = await lawOf(taskNumber);
    return law.state === "known" ? law.commit : law.reason;
  };

  /** Ждёт, пока коммитом закона задачи станет этот. */
  async function waitForCommit(taskNumber: string, commit: string, timeout: number) {
    const read = await readLaw(taskNumber);
    await expect.poll(() => read(), { timeout }).toEqual({ state: "known", commit });
  }

  /** Подходы задачи, карточку которой человек открыл на странице. */
  async function runsOf(taskNumber: string) {
    const events = await application.readFound();
    const read = () =>
      events.documents()?.find(({ taskId }) => numberOfTask(taskId) === taskNumber)?.knowledge;
    await expect.poll(() => read()?.state, { timeout: usualWaitMs }).toBe("known");
    const knowledge = read();
    const runs = knowledge?.state === "known" ? knowledge.documents.runs : undefined;
    if (runs?.state === "known") return runs.list;
    throw new Error(`Подходы задачи ${taskNumber} неизвестны: ${JSON.stringify(runs)}`);
  }

  return { lawOf, commitOf, waitForCommit, runsOf };
}

export type TaskLawFacts = ReturnType<typeof createTaskLawFacts>;
