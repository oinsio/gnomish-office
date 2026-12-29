import { Knowledge } from "../contract.ts";
import {
  type DocumentsKnowledge,
  DocumentsTrouble,
  type ReadDocuments,
} from "../documents-contract.ts";
import { isTrouble } from "../git/git-trouble.ts";
import { type TaskInClone, type TaskTip, taskKey } from "./documents-source.ts";

export const nothingRead: DocumentsKnowledge = { state: Knowledge.notYet };

/**
 * Документов в этом коммите не будет и при втором чтении, а отказ Git мог быть случайным. Случайным
 * мог быть и отказ при чтении подходов.
 */
const isFinal = (result: ReadDocuments | DocumentsTrouble) =>
  isTrouble(result)
    ? result.reason === DocumentsTrouble.noDocuments
    : result.runs.state === Knowledge.known;

/** Что известно о задаче, за веткой которой следит приложение. */
function createFollowedTask(about: TaskInClone) {
  let knowledge = nothingRead;
  /** Коммит, который второй раз читать незачем. */
  let readTip: TaskTip | undefined;

  function refuse(trouble: DocumentsTrouble) {
    knowledge = { state: Knowledge.unknown, trouble };
    readTip = undefined;
  }

  function accept(result: ReadDocuments | DocumentsTrouble, tip: TaskTip) {
    if (isTrouble(result)) refuse(result);
    else knowledge = { state: Knowledge.known, documents: result };
    readTip = isFinal(result) ? tip : undefined;
  }

  return {
    about,
    knowledge: () => knowledge,
    isReadFrom: ({ origin, commit }: TaskTip) =>
      readTip?.commit === commit && readTip.origin === origin,
    refuse,
    accept,
  };
}
type FollowedTask = ReturnType<typeof createFollowedTask>;

/** Задачи, за ветками которых следит приложение. Об остальных ничего не помнит. */
export function createFollowedTasks() {
  let tasks = new Map<string, FollowedTask>();

  /** Следит ровно за этими задачами. О прежних помнит то, что узнало. */
  function replaceAll(wanted: readonly TaskInClone[]) {
    tasks = new Map(
      wanted.map((about) => {
        const key = taskKey(about);
        return [key, tasks.get(key) ?? createFollowedTask(about)];
      }),
    );
  }

  return {
    replaceAll,
    find: (key: string) => tasks.get(key),
    keys: () => new Set(tasks.keys()),
  };
}
