import type { Clock } from "../../shared/clock.ts";
import { type Factory, type FactoryExecutable, isSameFactory, Knowledge } from "../contract.ts";
import {
  type DocumentsKnowledge,
  DocumentsTrouble,
  type OpenTask,
  type TaskDocuments,
} from "../documents-contract.ts";
import { createCheckSchedule } from "../git/check-schedule.ts";
import { isTrouble } from "../git/git-trouble.ts";
import { type DocumentsSource, taskKey } from "./documents-source.ts";
import { createFollowedTasks, nothingRead } from "./followed-tasks.ts";

type Surroundings = {
  source: DocumentsSource;
  clock: Clock;
  /** Получает сведения обо всех открытых задачах при каждом изменении. */
  tell: (documents: TaskDocuments) => void;
};

type FactoryWithClone = { factory: Factory; executable: Pick<FactoryExecutable, "clone"> };

/** Как часто узнавать последний коммит ветки. */
const checkIntervalSeconds = 2;

const cloneNotChosen: DocumentsKnowledge = {
  state: Knowledge.unknown,
  trouble: { reason: DocumentsTrouble.cloneNotChosen },
};

// Requirement: observation/task-documents / Когда читаются документы
// Requirement: observation/task-documents / Отказ Git при чтении документов
/** Читает документы задач, карточки которых открыты, и следит за их ветками. */
export function createDocumentsWatch({ source, clock, tell }: Surroundings) {
  const followed = createFollowedTasks();
  let openTasks: readonly OpenTask[] = [];
  let factories: readonly FactoryWithClone[] = [];
  const schedule = createCheckSchedule(check, clock);
  schedule.changeInterval(checkIntervalSeconds);

  /** Выбранный клон. `null`, если он не выбран, `undefined`, если о фабрике ещё ничего не известно. */
  const cloneOf = (factory: Factory) =>
    factories.find((known) => isSameFactory(known.factory, factory))?.executable.clone;

  function knowDocumentsOf({ factory, taskId }: OpenTask): DocumentsKnowledge {
    const clone = cloneOf(factory);
    if (clone === null) return cloneNotChosen;
    if (clone === undefined) return nothingRead;
    return followed.find(taskKey({ clone, taskId }))?.knowledge() ?? nothingRead;
  }

  const tellAll = () =>
    tell(openTasks.map((task) => ({ ...task, knowledge: knowDocumentsOf(task) })));

  /** Узнаёт последний коммит ветки, и если документы из него ещё не прочитаны, читает. */
  async function check(key: string): Promise<void> {
    const task = followed.find(key);
    if (!task) return;
    const tip = await source.findTip(task.about);
    if (isTrouble(tip)) task.refuse(tip);
    else if (!task.isReadFrom(tip)) task.accept(await source.read(task.about, tip), tip);
    tellAll();
    // Об отказе уже сказано, но Git, который молчал, мог ещё не остановиться.
    await source.whenStopped(key);
  }

  function followBranches() {
    followed.replaceAll(
      openTasks.flatMap(({ factory, taskId }) => {
        const clone = cloneOf(factory);
        return clone ? [{ clone, taskId }] : [];
      }),
    );
    schedule.follow(followed.keys());
    tellAll();
  }

  /** Называет фабрики и их клоны. Вызывается после каждого чтения сведений о фабриках. */
  function followFactories(known: readonly FactoryWithClone[]) {
    factories = known;
    followBranches();
  }

  /** Называет задачи, карточки которых сейчас открыты. */
  function followTasks(tasks: readonly OpenTask[]) {
    openTasks = tasks;
    followBranches();
  }

  /** Приложение завершается, поэтому Git нужно остановить. */
  function stopPrograms() {
    // Иначе вместо остановленного Git сразу началась бы просроченная сверка.
    followTasks([]);
    return source.stopAll();
  }

  return { followFactories, followTasks, stopPrograms };
}
export type DocumentsWatch = ReturnType<typeof createDocumentsWatch>;
