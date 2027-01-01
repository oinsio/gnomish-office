import { type Factory, type FactoryExecutable, Knowledge } from "../contract.ts";
import { type TaskInClone, taskKey } from "../task-documents/documents-source.ts";
import type { TaskLaw, TaskLaws } from "../task-law-contract.ts";
import { type DatedCommit, documentsUnread, type TaskLawSource } from "./task-law-source.ts";

/** Фабрика, её клон и задачи, которые она ведёт. `null`, если задачи неизвестны. */
export type FactoryWork = {
  factory: Factory;
  executable: Pick<FactoryExecutable, "clone">;
  tasksInProgress: readonly { taskId: string }[] | null;
};

/** Фабрика, её клон и задачи, законы которых нужны открытым окнам этапа. */
export type WatchedFactory = Pick<FactoryWork, "factory" | "executable"> & {
  taskIds: readonly string[];
};

/** Что известно о законе задачи. Пока Git не ответил, закона нет. */
export type FollowedLaw = {
  about: TaskInClone;
  law: TaskLaw | undefined;
  /** Коммит ветки задачи, по которому закон уже узнан и больше не изменится. */
  settledTip: string | undefined;
};

const knownCommits = (laws: readonly (TaskLaw | undefined)[]) => [
  ...new Set(laws.flatMap((law) => (law?.state === Knowledge.known ? [law.commit] : []))),
];

/** Эти коммиты в известном порядке. Коммит, дату которого ещё не узнали, стоит последним без даты. */
function date(commits: readonly string[], dated: readonly DatedCommit[]): DatedCommit[] {
  const isDated = (commit: string) => dated.some((known) => known.commit === commit);
  return [
    ...dated.filter(({ commit }) => commits.includes(commit)),
    ...commits
      .filter((commit) => !isDated(commit))
      .map((commit) => ({ commit, committedAt: null })),
  ];
}

/** Задачи, закон которых узнаёт приложение, и даты коммитов закона. Об остальных ничего не помнит. */
export function createFollowedLaws(orderCommits: TaskLawSource["orderCommits"]) {
  let followed = new Map<string, FollowedLaw>();
  /** Коммиты закона в каждом клоне с датами, от нового к старому. */
  const ordered = new Map<string, DatedCommit[]>();
  /** Последний вопрос о датах в каждом клоне. Коммиты двух задач узнаются одновременно. */
  const lastAsked = new Map<string, Promise<DatedCommit[]>>();

  /** Следит ровно за этими задачами. О прежних помнит то, что узнало. */
  function replaceAll(wanted: readonly TaskInClone[]) {
    followed = new Map(
      wanted.map((about) => {
        const key = taskKey(about);
        return [key, followed.get(key) ?? { about, law: undefined, settledTip: undefined }];
      }),
    );
    if (followed.size > 0) return;
    ordered.clear();
    lastAsked.clear();
  }

  /** Узнаёт даты коммитов закона этого клона, если среди них появился новый. */
  async function orderCommitsIn(clone: string) {
    const laws = [...followed.values()].filter(({ about }) => about.clone === clone);
    const commits = knownCommits(laws.map(({ law }) => law));
    const dated = ordered.get(clone) ?? [];
    if (commits.every((commit) => dated.some((known) => known.commit === commit))) return;
    const asked = orderCommits(clone, commits);
    lastAsked.set(clone, asked);
    const answer = await asked;
    // Поздний ответ на прежний вопрос не знает новых коммитов и стёр бы их даты.
    if (lastAsked.get(clone) === asked) ordered.set(clone, answer);
  }

  /** Законы задач фабрики. Задачи, закон которой ещё узнаётся, в списке нет. */
  function describe({ factory, executable, taskIds }: WatchedFactory): TaskLaws[number] {
    const { clone } = executable;
    const tasks = taskIds.flatMap((taskId) => {
      const law = clone ? followed.get(taskKey({ clone, taskId }))?.law : documentsUnread;
      return law ? [{ taskId, law }] : [];
    });
    const commits = knownCommits(tasks.map(({ law }) => law));
    return { factory, tasks, commits: date(commits, (clone && ordered.get(clone)) || []) };
  }

  return {
    replaceAll,
    find: (key: string) => followed.get(key),
    keys: () => new Set(followed.keys()),
    orderCommitsIn,
    describe,
  };
}
