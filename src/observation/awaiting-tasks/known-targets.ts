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

/** Фабрика и то, кого о ней спрашивать. Если спросить некого, вместо этого стоит причина. */
type AskedFactory = { factory: Factory; isOpen: boolean; target: AskingTarget | AskingTrouble };

/** Пары, которые можно спросить. Общая пара открыта, если открыта хотя бы одна её фабрика. */
function findPairs(factories: readonly AskedFactory[]) {
  const pairs = new Map<string, { target: AskingTarget; isOpen: boolean }>();
  for (const { target, isOpen } of factories) {
    if (isTrouble(target)) continue;
    const key = targetKey(target);
    pairs.set(key, { target, isOpen: isOpen || pairs.get(key)?.isOpen === true });
  }
  return pairs;
}

// Requirement: observation/awaiting-tasks / Одни задачи на клон
/** Помнит, что известно о каждой паре «клон и исполняемый файл» и у каких фабрик она общая. */
export function createKnownTargets() {
  const known = new Map<string, { target: AskingTarget; knowledge: AwaitingKnowledge }>();
  const asking = new Set<string>();
  let followed: AskedFactory[] = [];

  /** Помнит ровно о парах названных фабрик. */
  function follow(factories: readonly FollowedFactory[]) {
    followed = factories.map(({ factory, executable, isOpen }) => ({
      factory,
      isOpen,
      target: findTarget(executable),
    }));
    const pairs = findPairs(followed);
    for (const key of known.keys()) if (!pairs.has(key)) known.delete(key);
    for (const [key, { target }] of pairs) {
      if (!known.has(key)) known.set(key, { target, knowledge: nothingKnown });
    }
  }

  /** Все пары, о которых помнит, и открыта ли фабрика каждой хотя бы на одной странице. */
  function pairsWithOpenness(): Map<string, boolean> {
    return new Map(Array.from(findPairs(followed), ([key, { isOpen }]) => [key, isOpen]));
  }

  /** Пары нужных фабрик. Общая для нескольких фабрик пара названа один раз. */
  function keysOf(isWanted: (factory: Factory) => boolean): Set<string> {
    const wanted = followed.filter(({ factory }) => isWanted(factory));
    return new Set(findPairs(wanted).keys());
  }

  function startAsking(key: string): AskingTarget | undefined {
    const target = known.get(key)?.target;
    if (target) asking.add(key);
    return target;
  }

  function accept(key: string, answer: AwaitingList | AskingTrouble, now: Temporal.Instant) {
    asking.delete(key);
    const current = known.get(key);
    // Клон могли поменять, пока шёл запрос. Тогда о прежнем уже ничего не помнят.
    if (current) current.knowledge = afterAnswer(current.knowledge, answer, now);
  }

  function describeFactory({ factory, target }: AskedFactory): AwaitingTasks[number] {
    if (isTrouble(target)) {
      const knowledge = { state: Knowledge.unknown, trouble: target };
      return { factory, knowledge, isAsking: false };
    }
    const key = targetKey(target);
    const knowledge = known.get(key)?.knowledge ?? nothingKnown;
    return { factory, knowledge, isAsking: asking.has(key) };
  }

  /** Что известно о задачах каждой названной фабрики. */
  const describe = (): AwaitingTasks => followed.map(describeFactory);

  return { follow, pairsWithOpenness, keysOf, startAsking, accept, describe };
}
