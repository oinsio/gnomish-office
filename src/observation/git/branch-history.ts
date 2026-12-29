import type { Temporal } from "../../shared/clock.ts";
import type { GitTrouble } from "../git-contract.ts";
import { describeRefusal, secondsToMoment } from "./git-objects.ts";
import type { GitAnswer } from "./git-run.ts";
import { isTrouble } from "./git-trouble.ts";

/** Запись ветки: `1798302833	gnomish: round implement#0`. */
const recordLine = /^(\d+)\t(.*)$/;
/** Запись истории ветки: `7c7332e5…	refs/remotes/origin/main@{1798269471}`. */
const moveLine = /^([0-9a-f]{40,64})\t.*@\{(\d+)\}$/;

/** Запись в ветке: когда сделан коммит и как он назван. */
export type BranchRecord = { at: Temporal.Instant; subject: string };
/** В этот момент копия ветки с сервера перешла на этот коммит. */
export type BranchMove = { at: Temporal.Instant; commit: string };

type Asking = {
  askRecords: (commit: string, base: string) => Promise<GitAnswer | GitTrouble>;
  /** Спрашивать не о чем, если так ветка называться не может. */
  askMoves: (branch: string) => Promise<GitAnswer | GitTrouble> | undefined;
};

/** Читает, что и когда записано в ветку и когда копия ветки с сервера меняла коммит. */
export function createHistoryReading({ askRecords, askMoves }: Asking) {
  /** Записи ветки после коммита `base`, от новой к старой. */
  async function findRecords(commit: string, base: string): Promise<BranchRecord[] | GitTrouble> {
    const answer = await askRecords(commit, base);
    if (isTrouble(answer)) return answer;
    if (answer.code !== 0) return describeRefusal(answer);
    return answer.output.split("\n").flatMap((line) => {
      const [, time, subject] = recordLine.exec(line) ?? [];
      return time && subject !== undefined ? [{ at: secondsToMoment(time), subject }] : [];
    });
  }

  /** История копии ветки с сервера, от новой записи к старой. Она пуста, если клон её не хранит. Если ветки нет, Git отказывает. */
  async function findMoves(branch: string): Promise<BranchMove[] | GitTrouble> {
    const answer = await askMoves(branch);
    if (!answer) return [];
    if (isTrouble(answer)) return answer;
    if (answer.code !== 0) return describeRefusal(answer);
    return answer.output.split("\n").flatMap((line) => {
      const [, commit, time] = moveLine.exec(line) ?? [];
      return commit && time ? [{ at: secondsToMoment(time), commit }] : [];
    });
  }

  return { findRecords, findMoves };
}
