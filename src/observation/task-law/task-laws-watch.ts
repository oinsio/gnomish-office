import type { Clock } from "../../shared/clock.ts";
import { type Factory, isSameFactory } from "../contract.ts";
import { createCheckSchedule } from "../git/check-schedule.ts";
import { isTrouble } from "../git/git-trouble.ts";
import type { TaskTip } from "../task-documents/documents-source.ts";
import type { TaskLaws } from "../task-law-contract.ts";
import {
  createFollowedLaws,
  documentsUnread,
  type FactoryWork,
  type FollowedLaw,
} from "./followed-laws.ts";
import type { TaskLawSource } from "./task-law-source.ts";

type Surroundings = {
  source: TaskLawSource;
  clock: Clock;
  /** Получает законы задач всех фабрик с открытым окном этапа при каждом изменении. */
  tell: (laws: TaskLaws) => void;
};

/** Как часто узнавать последний коммит ветки задачи. */
const checkIntervalSeconds = 2;

// Requirement: observation/task-law / Когда узнаются коммиты закона задач
/** Узнаёт законы задач в работе у фабрик, окно этапа которых открыто, и следит за ветками задач. */
export function createTaskLawsWatch({ source, clock, tell }: Surroundings) {
  const followed = createFollowedLaws(source.orderCommits);
  let factories: readonly FactoryWork[] = [];
  let watched: readonly Factory[] = [];
  const schedule = createCheckSchedule(check, clock);
  schedule.changeInterval(checkIntervalSeconds);

  const isWatched = ({ factory }: FactoryWork) =>
    watched.some((open) => isSameFactory(open, factory));

  const tellAll = () => tell(factories.filter(isWatched).map(followed.describe));

  async function readLaw(task: FollowedLaw, tip: TaskTip) {
    const { law, isSettled } = await source.read(task.about, tip);
    task.law = law;
    task.settledTip = isSettled ? tip.commit : undefined;
    await followed.orderCommitsIn(task.about.clone);
  }

  /** Узнаёт последний коммит ветки задачи и, если закон по нему ещё не узнан, узнаёт. */
  async function check(key: string): Promise<void> {
    const task = followed.find(key);
    if (!task) return;
    const tip = await source.findTip(task.about);
    if (isTrouble(tip)) Object.assign(task, { law: documentsUnread, settledTip: undefined });
    else if (task.settledTip !== tip.commit) await readLaw(task, tip);
    tellAll();
    // Об отказе уже сказано, но Git, который молчал, мог ещё не остановиться.
    await source.whenStopped(key);
  }

  function followBranches() {
    const wanted = factories.filter(isWatched).flatMap(({ executable, tasksInProgress }) => {
      const { clone } = executable;
      return clone ? (tasksInProgress ?? []).map(({ taskId }) => ({ clone, taskId })) : [];
    });
    followed.replaceAll(wanted);
    schedule.follow(followed.keys());
    tellAll();
  }

  /** Называет фабрики, их клоны и задачи в работе. Вызывается после каждого чтения сведений. */
  function followFactories(known: readonly FactoryWork[]) {
    factories = known;
    followBranches();
  }

  /** Называет фабрики, окно этапа которых сейчас открыто хотя бы на одной странице. */
  function followOpen(open: readonly Factory[]) {
    watched = open;
    followBranches();
  }

  /** Приложение завершается, поэтому Git нужно остановить. */
  function stopPrograms() {
    followOpen([]);
    return source.stopAll();
  }

  return { followFactories, followOpen, stopPrograms };
}
export type TaskLawsWatch = ReturnType<typeof createTaskLawsWatch>;
