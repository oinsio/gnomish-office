import { useEffect } from "react";
import { type Factory, isSameFactory, Knowledge } from "../../observation/contract.ts";
import type {
  DocumentsKnowledge,
  DocumentsTrouble,
  DocumentTrouble,
  OpenTask,
  ReadDocuments,
  ReadRuns,
  TaskDocuments,
} from "../../observation/documents-contract.ts";
import type { TaskRecord } from "../../workshop/task-record.ts";
import { useLastKnown } from "../last-known.ts";

type KnownAttempts = Extract<ReadDocuments["attempts"], { state: typeof Knowledge.known }>;

/** Что карточка знает из документов задачи. Прежние сведения остаются, если новых не прочитать. */
export type KnownDocuments = {
  isReading: boolean;
  /** Почему последнее чтение не удалось целиком или частью. */
  troubles: (DocumentsTrouble | DocumentTrouble)[];
  branch: Pick<ReadDocuments, "origin" | "committedAt"> | undefined;
  record: TaskRecord | undefined;
  attempts: KnownAttempts | undefined;
  /** Подходы задачи. Их нет, пока документы не прочитаны. */
  runs: ReadRuns | undefined;
};

function troublesOf(knowledge: DocumentsKnowledge | undefined): KnownDocuments["troubles"] {
  if (knowledge?.state === Knowledge.unknown) return [knowledge.trouble];
  if (knowledge?.state !== Knowledge.known) return [];
  const { task, attempts } = knowledge.documents;
  return [task, attempts].flatMap((document) =>
    document.state === Knowledge.unknown ? [document.trouble] : [],
  );
}

// Requirement: ui/task-card / Открытая карточка обновляется
export function useKnownDocuments(
  documents: TaskDocuments | undefined,
  factory: Factory,
  taskId: string | undefined,
): KnownDocuments {
  const found = documents?.find(
    (about) => about.taskId === taskId && isSameFactory(about.factory, factory),
  )?.knowledge;
  const knowledge = useLastKnown(found?.state === Knowledge.notYet ? undefined : found);
  const read = knowledge?.state === Knowledge.known ? knowledge.documents : undefined;
  return {
    isReading: knowledge === undefined,
    troubles: troublesOf(knowledge),
    branch: useLastKnown(read && { origin: read.origin, committedAt: read.committedAt }),
    record: useLastKnown(read?.task.state === Knowledge.known ? read.task.record : undefined),
    attempts: useLastKnown(read?.attempts.state === Knowledge.known ? read.attempts : undefined),
    runs: useLastKnown(read?.runs),
  };
}

/** Пока карточка открыта, приложение читает документы её задачи. */
export function useDocumentsReading(
  { home, project, instanceName }: Factory,
  taskId: string | undefined,
  showTask: (task: OpenTask | undefined) => void,
) {
  useEffect(() => {
    if (taskId === undefined) return undefined;
    showTask({ factory: { home, project, instanceName }, taskId });
    return () => showTask(undefined);
  }, [home, project, instanceName, taskId, showTask]);
}
