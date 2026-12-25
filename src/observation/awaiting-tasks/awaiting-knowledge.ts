import type { Temporal } from "../../shared/clock.ts";
import {
  AskingTrouble,
  type AwaitingKnowledge,
  type AwaitingList,
  ExecutablePresence,
  type FactoryExecutable,
  Knowledge,
} from "../contract.ts";

/** Кого спрашивать: исполняемый файл и клон, в котором он запускается. */
export type AskingTarget = { clone: string; executable: string };

export const isTrouble = (answer: object): answer is AskingTrouble => "reason" in answer;

// Requirement: observation/awaiting-tasks / Задачи в ожидании неизвестны
/** Кого спрашивать о задачах фабрики. Если спросить некого, называет, чего не хватает. */
export function findTarget({
  clones,
  clone,
  location,
}: FactoryExecutable): AskingTarget | AskingTrouble {
  if (clones.length === 0) return { reason: AskingTrouble.noClones };
  if (clone === null || !location) return { reason: AskingTrouble.cloneNotChosen };
  const { path, presence } = location;
  switch (presence) {
    case ExecutablePresence.found:
      return { clone, executable: path };
    case ExecutablePresence.missing:
      return { reason: AskingTrouble.executableMissing, path };
    case ExecutablePresence.notRunnable:
      return { reason: AskingTrouble.executableNotRunnable, path };
  }
}

export const nothingKnown: AwaitingKnowledge = { state: Knowledge.notYet };

// Requirement: observation/awaiting-tasks / Устаревшие задачи в ожидании
/** Что известно после ответа. Отказ не стирает прежний список, а помечает его устаревшим. */
export function afterAnswer(
  previous: AwaitingKnowledge,
  answer: AwaitingList | AskingTrouble,
  now: Temporal.Instant,
): AwaitingKnowledge {
  if (!isTrouble(answer)) {
    return { state: Knowledge.known, list: answer, receivedAt: now.toString() };
  }
  switch (previous.state) {
    case Knowledge.known:
    case Knowledge.outdated:
      return { ...previous, state: Knowledge.outdated, trouble: answer };
    case Knowledge.notYet:
    case Knowledge.unknown:
      return { state: Knowledge.unknown, trouble: answer };
  }
}
