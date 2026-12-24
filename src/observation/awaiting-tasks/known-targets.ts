import type { Temporal } from "../../shared/clock.ts";
import {
  type AskingTrouble,
  type AwaitingKnowledge,
  type AwaitingList,
  type AwaitingTasks,
  type Factory,
  type FactoryExecutable,
  Knowledge,
} from "../contract.ts";
import {
  type AskingTarget,
  afterAnswer,
  findTarget,
  isTrouble,
  nothingKnown,
} from "./awaiting-knowledge.ts";

/** Фабрика и всё, от чего зависит, когда и кого о ней спрашивать. */
export type FollowedFactory = {
  factory: Factory;
  executable: FactoryExecutable;
  /** Открыта ли фабрика хотя бы на одной странице. */
  isOpen: boolean;
  /** Задачи, которые фабрика ведёт. `undefined`, если снимок не прочитан. */
  taskIds: readonly string[] | undefined;
};

const targetKey = ({ clone, executable }: AskingTarget) => JSON.stringify([clone, executable]);

// Requirement: observation/awaiting-tasks / Одни задачи на клон
/** Помнит, что известно о каждой паре «клон и исполняемый файл» и у каких фабрик она общая. */
export function createKnownTargets() {
  const known = new Map<string, { target: AskingTarget; knowledge: AwaitingKnowledge }>();
  const asking = new Set<string>();
  let followed: { factory: Factory; target: AskingTarget | AskingTrouble }[] = [];

  return {
    /** Помнит ровно о парах названных фабрик. Для каждой пары говорит, открыта ли её фабрика. */
    follow(factories: readonly FollowedFactory[]): Map<string, boolean> {
      const openness = new Map<string, boolean>();
      followed = factories.map(({ factory, executable, isOpen }) => {
        const target = findTarget(executable);
        if (!isTrouble(target)) {
          const key = targetKey(target);
          openness.set(key, isOpen || openness.get(key) === true);
          if (!known.has(key)) known.set(key, { target, knowledge: nothingKnown });
        }
        return { factory, target };
      });
      for (const key of known.keys()) if (!openness.has(key)) known.delete(key);
      return openness;
    },
    /** Пары нужных фабрик. Общая для нескольких фабрик пара названа один раз. */
    keysOf: (isWanted: (factory: Factory) => boolean) =>
      new Set(
        followed.flatMap(({ factory, target }) =>
          isWanted(factory) && !isTrouble(target) ? [targetKey(target)] : [],
        ),
      ),
    startAsking(key: string): AskingTarget | undefined {
      const target = known.get(key)?.target;
      if (target) asking.add(key);
      return target;
    },
    accept(key: string, answer: AwaitingList | AskingTrouble, now: Temporal.Instant) {
      asking.delete(key);
      const current = known.get(key);
      // Клон могли поменять, пока шёл запрос. Тогда о прежнем уже ничего не помнят.
      if (current) current.knowledge = afterAnswer(current.knowledge, answer, now);
    },
    describe: (): AwaitingTasks =>
      followed.map(({ factory, target }) => {
        if (isTrouble(target)) {
          const knowledge = { state: Knowledge.unknown, trouble: target };
          return { factory, knowledge, isAsking: false };
        }
        const key = targetKey(target);
        const knowledge = known.get(key)?.knowledge ?? nothingKnown;
        return { factory, knowledge, isAsking: asking.has(key) };
      }),
  };
}
