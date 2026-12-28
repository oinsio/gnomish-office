import { expect } from "@playwright/test";
import type {
  DocumentsKnowledge,
  ReadDocuments,
} from "../../src/observation/documents-contract.ts";
import type { Application } from "./application.ts";

/** Сколько ждать сведений, если сценарий не назвал срок. */
const usualWaitMs = 5000;

const numberOf = (taskId: string) => taskId.slice(taskId.lastIndexOf("#") + 1);

/** То, что приложение присылает странице из документов задачи, карточка которой открыта. */
export function createTaskDocumentsFacts(application: Application) {
  let events: Awaited<ReturnType<Application["readFound"]>> | undefined;
  let lastTask = "";

  /** Сообщает приложению, как это делает страница, что открыта карточка задачи. */
  async function open(taskId: string, project: string) {
    events ??= await application.readFound();
    const { last, connection } = events;
    const findFactory = () => last()?.factories.find((known) => known.project === project);
    await expect.poll(() => findFactory() && connection()).toBeTruthy();
    lastTask = numberOf(taskId);
    const wish = { connection: connection(), task: { factory: findFactory(), taskId } };
    await application.ask("POST", "/api/open-task", wish);
    expect(application.lastAnswer().status).toBe(200);
  }

  function knowledgeOf(taskNumber: string): DocumentsKnowledge | undefined {
    const known = events?.documents() ?? [];
    return known.find(({ taskId }) => numberOf(taskId) === taskNumber)?.knowledge;
  }

  const waitUntilRead = (taskNumber: string) =>
    expect
      .poll(() => knowledgeOf(taskNumber)?.state, { timeout: usualWaitMs })
      .toMatch(/^(known|unknown)$/);

  async function documentsOf(taskNumber: string): Promise<ReadDocuments> {
    await waitUntilRead(taskNumber);
    const knowledge = knowledgeOf(taskNumber);
    if (knowledge?.state === "known") return knowledge.documents;
    throw new Error(`Документы задачи ${taskNumber} неизвестны: ${JSON.stringify(knowledge)}`);
  }

  /** Почему документы неизвестны целиком. */
  async function troubleOf(taskNumber: string) {
    await waitUntilRead(taskNumber);
    const knowledge = knowledgeOf(taskNumber);
    return knowledge?.state === "unknown" ? knowledge.trouble : undefined;
  }

  async function recordOf(taskNumber: string) {
    const { task } = await documentsOf(taskNumber);
    if (task.state === "known") return task.record;
    throw new Error(`Документ задачи ${taskNumber} неизвестен: ${JSON.stringify(task.trouble)}`);
  }

  async function reportOf(taskNumber: string) {
    const { outcome } = await recordOf(taskNumber);
    if (outcome?.kind === "stopped") return outcome.report;
    throw new Error(`У задачи ${taskNumber} нет отчёта об остановке: ${JSON.stringify(outcome)}`);
  }

  async function attemptsOf(taskNumber: string) {
    const { attempts } = await documentsOf(taskNumber);
    if (attempts.state === "known") return attempts;
    throw new Error(`Попытки задачи ${taskNumber} неизвестны: ${JSON.stringify(attempts.trouble)}`);
  }

  return {
    open,
    waitUntilRead,
    documentsOf,
    troubleOf,
    recordOf,
    reportOf,
    attemptsOf,
    lastTask: () => lastTask,
  };
}

export type TaskDocumentsFacts = ReturnType<typeof createTaskDocumentsFacts>;
