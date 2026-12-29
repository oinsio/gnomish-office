import type { TFunction } from "i18next";
import { Knowledge } from "../../observation/contract.ts";
import type { ReadRuns } from "../../observation/documents-contract.ts";
import { type JourneyAttempt, LawMarkKind, type StageVisit } from "../../workshop/task-journey.ts";
import { CheckOutcome } from "../../workshop/task-observation.ts";
import { AttemptResult } from "../../workshop/task-record.ts";
import { shortCommit } from "../wording.ts";
import type { CardWording } from "./card-wording.ts";
import { nameStage } from "./stage-name.ts";
import { listLines, onlyWritten, type TextLine } from "./text-lines.ts";

type ShownCheck = { id: string; text: string; notes: TextLine[] };
/** Слова о законе и, если он сменился, первые знаки нового коммита с его днём. */
type LawLine = { text: string; commit: string | undefined };
type ShownAttempt = {
  id: string;
  /** Слова о законе перед попыткой: он сменился или узнать его не удалось. */
  law: LawLine | undefined;
  text: string;
  checks: ShownCheck[];
};
type ShownVisit = { id: string; stage: string; attempts: ShownAttempt[] };

export type JourneySection = {
  title: string;
  /** Слова о том, что часть пути не прочитана или попыток нет. */
  notes: TextLine[];
  visits: ShownVisit[];
};

const isKnownResult = (result: string): result is AttemptResult => result in AttemptResult;

function describeAttempt({ attempt, result, startedAt }: JourneyAttempt, wording: CardWording) {
  const { t, tellTime } = wording;
  const named = isKnownResult(result) ? t(`taskCard.attemptResult.${result}`) : result;
  return startedAt === null
    ? t("taskCard.recordedAttempt", { attempt, result: named })
    : t("taskCard.startedAttempt", { attempt, result: named, time: tellTime(startedAt) });
}

// Requirement: ui/task-card / Проверки и замечания в пути
function listCheck(
  { label, outcome, outcomeWord, findings, reason, details }: JourneyAttempt["checks"][number],
  place: number,
  t: TFunction,
): ShownCheck {
  const named =
    outcome === CheckOutcome.unknown ? outcomeWord : t(`taskCard.checkOutcome.${outcome}`);
  const found = findings.flatMap((finding) => [finding.text, finding.place, finding.details]);
  return {
    id: String(place),
    text: `${label}: ${named}`,
    notes: listLines(onlyWritten([...found, reason, details])),
  };
}

/** Что известно о подходах задачи и о попытках, кроме самих заходов. */
type JourneyKnowledge = {
  isPartial: boolean;
  /** Подходов нет, пока документы не прочитаны. */
  runs: ReadRuns | undefined;
};

// Requirement: ui/task-card / Закон в пути задачи
function describeLawMark(
  { lawMark }: JourneyAttempt,
  runs: ReadRuns | undefined,
  { t, tellDay }: CardWording,
): LawLine | undefined {
  if (!lawMark) return undefined;
  if (lawMark.kind === LawMarkKind.unknown) {
    return { text: t("taskCard.lawUnknown"), commit: undefined };
  }
  const list = runs?.state === Knowledge.known ? runs.list : [];
  const dated = list.find(
    ({ law }) => law.state === Knowledge.known && law.commit === lawMark.commit,
  );
  const commit = shortCommit(lawMark.commit);
  // Дня нет, если приложение его не узнало, например коммита уже нет в клоне.
  const day = dated?.committedAt ? tellDay(dated.committedAt) : undefined;
  return {
    text: t("taskCard.lawChanged"),
    commit: day ? t("taskCard.lawCommitDay", { commit, date: day }) : commit,
  };
}

const listAttempt = (
  attempt: JourneyAttempt,
  place: number,
  runs: ReadRuns | undefined,
  wording: CardWording,
): ShownAttempt => ({
  id: String(place),
  law: describeLawMark(attempt, runs, wording),
  text: describeAttempt(attempt, wording),
  checks: attempt.checks.map((check, index) => listCheck(check, index, wording.t)),
});

// Requirement: ui/task-card / Путь задачи в карточке
export function describeJourney(
  visits: readonly StageVisit[],
  { isPartial, runs }: JourneyKnowledge,
  wording: CardWording,
): JourneySection {
  const { t, pipeline } = wording;
  const isLawUnread = runs?.state === Knowledge.unknown && visits.length > 0;
  return {
    title: t("taskCard.journey"),
    notes: listLines([
      ...(isPartial ? [t("taskCard.partialJourney")] : []),
      ...(isLawUnread ? [t("taskCard.lawUnread")] : []),
      ...(visits.length ? [] : [t("taskCard.noAttempts")]),
    ]),
    visits: visits.map(({ stage, attempts }, place) => ({
      id: String(place),
      stage: nameStage(stage, pipeline),
      attempts: attempts.map((attempt, index) => listAttempt(attempt, index, runs, wording)),
    })),
  };
}
